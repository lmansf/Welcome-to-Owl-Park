/**
 * The new lobby's tree is shy all over (`m3-lobby`, lobbyView.ts): wherever an owl looks, it blushes there.
 *
 * - An owl that stands and turns its face to one side, or stops there after a walk, looks at the bark on that side: within
 *   half a second it warms to rose, from its roots up, and the longer it is looked at the nearer the crown that comes.
 *   Once it has got used to that owl (HOLD) it goes back to its own colour, slowly.
 * - An owl that turns its head right round looks straight at the tree: that is the most it can be looked at.
 * - The shut lanterns there draw themselves up under their own leaves and turn aside. Nobody looking any more, they peek
 *   out again one after another, each a bit too soon.
 * - Several owls looking turn that much more of it. All of them at once, three or more, and it goes rose to its crown,
 *   every lantern hides, and then its blossoms burst open.
 * - As the visitor's own owl comes down, the bark round the gate goes warm for a moment: it has been seen.
 *
 * Only from where the owls stand and which way they look, which every player's park knows already: nothing is sent for it.
 * Kept apart from Phaser so it is tested on its own; lobbyGazeView.ts paints it.
 */
import { LOBBY3_LAMPS, type Vec2 } from '@owl-park/shared';

/** A part of the bark: its middle (room px), and how high up the tree that is, 0 at the foot of its roots to 1 in its crown. */
export interface BarkSpot extends Vec2 {
  up: number;
}
const spot = (x: number, y: number): BarkSpot => ({ x, y, up: Math.max(0, Math.min(1, 1 - y / 1300)) });
export const SPOTS: readonly BarkSpot[] = [
  spot(780, 990), spot(1210, 560), spot(1220, 1020), spot(1480, 1230), spot(1560, 900), spot(1830, 200), spot(1800, 520), spot(1890, 860), spot(1960, 1190),
  spot(2240, 110), spot(2620, 100), spot(2900, 260), spot(2870, 700), spot(2790, 1080), spot(3090, 1230), spot(3180, 960), spot(3260, 130), spot(3560, 560), spot(3560, 960), spot(3890, 760), spot(3820, 1230),
];
/** How far round a spot its blush reaches (room px). */
export const SPOT_R = 430;

/** One owl as the tree sees it. */
export interface Looker {
  id: string;
  pos: Vec2;
  facing: 1 | -1;
  lookingBack: boolean;
  /** The visitor's own. */
  mine?: boolean;
}

/** How long an owl stands before it is looking (ms), how long the tree minds, and how long it takes to get over it; how long a head turned right round is felt; and how little a walking owl's eye weighs, to the bark and to the lanterns, and how wary those stay of the visitor's own. */
export const LOOKS = { stands: 160, hold: 6000, fades: 2600, back: 3400, walking: 0.3, shuffles: 0.18, wary: 0.15 } as const;
/** How far ahead of an owl its eye falls (room px), and how wide; and how wide the whole of the tree is taken in, head turned right round. */
const EYE = { ahead: 760, wide: 560, whole: 900 } as const;
/** How soon the bark warms and how slowly it cools (ms, to a third). */
const WARMS = { up: 230, down: 1500 } as const;
/** All of them at once: how many it takes, how near in time (ms), how long it is overcome, and when its blossoms burst. */
export const ALL = { owls: 3, share: 0.75, within: 1500, ms: 5200, bursts: 1100, again: 14000 } as const;
/** The visitor's owl has come down: from when to when (ms after) the tree shows that it saw, and how wide of the gate. */
export const NOTICES = { from: 2500, to: 4300, wide: 520, x: 2400 } as const;
/** Lanterns: how soon one is up under its leaves (ms); how long it waits when nobody looks any more, and how much longer the next; and how long it peeks before it is out. */
export const DUCKS = { up: 85, out: 170, waits: 380, next: 260, peeks: 420, peek: 0.5, dares: 5200, lit: 0.3 } as const;

const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

/** How much of an owl's look falls on what is at `x`: 0 to 1. */
export function falls(from: { x: number; way: 1 | -1 | 0 }, x: number): number {
  if (from.way === 0) return Math.exp(-(((x - from.x) / EYE.whole) ** 2));
  // At the tree's end there is no more bark further on: it looks at the last of it.
  const end = from.way > 0 ? 3900 - from.x : from.x - 800;
  const ahead = Math.max(60, Math.min(EYE.ahead, end));
  const d = (x - from.x) * from.way;
  return Math.exp(-(((d - ahead) / EYE.wide) ** 2)) * smooth((d + 160) / 320);
}

interface Seen {
  way: 1 | -1;
  /** When it began to look that way, and when it last moved; and when its head was last right round, and where it was. */
  at: number;
  moved: number;
  back: number;
  backFrom: number;
  x: number;
  y: number;
}

interface Duck {
  d: number;
  /** Since when nobody has looked at it; and since when somebody has. */
  free: number;
  held: number;
  was: boolean;
}

export class TreeGaze {
  /** How rose each spot of the bark is, 0 to 1. */
  readonly heat: number[] = SPOTS.map(() => 0);
  private readonly seen = new Map<string, Seen>();
  private readonly ducks: Duck[] = LOBBY3_LAMPS.map(() => ({ d: 0, free: Number.NEGATIVE_INFINITY, held: 0, was: false }));
  private readonly aways: number[] = LOBBY3_LAMPS.map(() => 0);
  private last = 0;
  private allAt = Number.NEGATIVE_INFINITY;
  private burst = false;

  /** How far each lantern has drawn itself up, 0 (hanging as it does) to 1 (under its leaves). */
  duck(i: number): number {
    return this.ducks[i]!.d;
  }

  /** Which way each turns aside, from whoever looks. */
  away(i: number): number {
    return this.aways[i]!;
  }

  /** How long somebody has looked at it (ms); 0, nobody does. */
  heldFor(i: number, now: number): number {
    const k = this.ducks[i]!;
    return k.was ? now - k.held : 0;
  }

  /** Whether this owl is looking at the tree just now, by its own turn or its stopping there: then it keeps its eyes on it. */
  looks(id: string, now: number): boolean {
    const s = this.seen.get(id);
    return s !== undefined && now - s.at < LOOKS.hold;
  }

  /** Every owl in the room looked at once, and its blossoms burst: true once for each time. */
  bursts(now: number): boolean {
    if (!this.burst || now - this.allAt < ALL.bursts) return false;
    this.burst = false;
    return true;
  }

  /** One frame: who is in the room, and how long ago the visitor's own owl came down (ms; for ever where it came in by the door). */
  tick(now: number, owls: readonly Looker[], landed: number): void {
    const dt = this.last ? Math.min(100, Math.max(0, now - this.last)) : 0;
    this.last = now;
    const eyes = this.eyes(now, owls, landed);
    const all = now - this.allAt < ALL.ms;
    SPOTS.forEach((s, i) => {
      let left = 1;
      for (const e of eyes) left *= 1 - e.strong * e.on(s.x) * smooth((e.reach - s.up) / 0.3 + 0.5);
      const to = all ? 1 : 1 - left;
      const h = this.heat[i]!;
      this.heat[i] = h + (to - h) * (1 - Math.exp(-dt / (to > h ? WARMS.up : WARMS.down)));
    });
    LOBBY3_LAMPS.forEach((l, i) => {
      let left = 1;
      let most = 0;
      for (const e of eyes) {
        const k = e.wary * e.on(l.x);
        left *= 1 - k;
        if (k > most) {
          most = k;
          this.aways[i] = l.x < e.x ? 1 : -1;
        }
      }
      this.lantern(i, now, dt, all ? 1 : Math.min(1, (1 - left) * 2.3));
    });
  }

  private lantern(i: number, now: number, dt: number, looked: number): void {
    const k = this.ducks[i]!;
    const go = (to: number, ms: number) => (k.d += (to - k.d) * (1 - Math.exp(-dt / ms)));
    if (looked > 0.22) {
      if (!k.was) k.held = now;
      k.was = true;
      const held = now - k.held;
      // The nearest first; and looked at for long, now and then one dares to see whether they have gone.
      if (held < 60 * (i % 4)) return;
      const dares = held > DUCKS.dares && (held / 900 + i * 2.4) % 6 < 0.8;
      go(looked * (dares ? DUCKS.peek : 1), DUCKS.up);
      return;
    }
    if (k.was) k.free = now;
    k.was = false;
    const free = now - k.free - DUCKS.waits - DUCKS.next * ((i * 5) % 7);
    if (free < 0) return;
    if (free < DUCKS.peeks) go(Math.min(k.d, DUCKS.peek), DUCKS.up);
    else go(0, DUCKS.out);
  }

  /** Whose eye is on the tree just now: how strongly the bark feels it, how strongly the lanterns do, and how high it has gone. */
  private eyes(now: number, owls: readonly Looker[], landed: number): Array<{ x: number; strong: number; wary: number; reach: number; on: (x: number) => number }> {
    const out: Array<{ x: number; strong: number; wary: number; reach: number; on: (x: number) => number }> = [];
    if (landed > NOTICES.from && landed < NOTICES.to) out.push({ x: NOTICES.x, strong: 0.95, wary: 0.95, reach: 1.1, on: (x) => Math.exp(-(((x - NOTICES.x) / NOTICES.wide) ** 2)) });
    const here = new Set(owls.map((o) => o.id));
    for (const id of this.seen.keys()) if (!here.has(id)) this.seen.delete(id);
    let round = 0;
    for (const o of owls) {
      let s = this.seen.get(o.id);
      // One that has only just come has not looked yet; the visitor's own, in by the door, has.
      if (!s) this.seen.set(o.id, (s = { way: o.facing, at: o.mine && landed === Number.POSITIVE_INFINITY ? now : Number.NEGATIVE_INFINITY, moved: Number.NEGATIVE_INFINITY, back: Number.NEGATIVE_INFINITY, backFrom: Number.NEGATIVE_INFINITY, x: o.pos.x, y: o.pos.y }));
      if (Math.hypot(o.pos.x - s.x, o.pos.y - s.y) > 3) Object.assign(s, { x: o.pos.x, y: o.pos.y, moved: now });
      if (o.lookingBack) {
        if (now - s.back > 200) s.backFrom = now;
        s.back = now;
      }
      const walks = now - s.moved < LOOKS.stands;
      if (o.facing !== s.way || walks) Object.assign(s, { way: o.facing, at: now });
      const sinceBack = now - s.back;
      if (sinceBack < ALL.within) round++;
      if (sinceBack < LOOKS.back) {
        const k = 1 - smooth((sinceBack - LOOKS.back + 900) / 900);
        const from = { x: o.pos.x, way: 0 as const };
        out.push({ x: o.pos.x, strong: k, wary: k, reach: 0.8 + (now - s.backFrom) / 2600, on: (x) => falls(from, x) });
        continue;
      }
      const from = { x: o.pos.x, way: o.facing };
      const on = (x: number) => falls(from, x);
      if (walks) {
        out.push({ x: o.pos.x, strong: LOOKS.walking * (o.mine ? 1 : 0.6), wary: LOOKS.shuffles * (o.mine ? 1 : 0.5), reach: 0.5, on });
        continue;
      }
      const age = now - s.at;
      const fresh = 1 - smooth((age - LOOKS.hold) / LOOKS.fades);
      const strong = (o.mine ? 1 : 0.75) * fresh;
      // It stays a little wary of the visitor's own.
      out.push({ x: o.pos.x, strong, wary: Math.max(strong, o.mine && landed > NOTICES.to ? LOOKS.wary : 0), reach: 0.4 + age / 3000, on });
    }
    if (owls.length >= ALL.owls && round >= Math.max(ALL.owls, Math.ceil(owls.length * (owls.length > 8 ? ALL.share : 1))) && now - this.allAt > ALL.again) {
      this.allAt = now;
      this.burst = true;
    }
    return out;
  }
}
