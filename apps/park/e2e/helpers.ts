import { expect, type Locator, type Page } from '@playwright/test';

export interface ParkState {
  room: string;
  /** Whether the first snow falls in this room (OP-074, behind ?snow=1). */
  snow: boolean;
  snowballs: { thrown: number; landed: number; hits: string[] };
  /** Feather tag across the Great Hollow (OP-434): the game as the page has it; null elsewhere. */
  tag: {
    atStation: boolean;
    phase: 'waiting' | 'call' | 'countdown' | 'live' | 'over';
    self: string;
    heard: string[];
    players: string[];
    holder: string | null;
    round: number;
    left: string | null;
    score: number;
    line: string;
    button: string;
    buttonFaded: boolean;
    passesAsked: number;
    refused: string[];
    server: boolean;
    /** Where Pip stands while standing in for a missing player (OP-426). */
    standIn: { x: number; y: number } | null;
    /** What the last finished game earned this owl, as the room said. */
    prize: { tier: 'low' | 'middle' | 'high'; score: number; total: number } | null;
  } | null;
  /** Pinecone bowling in the Great Hollow (OP-403): this page's game; null elsewhere. */
  bowl: {
    phase: 'idle' | 'aiming' | 'rolling' | 'settling';
    atSpot: boolean;
    rolls: number[];
    score: number;
    standing: number[];
    line: string;
    games: number;
  } | null;
  /** Calm motion (OP-375): whether it is on, and how long this room faded in and (once left) out, in ms. */
  motion: { calm: boolean; fadeInMs: number; fadeOutMs: number | null };
  /** The owl walks this room as a spectator, as its welcome said (OP-191). */
  spectator: boolean;
  /** The dash (OP-224): held in a parkour course only, spent until the owl lands, and the dashes made in this room. */
  dash: { holds: boolean; spent: boolean; dashes: number };
  wind: { currents: number; rides: number };
  /** In a parkour course: the course as the room has it for this owl, and the falls and finishes this page had answered. */
  course: { course: string; act: number; run: { ms: number; parts: string[]; bench: string | null; practice?: true } | null; feathers: string[]; shortcuts: string[]; cleared: boolean; bestMs: number | null; falls: number; finishes: number; pieces: Array<{ id: string; left: number; top: number; right: number; bottom: number }> } | null;
  pos: { x: number; y: number };
  /** The depth the visitor's own owl is drawn at among the room's art and owls (OP-497). */
  depth: number;
  walking: boolean;
  look: { body: string; belly: string; accent: string; species?: string; wear?: { head?: string; face?: string; neck?: string; pet?: string; fx?: string } };
  peers: Array<{
    id: string;
    pos: { x: number; y: number };
    walking: boolean;
    look: { body: string; belly: string; accent: string; species?: string; wear?: { head?: string; face?: string; neck?: string; pet?: string; fx?: string } };
    emote: string | null;
    /** How high this owl is drawn above the floor (OP-084), in room pixels. */
    height: number;
    /** On the ground (0), in the air (1) or gliding (2), as drawn. */
    air: 0 | 1 | 2;
    /** Its take-offs as this page stepped them from the states it was told, as `flown` is for this visitor's own owl. */
    flown: { n: number; peak: number; glided: boolean; ms: number };
    /** Asleep where it stands, its visitor idle a while (OP-126). */
    asleep: boolean;
    /** Its wings open, and the body layer drawn (its flight copy while they are, OP-136), as for this visitor's own owl. */
    wings: boolean;
    owlWorn: string;
    /** Its head frame as drawn (OP-289): 'front' at rest, then '3q', 'side' and 'back' as it looks around. */
    head: string;
    /** The pace of the walk it is on as this page draws it (room px a second; 0 standing): a walk's, a dash's or a glide lane's (OP-287). */
    pace: number;
  }>;
  /** This visitor's owl's head frame as drawn (OP-289), and whether its body (the pose emotes move) is at rest. */
  head: { frame: string; bodyAtRest: boolean };
  /** How high this visitor's owl is drawn above the floor (OP-084), in room pixels; `pos` stays on the floor. */
  height: number;
  /** Its flight as it steps: height and speed up (room px, px/s), on the ground (0), in the air (1), gliding (2) or held up by an updraft or a wind current (3), and flaps left. */
  air: { z: number; vz: number; s: 0 | 1 | 2 | 3; f: 0 | 1 | 2 };
  /** Its take-offs as the flight steps them: how many on this page, and the last one's top (room px), whether it glided and how long it was up (ms, once down). */
  flown: { n: number; peak: number; glided: boolean; lifted: boolean; ms: number };
  /** This visitor's owl is asleep: nothing done on the page for a while (OP-126). */
  asleep: boolean;
  /** The phrases in bubbles over the owls: whose (this visitor's own id included), and which. */
  bubbles: Array<{ id: string; n: number }>;
  connected: boolean;
  /** The room's paintings drawn at 1x still, their sharp copies on the way (OP-129). */
  soft: string[];
  /** The room's art drawn as size boxes (`?sizes=1`). */
  sizeBoxes: string[];
  sizeLabels: string[];
  doorSigns: string[];
  /** Seen from above, the words on the one doorway sign showing now (OP-309). */
  signShown: string | null;
  /** The doorways whose signs show now: the one in focus, and those named to an owl that has not played yet (OP-370). */
  signsShowing: string[];
  /** Of those, the ones whose signs stand whole on screen. */
  signsOnScreen: string[];
  /** The doorways named to an owl that has not played yet (OP-370, firstWays.ts). */
  firstWays: string[];
  /** Where that sign's words stand (room px), if one shows. */
  signBox: { left: number; right: number; top: number; bottom: number } | null;
  /** The signs by doorways at the room's ends, where they stand (room px) and how shown (OP-505). */
  edgeSigns: Array<{ words: string; left: number; right: number; alpha: number }>;
  /** The words of the course's tip showing now (OP-344), if any. */
  tipShown: string | null;
  /** The showing tip's words as drawn, and the visitor's own owl as drawn (room px, OP-512). */
  tipBox: { left: number; right: number; top: number; bottom: number } | null;
  owlBox: { left: number; right: number; top: number; bottom: number } | null;
  /** Whether this device's owl has glided off one of the Great Hollow's roots (OP-347). */
  firstFlight: boolean;
  /** Whether this device's owl has ridden this room's rising air (OP-363); null in a room that marks no such ride. */
  firstRise: boolean | null;
  /** The movers (OP-287): null on a page without the `movers` flag. */
  movers: {
    pieces: Array<{ key: string; x: number; y: number; w: number; h: number; art: boolean }>;
    diving: string | null;
    /** The last dive a downdraft took the owl on, as its flight stepped it: which, from how high (room px), and how long the fall was (ms). */
    dove: { id: string; z: number; ms: number } | null;
    /** The lanes ridden on this page, and the walks the lanes have started on it: one a ride, and one more each time a push turns it round. */
    laneRides: number;
    carries: number;
    laneTo: { x: number; y: number } | null;
    /** The last ride as the owl's flight stepped it: which lane, how far it took the owl from where it caught it (room px), in how long (ms), and whether at the lane's pace. */
    rode: { id: string; px: number; ms: number; fast: boolean } | null;
    /** The share of the way to the owl the camera's follow goes each frame, and the pace of the walk the owl is on (room px a second; 0 standing). */
    ease: number;
    pace: number;
    cameBy: 'dive' | 'tunnel' | null;
  } | null;
  /** The words of the prompt over the visitor's own owl (OP-344), if any. */
  promptShown: string | null;
  /** Where that prompt lies (room px), if it shows (OP-496). */
  promptBox: { left: number; top: number; right: number; bottom: number } | null;
  /** The tall art gone see-through because the visitor's own owl is behind it (OP-346), by its art's key. */
  seeThrough: string[];
  /** The guardian at the heart of the Great Hollow (OP-359): null in any other room. */
  guardian: {
    at: { x: number; y: number };
    scale: number;
    parts: boolean;
    attending: string | null;
    lids: 'open' | 'half' | 'closed';
    dozing: boolean;
    hoots: number;
    beat: number;
    head: { roll: number; dx: number; dy: number };
    alpha: number;
    boxes: Array<{ x: number; y: number; w: number; h: number }>;
    /** The depth it is drawn at: its foot, or just behind the visitor's own owl beside it (OP-497). */
    depth: number;
  } | null;
  /** The vote desk in the Great Hollow (OP-288): null in any other room. */
  desk: { at: { x: number; y: number }; month: string | null; shares: Record<string, number> | null; lines: string[]; faded: boolean } | null;
  /** The sounds played for the visitor's own owl on this page, the newest last (OP-350). */
  sounds: string[];
  /** The side camera (OP-351): its lead (room px, to the right is positive), the height it holds and where it looks; null in a room seen from above. */
  sideCam: { lead: number; level: number; x: number; y: number } | null;
  egg: { at: { x: number; y: number } | null; said: string | null };
  pet: { x: number; y: number } | null;
  petSize: { w: number; h: number; owlW: number } | null;
  trail: { feathers: Array<{ x: number; y: number }>; glints: string[]; on: boolean } | null;
  lead: { place: string; room: string; next: string | null } | null;
  floorShown: boolean;
  /** How many pieces shaping the room's edges seen from above were drawn (edges.ts). */
  edges: number;
  /** The art tiles that scroll at rates of their own (the tree's sky and overlay, OP-156). */
  layers: Array<{ key: string; rate: number; x: number; y: number; w: number; h: number; fade: { left: number; right: number } }>;
  /** In a room of the tree (OP-173): how many fronts, shades, ledge edges and doorway marks it drew. */
  /** In a room of the tree (OP-173): what it drew to read at a glance, and whether the own owl is drawn behind the raised fronts (a stair's banister) now. */
  tree: { fronts: number; raised: number; shades: number; lips: number; marks: number; barriers: number; landings: number; behind: boolean } | null;
  /** How big the own owl is drawn against today's park (the tree's owls: 1.25). */
  owlScale: number;
  /** Where the camera's view is, in room pixels (OP-156). */
  view: { x: number; y: number; w: number; h: number };
  doors: Array<{ id: string; x: number; y: number; to: string | undefined }>;
  /** Where the owl's eyes are, left (-) or right (+) of its feet. */
  eyes: number;
  owlArt: string;
  /** The body layer drawn right now: `owlArt`, or with the wings out its flight copy (`owl-flight-body`), the folded wings taken away (OP-136). */
  owlWorn: string;
  /** Whether the owl's wings are open (OP-084). */
  wings: boolean;
  /** NPC owls, the quest marker each shows, and whether its '!' says the visitor can talk to it now (OP-114). */
  npcs: Array<{ id: string; x: number; y: number; mark: string | null; approach: boolean }>;
  objects: Array<{ id: string; kind: string; x: number; y: number; top: number; here: boolean }>;
  /** The room's thermals (thermal.ts): where its warm air rises, in the light drawn there. */
  thermals: Array<{ id: string; x: number; y: number; r: number; top: number }>;
  items: Array<{ quest: string; n: number; kind: string; x: number; y: number; top: number }>;
  actions: string[];
  /** Seen from the side (the tree, OP-212): the doorway the owl stands in that up would take it through, its up arrow shown. */
  doorway: string | null;
  talkingTo: string | null;
  play: {
    lanterns: string[];
    glowing: boolean;
    line: 'idle' | 'out' | 'bite' | 'gone';
    copy: { tune: string[]; got: number; level: number; listening: boolean } | null;
    quiz: { n: number; right: 'a' | 'b' | 'c'; revealAt: number } | null;
  } | null;
  /** In the arcade: the score wall as the page shows it. */
  wall: { walls: Array<{ game: string; top: Array<{ score: number; look: { body: string; belly: string; accent: string; species?: string } }> }>; mine: Record<string, number>; shown: string[] } | null;
  street: Array<{ kind: 'own'; nestId: string | null } | { kind: 'nest'; nestId: string; look: { body: string; belly: string; accent: string } | null } | { kind: 'empty' }> | null;
  nest: { id: string; mine: boolean; open: boolean; layout: Record<string, string>; drawn: Record<string, string>; owned: string[]; gift: { taken: boolean } | null; decorating: boolean; spot: string } | null;
  /** In a nest, its mirror: where it stands, and while Your owl is open at it, the stage the room's camera draws in (CSS pixels). */
  mirror: { x: number; y: number; stage: { x: number; y: number; w: number; h: number } | null } | null;
  /** The map's places walked into, and whether the owl is through the front gate, as the page has them (OP-130). */
  travel: { places: string[]; gate: boolean };
  /** The ledge painter, when it is up (OP-156, `?paint=1` with a keeper's token): game/ledgePainter.ts's PaintDebug. */
  paint: {
    tool: string;
    state: 'loading' | 'saved' | 'unsaved' | 'saving' | 'error';
    status: string;
    readout: string;
    own: string[];
    ownFronts: string[];
    ownSpots: string[];
    drawn: { ledges: string[]; walls: string[]; hazards: string[]; fronts: string[]; spots: string[] };
    labels: number;
    pins: number;
    names: string[];
    naming: string | null;
    selected: ({ kind: string; id: string } & Record<string, unknown>) | null;
    suggestions: Array<{ x0: number; x1: number; top: number }>;
    pending: number;
    trying: boolean;
    unsaved: boolean;
    draft: {
      ledges: Array<{ id: string; x0: number; x1: number; top: number }>;
      walls: Array<{ id: string; x: number; y0: number; y1: number }>;
      hazards: Array<{ id: string; x0: number; x1: number; top: number }>;
      fronts: Array<{ id: string; points: Array<{ x: number; y: number }> }>;
      spots: Array<{ id: string; x: number; y: number }>;
    };
  } | null;
}

/** The Menu opened on its map (OP-130) and one place's card on it, open. */
export async function mapCard(page: Page, place: string): Promise<Locator> {
  const menu = page.getByRole('dialog', { name: 'Menu' });
  if (!(await menu.isVisible())) await page.locator('[data-menu-btn]').click();
  await menu.locator('[data-tab="map"]').click();
  await menu.locator(`button.pin[data-place="${place}"]`).click();
  const card = menu.locator(`[data-travel-card="${place}"]`);
  await expect(card).toBeVisible();
  return card;
}

/**
 * Travel from the map (OP-130): the place's card, its travel button pressed with a key, and Go on the
 * question it asks (OP-385: a press and a confirm, by key or tap alike, in place of the hold).
 */
export async function travelTo(page: Page, place: string): Promise<void> {
  await confirmTravel(await mapCard(page, place));
}

/** A card's travel button pressed with Enter, then Go, which takes the focus, pressed with Enter too (OP-385). */
export async function confirmTravel(card: Locator): Promise<void> {
  const button = card.locator('[data-travel]');
  const to = await button.getAttribute('data-travel');
  await button.press('Enter');
  const go = card.locator(`[data-travel-go="${to}"]`);
  await expect(go).toBeFocused();
  await go.press('Enter');
}

/**
 * Feedback is offered until the full opening, midnight in New York at the start of December 1 (OP-449,
 * the owner's "Feedback button off Dec 1"): the tests of the Feedback form run until then, and
 * feedback.spec.ts holds the clock either side of it to check it goes.
 */
export const FEEDBACK_OFF_AT = Date.parse('2026-12-01T00:00:00-05:00');
export const feedbackOffered = (): boolean => Date.now() < FEEDBACK_OFF_AT;

/** Walk the local owl into the middle of a doorway by id (from the live room definition). */
/** The admin key the local room server runs with in these tests (playwright.config.ts): a test value, not a secret. */
export const E2E_ADMIN_KEY = 'e2e-only-admin-key-not-a-secret';

/**
 * The stand-in store the local room server reaches in these tests (e2e/standInStore.mjs), and the
 * store settings it runs with (playwright.config.ts): test values, not secrets.
 */
/** Accounts in the browser tests (OP-139): the key emails are kept under there, and who the mail is from. */
export const E2E_ACCOUNTS = {
  secret: 'e2e-only-account-secret-not-a-secret',
  from: 'owls@e2e.test',
  /** Sign in with Google's OAuth client in these tests (OP-313): Google is the stand-in store's machine. */
  googleClientId: 'owl-park-e2e.apps.googleusercontent.com',
  googleClientSecret: 'e2e-only-google-secret-not-a-secret',
};

export const E2E_STORE = {
  port: 8790,
  origin: 'http://localhost:8790',
  shop: 'owl-e2e.myshopify.com',
  token: 'e2e-only-store-token-not-a-secret',
  webhookKey: 'e2e-only-webhook-key-not-a-secret',
  passCode: 'E2E-OPENING-NIGHT',
  /** The store code that takes the whole Day Ticket off for a friend (REFERRAL_CODE). */
  referralCode: 'E2E-FRIEND-FREE',
  /** The store's ticket page the room server's client is built with (where checkout goes when the park cannot make an owl's cart link, OP-180). */
  ticketsUrl: 'https://owl-e2e.myshopify.com/collections/tickets',
  /** The store's page the gift shop's door opens, in the room server's client. */
  shopUrl: 'https://owl-e2e.myshopify.com/collections/gifts',
} as const;

/** The card before the store (OP-153): every way from the park to the store shows it first. */
export const STORE_CARD = '[data-store-card]';
export const STORE_LINE = 'This opens the store in a new tab';

/** The card before the store is up, its line shown and the focus on it (not on Continue). */
export async function expectStoreCard(page: Page): Promise<void> {
  const card = page.locator(STORE_CARD);
  await expect(card).toBeVisible();
  await expect(card).toContainText(STORE_LINE);
  // A Day Ticket's card names Continue for the Day Ticket, with the Annual Pass beside it (OP-198).
  await expect(card.locator('[data-store="continue"]')).toHaveText(/^(Continue|Day Ticket)$/);
  await expect(card.locator('[data-store="not-now"]')).toHaveText('Not now');
}

/** Continue on the card before the store (OP-153). */
export async function storeContinue(page: Page): Promise<void> {
  await expectStoreCard(page);
  await page.locator(`${STORE_CARD} [data-store="continue"]`).click();
  await expect(page.locator(STORE_CARD)).toBeHidden();
}

/** The turnstiles' question (OP-198): buy a Day Ticket or enter as a guest. */
export const GATE_ASK = '[data-gate-ask=""]';
/** What the question says above its buttons. */
export const GATE_ASK_LINE = 'No ticket yet? A Day Ticket adds feathers, quests and the shops.';

/** The turnstiles ask an owl without a ticket (OP-198); Enter as a guest walks it on in as a spectator. */
export async function enterAsGuest(page: Page): Promise<void> {
  const ask = page.locator(GATE_ASK);
  await expect(ask).toBeVisible({ timeout: 15_000 });
  await expect(ask).toContainText(GATE_ASK_LINE);
  await expect(ask.locator('[data-gate-ask="buy"]')).toHaveText('Buy a Day Ticket');
  await ask.locator('[data-gate-ask="guest"]').click();
  await expect(ask).toBeHidden();
}

/**
 * How long a test gives the owl to come through the lobby's turnstiles into the hub. The turnstiles' pause
 * (1.4 s with a ticket card up, then the room's fade) runs on the game's clock, and Phaser counts each of a
 * page's first 120 frames, and any very slow frame, as at most a sixtieth or a fifth of a second. A CI
 * runner drawing a live park with software WebGL makes a few frames a second, so that pause can take more
 * than twenty seconds of real time there; on a player's device it is the 1.4 s it says.
 */
export const THROUGH_GATE_MS = 45_000;

export async function walkToDoor(page: Page, doorId: string): Promise<void> {
  const s = await state(page);
  const door = s.doors.find((d) => d.id === doorId);
  if (!door) throw new Error(`no door ${doorId} in ${s.room}`);
  await page.evaluate(({ x, y }) => window.owlPark.walkTo(x, y), { x: door.x, y: door.y });
}

/**
 * Open the park (zero-backend local transport unless overridden) and wait for the room to be live.
 * Visits start in the lobby; these tests start in the hub unless they name a room.
 */
export async function openPark(page: Page, params: Record<string, string> = {}): Promise<void> {
  // The tree's painted rooms (`kit: '0'`) unless a test asks for the art kit's, which visitors see:
  // the painted rooms' layers, fronts and shades are what most tests hold, and the kit rooms have kitRooms.spec.ts.
  // Likewise the Party Grove's earlier paintings (`art: 'old'`); its layered look, which visitors see, has its own test in park.spec.ts.
  const q = new URLSearchParams({ transport: 'local', room: 'hub', kit: '0', art: 'old', ...params });
  await page.goto(`/?${q.toString()}`);
  await page.waitForFunction(() => window.owlPark?.state()?.connected === true, null, { timeout: 20_000 });
  if (q.get('transport') === 'edge') {
    // Connected means the socket exists; wait for the server's welcome (status dot goes online).
    await page.waitForFunction(() => document.querySelector('[data-dot]')?.getAttribute('data-status') === 'online', null, { timeout: 20_000 });
  }
}

export async function state(page: Page): Promise<ParkState> {
  // During a room change the scene restarts and loads its art, reporting no state for a while.
  const deadline = Date.now() + 15_000;
  for (;;) {
    const s = await page.evaluate(() => window.owlPark?.state() ?? null);
    if (s) return s as ParkState;
    if (Date.now() > deadline) throw new Error('room scene not active');
    await page.waitForTimeout(100);
  }
}

export type CameraView = { viewX: number; viewY: number; viewW: number; viewH: number; zoom: number; dpr: number; port: { x: number; y: number; w: number; h: number }; follow: { x: number; y: number } };

export async function cameraView(page: Page): Promise<CameraView> {
  const cam = await page.evaluate(() => window.owlPark.camera());
  if (!cam) throw new Error('no camera');
  return cam;
}

/**
 * Let the page draw `n` more frames. For a check that something does not happen while the game runs
 * (an owl let go stays put), counted in the game's own updates rather than in milliseconds, so a slow
 * runner gives it as many updates as a quick one (OP-123).
 */
export async function frames(page: Page, n: number): Promise<void> {
  await page.evaluate(
    (n) =>
      new Promise<void>((resolve) => {
        let left = n;
        const tick = () => (--left <= 0 ? resolve() : requestAnimationFrame(tick));
        requestAnimationFrame(tick);
      }),
    n,
  );
}

/** Wait until the camera stops panning (it follows the owl with a lerp). */
export async function settleCamera(page: Page): Promise<CameraView> {
  let last = await cameraView(page);
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(100);
    const now = await cameraView(page);
    if (Math.abs(now.viewX - last.viewX) < 0.5 && Math.abs(now.viewY - last.viewY) < 0.5) return now;
    last = now;
  }
  return last;
}

// ---------- a held clock ----------
// Time that moves only when the test moves it, a frame at a go: a slow machine then sees exactly what
// a quick one sees, to the frame, and a look that takes four seconds of the park's time costs the
// test only as long as its frames take to draw. Hold the clock before the page opens.

/** Time held still from before the page opens: it moves only when the test moves it. */
export async function holdTheClock(page: Page): Promise<void> {
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1_000));
}

/** On a held clock, a frame every tenth of a second, as a slow device draws them: the park moves the same at any frame rate. */
export const HELD_FRAME_MS = 100;

/** On a held clock: time moved on a frame at a go until `done` says so (or the test fails: `what` did not come about). */
export async function heldUntil(page: Page, what: string, done: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < 400; i++) {
    if (await done()) return;
    await page.clock.fastForward(HELD_FRAME_MS);
  }
  throw new Error(`on the held clock: ${what} did not come about`);
}

/** On a held clock: `ms` of time, a frame at a go. */
export async function heldPass(page: Page, ms: number): Promise<void> {
  for (let t = 0; t < ms; t += HELD_FRAME_MS) await page.clock.fastForward(HELD_FRAME_MS);
}

/** What the page says now (on a held clock nothing waits, so nothing is polled for). */
export const stateNow = (page: Page) => page.evaluate(() => window.owlPark.state()!) as Promise<ParkState>;

/** A room opened on a held clock: back as soon as the room is built (openPark waits on the page's own time, which is held). */
export async function openHeld(page: Page, params: Record<string, string>): Promise<void> {
  const q = new URLSearchParams({ transport: 'local', kit: '0', art: 'old', ...params });
  await page.goto(`/?${q.toString()}`);
  await heldUntil(page, 'the room coming up', () => page.evaluate(() => window.owlPark?.state() != null));
}

/**
 * On a held clock: the owl walked to a spot and stood there until the camera has come to rest. Says
 * where the owl stands, the camera's view, and how far down that view the owl is (0 its top, 1 its foot).
 */
export async function heldStandingAt(page: Page, spot: { x: number; y: number }): Promise<{ pos: { x: number; y: number }; view: CameraView; down: number }> {
  await page.evaluate(({ x, y }) => window.owlPark.walkTo(x, y), spot);
  await heldUntil(page, `the owl standing at ${spot.x},${spot.y}`, async () => {
    const at = await stateNow(page);
    return !at.walking && Math.hypot(at.pos.x - spot.x, at.pos.y - spot.y) < 30;
  });
  const view = await heldCameraAtRest(page);
  const pos = (await stateNow(page)).pos;
  return { pos, view, down: (pos.y - view.viewY) / view.viewH };
}

/**
 * On a held clock: the camera once it has stopped moving. It eases toward where it rests by a share of
 * the way each frame, and its view is given in whole pixels, so one frame unchanged is not rest: eight
 * in a row is (under two pixels from it).
 */
export async function heldCameraAtRest(page: Page): Promise<CameraView> {
  let view = await cameraView(page);
  let same = 0;
  await heldUntil(page, 'the camera at rest', async () => {
    const now = await cameraView(page);
    same = now.viewX === view.viewX && now.viewY === view.viewY && now.viewW === view.viewW ? same + 1 : 0;
    view = now;
    return same >= 8;
  });
  return view;
}

/** Convert a room point to a CSS-pixel screen point using the live camera's visible world rectangle. */
export async function toScreen(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  const cam = await cameraView(page);
  // Phaser renders at game pixels (CSS px * dpr); the camera's worldView is in room space.
  const gx = (x - cam.viewX) * cam.zoom;
  const gy = (y - cam.viewY) * cam.zoom;
  return { x: gx / cam.dpr, y: gy / cam.dpr };
}

/** Tap a room point through real pointer input and wait for the owl to arrive near it. */
export async function tapRoomPoint(page: Page, x: number, y: number): Promise<void> {
  const p = await toScreen(page, x, y);
  await page.mouse.click(p.x, p.y);
}

/**
 * The first of these room points with nothing of the HUD over it on screen and nothing in the room
 * that takes a tap there, so a tap there walks the owl to it (on a touch screen the action buttons
 * stand above the thumbstick, beside the owl).
 */
export async function openGround(page: Page, points: Array<{ x: number; y: number }>): Promise<{ x: number; y: number }> {
  for (const p of points) {
    const s = await toScreen(page, p.x, p.y);
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.tagName ?? '', [s.x, s.y]);
    if (hit === 'CANVAS' && !(await takesTap(page, s))) return p;
  }
  throw new Error('every candidate point is under the HUD or on something in the room that takes taps');
}

/**
 * Whether something in the room takes a tap at this screen point (CSS pixels) rather than the ground:
 * an owl to talk to, whose tap area reaches past it (OP-127), an idol, a set piece.
 */
async function takesTap(page: Page, s: { x: number; y: number }): Promise<boolean> {
  return page.evaluate(([x, y]) => {
    const cam = window.owlPark.camera();
    const scene = window.owlPark.game.scene.getScene('room');
    if (!cam || !scene) return false;
    // Phaser's pointers are in game pixels: CSS pixels times the device ratio.
    return scene.input.hitTestPointer({ x: x! * cam.dpr, y: y! * cam.dpr } as never).length > 0;
  }, [s.x, s.y]);
}

export async function waitForArrival(page: Page, x: number, y: number, tolerance = 6): Promise<void> {
  await expect
    .poll(async () => {
      const s = await state(page);
      return Math.hypot(s.pos.x - x, s.pos.y - y);
    }, { timeout: 15_000 })
    .toBeLessThan(tolerance);
}

export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** Walk the owl to a room point (owls walk in straight lines) and wait until it stands still. */
export async function walkAndStop(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  await page.evaluate(({ x, y }) => window.owlPark.walkTo(x, y), { x, y });
  await expect.poll(async () => (await state(page)).walking, { timeout: 15_000, intervals: [50] }).toBe(false);
  return (await state(page)).pos;
}

/** An owl's flight as a page stepped it: how high it went (room px), how long it was off the floor, and whether it glided. */
export type FlightSeen = { peak: number; airMs: number; glided: boolean };

/**
 * Do `act`, then this visitor's owl's flight that follows as its page stepped it (OP-084), once the
 * owl is back on the floor: how many take-offs, how high it went (room px), whether it glided and how
 * long it was up. Exact however few frames a runner draws: a tap let go at once hops a few pixels for
 * a fraction of a second, which a slow runner can step through between two frames, so the drawn owl,
 * read each frame, may miss it or show a jump's top a frame early.
 */
export async function steppedFlight(page: Page, act: () => Promise<unknown>): Promise<FlightSeen & { takeoffs: number }> {
  const before = (await state(page)).flown.n;
  await act();
  await expect.poll(async () => { const s = await state(page); return s.flown.n > before && s.air.s === 0; }, { timeout: 15_000, intervals: [50] }).toBe(true);
  const { n, peak, glided, ms } = (await state(page)).flown;
  return { takeoffs: n - before, peak, airMs: ms, glided };
}

/**
 * The first other owl's flight after the `before` take-offs this page had seen it make, as this page
 * stepped it from the states it was told (OP-084), once that owl is down: the same record as
 * steppedFlight's, so two pages' flights compare exactly however few frames a runner draws.
 */
export async function steppedPeerFlight(page: Page, before: number): Promise<FlightSeen & { takeoffs: number }> {
  const peer = async () => (await state(page)).peers[0];
  await expect.poll(async () => { const p = await peer(); return !!p && p.flown.n > before && p.air === 0; }, { timeout: 15_000, intervals: [50] }).toBe(true);
  const { n, peak, glided, ms } = (await peer())!.flown;
  return { takeoffs: n - before, peak, airMs: ms, glided };
}

/** Hold the space bar down for `ms`, then let it go (OP-084: a jump held, a flap, a glide). */
export async function holdSpace(page: Page, ms: number): Promise<void> {
  await page.keyboard.down('Space');
  await page.waitForTimeout(ms);
  await page.keyboard.up('Space');
}

/** How fast an owl still rises once Jump is let go on the way up (JUMP_CUT_SPEED, packages/shared jump.ts). */
const CUT_SPEED = 640;

/**
 * A jump held `jumpMs` (by default to its top and a little past), then the flap, held `ms`: from the
 * flap's top on, a glide (OP-084). Pressed in the page with set holds (owlPark.jump), from wherever
 * the owl stands. The page keeps one press at a time: a flap asked for while the jump is held goes
 * down as the jump is let go, at that time to the step however few frames a runner draws, but from
 * the moment it is asked for the jump counts as let go, and a jump let go while it rises faster than
 * the cut's speed is cut short. So the flap is asked for in the first frame, read just after the
 * page's own step, in which letting go costs the flight no more than `spare` px by the time the flap
 * goes down: once the rise has slowed to the cut's speed, or earlier for a caller with height to
 * spare. A page's script runs only between its frames, a whole one apart on a slow runner, so the
 * spare is what lets the flap be asked for a frame sooner. Resolves once the flap is asked for, and
 * fails, rather than waits on, a jump the page never takes.
 */
export async function jumpFlapGlide(page: Page, ms: number, { jumpMs = 500, spare = 0 }: { jumpMs?: number; spare?: number } = {}): Promise<void> {
  await page.evaluate(
    ({ ms, jumpMs, spare, cut }) =>
      new Promise<void>((resolve, reject) => {
        const before = window.owlPark.state()?.flown.n ?? 0;
        const pressed = Date.now();
        if (!window.owlPark.jump(jumpMs)) return reject(new Error('the page would not jump'));
        let waiting = true;
        const giveUp = setTimeout(() => {
          waiting = false;
          reject(new Error('the page never took the jump off the ground'));
        }, 5_000);
        const ask = () => {
          if (!waiting) return;
          const s = window.owlPark.state();
          // Let go now, the owl rises at the cut's speed, not at vz, until the flap goes down.
          const cost = s ? ((s.air.vz - cut) * Math.max(0, pressed + jumpMs - Date.now())) / 1000 : Infinity;
          if (!s || s.flown.n <= before || cost > spare) return void requestAnimationFrame(ask);
          waiting = false;
          clearTimeout(giveUp);
          window.owlPark.jump(ms);
          resolve();
        };
        requestAnimationFrame(ask);
      }),
    { ms, jumpMs, spare, cut: CUT_SPEED },
  );
}

/**
 * The button that does action `id` where the owl stands: its button in the row, or on a phone, for the
 * first action, the pad's Interact, which wears its name in place of the row's button (OP-242).
 */
export function actionButton(page: Page, id: string) {
  return page.locator(`[data-action="${id}"], [data-pad-interact][data-act="${id}"]`).filter({ visible: true });
}

/** Wait for an action button where the owl stands, then press it. */
export async function doAction(page: Page, id: string): Promise<void> {
  await expect.poll(async () => (await state(page)).actions, { timeout: 10_000, intervals: [50] }).toContain(id);
  await actionButton(page, id).click();
}

/** From the grove's clearing along the lawn to the pond, and out to the end of the jetty (owls walk in straight lines). */
export async function walkToJetty(page: Page): Promise<void> {
  await walkAndStop(page, 1880, 740);
  await walkAndStop(page, 1000, 700);
  await walkAndStop(page, 965, 640);
}
