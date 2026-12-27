import {
  CLOSE,
  EDGE_PROTOCOL_VERSION,
  HEARTBEAT_FRAME,
  isTagState,
  isTagPrize,
  TAG_TIERS,
  HEARTBEAT_INTERVAL_MS,
  STUMP_ROOM,
  VOTABLE_REALMS,
  isVoteShares,
  isPartyRoom,
  parseServerFrame,
  positionAlongWalk,
  readClosedView,
  type ActKind,
  type ClientAct,
  type ClientFrame,
  type CourseAct,
  type ClosedView,
  type FeedbackDraft,
  type LineStatus,
  type OwlAccount,
  type OwlPicture,
  type OwlSnapshot,
  type PortraitLook,
  type ParkMessage,
  type PlayerState,
  type PuzzleView,
  type QuestBoard,
  type ServerAct,
  type ServerEscape,
  type ServerFrame,
  type TaskView,
  type Vec2,
  type Walk,
} from '@owl-park/shared';
import type { ActRefusal, ActivityLink, CourseLink, CourseReply, HandInReply, NestEditReply, NestLink, PuzzleReply, QuestLink, QuestReply, UseReply } from '../collect/service';
import { deviceTimeZone } from '../collect/service';
import { COLLECTOR_KEY } from '../identity';
import { EmoteGate, MoveBudget } from './budget';
import { keeperToken } from './keeper';
import { pageLog } from './pageLog';
import { testVisit } from './testVisit';
import { goToGoogle } from './toGoogle';
import { OPEN_ENTRY, type AccountConfirm, type AccountGoogle, type AccountLink, type Entry, type EscapeLink, type ReferralLink, type ReferralState, type LineLink, type ParkTransport, type RoomConnection, type RoomHandlers, type ScanReply, type TicketWallet, type WalletEntry } from './transport';

/** Remote owls are drawn this far behind the server clock so network jitter never shows. */
const RENDER_DELAY_MS = 100;
const BACKOFF_MIN_MS = 500;
const BACKOFF_MAX_MS = 8_000;
/** A move with no echo by then is assumed lost and re-sent once (if it is still the newest). */
const ECHO_TIMEOUT_MS = 1_500;
/** No frame at all for this long (heartbeat replies included) means the socket is dead. */
const DEAD_AFTER_MS = HEARTBEAT_INTERVAL_MS * 2 + 10_000;
const SPAWN_NAME = /^[a-z][a-z0-9-]{0,23}$/;
const RELOAD_GUARD_KEY = 'owl-park:reloaded';
/** This tab's entry (OP-075): it lets the owl back into the park while there is a line, for a reload too. */
const ENTRY_KEY = 'owl-park:entry';
/** How long a quest request waits for the server's answer. */
const REPLY_TIMEOUT_MS = 6_000;

/** A client frame that expects an answer, before its request number is added. */
type Request = ClientFrame extends infer F ? (F extends { r: number } ? Omit<F, 'r'> : never) : never;
type Answer = Extract<ServerFrame, { t: 'quests' | 'handin' | 'useResult' | 'refused' | 'act' | 'nest' | 'street' | 'admitted' | 'course' | 'puzzle' | 'escape' }>;

const OFFLINE: QuestReply = { ok: false, reason: 'offline', board: null, updates: [] };

interface Pass {
  pass: string;
  exp: number;
  collector?: string;
  /** The front gate (`ticket` once the park takes tickets) and whether this pass goes through it. */
  gate?: 'open' | 'ticket';
  adm?: boolean;
  /** The owl's account (OP-139), while the park has accounts on. */
  account?: OwlAccount;
  /** The park this owl starts in, 2 when the keepers send it into the tree (OP-156); absent is today's park. */
  map?: 1 | 2;
}

/** The park says this screen's owl is on another screen now (OP-139). */
/** How long one answer about the ribbon stands (OP-517): the home screen asks again every minute. */
export const NOTICE_FRESH_MS = 30_000;

class MovedError extends Error {
  constructor() {
    super('the owl is on another screen');
  }
}

function readCollector(): string | null {
  try {
    return localStorage.getItem(COLLECTOR_KEY);
  } catch {
    return null;
  }
}

function readEntry(): string | null {
  try {
    return sessionStorage.getItem(ENTRY_KEY);
  } catch {
    return null;
  }
}

function saveEntry(token: string): void {
  try {
    sessionStorage.setItem(ENTRY_KEY, token);
  } catch {
    /* kept in memory only */
  }
}

function saveCollector(token: string | undefined): void {
  if (!token) return;
  try {
    localStorage.setItem(COLLECTOR_KEY, token);
  } catch {
    /* private mode: a new collection per visit */
  }
}

/**
 * Internet multiplayer through the authoritative room server (a Cloudflare Durable Object
 * reached over one WebSocket per visitor). The server owns positions and the clock; this
 * transport converts server time to local time so the scene's time-based walks work unchanged.
 */
export class EdgeTransport implements ParkTransport {
  readonly kind = 'edge' as const;
  private readonly base: string;

  /** Whether this page load asks for a keeper's token (`?keeper=1`, OP-156). */
  private readonly askKeeper: boolean;

  constructor(baseUrl: string, opts: { keeper?: boolean } = {}) {
    this.base = baseUrl.replace(/\/$/, '');
    this.askKeeper = opts.keeper === true;
  }

  /** The pass lives in memory only: one visitor identity per page load, never shared by a duplicated tab. */
  private pass: Pass | null = null;
  private passLoad: Promise<Pass> | null = null;
  /** The ticket the gate last let this visitor through with: a renewed pass is admitted with it again. */
  private ticketId: string | null = null;
  /** Opening night is on (C42), as the last look at the wallet said. */
  private opening = false;
  /** The latest entry (OP-075): every room's welcome renews it, and the line gives one to an owl it calls. */
  private entryToken: string | null = readEntry();
  /** Which copy of the Great Hollow, where the Old Stump stands, this owl was last in (OP-314): a party game's room is in that copy's room server. */
  private stumpCopy = 1;

  /** This screen's owl is on another screen now (OP-139): no pass, no socket, until it is brought back. */
  private moved = false;
  private readonly movedCbs: Array<() => void> = [];

  private markMoved(): void {
    if (this.moved) return;
    this.moved = true;
    this.pass = null;
    for (const cb of this.movedCbs) cb();
  }

  private keepEntry(token: unknown): void {
    if (typeof token !== 'string' || !token) return;
    this.entryToken = token;
    saveEntry(token);
  }

  /** The line in front of the park on busy nights (OP-075). */
  readonly line: LineLink = {
    join: async () => this.lineAnswer(await this.api('/api/line', { method: 'POST', body: JSON.stringify(this.entryToken ? { entry: this.entryToken } : {}) })),
    poll: async (n) => this.lineAnswer(await this.api(`/api/line?n=${encodeURIComponent(String(n))}`)),
    notice: () => this.askNotice(),
  };

  /**
   * The ribbon's words (OP-075), asked at most once every NOTICE_FRESH_MS (OP-517): asks that come while
   * one is on its way share it, and asks soon after share its answer. The pen test saw a page ask about
   * 40 times in its first second; however often the home screen comes up, the park hears one ask.
   */
  private noticeAsk: Promise<string | null> | null = null;
  private noticeAt = Number.NEGATIVE_INFINITY;
  private noticeWords: string | null = null;

  private askNotice(): Promise<string | null> {
    if (this.noticeAsk) return this.noticeAsk;
    if (Date.now() - this.noticeAt < NOTICE_FRESH_MS) return Promise.resolve(this.noticeWords);
    const ask = (async () => {
      try {
        const res = await fetch(`${this.base}/api/notice`, { cache: 'no-store' });
        const words = res.ok ? ((await res.json()) as { words?: unknown }).words : null;
        return typeof words === 'string' && words ? words : null;
      } catch {
        return null;
      }
    })().then((words) => {
      this.noticeWords = words;
      this.noticeAt = Date.now();
      this.noticeAsk = null;
      return words;
    });
    this.noticeAsk = ask;
    return ask;
  }

  /**
   * Whether the park is closed for setup (OP-233): asked with the browser's cache, which the Worker lets
   * keep the answer a few seconds; null when the park did not answer with one.
   */
  async parkCount(): Promise<number | null> {
    try {
      const res = await fetch(`${this.base}/api/counts`);
      if (!res.ok) return null;
      const counts = (await res.json()) as Record<string, unknown>;
      return Object.values(counts).reduce<number>((sum, n) => sum + (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0), 0);
    } catch {
      return null;
    }
  }

  async closed(): Promise<ClosedView | null> {
    try {
      const res = await fetch(`${this.base}/api/closed`);
      return res.ok ? readClosedView(await res.json()) : null;
    } catch {
      return null;
    }
  }

  private async lineAnswer(res: Response): Promise<LineStatus> {
    if (!res.ok) throw new Error(`the line answered ${res.status}`);
    const s = (await res.json()) as LineStatus;
    if (s.state === 'go' || s.state === 'called') this.keepEntry(s.entry);
    return s;
  }

  private getPass(force = false): Promise<Pass> {
    if (!force && this.pass && this.pass.exp * 1000 > Date.now() + 60_000) return Promise.resolve(this.pass);
    // One request at a time: on a first visit the room socket and the collection both ask at
    // once, and two answers would start two collections.
    this.passLoad ??= this.fetchPass().finally(() => {
      this.passLoad = null;
    });
    return this.passLoad;
  }

  private async fetchPass(): Promise<Pass> {
    const tz = deviceTimeZone();
    const token = readCollector();
    const res = await fetch(`${this.base}/api/pass${tz ? `?tz=${encodeURIComponent(tz)}` : ''}`, { cache: 'no-store', headers: token ? { 'X-Collector': token } : {} });
    if (res.status === 409) {
      this.markMoved();
      throw new MovedError();
    }
    if (!res.ok) throw new Error(`pass refused (${res.status})`);
    this.pass = (await res.json()) as Pass;
    saveCollector(this.pass.collector);
    // Through the gate already: the renewed pass is admitted with the same ticket (a guest pass if that fails).
    if (this.ticketId) await this.scanWith(this.pass, this.ticketId).catch(() => undefined);
    return this.pass;
  }

  /** The gate scans a ticket with this pass; one that goes through swaps in the pass it admits. */
  private async scanWith(pass: Pass, id?: string): Promise<ScanReply> {
    const res = await fetch(`${this.base}/api/tickets/scan`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pass.pass}` },
      body: JSON.stringify(id ? { id } : {}),
    });
    if (!res.ok) return { ok: false, reason: 'offline' };
    const r = (await res.json()) as ScanReply & { pass?: string; exp?: number; gate?: Pass['gate'] };
    if (!r.ok) {
      if (id && id === this.ticketId) this.ticketId = null;
      return { ok: false, reason: r.reason, ...(r.id ? { id: r.id } : {}), ...(r.kind ? { kind: r.kind } : {}) };
    }
    if (r.pass && r.exp) {
      this.pass = { ...pass, pass: r.pass, exp: r.exp, adm: true, ...(r.gate ? { gate: r.gate } : {}) };
      this.ticketId = r.id;
    }
    return { ok: true, id: r.id, kind: r.kind, started: r.started, validUntil: r.validUntil };
  }

  readonly tickets: TicketWallet = {
    wallet: async () => {
      const res = await this.api('/api/tickets');
      if (!res.ok) return [];
      const body = (await res.json()) as { tickets: WalletEntry[]; openingNight?: boolean };
      this.opening = body.openingNight === true;
      return body.tickets;
    },
    open: async (link) => {
      const res = await this.api(`/api/tickets/${link.kind}`, { method: 'POST', body: JSON.stringify({ secret: link.secret }) });
      if (res.status === 409) return 'in-use';
      return res.ok ? ((await res.json()) as { tickets: WalletEntry[] }).tickets : null;
    },
    share: async (id) => {
      const res = await this.api('/api/tickets/share', { method: 'POST', body: JSON.stringify({ id }) });
      return res.ok ? ((await res.json()) as { secret: string }).secret : null;
    },
    scan: async (id) => {
      try {
        return await this.scanWith(await this.getPass(), id);
      } catch {
        return { ok: false, reason: 'offline' };
      }
    },
    openingNight: () => this.opening,
    freePass: async (id) => {
      const res = await this.api('/api/tickets/pass', { method: 'POST', body: JSON.stringify({ id }) });
      const body = res.ok ? ((await res.json()) as { url?: unknown }) : {};
      return typeof body.url === 'string' && body.url.startsWith('https://') ? body.url : null;
    },
    checkout: async (kind = 'day') => {
      const res = await this.api('/api/tickets/checkout', { method: 'POST', body: kind === 'annual' ? JSON.stringify({ kind }) : '{}' });
      const body = res.ok ? ((await res.json()) as { url?: unknown }) : {};
      return typeof body.url === 'string' && body.url.startsWith('https://') ? body.url : null;
    },
  };

  /**
   * One account call (OP-139): with the pass, for this screen's own owl, or with only the collector
   * token, which a screen whose owl has moved can still send. Null when the park cannot be reached.
   */
  private async accountPost(path: string, body: Record<string, unknown>, withPass: boolean): Promise<{ status: number; body: Record<string, unknown> } | null> {
    try {
      const init: RequestInit = { method: 'POST', body: JSON.stringify(body) };
      const token = readCollector();
      const res =
        withPass && !this.moved
          ? await this.api(`/api/account/${path}`, init)
          : await fetch(`${this.base}/api/account/${path}`, { ...init, cache: 'no-store', headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Collector': token } : {}) } });
      const answer = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      return { status: res.status, body: answer };
    } catch {
      return null;
    }
  }

  readonly referrals: ReferralLink = {
    view: async () => {
      try {
        const res = await this.api('/api/referral');
        if (!res.ok) return null;
        const body = (await res.json()) as ReferralState;
        return body.mode === 'on' || body.mode === 'preview' ? body : null;
      } catch {
        return null;
      }
    },
    invite: async (code) => {
      try {
        const res = await this.api('/api/referral/invite', { method: 'POST', body: JSON.stringify({ code }) });
        const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (res.ok && body['ok'] === true) return { ok: true, state: body as unknown as ReferralState };
        const reason = typeof body['reason'] === 'string' ? (body['reason'] as never) : 'offline';
        return { ok: false, reason };
      } catch {
        return { ok: false, reason: 'offline' };
      }
    },
    freeTicket: async () => {
      try {
        const res = await this.api('/api/tickets/checkout', { method: 'POST', body: JSON.stringify({ referral: true }) });
        const body = res.ok ? ((await res.json()) as { url?: unknown }) : {};
        return typeof body.url === 'string' && body.url.startsWith('https://') ? body.url : null;
      } catch {
        return null;
      }
    },
  };

  readonly accounts: AccountLink = {
    account: async () => {
      try {
        return (await this.getPass()).account ?? null;
      } catch {
        return null;
      }
    },
    onMoved: (cb) => {
      this.movedCbs.push(cb);
      if (this.moved) queueMicrotask(cb);
    },
    send: async (kind, email) => {
      const r = await this.accountPost(kind, { email }, kind === 'protect');
      if (!r) return 'offline';
      if (r.status === 200) return 'sent';
      if (r.status === 400) return 'bad-email';
      if (r.status === 429) return 'try-later';
      return r.status === 401 ? 'offline' : 'not-ready';
    },
    confirm: async (token): Promise<AccountConfirm> => {
      const r = await this.accountPost('confirm', { token }, true);
      if (!r) return 'offline';
      if (r.status === 200) {
        const account = r.body['account'] as OwlAccount;
        // This screen's own owl is protected now: its pass says so from here on.
        if (r.body['mine'] === true && this.pass) this.pass = { ...this.pass, account };
        return { account, look: (r.body['look'] as PortraitLook | null | undefined) ?? null, mine: r.body['mine'] === true };
      }
      if (r.status === 410) return 'gone';
      return r.status === 401 ? 'no-owl' : 'offline';
    },
    owls: async (token) => {
      const r = await this.accountPost('owls', { token }, false);
      if (!r) return 'offline';
      if (r.status === 200 && Array.isArray(r.body['owls'])) return r.body['owls'] as OwlPicture[];
      return r.status === 410 ? 'gone' : 'offline';
    },
    bind: async (token, code) => {
      const r = await this.accountPost('bind', { token, code }, false);
      if (!r) return 'offline';
      if (r.status === 200 && typeof r.body['collector'] === 'string') {
        saveCollector(r.body['collector']);
        this.pass = null;
        return 'bound';
      }
      if (r.status === 410) return 'gone';
      return r.status === 404 ? 'no-owl' : 'offline';
    },
    googleReady: () => {
      this.googleAsked ??= fetch(`${this.base}/api/account/google`, { cache: 'no-store' })
        .then(async (res) => res.ok && ((await res.json()) as { ready?: unknown }).ready === true)
        .catch(() => false);
      return this.googleAsked;
    },
    google: async (kind): Promise<AccountGoogle> => {
      // The page comes back from Google to its own query string (its room, its settings); tokens never ride in it.
      const back = location.search.length <= 400 ? location.search : '';
      const r = await this.accountPost('google/start', { for: kind, back }, kind === 'protect');
      if (!r) return 'offline';
      if (r.status === 429) return 'try-later';
      // Only Google's own sign-in page; the page comes back from there.
      if (r.status !== 200 || !goToGoogle(r.body['url'])) return r.status === 401 ? 'offline' : 'not-ready';
      return new Promise<AccountGoogle>(() => {});
    },
  };

  /** Whether the park offers Sign in with Google (OP-313), asked once a page. */
  private googleAsked: Promise<boolean> | null = null;

  /** An authenticated call to the park API; a refused pass is renewed once. */
  async api(path: string, init: RequestInit = {}): Promise<Response> {
    for (let attempt = 0; ; attempt++) {
      const pass = await this.getPass(attempt > 0);
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${pass.pass}`);
      if (init.body) headers.set('Content-Type', 'application/json');
      const res = await fetch(`${this.base}${path}`, { ...init, headers, cache: 'no-store' });
      if (res.status !== 401 || attempt > 0) return res;
    }
  }

  /**
   * The front gate as it is now, for this visitor's pass: the keepers can flip it at any time (the
   * opening switch, OP-067), so the booth and the turnstiles ask before they act. Offline, what the
   * pass said when it was minted.
   */
  async entry(): Promise<Entry> {
    try {
      const res = await this.api('/api/entry');
      if (res.ok) {
        const e = (await res.json()) as { gate?: unknown; admitted?: unknown; spectators?: unknown };
        // `spectators` only while the park's SPECTATORS switch is on (OP-191).
        return e.gate === 'ticket' ? { gate: 'ticket', admitted: e.admitted === true, ...(e.spectators === true ? { spectators: true } : {}) } : OPEN_ENTRY;
      }
    } catch {
      // Offline: the pass's word below.
    }
    const pass = await this.getPass();
    return pass.gate === 'ticket' ? { gate: 'ticket', admitted: pass.adm === true } : OPEN_ENTRY;
  }

  /** Which park this owl starts in, as its pass says (OP-156's entries setting). */
  async entryMap(): Promise<1 | 2> {
    return (await this.getPass()).map === 2 ? 2 : 1;
  }

  /** POST a vote with this visitor's pass; the server decides admission and the daily limit. */
  async vote(realm: string): Promise<Response> {
    const pass = await this.getPass();
    return fetch(`${this.base}/api/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pass.pass}` },
      body: JSON.stringify({ realm }),
    });
  }

  /** This month's Realm Vote shares (OP-288), as anyone may read them: percentages only. Null when the park cannot say. */
  async voteShares(): Promise<{ month: string; shares: Record<string, number> } | null> {
    try {
      const res = await fetch(`${this.base}/api/vote/shares`);
      if (!res.ok) return null;
      const body = (await res.json()) as { month?: unknown; shares?: unknown };
      return typeof body.month === 'string' && isVoteShares(body.shares, VOTABLE_REALMS) ? { month: body.month, shares: body.shares } : null;
    } catch {
      return null;
    }
  }

  /** Feedback for the park's keepers, sent with this visitor's pass. */
  feedback(draft: FeedbackDraft): Promise<Response> {
    return this.api('/api/feedback', { method: 'POST', body: JSON.stringify(draft) });
  }

  /** The thanks ladder for feedback (OP-272). */
  feedbackRewards(): Promise<Response> {
    return this.api('/api/feedback/reward');
  }

  /** Keep the card about the grey mouse closed for this owl (OP-272). */
  closeFeedbackCard(): Promise<Response> {
    return this.api('/api/feedback/close', { method: 'POST', body: '{}' });
  }

  async join(roomId: string, self: PlayerState, handlers: RoomHandlers): Promise<RoomConnection> {
    handlers.onStatus('connecting');
    const wsBase = this.base ? this.base.replace(/^http/, 'ws') : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
    let ws: WebSocket | null = null;
    let closed = false;
    let seq = 0;
    let offset = 0; // serverNow - localNow
    let offsetKnown = false;
    let current = self;
    const requestedSpawn = (self as PlayerState & { spawn?: string }).spawn;
    let spawn = requestedSpawn && SPAWN_NAME.test(requestedSpawn) ? requestedSpawn : undefined;
    /** Come by travel from the map (OP-130): said in the hello until the room has let the owl in. */
    let via = (self as PlayerState & { via?: string }).via === 'travel' ? ('travel' as const) : undefined;
    /** The park the owl walks (OP-265), said in every hello: the room logs a shared room's stay in it. */
    const walkMap = (self as PlayerState & { map?: number }).map;
    const map = walkMap === 1 || walkMap === 2 ? walkMap : undefined;
    let backoff = BACKOFF_MIN_MS;
    let heartbeat: ReturnType<typeof setInterval> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let welcomed = false;
    let opened = false;
    /** The closed card's words, when the room said the park is closed for setup (OP-205). */
    let setupSign: string | null = null;
    let lastRx = Date.now();
    /** When the socket dropped (it reconnects): the page's log tells the gap once the room has the owl again (OP-134). */
    let droppedAt: number | null = null;
    /** Which copy of the room the server put this owl in (OP-075): a dropped socket asks for the same one. */
    let copy = isPartyRoom(roomId) ? this.stumpCopy : 1;
    /** Our id as the server knows it (from the pass), which differs from the scene's local id. */
    let selfId: string | null = null;
    const knownPeers = new Set<string>();
    /** Moves sent and not yet echoed, by their number: where each was sent to, and whether as a glide lane's carry (OP-287). */
    const pending = new Map<number, { to: Vec2; lane: boolean; timer: ReturnType<typeof setTimeout>; resent: boolean }>();
    /** Moves wait here while the budget is spent; a newer one replaces the one waiting. */
    const budget = new MoveBudget(Date.now());
    let queued: { to: Vec2; lane: boolean } | null = null;
    /** Emotes go at most one per EMOTE_SEND_EVERY_MS; sooner ones never leave the page (OP-210). */
    const emoteGate = new EmoteGate();
    /** Emotes dropped for coming too fast since the page's log last said so. */
    let emotesDropped = 0;
    let queueTimer: ReturnType<typeof setTimeout> | null = null;
    /** Quest requests waiting for the server's answer, by request number. */
    const waiters = new Map<number, { resolve: (f: Answer | null) => void; timer: ReturnType<typeof setTimeout> }>();
    let lastR = 0;
    const readyWaiters: Array<(ok: boolean) => void> = [];
    /**
     * The room's socket is down and not yet back (OP-406, OP-407): a request made meanwhile is answered at
     * once as offline, so the scene says why nothing happened instead of waiting out the reply time in silence.
     */
    let down = false;
    const goneDown = () => {
      down = true;
      handlers.onStatus('offline');
      for (const ready of readyWaiters.splice(0)) ready(false);
    };

    const toLocalWalk = (w: RoomWalk): Walk => ({ from: w.from, to: w.to, startedAt: w.at - offset + RENDER_DELAY_MS, ...paceOf(w) });
    /** A time on the room's clock as remote owls are drawn on this page's (an air state's, OP-084). */
    const toLocalAt = (at: number): number => at - offset + RENDER_DELAY_MS;
    /** Board times are on the server clock; the HUD counts down on this device's. */
    const toLocalBoard = (b: QuestBoard): QuestBoard => ({
      ...b,
      nextDay: b.nextDay - offset,
      nextWeek: b.nextWeek - offset,
      nextMonth: b.nextMonth - offset,
      active: b.active.map((q) => (q.endsAt ? { ...q, endsAt: q.endsAt - offset } : q)),
    });
    /** A jammed lock's time is on the server clock too (OP-255). */
    /** A sealed hollow's frame with its times on this page's clock (OP-310). */
    const escapeHere = (f: ServerEscape): ServerEscape => {
      if (!f.view) return f;
      const v = f.view;
      const at = (t: number | null) => (t ? t - offset : t);
      return {
        ...f,
        view: {
          ...v,
          startedAt: at(v.startedAt),
          endedAt: at(v.endedAt),
          hintAt: v.hintAt ? v.hintAt - offset : 0,
          vines: v.vines.map((x) => (x.tuggedAt ? { ...x, tuggedAt: x.tuggedAt - offset } : x)),
          locks: v.locks.map((l) => (l.jammedUntil ? { ...l, jammedUntil: l.jammedUntil - offset } : l)),
        },
      };
    };
    const puzzleHere = (v: PuzzleView): PuzzleView => ({ ...v, locks: v.locks.map((l) => (l.jammedUntil ? { ...l, jammedUntil: l.jammedUntil - offset } : l)) });
    const toLocalTasks = (t: TaskView): TaskView => ({ ...t, endsAt: t.endsAt - offset });
    const answer = (f: Answer) => {
      const r = f.r;
      if (r === undefined) return false;
      const w = waiters.get(r);
      if (!w) return true;
      clearTimeout(w.timer);
      waiters.delete(r);
      w.resolve(f);
      return true;
    };
    const sendFrame = (f: ClientFrame) => {
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(f));
    };
    /** Where our owl is right now according to the last tracked state (a walk may be in progress). */
    const currentPos = (): Vec2 => (current.walk ? positionAlongWalk(current.walk, Date.now()).pos : current.pos);
    const clearPending = (upTo?: number) => {
      for (const [k, p] of pending) {
        if (upTo === undefined || k <= upTo) {
          clearTimeout(p.timer);
          pending.delete(k);
        }
      }
    };
    const clearQueue = () => {
      queued = null;
      if (queueTimer) clearTimeout(queueTimer);
      queueTimer = null;
    };
    /**
     * A dash (OP-224) goes at once, ahead of any walk waiting: it is over in a fifth of a second. The
     * room echoes it as a move with its number, or puts it right with the walk it keeps.
     */
    const sendDash = (to: Vec2) => {
      clearQueue();
      clearPending();
      budget.take(Date.now());
      seq += 1;
      const mine = seq;
      pending.set(mine, { to, lane: false, timer: setTimeout(() => pending.delete(mine), ECHO_TIMEOUT_MS), resent: true });
      sendFrame({ t: 'dash', to, seq: mine });
    };
    /** Send the waiting move as soon as the budget allows. */
    const flushMove = () => {
      if (!queued || queueTimer) return;
      const wait = budget.wait(Date.now());
      if (wait > 0) {
        queueTimer = setTimeout(() => {
          queueTimer = null;
          flushMove();
        }, wait);
        return;
      }
      budget.take(Date.now());
      const { to, lane } = queued;
      queued = null;
      seq += 1;
      const mine = seq;
      // A glide lane's carry asks for the lane's pace; the room says in its echo whether it gave it (OP-287).
      const frame: ClientFrame = { t: 'move', to, seq: mine, ...(lane ? { lane: true as const } : {}) };
      clearPending(); // older moves are superseded: no resends, and their echoes are ignored
      const arm = (): ReturnType<typeof setTimeout> =>
        setTimeout(() => {
          const p = pending.get(mine);
          if (!p) return;
          if (p.resent || mine !== seq || queued || !budget.take(Date.now())) {
            pending.delete(mine); // the echo-less walk stays local
            return;
          }
          p.resent = true;
          p.timer = arm();
          sendFrame(frame);
        }, ECHO_TIMEOUT_MS);
      pending.set(mine, { to, lane, timer: arm(), resent: false });
      sendFrame(frame);
    };

    const onFrame = (f: ServerFrame) => {
      switch (f.t) {
        case 'welcome': {
          const localNow = Date.now();
          offset = f.now - localNow;
          offsetKnown = true;
          welcomed = true;
          if (droppedAt !== null) pageLog?.info('client.net', 'reconnect_ok', 'The room has the owl again after its connection dropped.', { room: roomId, gap_ms: localNow - droppedAt });
          else pageLog?.info('client.net', 'room_join_ok', 'The room let the owl in.', { room: roomId });
          droppedAt = null;
          // In: a socket dropped from here on comes back to a room the owl is already in.
          via = undefined;
          selfId = f.id;
          backoff = BACKOFF_MIN_MS;
          clearPending();
          clearQueue();
          // Where the room has the owl now; the scene then tells the room where the owl really is (OP-138).
          current = { ...current, pos: f.you.pos, walk: null };
          handlers.onSelf?.(f.you.pos);
          // A new socket is a new visitor to the room: an owl still asleep says so again (OP-126).
          if (current.asleep) sendFrame({ t: 'rest', asleep: true });
          const seen = new Set<string>();
          for (const o of f.owls) {
            seen.add(o.id);
            knownPeers.add(o.id);
            handlers.onPeerState(fromSnapshot(o, toLocalWalk, toLocalAt));
          }
          for (const id of [...knownPeers]) {
            if (!seen.has(id)) {
              knownPeers.delete(id);
              handlers.onPeerLeave(id);
            }
          }
          handlers.onCounts?.(f.counts);
          copy = f.copy ?? 1;
          if (roomId === STUMP_ROOM) this.stumpCopy = copy;
          this.keepEntry(f.entry);
          if (f.notice !== undefined) handlers.onNotice?.(f.notice);
          if (f.realms) handlers.onRealms?.(f.realms);
          // Spectators (OP-191): every welcome says whether this owl walks the park as one.
          handlers.onSpectator?.(f.spectator === true);
          down = false;
          handlers.onStatus('online');
          for (const ready of readyWaiters.splice(0)) ready(true);
          // This page speaks the room's protocol: a later version change may reload it again.
          try {
            sessionStorage.removeItem(RELOAD_GUARD_KEY);
          } catch {
            /* no session storage: nothing to clear */
          }
          break;
        }
        case 'enter':
          if (f.owl.id === selfId) break;
          knownPeers.add(f.owl.id);
          handlers.onPeerState(fromSnapshot(f.owl, toLocalWalk, toLocalAt));
          break;
        case 'move': {
          // Refine the clock: (at - receive time) is the skew minus one-way latency, so the
          // largest value seen is the closest to the true skew.
          if (offsetKnown) offset = Math.max(offset, f.at - Date.now());
          if (f.id === selfId) {
            handlers.onSelfEcho?.(f.from, f.to);
            if (f.seq !== undefined) {
              const sent = pending.get(f.seq);
              clearPending(f.seq);
              // Only the newest move may correct our walk: the echo of a superseded one is stale.
              const newest = f.seq === seq && !queued;
              // Another walk than the one the page set off on: it ends elsewhere, or a lane's carry was not given.
              const differs = !sent || Math.hypot(sent.to.x - f.to.x, sent.to.y - f.to.y) > 2 || sent.lane !== (f.lane === true);
              if (newest && differs) handlers.onSelfWalk?.({ from: f.from, to: f.to, startedAt: Date.now(), ...paceOf(f) });
            }
            break;
          }
          knownPeers.add(f.id);
          handlers.onPeerMove(f.id, toLocalWalk(f));
          break;
        }
        case 'look':
          if (f.id !== selfId) handlers.onPeerLook?.(f.id, f.look);
          break;
        case 'rest':
          if (f.id !== selfId) handlers.onPeerRest?.(f.id, f.asleep);
          break;
        case 'air':
          // On the room's clock, drawn as far behind it as walks are, so the two stay together.
          if (f.id !== selfId) handlers.onPeerAir?.(f.id, f.air, f.at - offset + RENDER_DELAY_MS);
          break;
        case 'leave':
          if (f.id === selfId) break;
          knownPeers.delete(f.id);
          handlers.onPeerLeave(f.id);
          break;
        case 'counts':
          handlers.onCounts?.(f.rooms);
          break;
        case 'full':
          handlers.onFull?.(f.room, f.spectators === true);
          break;
        case 'notice':
          handlers.onNotice?.(f.words);
          break;
        case 'quests':
          // An answer to one of our requests, or a push after an arrival or an emote moved a quest.
          if (!answer(f)) handlers.onQuests?.(toLocalBoard(f.board), f.updates);
          break;
        case 'puzzle':
          // An answer, or a push after someone else in this owl's run moved it along (OP-255).
          if (!answer(f) && f.view) handlers.onPuzzle?.(f.quest, puzzleHere(f.view), f.board ? toLocalBoard(f.board) : undefined, f.updates);
          break;
        case 'escape':
          // An answer, or a push after another owl of the group moved the run along (OP-310).
          if (!answer(f)) handlers.onEscape?.(escapeHere(f));
          break;
        case 'handin':
        case 'useResult':
        case 'refused':
        case 'act':
        case 'street':
        case 'admitted':
        case 'course':
          answer(f);
          break;
        case 'nest':
          // The answer to the owner's change, or the nest as it stands (on arrival, and after each change).
          if (answer(f) || !f.nest) break;
          handlers.onNest?.({
            nest: f.nest,
            ...(f.mine !== undefined ? { mine: f.mine } : {}),
            ...(f.owned ? { owned: f.owned } : {}),
            ...(f.gift ? { gift: { taken: f.gift.taken, next: f.gift.next - offset } } : {}),
          });
          break;
        case 'closed':
          if (f.why === 'setup') setupSign = f.sign ?? '';
          else if (f.why === 'realm') handlers.onRealmClosed?.(f.sign ?? '');
          else if (f.why === 'gate') handlers.onNotThroughGate?.();
          else if (f.why === 'party') handlers.onPartyClosed?.();
          else handlers.onNestClosed?.(f.why);
          break;
        case 'realms':
          handlers.onRealms?.(f.realms);
          break;
        case 'shares':
          handlers.onShares?.(f.month, f.shares);
          break;
        case 'stump':
          // The Old Stump's seats (OP-314): an answer and a push alike; times are none.
          handlers.onStump?.(f);
          break;
        case 'party':
          handlers.onParty?.(f);
          break;
        case 'tag':
          // Feather tag (OP-403): its times stay on the room's clock; the page reads them with serverNow.
          if (isTagState(f.tag)) handlers.onTag?.(f);
          break;
        case 'tagPrize':
          // What a finished game of feather tag earned this owl (OP-434).
          if (isTagPrize(f.prize) && (TAG_TIERS as readonly string[]).includes(f.tier)) handlers.onTagPrize?.(f);
          break;
        case 'restart':
          if (typeof f.words === 'string' && f.words) handlers.onRestartNotice?.(f.words);
          break;
        case 'lanterns': {
          const lit: Record<string, number> = {};
          for (const [id, t] of Object.entries(f.lit)) lit[id] = t - offset;
          handlers.onLanterns?.({ lit, glowUntil: f.glowUntil ? f.glowUntil - offset : 0 }, f.id ? { id: f.id, by: f.by === selfId ? null : (f.by ?? null) } : null);
          break;
        }
        case 'quiz':
          handlers.onQuiz?.(f.n, f.right, selfId !== null && f.winners.includes(selfId), f.winners.filter((id) => id !== selfId));
          break;
        case 'paid':
          handlers.onPaid?.(f.what, f.feathers, f.total, f.practice === true);
          break;
        case 'tasks':
          handlers.onTasks?.(toLocalTasks(f.tasks), f.finished, f.paid, f.total);
          break;
        case 'wall':
          handlers.onWall?.(f.walls, f.mine ?? null);
          break;
        case 'objects': {
          const until: Record<string, number> = {};
          for (const [id, t] of Object.entries(f.until)) until[id] = t - offset;
          handlers.onObjects?.(until);
          break;
        }
        case 'used':
          handlers.onUsed?.(f.id, f.by === selfId ? null : f.by, f.until - offset);
          break;
        case 'say':
          if (f.id !== selfId) handlers.onPeerSay?.(f.id, f.n);
          break;
        case 'emote':
          if (f.id !== selfId) handlers.onPeerEmote?.(f.id, f.e);
          break;
        case 'snowball':
          if (f.id !== selfId) handlers.onPeerSnowball?.(f.id, f.at);
          break;
      }
    };

    const isOpen = () => ws !== null && ws.readyState === WebSocket.OPEN && welcomed;
    /** Resolves true once the server has welcomed us (the scene asks for its quests right after joining). */
    const whenWelcomed = (): Promise<boolean> => {
      if (isOpen()) return Promise.resolve(true);
      if (closed || down) return Promise.resolve(false);
      return new Promise((resolve) => {
        const done = (ok: boolean) => {
          clearTimeout(timer);
          resolve(ok);
        };
        const timer = setTimeout(() => {
          const i = readyWaiters.indexOf(done);
          if (i >= 0) readyWaiters.splice(i, 1);
          resolve(false);
        }, REPLY_TIMEOUT_MS);
        readyWaiters.push(done);
      });
    };
    /** Send a request once welcomed and wait for its answer (null when offline or unanswered). */
    const request = async (frame: Request): Promise<Answer | null> => {
      if (!(await whenWelcomed())) return null;
      return new Promise((resolve) => {
        const r = ++lastR;
        const timer = setTimeout(() => {
          waiters.delete(r);
          resolve(null);
        }, REPLY_TIMEOUT_MS);
        waiters.set(r, { resolve, timer });
        sendFrame({ ...frame, r } as ClientFrame);
      });
    };
    const questReply = (f: Answer | null): QuestReply => {
      if (f?.t === 'quests') return { ok: f.ok ?? true, ...(f.reason ? { reason: f.reason } : {}), board: toLocalBoard(f.board), updates: f.updates };
      if (f?.t === 'refused') return { ok: false, reason: f.reason, board: null, updates: [] };
      return OFFLINE;
    };
    const link: QuestLink = {
      board: async () => questReply(await request({ t: 'quests' })),
      talk: async (npc) => questReply(await request({ t: 'talk', npc })),
      accept: async (quest) => questReply(await request({ t: 'accept', quest })),
      abandon: async (quest) => questReply(await request({ t: 'abandon', quest })),
      gather: async (quest, n) => questReply(await request({ t: 'gather', quest, n })),
      handIn: async (quest): Promise<HandInReply> => {
        const f = await request({ t: 'handin', quest });
        if (f?.t !== 'handin') return { ok: false, reason: f?.t === 'refused' ? f.reason : 'offline', board: null };
        if (!f.ok) return { ok: false, reason: f.reason, board: f.board ? toLocalBoard(f.board) : null };
        const { t: _t, r: _r, ...res } = f;
        return { ...res, board: toLocalBoard(f.board) };
      },
      use: async (target): Promise<UseReply> => {
        const f = await request({ t: 'use', target });
        if (f?.t === 'useResult') return { ok: f.ok, ...(f.reason ? { reason: f.reason } : {}), feathers: f.feathers, total: f.total, updates: f.updates, ...(f.practice ? { practice: true as const } : {}) };
        return { ok: false, reason: f?.t === 'refused' ? f.reason : 'offline', feathers: 0, total: -1, updates: [] };
      },
      // The room counts arrivals and emotes itself.
      note: () => undefined,
      puzzle: async (op, quest, args = {}): Promise<PuzzleReply> => {
        const f = await request({ t: 'puzzle', op, quest, ...args });
        if (f?.t !== 'puzzle') return { ok: false, reason: f?.t === 'refused' ? f.reason : 'offline', view: null, updates: [] };
        return {
          ok: f.ok,
          ...(f.reason ? { reason: f.reason } : {}),
          ...(f.left !== undefined ? { left: f.left } : {}),
          view: f.view ? puzzleHere(f.view) : null,
          ...(f.near ? { near: f.near } : {}),
          ...(f.board ? { board: toLocalBoard(f.board) } : {}),
          updates: f.updates ?? [],
        };
      },
    };
    /** An activity request (with its note, or its game and result), and its answer (an `act` frame, or why there is none). */
    const act = async (a: ActKind, extra: Omit<ClientAct, 't' | 'a' | 'r'> = {}): Promise<ServerAct | { ok: false; reason: ActRefusal }> => {
      const f = await request({ t: 'act', a, ...extra });
      if (f?.t === 'act') return f;
      return { ok: false, reason: f?.t === 'refused' ? f.reason : 'offline' };
    };
    const unknown = { ok: false, reason: 'unknown' } as const;
    const acts: ActivityLink = {
      parkNow: () => Date.now() + offset,
      light: async () => {
        const f = await act('light');
        if (!f.ok) return f;
        return f.a === 'light' ? { ok: true, id: f.id } : unknown;
      },
      cast: async () => {
        const f = await act('cast');
        if (!f.ok) return f;
        return f.a === 'cast' ? { ok: true, biteAt: f.biteAt - offset } : unknown;
      },
      reel: async () => {
        const f = await act('reel');
        if (!f.ok) return f;
        if (f.a !== 'reel') return unknown;
        return f.outcome === 'caught' ? { ok: true, outcome: 'caught', fish: f.fish, feathers: f.feathers, total: f.total, ...(f.practice ? { practice: true as const } : {}) } : { ok: true, outcome: f.outcome };
      },
      copy: async () => {
        const f = await act('copy');
        if (!f.ok) return f;
        return f.a === 'copy' ? { ok: true, notes: f.notes, tune: f.tune, listenUntil: f.listenUntil - offset, deadline: f.deadline - offset, level: f.level } : unknown;
      },
      note: async (e) => {
        const f = await act('note', { e });
        if (!f.ok) return f;
        if (f.a !== 'note') return unknown;
        switch (f.step) {
          case 'note':
          case 'early':
            return { ok: true, step: f.step, deadline: f.deadline - offset };
          case 'tune':
            return { ok: true, step: 'tune', tune: f.tune, listenUntil: f.listenUntil - offset, deadline: f.deadline - offset, level: f.level, feathers: f.feathers, total: f.total, ...(f.practice ? { practice: true as const } : {}) };
          case 'won':
            return { ok: true, step: 'won', level: f.level, feathers: f.feathers, total: f.total, ...(f.practice ? { practice: true as const } : {}) };
          case 'wrong':
          case 'slow':
            return { ok: true, step: f.step, level: f.level, expected: f.expected };
        }
      },
      tasks: async () => {
        const f = await act('tasks');
        return f.ok && f.a === 'tasks' ? toLocalTasks(f.tasks) : null;
      },
      run: async (g) => {
        const f = await act('run', { g });
        if (!f.ok) return f;
        return f.a === 'run' ? { ok: true, game: f.game, seed: f.seed, startedAt: f.startedAt - offset } : unknown;
      },
      score: async (result, k) => {
        const f = await act('score', { g: result.game, s: result.score, k, ...(result.shots !== undefined ? { n: result.shots } : {}) });
        if (!f.ok) return f;
        return f.a === 'score' ? { ok: true, paid: f.paid } : unknown;
      },
      record: async (result, k) => {
        const f = await act('record', { g: result.game, s: result.score, k, ...(result.shots !== undefined ? { n: result.shots } : {}) });
        if (!f.ok) return f;
        return f.a === 'record' ? { ok: true, wall: f.wall, mine: f.mine } : unknown;
      },
      climb: async () => {
        const f = await act('climb');
        if (!f.ok) return f;
        if (f.a !== 'climb') return unknown;
        const { a: _a, t: _t, r: _r, ok: _ok, startedAt, ...rest } = f;
        return { ok: true, startedAt: startedAt - offset, ...rest };
      },
      ascent: async (k, band) => {
        const f = await act('ascent', { k, band });
        if (!f.ok) return f;
        if (f.a !== 'ascent') return unknown;
        const { a: _a, t: _t, r: _r, ok: _ok, ...rest } = f;
        return { ok: true, ...rest };
      },
      // The room forgets the owl's line and game when it leaves.
      close: () => undefined,
    };
    const nestReply = (f: Answer | null): NestEditReply => {
      if (f?.t === 'nest' && f.ok && f.nest) return { ok: true, nest: f.nest };
      if (f?.t === 'nest' && f.reason) return { ok: false, reason: f.reason };
      return { ok: false, reason: 'offline' };
    };
    const nests: NestLink = {
      street: async () => {
        const f = await request({ t: 'street' });
        return f?.t === 'street' ? { own: f.own, doors: f.doors } : null;
      },
      place: async (spot, item) => nestReply(await request({ t: 'nest', spot, item })),
      setOpen: async (open) => nestReply(await request({ t: 'nest', open })),
      // The room forgets the owl when it leaves.
      close: () => undefined,
    };
    /** A course step (OP-224) and its answer, or why there is none. */
    const courseAsk = async (a: CourseAct, id?: string): Promise<CourseReply> => {
      const f = await request({ t: 'course', a, ...(id !== undefined ? { id } : {}) });
      if (f?.t !== 'course') return { ok: false, reason: 'offline' };
      if (!f.ok) return { ok: false, reason: f.reason };
      return { ok: true, view: f.view, ...(f.first !== undefined ? { first: f.first } : {}), ...(f.at ? { at: f.at } : {}), ...(typeof f.top === 'number' && f.top > 0 ? { top: f.top } : {}), ...(f.paid ? { paid: f.paid } : {}) };
    };
    const escape: EscapeLink = {
      ask: async (a, args = {}) => {
        const f = await request({ t: 'escape', a, ...args });
        return f?.t === 'escape' ? escapeHere(f) : { t: 'escape', a, ok: false, reason: 'offline' };
      },
    };
    const course: CourseLink = {
      state: () => courseAsk('state'),
      start: () => courseAsk('start'),
      reach: (kind, id) => courseAsk(kind, id),
      open: (id) => courseAsk('shortcut', id),
      fall: () => courseAsk('fall'),
      finish: () => courseAsk('finish'),
      // The room forgets the run's page when it leaves; the run itself is kept.
      close: () => undefined,
    };
    const failWaiters = () => {
      for (const w of waiters.values()) {
        clearTimeout(w.timer);
        w.resolve(null);
      }
      waiters.clear();
    };

    const scheduleReconnect = () => {
      if (closed || reconnectTimer) return;
      const wait = backoff + Math.random() * backoff * 0.5;
      backoff = Math.min(BACKOFF_MAX_MS, backoff * 2);
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        void connect();
      }, wait);
    };

    const connect = async (forcePass = false): Promise<void> => {
      if (closed) return;
      let pass: Pass;
      try {
        pass = await this.getPass(forcePass);
      } catch (e) {
        goneDown();
        // The owl is on another screen: the page shows the moved card, and nothing reconnects.
        if (!(e instanceof MovedError)) scheduleReconnect();
        return;
      }
      // A keeper's token (OP-156) goes with every hello: the room reads it at the door of a dark room.
      const keeper = await keeperToken(this.base, this.askKeeper);
      if (closed) return;
      welcomed = false;
      opened = false;
      // The entry lets an owl that was inside back in while the park has a line; a dropped socket asks for its own copy.
      // One of our own test visits says so (testVisit.ts), so the log keeps it out of the visitor counts.
      const extra = `${this.entryToken ? `&entry=${encodeURIComponent(this.entryToken)}` : ''}${copy > 1 ? `&copy=${copy}` : ''}${testVisit ? '&test=1' : ''}`;
      const socket = new WebSocket(`${wsBase}/ws/${encodeURIComponent(roomId)}?pass=${encodeURIComponent(pass.pass)}${extra}`);
      ws = socket;
      socket.onopen = () => {
        opened = true;
        down = false; // requests wait for the welcome again
        lastRx = Date.now();
        const hello: ClientFrame = { t: 'hello', v: EDGE_PROTOCOL_VERSION, look: current.look };
        if (spawn) hello.spawn = spawn;
        if (via) hello.via = via;
        if (keeper) hello.keeper = keeper;
        if (map) hello.map = map;
        const pos = handlers.here?.() ?? currentPos();
        hello.pos = { x: Math.round(pos.x), y: Math.round(pos.y) };
        socket.send(JSON.stringify(hello));
        if (heartbeat) clearInterval(heartbeat);
        heartbeat = setInterval(() => {
          if (socket.readyState !== WebSocket.OPEN) return;
          if (Date.now() - lastRx > DEAD_AFTER_MS) {
            socket.close(4000, 'no reply'); // a dead connection: onclose schedules the reconnect
            return;
          }
          socket.send(HEARTBEAT_FRAME);
        }, HEARTBEAT_INTERVAL_MS);
      };
      socket.onmessage = (ev: MessageEvent<unknown>) => {
        lastRx = Date.now();
        if (typeof ev.data !== 'string' || ev.data === HEARTBEAT_FRAME) return;
        const f = parseServerFrame(ev.data);
        if (f) onFrame(f);
      };
      socket.onclose = (ev: CloseEvent) => {
        if (heartbeat) clearInterval(heartbeat);
        heartbeat = null;
        if (ws === socket) ws = null;
        failWaiters();
        if (opened && !welcomed) pageLog?.info('client.net', 'room_join_refused', 'The room closed the socket before letting the owl in.', { room: roomId, code: ev.code });
        else pageLog?.info('client.net', 'room_leave', 'The room’s socket closed.', { room: roomId, code: ev.code, ...(closed ? { left: true } : {}) });
        if (closed) return;
        if (ev.code === CLOSE.MOVED) {
          // Restored on another screen (OP-139): the page shows the moved card, and nothing reconnects.
          this.markMoved();
          goneDown();
          return;
        }
        if (ev.code === CLOSE.RESTART) {
          // The park's nightly restart (OP-181): home, with a fresh pass for the next Play, so the owl
          // goes through the turnstiles again with its ticket, as after a reload. Nothing reconnects.
          this.pass = null;
          this.ticketId = null;
          handlers.onRestart?.();
          goneDown();
          return;
        }
        if (ev.code === CLOSE.TICKET_ENDED) {
          // Its ticket ran out mid-visit (OP-237): home, with a fresh pass for the next Play, which
          // meets the front gate again. Nothing reconnects.
          this.pass = null;
          this.ticketId = null;
          handlers.onTicketEnded?.();
          goneDown();
          return;
        }
        if (ev.code === CLOSE.SETUP) {
          // Closed for setup (OP-205): home, where the closed card shows the keepers' words. Nothing
          // reconnects; Play tries again, and the room says so again until the park opens.
          handlers.onSetup?.(setupSign ?? '');
          goneDown();
          return;
        }
        if (ev.code === CLOSE.QUEUED) {
          // The scene leaves for the line first, so going offline here tells nobody the park could not connect.
          handlers.onQueued?.();
          goneDown();
          return; // it waits in the line on the home screen
        }
        if (ev.code === CLOSE.ROOM_FULL || ev.code === CLOSE.REPLACED || ev.code === CLOSE.NOT_ADMITTED || ev.code === CLOSE.NEST_CLOSED || ev.code === CLOSE.REALM_CLOSED || ev.code === CLOSE.NOT_THROUGH_GATE || ev.code === CLOSE.PARTY_CLOSED) {
          goneDown();
          return; // the scene decides what to do; no reconnect loop
        }
        if (ev.code === CLOSE.BAD_PROTOCOL && !welcomed) {
          // A stale bundle speaking an old protocol reloads itself, once.
          let already = false;
          try {
            already = sessionStorage.getItem(RELOAD_GUARD_KEY) === '1';
            sessionStorage.setItem(RELOAD_GUARD_KEY, '1');
          } catch {
            already = true;
          }
          if (!already) {
            location.reload();
            return;
          }
        }
        goneDown();
        // A refused handshake (bad pass, too many connections) surfaces as 1006 before open:
        // fetch a fresh pass for the next attempt rather than retrying a rejected one for hours.
        if (ev.code === CLOSE.BAD_PASS || !opened) this.pass = null;
        droppedAt ??= Date.now();
        scheduleReconnect();
      };
      socket.onerror = () => {
        /* onclose follows */
      };
    };

    const onPageHide = () => sendFrame({ t: 'bye' });
    window.addEventListener('pagehide', onPageHide);

    await connect();

    return {
      serverNow: () => Date.now() + offset,
      // The party game (OP-314): the room answers with `stump` and `party` frames, heard by the handlers.
      party: {
        send: (op, more = {}) => sendFrame({ t: 'party', op, r: ++lastR, ...more } as ClientFrame),
      },
      // Feather tag (OP-403): the room answers and pushes with `tag` frames, heard by the handlers.
      tag: {
        send: (op, at) => sendFrame(op === 'pass' && at ? { t: 'tag', op, at } : { t: 'tag', op }),
        // A Start pressed while the socket is down would go nowhere: the layer says so instead (OP-434).
        online: () => !down,
        self: () => selfId,
      },
      send(msg: ParkMessage) {
        switch (msg.t) {
          case 'move':
            if (msg.walk.dash) {
              sendDash({ x: Math.round(msg.walk.to.x), y: Math.round(msg.walk.to.y) });
              break;
            }
            queued = { to: { x: Math.round(msg.walk.to.x), y: Math.round(msg.walk.to.y) }, lane: msg.walk.lane === true };
            flushMove();
            break;
          case 'state':
            sendFrame({ t: 'look', look: msg.state.look });
            break;
          case 'bye':
            sendFrame({ t: 'bye' });
            break;
          case 'emote':
            // The room plays one emote per owl every EMOTE_EVERY_MS and drops the rest, though each
            // still counts towards its flood limit: a mash of the number keys stays here (OP-210).
            if (!emoteGate.take(Date.now())) {
              emotesDropped += 1;
              break;
            }
            if (emotesDropped > 0) {
              pageLog?.info('client.net', 'emote_throttled', 'Emotes came too fast and the page dropped them.', { room: roomId, count: emotesDropped });
              emotesDropped = 0;
            }
            sendFrame({ t: 'emote', e: msg.e });
            break;
          case 'snowball':
            sendFrame({ t: 'snowball', at: msg.at });
            break;
          case 'say':
            sendFrame({ t: 'say', n: msg.n });
            break;
          case 'rest':
            current = { ...current, asleep: msg.asleep };
            sendFrame({ t: 'rest', asleep: msg.asleep });
            break;
          case 'air':
            // The room stamps it with its own time.
            sendFrame({ t: 'air', air: msg.air });
            break;
          case 'hello':
            break;
        }
      },
      link,
      acts,
      nests,
      course,
      escape,
      track(state: PlayerState) {
        current = state;
        spawn = undefined;
      },
      drop() {
        // As a dead connection is closed: onclose schedules the reconnect.
        ws?.close(4000, 'dropped');
      },
      // A spectator's ticket went through (OP-191): the room takes the admitted pass in place.
      admit: async () => {
        const pass = await this.getPass().catch(() => null);
        if (!pass?.adm) return false;
        const f = await request({ t: 'admit', pass: pass.pass });
        const ok = f?.t === 'admitted' && f.ok;
        if (ok) handlers.onSpectator?.(false);
        return ok;
      },
      renew() {
        // The fallback when the room would not take the pass: a new socket on it, at once.
        backoff = BACKOFF_MIN_MS;
        ws?.close(4000, 'renew');
      },
      async leave() {
        closed = true;
        window.removeEventListener('pagehide', onPageHide);
        if (reconnectTimer) clearTimeout(reconnectTimer);
        if (heartbeat) clearInterval(heartbeat);
        clearPending();
        clearQueue();
        failWaiters();
        for (const ready of readyWaiters.splice(0)) ready(false);
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ t: 'bye' } satisfies ClientFrame));
          ws.close(1000, 'leaving');
        } else ws?.close();
        ws = null;
      },
    };
  }
}

/** A walk as the room tells it: on the room's clock, at a walk's pace unless it says a dash's or a glide lane's. */
type RoomWalk = { from: Vec2; to: Vec2; at: number; dash?: true; lane?: true };

/** The pace a walk from the room says, as the page's walk keeps it. */
const paceOf = (w: { dash?: true; lane?: true }): Pick<Walk, 'dash' | 'lane'> => ({ ...(w.dash ? { dash: true as const } : {}), ...(w.lane ? { lane: true as const } : {}) });

function fromSnapshot(o: OwlSnapshot, toLocalWalk: (w: RoomWalk) => Walk, toLocalAt: (at: number) => number): PlayerState {
  return { id: o.id, look: o.look, pos: o.pos, walk: o.walk ? toLocalWalk(o.walk) : null, ...(o.asleep ? { asleep: true } : {}), ...(o.air ? { air: { ...o.air, at: toLocalAt(o.air.at) } } : {}), v: 1 };
}
