/**
 * Where the tree hides an owl's light in the new lobby, and how badly (shyLamp.ts, hideView.ts). It cannot hand a
 * present over, so it hides it, among the room's own things and in something of theirs: and it cannot do that
 * either. The light shines through whatever it is behind, its hat sticks out, and it keeps peeping to see whether
 * anyone is coming. It hides hoping to be found.
 *
 * - The first time, once an owl has caught it at its back, it bolts to the leaf pile and wears a leaf there.
 * - Every day after, a small gold light is hidden somewhere else by turns (`DaySurprise`): in the pool, behind the log,
 *   on the notice board, on the rising air, in the nest. It is nobody's yet, a light for an owl still to come. Found, it
 *   flies up into one of the shut lanterns, which opens and stays lit: a lonely tree fills a little every day.
 * - Beside each, the sprig of the tree's root that hid it, being an ordinary twig (sprig.ts).
 *
 * The sums of it, apart from Phaser. Times are ms, places room px.
 */
import type { LobbyHat, Vec2 } from '@owl-park/shared';
import type { SprigAct } from './sprig';

export type HidingPlace = 'leaves' | 'pool' | 'log' | 'board' | 'air' | 'nest';

export interface HideSpot {
  /** Its lamp hangs from here when it is right up. */
  at: Vec2;
  /** How far it goes down out of sight, how big it is, and how it leans (degrees). */
  drop: number;
  size: number;
  tilt: number;
  /** The place on the floor an owl finds it from, and how near to that. */
  from: Vec2;
  reach: number;
  hat: LobbyHat;
  /** Drawn at this depth: behind what it hides behind, or over it. */
  depth: number;
  /** The sprig that hid it: its foot, how big, how deep it is drawn, and the end of the painted root it runs back to, where one is near. */
  sprig: { root: Vec2; size: number; depth: number; home: Vec2 | null };
}

/** The lamp that hid in the leaves stands on its own stem out of them (shyLamp.ts): its foot, where across the room its bell hangs, and where from it is found. */
export const PILE = { x: 3764, y: 1640, bell: 3710, from: { x: 3520, y: 1720 }, reach: 470 } as const;

/** The places of the days after, in the order they are taken. */
export const DAY_PLACES = ['log', 'pool', 'nest', 'board', 'air'] as const satisfies readonly HidingPlace[];
export type DayPlace = (typeof DAY_PLACES)[number];

export const HIDE_SPOTS: Readonly<Record<DayPlace, HideSpot>> = {
  // Behind the log, which is hollow: it looks over the top, and its light comes out at both ends.
  log: { at: { x: 3010, y: 1586 }, drop: 66, size: 0.86, tilt: -4, from: { x: 3010, y: 1740 }, reach: 330, hat: 'cup', depth: 1792, sprig: { root: { x: 3124, y: 1716 }, size: 0.92, depth: 1791.8, home: { x: 3190, y: 1356 } } },
  // Under the water, by the stones, and a lily leaf held over it.
  pool: { at: { x: 1088, y: 1452 }, drop: 34, size: 0.8, tilt: 5, from: { x: 1330, y: 1790 }, reach: 380, hat: 'lily', depth: -0.86, sprig: { root: { x: 1236, y: 1560 }, size: 0.92, depth: 1561, home: { x: 1524, y: 1512 } } },
  // Among the treasures.
  nest: { at: { x: 1966, y: 2378 }, drop: 66, size: 0.76, tilt: 6, from: { x: 1950, y: 2560 }, reach: 330, hat: 'twig', depth: 2611, sprig: { root: { x: 2084, y: 2516 }, size: 0.86, depth: 2610.8, home: null } },
  // Pinned up with the leaves and feathers, one of the leaves held up in front of it.
  board: { at: { x: 3004, y: 640 }, drop: 26, size: 0.66, tilt: -7, from: { x: 2560, y: 1000 }, reach: 400, hat: 'leaf', depth: 940, sprig: { root: { x: 3128, y: 760 }, size: 0.72, depth: 940.2, home: null } },
  // Round and round on the warm air, being a petal.
  air: { at: { x: 2400, y: 930 }, drop: 40, size: 0.7, tilt: 0, from: { x: 2400, y: 1040 }, reach: 330, hat: 'petal', depth: 1230, sprig: { root: { x: 2560, y: 1096 }, size: 0.86, depth: 1097, home: { x: 2668, y: 1206 } } },
};

export const HIDE = {
  /** Up out of hiding and down into it. */
  upMs: 420,
  downMs: 190,
  /** An owl looking its way: how long until it notices, how long it then stays down, and how long it dares to peep before it must hide again. */
  noticeMs: 260,
  staysMs: 1500,
  peepMs: 900,
  /** How far it is up as it peeps, and how much of it shows when it is hiding for all it is worth. */
  peep: 0.76,
  shows: 0.47,
  /** It feels an owl's eyes from this far off. */
  sees: 1100,
  /** Another owl this near and facing it, or a look round from a little further, and it gives itself away. */
  friend: 190,
  friendLooks: 420,
  /** It has popped up with an owl looking: the sprig is over to it in this long, and stays on it for as long again. */
  patMs: 420,
  jumpMs: 900,
  jump: 74,
  /** It cannot help giggling: as it comes up, and at least this often. */
  giggleMs: 5200,
  /** Nobody has come for this long: it hops up over whatever it is behind to be seen, at least this often. */
  hereMs: 3400,
  calls: 520,
  /** An owl this near to it, looking, is shown the wrong way. */
  asks: 430,
} as const;

/** Found: it leaps, its hat flies off, and it settles. */
export const DAY_FOUND = { leapMs: 700, leap: 90, hatMs: 1300, cheerMs: 2600, blushAt: 260, blushMs: 900, fliesAt: 1500, flyMs: 1500, opensMs: 700 } as const;
/** The day's light is hidden this long after an owl the tree knows has come in, once the lamp in the grass has waved. */
export const DAY_HIDES_AT = 5600;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

export interface Seeker {
  pos: Vec2;
  facing: 1 | -1;
  lookingBack: boolean;
}

/** Whether an owl's eyes are on a place: it faces that way and is near enough to be seen looking. */
export function looksAt(owl: Seeker, at: Vec2): boolean {
  const dx = at.x - owl.pos.x;
  return owl.facing === Math.sign(dx) && Math.hypot(dx, at.y - owl.pos.y) < HIDE.sees;
}

/** Whether another owl has as good as found it. */
export function givesAway(friend: { pos: Vec2; lookingBack?: boolean; facing?(): 1 | -1 }, at: Vec2): boolean {
  const dx = at.x - friend.pos.x;
  const far = Math.hypot(dx, at.y - friend.pos.y);
  if (friend.lookingBack && far < HIDE.friendLooks) return true;
  return far < HIDE.friend && (friend.facing?.() ?? Math.sign(dx)) === Math.sign(dx);
}

export interface PeekFrame {
  /** How far up it is, 0 to 1 (HIDE.shows: as well hidden as it can be). */
  up: number;
  /** Trembling, 0 to 1; and how high it jumps (room px). */
  shiver: number;
  jump: number;
  /** An owl's eyes are on it, or were just now; and the tree's sprig is at it, patting it down again (0 to 1). */
  watched: boolean;
  pats: number;
}

/** A light that is hiding: up to see who is coming, down when it is looked at, and up again too soon. */
export class Peek {
  onGiggle: (() => void) | null = null;
  private up: number = HIDE.shows;
  private last = 0;
  /** Till when it stays down, since when it has been looked at, and since when it peeps. */
  private downTill = 0;
  private seenAt: number | null = null;
  private peepAt: number | null = null;
  private jumpAt = Number.NEGATIVE_INFINITY;
  private patAt = Number.NEGATIVE_INFINITY;
  private giggled = 0;
  private alone = 0;

  tick(now: number, owl: Seeker, at: Vec2, friend: boolean, calm: boolean): PeekFrame {
    const dt = this.last ? Math.min(100, now - this.last) : 0;
    this.last = now;
    if (!this.giggled) this.giggled = now - HIDE.giggleMs + 1200;
    const seen = looksAt(owl, at);
    if (!seen) this.seenAt = null;
    else this.seenAt ??= now;
    // Nobody near: it cannot bear it, and hops to be seen.
    if (Math.hypot(owl.pos.x - at.x, owl.pos.y - at.y) < HIDE.calls) this.alone = now;
    else if (!this.alone) this.alone = now - HIDE.hereMs + 1500;
    const calls = now - this.alone > HIDE.hereMs;
    if (calls) this.alone = now;
    let to = 1;
    if (friend || calls) {
      if (calls || now - this.jumpAt > HIDE.jumpMs * 2.4) {
        this.jumpAt = now;
        this.giggle(now);
      }
    } else if (now < this.downTill) to = HIDE.shows;
    else if (this.seenAt !== null) {
      // It cannot stay down: a peep, and down it goes again.
      if (now - this.seenAt < HIDE.noticeMs) to = 1;
      else if (this.peepAt === null && this.downTill === 0) this.duck(now);
      else {
        if (this.peepAt === null) {
          this.peepAt = now;
          this.giggle(now);
        }
        to = HIDE.peep;
        if (now - this.peepAt > HIDE.peepMs) {
          this.duck(now);
          this.patAt = now;
        }
      }
    } else {
      this.peepAt = null;
      this.downTill = 0;
    }
    if (now - this.jumpAt < HIDE.jumpMs) to = 1;
    else if (now < this.downTill && !friend) to = HIDE.shows;
    if (now - this.giggled > HIDE.giggleMs) this.giggle(now);
    // Calm: it only sinks and rises, slowly.
    const rate = dt / (calm ? HIDE.upMs * 3 : to > this.up ? HIDE.upMs : HIDE.downMs);
    this.up += Math.max(-rate, Math.min(rate, to - this.up));
    const j = (now - this.jumpAt) / HIDE.jumpMs;
    const jumping = j >= 0 && j < 1 && !calm;
    const reach = this.peepAt === null ? 0 : clamp01((now - this.peepAt - HIDE.peepMs + HIDE.patMs) / HIDE.patMs);
    const pats = reach > 0 ? reach : 1 - smooth((now - this.patAt - HIDE.patMs * 0.6) / (HIDE.patMs * 0.4));
    return { watched: seen || now < this.downTill, pats, up: this.up, shiver: calm ? 0 : jumping ? 1 : now < this.downTill ? 0.7 : 0, jump: jumping ? HIDE.jump * Math.abs(Math.sin(j * Math.PI * 2)) * (1 - j * 0.4) : 0 };
  }

  private duck(now: number): void {
    this.downTill = now + HIDE.staysMs;
    this.peepAt = null;
  }

  private giggle(now: number): void {
    this.giggled = now;
    this.onGiggle?.();
  }
}

export interface DayFrame extends PeekFrame {
  place: DayPlace;
  /** Its hat: on (0), or how far off it has flown (to 1); gone, null. */
  hat: number | null;
  /** All of it, 0 to 1, as it is hidden. */
  shown: number;
  /** Found: the others ring for it, 1 fading to 0. */
  cheer: number;
  /** On its way up to its lantern, 0 to 1 (null: not flying); and how far that has opened. */
  hop: number | null;
  lit: number;
  /** What the sprig beside it is about, and how far it has blushed. */
  act: SprigAct;
  pink: number;
}

/** What the sprig beside a hiding light is about: it pats it down, stands there as a twig does, points somewhere else, or looks round to see who comes. */
export function hidingAct(p: PeekFrame, now: number, owl: Seeker, by: Vec2): SprigAct {
  if (p.pats > 0.02) return 'pats';
  if (!p.watched) return 'peeks';
  // Right in front of it, it has seen nothing: that way, perhaps?
  return Math.hypot(owl.pos.x - by.x, owl.pos.y - by.y) < HIDE.asks && (now / 2600) % 1 > 0.5 ? 'points' : 'twig';
}

/** The light hidden for one day, for an owl the tree knows. */
export class DaySurprise {
  mood: 'waiting' | 'hiding' | 'found' = 'waiting';
  onFound: (() => void) | null = null;
  readonly peek = new Peek();
  private from: number | null = null;
  private at = 0;
  private readonly resting: boolean;

  constructor(
    readonly place: DayPlace,
    /** Found already today: it only rests where it was. */
    already = false,
    private readonly hidesAt: number = DAY_HIDES_AT,
  ) {
    this.resting = already;
    if (already) this.mood = 'found';
  }

  get spot(): HideSpot {
    return HIDE_SPOTS[this.place];
  }

  near(owl: Vec2): boolean {
    return Math.hypot(owl.x - this.spot.from.x, owl.y - this.spot.from.y) <= this.spot.reach;
  }

  canFind(owl: Vec2): boolean {
    return this.mood === 'hiding' && this.near(owl);
  }

  find(now: number): boolean {
    if (this.mood !== 'hiding') return false;
    this.mood = 'found';
    this.at = now;
    this.onFound?.();
    return true;
  }

  /** One frame. `here`: the owl is down and the room lit. */
  tick(now: number, owl: Seeker, here: boolean, friend: boolean, calm: boolean): DayFrame {
    if (here) this.from ??= now;
    const t = this.from === null ? 0 : now - this.from;
    if (this.mood === 'waiting' && this.from !== null && t >= this.hidesAt) {
      this.mood = 'hiding';
      this.at = now;
    }
    const f: DayFrame = { place: this.place, up: HIDE.shows, shiver: 0, jump: 0, watched: false, pats: 0, hat: 0, shown: 0, cheer: 0, hop: null, lit: 0, act: 'gone', pink: 0 };
    if (this.mood === 'hiding') {
      if (owl.lookingBack && this.near(owl.pos)) {
        this.find(now);
        return { ...f, shown: 1, act: 'startles' };
      }
      const p = this.peek.tick(now, owl, this.spot.at, friend, calm);
      return { ...f, ...p, shown: smooth((now - this.at) / 500), act: hidingAct(p, now, owl, this.spot.from) };
    }
    if (this.mood === 'found') {
      const since = this.resting ? Number.POSITIVE_INFINITY : now - this.at;
      const leap = clamp01(since / DAY_FOUND.leapMs);
      const hat = since / DAY_FOUND.hatMs;
      const fly = (since - DAY_FOUND.fliesAt) / DAY_FOUND.flyMs;
      return {
        ...f,
        up: 1,
        jump: calm || leap >= 1 ? 0 : DAY_FOUND.leap * Math.sin(leap * Math.PI),
        hat: hat >= 1 || calm ? null : hat,
        shown: 1 - smooth((since - DAY_FOUND.fliesAt) / 260),
        cheer: 1 - smooth(since / DAY_FOUND.cheerMs),
        hop: fly >= 0 && fly < 1 ? fly : null,
        lit: smooth((since - DAY_FOUND.fliesAt - DAY_FOUND.flyMs * 0.96) / DAY_FOUND.opensMs),
        act: since < DAY_FOUND.blushAt ? 'startles' : since < DAY_FOUND.fliesAt ? 'droops' : fly < 1.4 ? 'waves' : 'rests',
        pink: smooth((since - DAY_FOUND.blushAt) / DAY_FOUND.blushMs) * (1 - 0.75 * smooth((since - 9000) / 5000)),
      };
    }
    return f;
  }
}

/** The days since some day long ago, by the owl's own calendar. */
export function dayOf(date: Date): number {
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

/** Where a day's light is hidden: by turns, and not in the same place for every kind of owl, so a crowd looks all over the room. */
export function dayPlace(day: number, kind = 0): DayPlace {
  return DAY_PLACES[(day + kind) % DAY_PLACES.length]!;
}

/** `?hide=log` hides it there, found or not: for looking at it. With `meet=1`, `hide=leaves` starts with the first one in the leaves. */
export function hideFlag(search: string = globalThis.location?.search ?? ''): HidingPlace | null {
  const at = new URLSearchParams(search).get('hide');
  return at === 'leaves' || (DAY_PLACES as readonly string[]).includes(at ?? '') ? (at as HidingPlace) : null;
}

/** What this device has found: on which day last, and how many days in all. */
const FOUND_KEY = 'owlpark.treeFinds';
export interface Finds {
  day: number;
  count: number;
}
export function finds(storage: Pick<Storage, 'getItem'> | null): Finds {
  try {
    const [day, count] = (storage?.getItem(FOUND_KEY) ?? '').split(':').map(Number);
    if (Number.isInteger(day) && Number.isInteger(count) && count! > 0) return { day: day!, count: count! };
  } catch {
    // A page that may not read anything has found nothing.
  }
  return { day: -1, count: 0 };
}
export function keepFind(storage: Pick<Storage, 'getItem' | 'setItem'> | null, day: number): Finds {
  const was = finds(storage);
  const now = was.day === day ? was : { day, count: was.count + 1 };
  try {
    storage?.setItem(FOUND_KEY, `${now.day}:${now.count}`);
  } catch {
    // Found all the same, for as long as this page is open.
  }
  return now;
}

/** How much of the tree's blossom stays open for an owl it knows: a little more for every day's light it has found. */
export function bloomKept(count: number): number {
  return Math.min(1, 0.3 + 0.08 * count);
}

/** The most lanterns that stay gold for owls still to come: the rest are always there to be shut. */
export const GOLD_MOST = 6;
/** Which places of the tree's (`at`) are lit gold: one for every day's light found, the nearest free ones to `by` (where today's hid), none that an owl has. */
export function goldPlaces(count: number, at: readonly Vec2[], taken: ReadonlySet<number>, by: Vec2): number[] {
  return at
    .map((p, i) => ({ i, far: Math.hypot(p.x - by.x, p.y - by.y) }))
    .filter(({ i }) => !taken.has(i))
    .sort((a, b) => a.far - b.far)
    .slice(0, Math.max(0, Math.min(GOLD_MOST, count)))
    .map(({ i }) => i);
}

/** The leaf that points the way: how far in from the screen's edge (screen px), and how near the target has to come to the edge before it is let go. */
export const WAY = { edge: 74, foot: 150, top: 110, seen: 30 } as const;

/** Where the leaf that points the way hangs, for a view and what it points to (both room px; `z` the zoom); null while that is on the screen. */
export function wayTo(view: { x: number; y: number; w: number; h: number }, z: number, to: Vec2): { x: number; y: number; turn: number } | null {
  const m = WAY.seen / z;
  if (to.x > view.x + m && to.x < view.x + view.w - m && to.y > view.y + m && to.y < view.y + view.h - m) return null;
  const x = Math.max(view.x + WAY.edge / z, Math.min(view.x + view.w - WAY.edge / z, to.x));
  const y = Math.max(view.y + WAY.top / z, Math.min(view.y + view.h - WAY.foot / z, to.y));
  return { x, y, turn: (Math.atan2(to.y - y, to.x - x) * 180) / Math.PI };
}
