/**
 * Durable Object holding every collector's collection, feathers and quests in its SQLite storage,
 * and beside them every owl's nest and furniture, the arcade's scores of the day and the climb's
 * runs. One object for the park (`getByName('park')`), called over RPC by the Worker (inventory,
 * the shop, grants, the furniture gift, a keeper's climb lookup) and by the room object (quests,
 * uses, ownership checks for wear and emotes, the nests, the arcade's runs, the climb). The rules
 * live in the portable `CollectionBook`, `QuestBook`, `NestBook`, `ArcadeBook` and `ClimbBook`
 * (packages/shared) over the SQL stores in sqlStore.ts, sqlNestStore.ts, sqlScoreStore.ts and
 * sqlClimbStore.ts. Rewards, nest ids and run seeds draw from the platform's cryptographic random source.
 * Visitors' feedback waits here too, for the keepers' page (feedbackBox.ts), and every owl's account
 * (OP-139, accountBook.ts): its friend code, the device it is on and the email that protects it. And for travel
 * from the map (OP-130, travelBook.ts), the places each owl has walked into and whether it has walked through the
 * front gate since it was last outside the park. Every collectible
 * granted goes to the collection log (collectLog.ts, OP-107) in the same step, and on to the owner's
 * analytics once the call is done; the object's alarm retries what could not be sent.
 */
import { DurableObject } from 'cloudflare:workers';
import {
  redeemEgg,
  ArcadeBook,
  ClimbBook,
  CollectionBook,
  CourseBook,
  LEAF_FEATHERS_PER_DAY,
  NestBook,
  PuzzleBook,
  QuestBook,
  acceptPuzzleAware,
  payEscape,
  type EscapePaid,
  puzzleRunsOf,
  puzzleStep,
  type PuzzleRequest,
  type PuzzleResult,
  leafFeathers,
  secureNestId,
  type AbandonResult,
  type AcceptResult,
  type ArcadeGame,
  type AscentResult,
  type ClimbFlags,
  type ClimbLookup,
  type ClimbStart,
  type CourseAnswer,
  type CourseBoardRow,
  type FallAnswer,
  type FinishAnswer,
  type PieceKind,
  type ReachAnswer,
  type GameWall,
  type OwnBests,
  type PortraitLook,
  type RunRecorded,
  type RunRefused,
  type RunResult,
  type RunSettled,
  type BuyResult,
  type EggRedeemResult,
  type FeedbackDraft,
  type FeedbackLadderState,
  type FurnitureGiftResult,
  type GatherResult,
  type GiftResult,
  type GrantResult,
  type HandInResult,
  type InteractableKind,
  type Inventory,
  type MyNest,
  type NestEditResult,
  type NestLook,
  type NestVisit,
  type OwlAccount,
  type ReferralOffer,
  type ReferralView,
  type TravelState,
  type OwlPicture,
  type QuestBoard,
  type QuestEvent,
  type QuestUpdate,
  type PlayEvent,
  type PlayResult,
  type ShopView,
  type Source,
  type StreetDoor,
  type TaskView,
  type Vec2,
  type Wear,
  payTagPrize,
  type TagPrizeResult,
  type TagTier,
} from '@owl-park/shared';
import { AccountBook, type CarriedEmail, type GoogleFor, type GoogleLink, type LinkKind, type Protected, type Restored } from './accountBook';
import { ReferralBook, type Credited, type InviteResult } from './referralBook';
import { TravelBook } from './travelBook';
import { EggCodeBook } from './eggCodeBook';
import { GiftAddressBook, type AddressFull, type GiftKind } from './giftAddresses';
import { CollectLog, cleanVisit, collectibleType, furnitureId, logConfig, logRoom, type CollectibleType, type PlayEventData, type PurchaseData, type Visit } from './collectLog';
import { FeedbackBox, thankForNote, type FeedbackAdd, type FeedbackRow, type FeedbackStatus } from './feedbackBox';
import { type CopyOut, type ExportTarget, type RestoreResult, bucketOf, copyIn, copyOut } from './parkExport';
import { ParkStats, type Sighting, type StatsLook } from './parkStats';
import { randomDeviceId } from './pass';
import { ROOMS, roomDef } from './rooms';
import { COURSES } from '@owl-park/shared/rooms';
import { SqlClimbStore } from './sqlClimbStore';
import { SqlCourseStore } from './sqlCourseStore';
import { SqlNestStore } from './sqlNestStore';
import { SqlPuzzleStore } from './sqlPuzzleStore';
import { SqlScoreStore } from './sqlScoreStore';
import { SqlCollectionStore, type QuestRowState } from './sqlStore';
import { questProgressEvents } from './questLog';
import type { Env } from './env';

/** A uniform [0, 1) from the platform's cryptographic source. */
function secureRandom(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! / 4294967296;
}

/** 128 random bits as hex: a puzzle run's seed or id (OP-255). */
function secureToken(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Random bytes from the platform's cryptographic source. */
const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

const SPOTS = Object.fromEntries(Object.values(ROOMS).map((r) => [r.id, r.spots ?? []]));

export interface EventResult {
  updates: QuestUpdate[];
  /** Present when something moved, so the room can push it to the visitor. */
  board?: QuestBoard;
}

export type { PuzzleRequest, PuzzleResult } from '@owl-park/shared';

export interface FlopResult extends EventResult {
  feathers: number;
  total: number;
}

export class Collections extends DurableObject<Env> {
  private readonly book: CollectionBook;
  private readonly quests: QuestBook;
  private readonly puzzles: PuzzleBook;
  private readonly nests: NestBook;
  private readonly arcade: ArcadeBook;
  private readonly climb: ClimbBook;
  private readonly course: CourseBook;
  /** The course book's store, read for a run's start time on the log's play events (OP-304). */
  private readonly courseStore: SqlCourseStore;
  private readonly feedbackBox: FeedbackBox;
  private readonly accounts: AccountBook;
  /** Bring a friend (OP-056): who brought whom, and the free Day Tickets waiting. */
  private readonly referrals: ReferralBook;
  private readonly travel: TravelBook;
  private readonly eggCodes: EggCodeBook;
  private readonly giftAddresses: GiftAddressBook;
  private readonly log: CollectLog;
  private readonly stats: ParkStats;
  /** The visit the call in progress came in, as its caller said (`during`), for the log's rows. */
  private visit: Visit | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    this.log = new CollectLog(sql, logConfig(env), { fetch: (url, init) => fetch(url, init), now: () => Date.now(), wake: (at) => this.wake(at) });
    this.stats = new ParkStats(sql, this.log);
    const store = new SqlCollectionStore(
      sql,
      (cid, variant, source, at) => this.acquired(cid, variant, collectibleType(variant, source), at),
      (before, after) => this.questChanged(before, after),
    );
    this.book = new CollectionBook(store);
    this.quests = new QuestBook(store, this.book, SPOTS);
    this.puzzles = new PuzzleBook(new SqlPuzzleStore(sql), SPOTS, { newSeed: secureToken, newId: secureToken });
    const nestStore = new SqlNestStore(sql, (cid, item, source, at) => this.acquired(cid, furnitureId(item), collectibleType(item, source), at));
    this.nests = new NestBook(nestStore, this.book, { newId: () => secureNestId(randomBytes), random: secureRandom });
    this.arcade = new ArcadeBook(new SqlScoreStore(sql), this.book);
    this.climb = new ClimbBook(new SqlClimbStore(sql), this.book, () => crypto.getRandomValues(new Uint32Array(1))[0]!);
    this.courseStore = new SqlCourseStore(sql);
    this.course = new CourseBook(this.courseStore, this.book, COURSES, roomDef);
    this.feedbackBox = new FeedbackBox(sql);
    this.accounts = new AccountBook(sql, randomBytes);
    this.referrals = new ReferralBook(sql, secureToken);
    this.travel = new TravelBook(sql);
    this.eggCodes = new EggCodeBook(sql);
    this.giftAddresses = new GiftAddressBook(sql);
  }

  // ---------- the collection log (OP-107) ----------

  /** A collectible granted: into the log's outbox in this same step, and sent as soon as the step is done. */
  private acquired(cid: string, collectible: string, type: CollectibleType, at: number): void {
    if (!this.log.on) return;
    this.log.record({ cid, collectible, type, at, visit: this.visit });
    this.stats.gained(this.visit?.pass);
    this.ctx.waitUntil(this.log.flush());
  }

  /**
   * A quest row changed (OP-266): its steps' events into the log's outbox in this same step, with the
   * visit and room the owl is in (the call's own visit when it came with one, else its live stay), and
   * sent as soon as the step is done.
   */
  private questChanged(before: QuestRowState | null, after: QuestRowState | null): void {
    if (!this.log.on) return;
    const cid = (after ?? before)!.cid;
    const live = this.stats.liveOf(cid);
    const visit = cleanVisit(this.visit);
    const place = { pass: visit.pass ?? live?.pass ?? null, room: visit.room ?? live?.room ?? null };
    const events = questProgressEvents(before, after, Date.now(), place);
    if (!events.length) return;
    for (const e of events) this.log.questProgress(e);
    this.ctx.waitUntil(this.log.flush());
  }

  /**
   * A play event (OP-304): into the log's outbox with the visit the owl is in (the call's own visit
   * when it came with one, else its live stay) and sent as soon as the step is done.
   */
  private played(d: Omit<PlayEventData, 'pass' | 'room' | 'at'> & { room: string }): void {
    if (!this.log.on) return;
    const live = this.stats.liveOf(d.cid);
    const visit = cleanVisit(this.visit);
    const at = Date.now();
    if (this.log.playEvent({ ...d, at, pass: visit.pass ?? live?.pass ?? null, room: logRoom(d.room) })) this.ctx.waitUntil(this.log.flush());
  }

  /** A course run's start time, its id in the log (OP-304), when the owl has one in this course. */
  private runStart(cid: string, room: string): { course: string; run: number; practice: boolean } | null {
    const r = this.courseStore.run(cid);
    const course = roomDef(room)?.course?.id;
    return r && course !== undefined && r.course === course ? { course, run: r.startedAt, practice: r.practice === true } : null;
  }

  /** A thing used by a free guest (OP-191, OP-243), whose use never comes here otherwise: for the log only. */
  async practiceUsed(cid: string, what: InteractableKind, id: string, room: string): Promise<void> {
    this.played({ event: 'interact', cid, room, thing: `${what}:${id}`, practice: true });
  }

  /** An owl in a room, by the room object's word (a hello, a new look): its visit and its look, for the player stats (OP-111). */
  async seen(sighting: Sighting, look: StatsLook): Promise<void> {
    this.stats.seen(sighting, look, Date.now());
    this.afterStats();
  }

  /** The room objects' minute heartbeat, and a socket's close: these visits are still going. */
  async alive(sightings: Sighting[]): Promise<void> {
    this.stats.alive(sightings, Date.now());
    this.afterStats();
  }

  /** Visits that are over go to the log; the alarm wakes the object when the next could be over. */
  private closeVisits(): void {
    if (!this.log.on) return;
    const next = this.stats.close(Date.now());
    if (next !== null) this.wake(next);
  }

  private afterStats(): void {
    this.closeVisits();
    if (this.log.on && this.log.waiting() > 0) this.ctx.waitUntil(this.log.flush());
  }

  /** Run a call with the visit it came in (the Worker's or the room's word), for any row it grants. */
  private during<T>(visit: Visit | undefined, run: () => T): T {
    this.visit = visit ?? null;
    try {
      return run();
    } finally {
      this.visit = null;
    }
  }

  /** The log's next try, unless the alarm is set sooner. */
  private wake(at: number): void {
    this.ctx.waitUntil(this.ctx.storage.getAlarm().then((set) => (set === null || set > at ? this.ctx.storage.setAlarm(at) : undefined)));
  }

  /** The log's retries, and visits that have gone quiet: whatever is waiting goes. */
  override async alarm(): Promise<void> {
    this.closeVisits();
    await this.log.flush();
  }

  /** A ticket event, by the Worker's word (OP-192): into the log's outbox, and sent at once. */
  async purchase(d: PurchaseData): Promise<void> {
    if (!this.log.on) return;
    this.log.purchase(d);
    this.ctx.waitUntil(this.log.flush());
  }

  /** The owner's backfill (OP-107): every collectible held now, queued for the log once (a row it has already lands once). */
  async backfillLog(): Promise<{ on: boolean; queued: number; waiting: number }> {
    const queued = this.log.backfill();
    if (queued) this.ctx.waitUntil(this.log.flush());
    return { on: this.log.on, queued, waiting: this.log.waiting() };
  }

  /** Whether the log is set up, and how many rows wait to be sent. */
  async logState(): Promise<{ on: boolean; waiting: number }> {
    return { on: this.log.on, waiting: this.log.waiting() };
  }

  /** The health check's question (OP-068): the object is up and answering. */
  async ping(): Promise<true> {
    return true;
  }

  /** The weekly export (OP-185, parkExport.ts): this object's tables to its dated file in the park's bucket, and back into a fresh object. */
  async exportCopy(t: ExportTarget): Promise<CopyOut | null> {
    return copyOut(this.ctx.storage, bucketOf(this.env), t);
  }

  async restoreCopy(t: ExportTarget, force: boolean): Promise<RestoreResult> {
    return copyIn(this.ctx.storage, bucketOf(this.env), t, force);
  }

  // A call that may grant something (a new collector's starter pack and presents among them) takes
  // the visit it came in, for the log.

  async owned(cid: string, tzHint?: string, visit?: Visit): Promise<string[]> {
    return this.during(visit, () => this.book.owned(cid, tzHint, Date.now()));
  }

  /** The collection, with the furniture for the style sets (any capstone earned since is given first). */
  async inventory(cid: string, tzHint?: string, visit?: Visit): Promise<Inventory> {
    return this.during(visit, () => {
      const now = Date.now();
      return { ...this.book.inventory(cid, tzHint, now), furniture: this.nests.furniture(cid, now) };
    });
  }

  async setEquipped(cid: string, tzHint: string | undefined, wear: Wear | null): Promise<Wear | null> {
    return this.book.setEquipped(cid, tzHint, wear ?? undefined, Date.now()) ?? null;
  }

  async grant(cid: string, variant: string, source: Source): Promise<GrantResult> {
    return this.book.grant(cid, variant, source, Date.now());
  }

  async shop(cid: string): Promise<ShopView> {
    return this.book.shop(cid, Date.now());
  }

  async buy(cid: string, variant: string, visit?: Visit): Promise<BuyResult> {
    return this.during(visit, () => this.book.buy(cid, variant, Date.now()));
  }

  /**
   * An egg code (OP-260), already checked against the portfolio site's key by the Worker: its id taken
   * once for the whole park and the painted egg given, here in one step so two owls can't both take it.
   */
  async redeemEgg(cid: string, id: string, visit?: Visit): Promise<EggRedeemResult> {
    return this.during(visit, () => redeemEgg(this.book, this.eggCodes, cid, id, Date.now()));
  }

  /** The shop's gift, once a park day; with `addr` (the caller's address, keyed), at most GIFTS_PER_ADDRESS a day to owls on it. */
  async claimGift(cid: string, visit?: Visit, addr?: string): Promise<GiftResult | AddressFull> {
    return this.perAddress(
      addr,
      'shop',
      (now) => this.book.shop(cid, now).giftTaken,
      () => this.during(visit, () => this.book.claimGift(cid, Date.now())),
    );
  }

  /**
   * A daily gift, refused once its address has had its share today; only a gift given counts. An owl that
   * already took today's is told so as before (`taken`), however full its address.
   */
  private perAddress<T extends { ok: boolean }>(addr: string | undefined, kind: GiftKind, taken: (now: number) => boolean, claim: () => T): T | AddressFull {
    const now = Date.now();
    if (addr) {
      const full = this.giftAddresses.full(addr, kind, now);
      if (full && !taken(now)) return full;
    }
    const r = claim();
    if (addr && r.ok) this.giftAddresses.given(addr, kind, now);
    return r;
  }

  async board(cid: string): Promise<QuestBoard> {
    return this.quests.board(cid, Date.now());
  }

  async accept(cid: string, quest: string, here: string): Promise<AcceptResult> {
    // A puzzle whose every lock this owl already opened this period is ready at once (OP-255).
    return acceptPuzzleAware(this.quests, this.puzzles, cid, quest, Date.now(), here);
  }

  // ---------- puzzle quests (OP-255, puzzles.ts): where the owl stands is the room object's to give ----------

  /** A puzzle quest's run: start, join, leave, read a clue, take a key, work a lock, or just its state. */
  async puzzle(cid: string, req: PuzzleRequest): Promise<PuzzleResult> {
    return puzzleStep(this.quests, this.puzzles, cid, req, Date.now());
  }

  /** Which of these collectors are in a run of this puzzle quest, and how far it is (the room's join list). */
  async puzzleRuns(cids: readonly string[], quest: string): Promise<Record<string, { members: number; opened: number }>> {
    return puzzleRunsOf(this.puzzles, cids, quest, Date.now());
  }


  async abandon(cid: string, quest: string): Promise<AbandonResult> {
    return this.quests.abandon(cid, quest, Date.now());
  }

  /** Count a talk, visit, use or emote toward the collector's quests; `guest` (OP-428): toward a free guest's own quests only. */
  async questEvent(cid: string, ev: QuestEvent, here: string, guest = false): Promise<EventResult> {
    const now = Date.now();
    // A free guest's use is in the play log already (practiceUsed): its event only moves its own quests (OP-428).
    if (ev.kind === 'interact' && !guest) this.played({ event: 'interact', cid, room: here, thing: `${ev.what}:${ev.id}` });
    const updates = this.quests.event(cid, ev, now, here, guest);
    return updates.length ? { updates, board: this.quests.board(cid, now) } : { updates };
  }

  /** A flop into a leaf pile: maybe feathers (capped per day), and quest progress. */
  async flop(cid: string, ev: QuestEvent, here: string): Promise<FlopResult> {
    const now = Date.now();
    if (ev.kind === 'interact') this.played({ event: 'interact', cid, room: here, thing: `${ev.what}:${ev.id}` });
    const { added, feathers } = this.book.earnCapped(cid, 'leaves', leafFeathers(secureRandom), LEAF_FEATHERS_PER_DAY, now);
    const updates = this.quests.event(cid, ev, now, here);
    return { feathers: added, total: feathers, updates, ...(updates.length ? { board: this.quests.board(cid, now) } : {}) };
  }

  /**
   * Feathers from an activity (lanterns, the quiz, fishing, the copy game) under their shared daily
   * cap, and the event's progress on today's tasks (`feathers` may be 0: a lantern lit, a leaf pile).
   */
  async play(cid: string, feathers: number, ev: PlayEvent | null): Promise<PlayResult> {
    return this.book.play(cid, feathers, ev, Date.now());
  }

  /**
   * The sealed hollow (OP-310): a ticket holder's escape, settled once per escape by the room object (which
   * never asks this for a spectator): its feathers once a park day, the Hollow Moth the first time ever.
   */
  async escapePaid(cid: string, visit?: Visit): Promise<EscapePaid> {
    // The Hollow Moth goes to the collection log with the visit it came in, as every collectible granted does.
    return this.during(visit, () => payEscape(this.book, cid, Date.now()));
  }

  /**
   * A party game this collector finished (OP-314): its feathers by place, for the first few games of
   * the park day. The room server asks once per game and owl, and never for a spectator or a park owl.
   */
  async partyGame(cid: string, place: number): Promise<{ added: number; total: number; games: number }> {
    return this.book.partyGame(cid, place, Date.now());
  }

  /** What a finished game of feather tag earns this owl (OP-434): its tier's prize; `guest`, a free guest's (items only). */
  async tagPrize(cid: string, tier: TagTier, guest: boolean): Promise<TagPrizeResult> {
    return payTagPrize(this.book, this.nests, cid, tier, guest, Date.now(), secureRandom);
  }

  /** The collector's feather balance, and nothing more: a spectator's practice answers carry it (OP-191). */
  async feathers(cid: string): Promise<number> {
    return this.book.feathers(cid, Date.now());
  }

  /** Today's three tasks and this collector's progress. */
  async tasks(cid: string): Promise<TaskView> {
    return this.book.tasks(cid, Date.now());
  }

  // ---------- the arcade: no answer carries a collector id ----------

  /**
   * A run started at its cabinet (the room server checked the owl stands there). It is kept here by
   * the collector, not on the visitor's socket, so a page back from a dropped connection still has it (OP-137).
   * `practice`: a spectator's run (OP-191), which pays nothing and keeps nothing for the wall to its end.
   */
  async arcadeStart(cid: string, game: ArcadeGame, seed: number, practice = false): Promise<{ startedAt: number }> {
    return { startedAt: this.arcade.start(cid, game, seed, Date.now(), practice).startedAt };
  }

  /** A run's score so far, checked against its time: kept as the owl's best when it beats it, paying nothing (a practice run keeps nothing). */
  async arcadeRecord(cid: string, run: RunResult, seed: number, look: PortraitLook, practice = false): Promise<RunRecorded | RunRefused> {
    return this.arcade.record(cid, run, seed, look, Date.now(), practice);
  }

  /** A run's end, checked against its time: its pay under the activities' cap, the wall, the tasks (for a practice run, none of them). */
  async arcadeRun(cid: string, run: RunResult, seed: number, look: PortraitLook, practice = false): Promise<({ ok: true } & RunSettled) | RunRefused> {
    return this.arcade.finish(cid, run, seed, look, Date.now(), practice);
  }

  /** Today's score wall, and this collector's own bests (none for a page without a collection). */
  async arcadeWalls(cid: string | null): Promise<{ walls: GameWall[]; mine: OwnBests }> {
    const now = Date.now();
    return { walls: this.arcade.walls(now), mine: cid ? this.arcade.mine(cid, now) : {} };
  }

  // ---------- the stained-glass climb (designs/the-stained-glass-climb.md): no answer carries a collector id ----------

  /** Start a run at the live portal, or return the collector's open one wherever it stands (`practice`: a spectator's, OP-191). */
  async climbStart(cid: string, flags: ClimbFlags, practice = false): Promise<ClimbStart> {
    return this.climb.start(cid, flags, Date.now(), practice);
  }

  /**
   * A band reached: checked against its floor, paid under the activities' cap, recorded; the clouds' item
   * on the visit it came in. A practice band (OP-191) is checked and banked, and nothing more.
   */
  async climbBand(cid: string, seed: number, band: number, visit?: Visit, practice = false): Promise<AscentResult> {
    return this.during(visit, () => {
      // A refused band is logged by the room object, with the run's reference (OP-134).
      return this.climb.band(cid, seed, band, Date.now(), practice);
    });
  }

  // ---------- the parkour courses (OP-224, coursebook.ts): where the owl stands is the room object's to check first ----------

  /** The owl's course as it stands, in the course this room is an act of. */
  async courseState(cid: string, room: string): Promise<CourseAnswer> {
    return this.course.state(cid, room, Date.now());
  }

  /** A run starts by the trail gate's way in (`practice`: a spectator's, OP-191). */
  async courseStart(cid: string, room: string, practice = false): Promise<CourseAnswer> {
    const res = this.course.start(cid, room, Date.now(), practice);
    const run = res.ok ? this.runStart(cid, room) : null;
    if (run) this.played({ event: 'course_start', cid, room, ...run });
    return res;
  }

  /** A bench, a part or a lost feather reached. */
  async courseReach(cid: string, room: string, kind: PieceKind, id: string): Promise<ReachAnswer> {
    const res = this.course.reach(cid, room, kind, id, Date.now());
    // A bench or a part reached for the first time in this run: how far runs get (a lost feather is a collectible, logged as one).
    const run = res.ok && res.first && kind !== 'feather' ? this.runStart(cid, room) : null;
    if (run) this.played({ event: kind === 'bench' ? 'course_bench' : 'course_part', cid, room, thing: id, ...run });
    return res;
  }

  /** A shortcut opened from its far side, for good. */
  async courseOpen(cid: string, room: string, id: string): Promise<ReachAnswer> {
    return this.course.open(cid, room, id, Date.now());
  }

  /**
   * A fall: where the owl goes back to. `pos`: where it fell, for the log's fail spots (OP-304) and for
   * choosing between its bench and `entry`, the way the room saw it come in (OP-343).
   */
  async courseFall(cid: string, room: string, pos?: { x: number; y: number }, entry?: string): Promise<FallAnswer> {
    const res = this.course.fall(cid, room, Date.now(), { ...(entry !== undefined ? { entry } : {}), ...(pos ? { pos } : {}) });
    if (res.ok) {
      const run = this.runStart(cid, room);
      const course = roomDef(room)?.course?.id;
      if (course !== undefined) this.played({ event: 'course_fall', cid, room, course, ...(run ?? {}), ...(pos ? { x: pos.x, y: pos.y } : {}) });
    }
    return res;
  }

  /** The finish shrine: what it pays, on the visit it came in (its items go to the collection log). */
  async courseFinish(cid: string, room: string, visit?: Visit, practice = false): Promise<FinishAnswer> {
    return this.during(visit, () => {
      const run = this.runStart(cid, room);
      const res = this.course.finish(cid, room, Date.now(), practice);
      if (res.ok && run) this.played({ event: 'course_clear', cid, room, ...run, ms: res.paid.ms, practice: run.practice || practice });
      return res;
    });
  }

  /** The course board for one owl (for a Commons to show): cleared, best time and the rewards left, per course. */
  async courseBoard(cid: string): Promise<CourseBoardRow[]> {
    return this.course.board(cid, Date.now());
  }

  /** A run by the reference a visitor quotes, for the keepers. */
  async climbLookup(ref: string): Promise<ClimbLookup | null> {
    return this.climb.lookup(ref);
  }

  /** Pick up a quest item, the owl at `pos` over `ground` (the room's groundOf: an item up on a perch is picked up from it, OP-084). */
  async gather(cid: string, quest: string, n: number, room: string, pos: Vec2, ground = 0): Promise<GatherResult> {
    return this.quests.gather(cid, quest, n, room, pos, Date.now(), ground);
  }

  /** Hand a quest in to its giver; `guest` (OP-428): a free guest's, which pays the collectible only. */
  async handIn(cid: string, quest: string, npc: string, visit?: Visit, guest = false): Promise<HandInResult> {
    return this.during(visit, () => this.quests.handIn(cid, quest, npc, Date.now(), secureRandom, guest));
  }

  // ---------- nests: none of these answers carries a collector id ----------

  /** The collector's own nest (made on first sight), keeping its colours for the flag on its street door. */
  async myNest(cid: string, look: NestLook | null, visit?: Visit): Promise<MyNest> {
    return this.during(visit, () => this.nests.mine(cid, look, Date.now()));
  }

  /** A nest by its id as this visitor finds it (null: no such nest): whether it is the visitor's own is decided here. */
  async nestById(nestId: string, visitorCid?: string): Promise<NestVisit | null> {
    return this.nests.visit(nestId, visitorCid ?? null, Date.now());
  }

  /** The owner puts a piece in a spot of its nest, or with `item` null takes the spot's piece away. */
  async setNestSpot(cid: string, spot: string, item: string | null): Promise<NestEditResult> {
    return this.nests.setSpot(cid, spot, item, Date.now());
  }

  /** The owner opens its nest to visitors or closes it. */
  async setNestOpen(cid: string, open: boolean): Promise<NestEditResult> {
    return this.nests.setOpen(cid, open === true, Date.now());
  }

  /** Up to `n` other owls' open nests for the street's doors. */
  async streetNests(cid: string, n: number): Promise<StreetDoor[]> {
    return this.nests.street(cid, n);
  }

  /** Today's furniture gift, once a park day. */
  async claimFurnitureGift(cid: string, visit?: Visit, addr?: string): Promise<FurnitureGiftResult | AddressFull> {
    return this.perAddress(
      addr,
      'nest',
      (now) => this.nests.mine(cid, null, now).gift.taken,
      () => this.during(visit, () => this.nests.claimGift(cid, Date.now())),
    );
  }

  // ---------- feedback ----------

  /**
   * A visitor's feedback, kept for the park's keepers (feedbackBox.ts) and, when the log is on, copied
   * to the owner's analytics project for the morning feedback run (OP-166): into the log's outbox in
   * this same step, and sent once the step is done, so the note never waits on the log.
   */
  /**
   * A visitor's note for the keepers. With `earns` (the owl is past the turnstiles), a note that counts
   * climbs the owl's thanks ladder (OP-272): the grey mouse first, then feathers.
   */
  async addFeedback(cid: string, draft: FeedbackDraft, ua: string | null, visit?: Visit, earns = false): Promise<FeedbackAdd> {
    const at = Date.now();
    const r = this.feedbackBox.add(cid, draft, ua, at);
    if (r.ok && this.log.on) {
      this.log.feedback({ cid, id: r.id, kind: draft.kind, text: draft.text, at, visit: { ...visit, room: draft.room } });
      this.ctx.waitUntil(this.log.flush());
    }
    if (!r.ok || !earns) return r;
    const reward = this.during(visit, () => thankForNote(this.book, this.feedbackBox, cid, r.id, draft.text, at));
    return reward ? { ...r, reward } : r;
  }

  /** The thanks ladder as the page sees it (OP-272). */
  async feedbackRewards(cid: string): Promise<FeedbackLadderState> {
    return this.feedbackBox.ladder(cid);
  }

  /** The owl closed the page's card about the grey mouse (OP-272). */
  async closeFeedbackCard(cid: string): Promise<FeedbackLadderState> {
    this.feedbackBox.closeCard(cid, Date.now());
    return this.feedbackBox.ladder(cid);
  }

  async feedback(status: FeedbackStatus | 'all', limit: number): Promise<FeedbackRow[]> {
    return this.feedbackBox.list(status, limit);
  }

  async setFeedbackStatus(id: number, status: FeedbackStatus): Promise<boolean> {
    return this.feedbackBox.setStatus(id, status);
  }

  // ---------- travel from the map (OP-130; the rules are travelBook.ts and the shared travel.ts) ----------

  /** A room object's word that an owl joined a room at a spawn. */
  async travelEntered(cid: string, room: string, spawn: string | null): Promise<'crossed' | 'cleared' | null> {
    return this.travel.entered(cid, room, spawn ?? undefined, Date.now());
  }

  /** Whether an owl travelling into the park has walked through the front gate since it was last outside. */
  async travelThroughGate(cid: string): Promise<boolean> {
    return this.travel.throughGate(cid);
  }

  /** What an owl's page is told for its map: the places it has walked into, and whether it is through the gate. */
  async travelState(cid: string): Promise<TravelState> {
    return this.travel.state(cid);
  }

  // ---------- accounts (OP-139; the Worker calls these only with ACCOUNTS on; the rules are accountBook.ts) ----------

  async accountStand(cid: string, dev: string | null): Promise<{ dev: string; account: OwlAccount } | 'moved'> {
    return this.accounts.standing(cid, dev, randomDeviceId, Date.now());
  }

  async accountHolds(cid: string, dev: string | null): Promise<boolean> {
    return this.accounts.holds(cid, dev);
  }

  async accountLook(cid: string, look: PortraitLook): Promise<void> {
    this.accounts.setLook(cid, look, Date.now());
  }

  async accountOrderLink(cid: string, orderHash: string, nonce: string): Promise<number | null> {
    return this.accounts.orderLink(cid, orderHash, nonce, Date.now());
  }

  async accountProtectLink(cid: string, emailHash: string, emailSeal: string, ipHash: string, nonce: string): Promise<number | null> {
    return this.accounts.protectLink(cid, emailHash, emailSeal, ipHash, nonce, Date.now());
  }

  async accountRestoreLink(emailHash: string, emailSeal: string, ipHash: string, nonce: string): Promise<{ exp: number; kind: LinkKind } | null> {
    return this.accounts.restoreLink(emailHash, emailSeal, ipHash, nonce, Date.now());
  }

  async accountConfirm(nonce: string, opener: string | null, carried: CarriedEmail | null = null): Promise<Protected | 'gone' | 'no-owl'> {
    return this.accounts.confirm(nonce, opener, Date.now(), carried);
  }

  async accountOwls(nonce: string): Promise<OwlPicture[] | null> {
    return this.accounts.pictures(nonce, Date.now());
  }

  async accountBind(nonce: string, code: string, here: { cid: string; dev: string | null } | null): Promise<Restored | 'gone' | 'no-owl'> {
    return this.accounts.restore(nonce, code, here, randomDeviceId, Date.now());
  }

  // Sign in with Google (OP-313; the Worker calls these only with GOOGLE_SIGNIN on and Google's client set).

  async accountGoogleStart(nonce: string, kind: GoogleFor, cid: string | null, ipHash: string): Promise<number | null> {
    return this.accounts.googleStart(nonce, kind, cid, ipHash, Date.now());
  }

  async accountGoogleBack(nonce: string): Promise<{ kind: GoogleFor; cid: string | null } | null> {
    return this.accounts.googleBack(nonce, Date.now());
  }

  async accountGoogleLink(kind: GoogleFor, cid: string | null, emailHash: string, emailSeal: string, nonce: string): Promise<GoogleLink> {
    return this.accounts.googleLink(kind, cid, emailHash, emailSeal, nonce, Date.now());
  }

  // ---------- bring a friend (OP-056; the Worker calls these only with REFERRALS not off; the rules are referralBook.ts) ----------

  /** What the owl's Menu shows; `hadTicket` is the ticket book's word. */
  async referralView(cid: string, hadTicket: boolean): Promise<ReferralView> {
    const now = Date.now();
    return this.referrals.view(cid, this.accounts.account(cid, now).friendCode, hadTicket, now);
  }

  /** A friend typed an owl's code (`code`, checked as a friend code by the Worker). */
  async referralInvite(cid: string, code: string, hadTicket: boolean, ipHash: string): Promise<InviteResult> {
    const now = Date.now();
    const me = this.accounts.account(cid, now);
    return this.referrals.invite({ cid, device: me.device, emailHash: this.accounts.emailHashOf(cid) }, this.accounts.byCode(code), hadTicket, ipHash, now);
  }

  /** A store checkout opened for one of the owl's free Day Tickets, by its token's hash: the offer, or null for none. */
  async referralCheckout(cid: string, tokenHash: string): Promise<ReferralOffer | null> {
    return this.referrals.checkout(cid, tokenHash, Date.now());
  }

  /** A paid order with the free Day Ticket's code: whether its checkout spends an offer still waiting (a friend's only with an email, `emailHash`, that never had one). */
  async referralSpend(tokenHash: string, order: string, emailHash: string | null): Promise<boolean> {
    return this.referrals.spend(tokenHash, order, emailHash, Date.now());
  }

  /** The owl that brought this friend and waits to be thanked, or null. */
  async referralPending(friend: string): Promise<string | null> {
    return this.referrals.pending(friend);
  }

  /** The friend's first time through the gate: thank the owl that brought them (`member`: it holds an annual pass). */
  async referralCredit(friend: string, member: boolean): Promise<Credited | null> {
    const now = Date.now();
    const referrer = this.referrals.pending(friend);
    if (!referrer) return null;
    const a = this.accounts.emailHashOf(referrer);
    const sameEmail = a !== null && a === this.accounts.emailHashOf(friend);
    return this.referrals.credit(friend, member, sameEmail, (cid, n) => this.book.addFeathers(cid, n, now), now);
  }
}
