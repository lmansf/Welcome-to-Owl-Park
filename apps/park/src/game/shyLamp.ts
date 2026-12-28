/**
 * The visitor's own lamp in the new lobby (lobbyLamps.ts; lobbyView.ts draws it), and the sprig of the tree's root
 * that holds it (`hand`; sprig.ts). The tree has a light for every owl and wants to give each its own, and is too shy to:
 * so it holds it out when it thinks nobody is looking, and loses its nerve.
 *
 * - Once the light has run down to the ring, a root humps the grass from the tree's foot, and its sprig comes up behind
 *   the owl's back, on the side it is not facing, and holds the lamp out to it.
 * - While the owl keeps still it dares nearer, a step at a time, trembling a little.
 * - The owl turns to face it, or comes at it: it stops where it is, blushes, hugs the lamp to itself with its leaves over it
 *   (`NERVE`), and is gone under the grass; and a little later it tries again on the other side.
 * - Only an owl can catch it at it: by turning its head right round without turning its body. It is all of a fluster, holds
 *   the lamp out again after all, half as far, loses its nerve and runs with it hugged close to the leaf pile, and pushes it
 *   down in there with a leaf on top (hideSpots.ts), bent over it. Nobody looking, it is up again and holding it out.
 * - Found there, it droops and blushes, from its tip down and home along the root into the tree; and then it holds the lamp
 *   out, its leaves wide open, and gives it. The flower goes with the light: nothing of it is left behind.
 * - An owl that never looks for it, and goes to the gate, gets its light all the same: it comes flying after.
 * - The owl carries the light. Up the path a twig lets itself down out of the bough over the gate (`bough`), takes the
 *   light in and hangs it in the place kept for it, with everyone else's, in the owl's own colour.
 * - An owl it has met before (kept on this device) finds its lamp already lit; the sprig in the grass only comes up to wave.
 *
 * What it holds, always hangs from its curl: here is only where its foot is and where it would have the lamp (`foot`,
 * `hook`). The sums of it, apart from Phaser. Times are ms, places room px.
 */
import type { Vec2 } from '@owl-park/shared';
import { HIDE, PILE, Peek, hideFlag, hidingAct } from './hideSpots';
import { SPRIG_FEET, type SprigAct } from './sprig';

export const LAMP = {
  /** The light has reached the ring: how long until it first dares. */
  firstMs: 900,
  /** Coming up out of the grass, and going down into it. */
  upMs: 620,
  duckMs: 320,
  /** Gone: how long until it tries again on the other side; by when its root is on its way there. */
  hidesMs: 1100,
  goesMs: 380,
  /** How far off the lamp is held out, how near it dares, a step, and how long the owl keeps still for one. */
  far: 330,
  near: 132,
  step: 66,
  stepMs: 1400,
  /** It stands a little further back than the owl, so it is not in front of anything the owl is. */
  back: 40,
  /** An owl faster than this straight at it (room px a second), nearer than `scared`, scares it as much as a look. */
  charge: 90,
  scared: 330,
  /** The line of lights: how fast it runs out and back (its whole length a second). */
  lineOut: 1.5,
  lineBack: 2.6,
  /** The words about it: once it has been up this long, for so long, and then not for so long. */
  hintMs: 700,
  hintForMs: 10_000,
  hintRestMs: 4000,
} as const;

/** How it has the lamp: its foot, from where the lamp is held out (away from the owl; `y` up); how high that hangs; and where it hangs from its foot, hugged close. */
export const HELD_OUT = { foot: { x: 152, y: 12 }, high: 172, hug: { x: 34, y: 138 } } as const;

/** Looked at: it stops still, blushing; then hugs the lamp to itself, for all to see, until it has gone this long. */
export const NERVE = { freezeMs: 300, blushMs: 420, ms: 1500 } as const;

/**
 * Caught at the owl's back: it stops dead; hugs the lamp, blushing; tries after all, half as far; loses its nerve; and is
 * off to the leaves (its run takes this long from beside the ring; it hops this often on the way), and it dives in. In calm
 * motion it is there at once.
 */
export const BOLT = { freezeMs: 480, hugsMs: 780, triesMs: 760, tries: 0.6, losesMs: 330, runMs: 1700, hops: 7, hop: 20, diveMs: 380 } as const;
/** From being caught until it runs. */
export const RUNS_AT = BOLT.freezeMs + BOLT.hugsMs + BOLT.triesMs + BOLT.losesMs;
/** In the leaves: the sprig bends over it for so long, whoever looks, and the hat is on by then. */
export const STUFFS = { ms: 1100, hatAt: 520 } as const;
/** Found in the leaves: its hat flies off, for this long. */
export const HAT_OFF_MS = 1500;

/** Found out, from that moment (ms): it stops still; the sprig droops and blushes from its tip, and the blush runs home along the root; the tree's own climbs; it holds the lamp out; its light hops over, and the flower folds up into it; and then the owl has it. */
export const FOUND = { freezeMs: 420, tipAt: 300, tipMs: 800, runsAt: 900, runMs: 650, treeAt: 1350, climbMs: 1400, givesAt: 1350, hopsAt: 2250, foldMs: 260, hopMs: 800, openMs: 650, blushHoldMs: 4300, blushFadeMs: 6000, blushRest: 0.1, sinksAt: 3600 } as const;
/** How long the camera and the breath mind its being caught. */
export const CAUGHT_MS = FOUND.sinksAt + 500;

/** The light's flight from the owl up to its place over the gate, and the lamp opening round it; how long the others ring. */
export const HANG = { flyMs: 1500, takesAt: 0.45, letsGoMs: 700, openMs: 520, ringMs: 2600 } as const;
/** An owl it knows: how long after the light its lamp opens wide, and when the one in the grass waves and for how long. */
export const KNOWN = { opensMs: 250, wavesAt: 1400, waveMs: 3400 } as const;

/** Where on the grass a lamp may come up. */
export const LAMP_GROUND = { left: 1700, right: 3260, top: 1430, bottom: 2380 } as const;
/** An owl with its light, this far up the room, is beckoned from the bough. */
export const BECKONS_FROM = 1560;
/** Near enough to the gate for the light to fly home. */
export const GATE_MOUTH = { x: 2400, half: 330, y: 1240 } as const;

export type LampMood = 'asleep' | 'shy' | 'bolting' | 'hiding' | 'caught' | 'carried' | 'hanging' | 'hung';

export interface Watched {
  pos: Vec2;
  facing: 1 | -1;
  /** Up the room or down it, and across (room px a second). */
  vx: number;
  vy: number;
  /** Its head is turned right round. */
  lookingBack: boolean;
}

/** How the lamp in the grass is just now. */
export interface GroundLamp {
  /** Where it is held out to; which side of the owl that is. */
  x: number;
  y: number;
  side: 1 | -1;
  /** The sprig's foot; and where it would have the lamp hang. */
  foot: Vec2;
  hook: Vec2;
  /** Out of the grass, 0 to 1 (in the leaves, how far up out of them), and open, 0 to 1. */
  up: number;
  open: number;
  /** Trembling, 0 to 1. */
  tremble: number;
  /** Its light, 0 to 1; and how much of the flower there still is, once its light goes over. */
  light: number;
  flower: number;
  /** How far the line of lights has run from the tree to it, 0 to 1. */
  line: number;
  /** It is in the leaf pile, not the grass. */
  leaves: boolean;
  /** Its hat: on (0), or how far off it has flown (to 1); none, null. */
  hat: number | null;
  /** Where its foot was when it ran, while it does, and how far along that it is (0 to 1). */
  trail: { from: Vec2; k: number } | null;
}

export interface LampFrame {
  ground: GroundLamp;
  /** The tree's blush, 0 to 1. */
  blush: number;
  /** The light between lamp, owl and gate: on its way (0 to 1 of it) from the lamp to the owl, or from the owl to the gate. */
  hop: { to: 'owl' | 'gate'; t: number; lamp?: boolean } | null;
  /** The owl has the light. */
  carried: boolean;
  /** The lamp over the gate: how open; and how much its empty place beckons. */
  own: number;
  beckons: number;
  /** The others ring for it, 1 fading to 0. */
  ring: number;
  /** The sprig: what it is about, how far down from its tip it has blushed, and how far home along the root that has run (0 to 1). */
  hand: { act: SprigAct; pink: number; runs: number };
  /** The twig of the bough over the gate. */
  bough: SprigAct;
}

export type LampEvent = 'pop' | 'duck' | 'spotted' | 'dive' | 'giggle' | 'caught' | 'given' | 'hung';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const mix = (a: Vec2, b: Vec2, k: number): Vec2 => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
/** Up past where it is going, and back to it. */
const spring = (v: number) => {
  const t = clamp01(v);
  return 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
};
const within = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export class ShyLamp {
  mood: LampMood = 'asleep';
  /** What has just happened, for the sound and the owl. */
  onEvent: ((e: LampEvent, x: number) => void) | null = null;
  private at = 0;
  private side: 1 | -1 = 1;
  private x = 2400;
  private y = 1600;
  /** Where its next step takes it, and how far from the owl that is. */
  private toX = 2400;
  private away: number = LAMP.far;
  /** Since when it has been up (or, `null`, is not), since when it has been losing its nerve, and since when it hides; and whether its root is where it will try next. */
  private upAt: number | null = null;
  private nerveAt: number | null = null;
  private hidAt = 0;
  private placed = true;
  /** How far up and out it was as it lost it, and how far it had dared. */
  private had = { up: 1, reach: 1 };
  private stillAt = 0;
  private line = 0;
  private last = 0;
  private toldAt: number | null = null;
  private litAt: number | null = null;

  /** Where it bolted from; how far up it was as it was found; and whether its light went to the gate by itself. */
  private boltFrom: Vec2 | null = null;
  private wasUp = 1;
  private gaveTo: 1 | -1 = -1;
  private alone = false;
  private friendNear = false;
  private readonly peek = new Peek();

  /** `hidden`: it is in the leaves from the start (for looking at it). */
  constructor(
    private readonly knows: boolean,
    private readonly hidden = false,
  ) {
    this.peek.onGiggle = () => this.onEvent?.('giggle', this.x);
  }

  private become(mood: LampMood, now: number): void {
    this.mood = mood;
    this.at = now;
  }

  /** It stands open in the grass, for the owl to find. */
  isUp(now: number): boolean {
    return this.mood === 'shy' && this.upAt !== null && now - this.upAt >= LAMP.upMs * 0.6;
  }

  /** Where its foot is, is where it is to come up: its root may go there. */
  get placedNow(): boolean {
    return this.placed || this.upAt !== null || this.nerveAt !== null;
  }

  /** It is in the leaves, and an owl at `pos` is near enough to have found it. */
  canFind(pos: Vec2): boolean {
    return this.mood === 'hiding' && Math.hypot(pos.x - PILE.from.x, pos.y - PILE.from.y) <= PILE.reach;
  }

  /** Found in the leaves. */
  find(now: number, owl: Vec2): boolean {
    if (this.mood !== 'hiding') return false;
    this.gaveTo = owl.x > SPRIG_FEET.pile.x ? 1 : -1;
    this.become('caught', now);
    this.onEvent?.('caught', this.x);
    return true;
  }

  /** Another owl is as good as upon it, in the leaves. */
  friend(near: boolean): void {
    this.friendNear = near;
  }

  /** Where it hides, while it does or is on its way there. */
  get hidesAt(): Vec2 | null {
    return this.mood === 'hiding' || this.mood === 'bolting' ? { x: PILE.bell, y: PILE.y - 90 } : null;
  }

  caughtFor(now: number): number | null {
    return this.mood === 'caught' && now - this.at < CAUGHT_MS ? now - this.at : null;
  }

  /** One frame. `lit`: the light has run down to the ring. `calm`: it opens and shuts, and neither hops nor trembles. */
  tick(now: number, owl: Watched, lit: boolean, calm = false): LampFrame {
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    if (this.mood === 'asleep' && lit) {
      this.litAt = now;
      this.become(this.knows ? 'hung' : this.hidden ? 'hiding' : 'shy', now);
      this.hidAt = now + LAMP.firstMs - LAMP.hidesMs;
      this.stand(owl);
      if (this.hidden && !this.knows) this.boltFrom = this.intoLeaves();
    }
    if (this.mood === 'shy') this.beShy(now, owl, dt);
    if (this.mood === 'bolting') this.bolt(now, calm);
    // It hides hoping to be found: by a look round close by, or by an owl that walks right into it.
    if (this.mood === 'hiding' && ((owl.lookingBack && this.canFind(owl.pos)) || Math.hypot(owl.pos.x - PILE.bell, owl.pos.y - PILE.y) < WALKS_IN)) this.find(now, owl.pos);
    // An owl that has gone to the gate without looking: nobody goes without their light.
    if (this.mood === 'hiding' && this.atGate(owl) && owl.pos.y < BY_THE_TUNNEL) {
      this.alone = true;
      this.become('hanging', now);
    }
    if (this.mood === 'caught' && now - this.at >= FOUND.hopsAt + FOUND.hopMs) {
      if (now - this.at >= CAUGHT_MS || this.atGate(owl)) this.become('carried', this.at);
    }
    if (this.mood === 'carried' && this.atGate(owl)) this.become('hanging', now);
    if (this.mood === 'hanging' && now - this.at >= HANG.flyMs) {
      this.become('hung', now);
      this.onEvent?.('hung', GATE_MOUTH.x);
    }
    return this.drawn(now, dt, calm, owl);
  }

  /** Its foot in the leaves, its bell hanging toward the ring; and where it was before. */
  private intoLeaves(): Vec2 {
    const from = { x: this.x, y: this.y };
    this.x = PILE.x;
    this.y = PILE.y;
    this.side = 1;
    return from;
  }

  /** Its run through the grass, and into the leaves at the end. */
  private bolt(now: number, calm: boolean): void {
    if (now - this.at < RUNS_AT + BOLT.runMs && !calm) return;
    this.intoLeaves();
    this.become('hiding', now);
    this.onEvent?.('dive', this.x);
  }

  private atGate(owl: Watched): boolean {
    return owl.pos.y < GATE_MOUTH.y && Math.abs(owl.pos.x - GATE_MOUTH.x) < GATE_MOUTH.half;
  }

  /** Behind the owl's back, `away` off, where there is grass; there being none that side, on the other. */
  private stand(owl: Watched): void {
    const { left, right, top, bottom } = LAMP_GROUND;
    this.side = owl.facing === 1 ? -1 : 1;
    if (owl.pos.x + this.side * LAMP.near < left || owl.pos.x + this.side * LAMP.near > right) this.side = this.side === 1 ? -1 : 1;
    this.x = within(owl.pos.x + this.side * this.away, left, right);
    this.toX = this.x;
    this.y = within(owl.pos.y - LAMP.back, top, bottom);
  }

  private beShy(now: number, owl: Watched, dt: number): void {
    if (this.nerveAt !== null) {
      if (now - this.nerveAt < NERVE.ms) return;
      this.nerveAt = null;
      this.goUnder(now);
      return;
    }
    if (this.upAt === null) {
      // On its way already under the grass, so that the whole of its root is there before it comes up.
      if (!this.placed && now - this.hidAt >= LAMP.goesMs) {
        this.placed = true;
        this.away = LAMP.far;
        this.stand(owl);
      }
      if (now - this.hidAt < LAMP.hidesMs) return;
      const was = { x: this.x, y: this.y };
      this.away = LAMP.far;
      this.stand(owl);
      // The owl has gone somewhere else meanwhile: after it, once more.
      if (Math.hypot(this.x - was.x, this.y - was.y) > 110) {
        this.hidAt = now - LAMP.hidesMs + 420;
        return;
      }
      this.upAt = now;
      this.stillAt = now;
      this.onEvent?.('pop', this.x);
      return;
    }
    if (owl.lookingBack && this.isUp(now)) {
      this.boltFrom = this.foot();
      this.become('bolting', now);
      this.onEvent?.('spotted', this.x);
      return;
    }
    const d = { x: this.x - owl.pos.x, y: this.y - owl.pos.y };
    const far = Math.hypot(d.x, d.y);
    const coming = far > 0 ? (owl.vx * d.x + owl.vy * d.y) / far : 0;
    // Its own way of turning its head to look round (either side, on the way to right round) scares nobody: only a turn of the owl itself.
    const seen = owl.facing === Math.sign(d.x) && far < LAMP.far * 1.9;
    if (seen || (coming > LAMP.charge && far < LAMP.scared)) {
      const f = this.offered(now);
      this.had = { up: f.up, reach: f.reach };
      this.upAt = null;
      this.nerveAt = now;
      this.onEvent?.('duck', this.x);
      return;
    }
    // The owl has gone off: it follows, under the grass.
    if (far > LAMP.far * 2.1) {
      this.upAt = null;
      this.goUnder(now);
      this.onEvent?.('duck', this.x);
      return;
    }
    if (Math.hypot(owl.vx, owl.vy) > 30) this.stillAt = now;
    else if (now - this.stillAt >= LAMP.stepMs && Math.abs(d.x) > LAMP.near) {
      this.away = Math.max(LAMP.near, Math.abs(d.x) - LAMP.step);
      this.toX = within(owl.pos.x + this.side * this.away, LAMP_GROUND.left, LAMP_GROUND.right);
      this.stillAt = now;
    }
    // A step is one quick stretch, not a slide.
    this.x += (this.toX - this.x) * Math.min(1, dt * 11);
  }

  private goUnder(now: number): void {
    this.hidAt = now;
    this.placed = false;
  }

  /** Its foot, behind the lamp it holds out. */
  private foot(): Vec2 {
    return { x: this.x + this.side * HELD_OUT.foot.x, y: this.y - HELD_OUT.foot.y };
  }

  /** Coming up, then holding it out: how far each has got. */
  private offered(now: number): { up: number; reach: number } {
    const u = this.upAt === null ? 0 : (now - this.upAt) / LAMP.upMs;
    return { up: smooth(u), reach: smooth((u - 0.75) / 0.8) };
  }

  /** How near it has dared, 0 to 1. */
  private dared(): number {
    return clamp01((LAMP.far - this.away) / (LAMP.far - LAMP.near));
  }

  private drawn(now: number, dt: number, calm: boolean, owl: Watched): LampFrame {
    const t = now - this.at;
    const foot = this.foot();
    const g: GroundLamp = { x: this.x, y: this.y, side: this.side, foot, hook: { x: 0, y: 0 }, up: 0, open: 0, tremble: 0, light: 0, flower: 1, line: 0, leaves: false, hat: null, trail: null };
    const f: LampFrame = { ground: g, blush: 0, hop: null, carried: false, own: 0, beckons: 0, ring: 0, hand: { act: 'gone', pink: 0, runs: 0 }, bough: 'gone' };
    let line = 0;
    // `k` 1, held out to the owl as far as it goes; 0, hugged close.
    const holds = (k: number, at: Vec2 = foot) =>
      mix({ x: at.x - this.side * HELD_OUT.hug.x, y: at.y - HELD_OUT.hug.y }, { x: at.x - this.side * HELD_OUT.foot.x, y: at.y + HELD_OUT.foot.y - HELD_OUT.high }, k);
    g.hook = holds(1);
    if (this.mood === 'shy') {
      f.beckons = 0.35;
      line = 1;
      if (this.upAt !== null) {
        const { up, reach } = this.offered(now);
        const dared = this.dared();
        g.up = up;
        g.hook = holds(reach);
        g.open = 0.3 + 0.7 * smooth(reach * 1.3);
        g.light = 0.55 + 0.45 * reach;
        g.tremble = reach < 1 ? 0 : 0.14 + 0.22 * dared;
        f.hand = { act: reach > 0.05 ? 'offers' : 'hugs', pink: 0.1 + 0.16 * dared, runs: 0 };
      } else {
        // Losing its nerve; and then, still hugging it, down into the grass.
        const n = this.nerveAt === null ? NERVE.ms : now - this.nerveAt;
        const h = now - this.hidAt;
        const first = this.litAt !== null && this.hidAt < this.litAt;
        const still = n < NERVE.freezeMs;
        const under = this.nerveAt === null ? smooth(h / LAMP.duckMs) : 0;
        if (this.nerveAt !== null || (!first && !this.placed)) {
          g.up = Math.max(this.had.up, smooth(n / 200)) * (1 - under);
          g.hook = holds(still ? this.had.reach : 0);
          g.open = still ? 1 : 0.62;
          g.light = still ? 1.25 : 0.75;
          g.tremble = 1 - 0.5 * smooth((n - NERVE.freezeMs) / 700);
          if (under < 1) f.hand = { act: still && this.had.reach > 0.3 ? 'offers' : 'hugs', pink: Math.max(0.26, smooth(n / NERVE.blushMs)), runs: 0 };
        }
      }
    } else if (this.mood === 'bolting' && this.boltFrom) {
      const run = clamp01((t - RUNS_AT) / BOLT.runMs);
      const pink = Math.max(0.26, smooth((t - 80) / NERVE.blushMs));
      f.beckons = 0.35;
      line = 1;
      g.up = 1;
      g.foot = { ...this.boltFrom };
      if (run <= 0) {
        const tries = t >= BOLT.freezeMs + BOLT.hugsMs && t < BOLT.freezeMs + BOLT.hugsMs + BOLT.triesMs;
        const out = t < BOLT.freezeMs ? 1 : tries ? BOLT.tries : 0;
        g.hook = holds(out, g.foot);
        g.hook.y -= t < BOLT.freezeMs ? 26 * Math.sin(clamp01(t / 300) * Math.PI) : 0;
        g.open = out > 0 ? 1 : 0.62;
        // The gasp: a beat brighter than it has ever been.
        g.light = (out > 0 ? 1 : 0.8) + 0.7 * Math.exp(-(((t - 120) / 150) ** 2));
        g.tremble = tries ? 0.7 : 1;
        f.hand = { act: out > 0 ? 'offers' : 'hugs', pink, runs: 0 };
      } else {
        const p = boltAt(smooth(run), this.boltFrom);
        const dive = clamp01((run * BOLT.runMs - BOLT.runMs + BOLT.diveMs) / BOLT.diveMs);
        // In quick little hops, and a last one into the leaves.
        const hop = BOLT.hop * Math.abs(Math.sin(run * Math.PI * BOLT.hops)) * (1 - dive) + 40 * Math.sin(dive * Math.PI);
        g.foot = p;
        g.y = p.y + HELD_OUT.foot.y;
        this.side = 1;
        g.side = 1;
        g.hook = holds(0, p);
        g.hook.y -= hop - 70 * dive;
        g.open = 0.5;
        g.light = 0.75;
        g.tremble = 0.4;
        g.trail = { from: this.boltFrom, k: smooth(run) };
        f.hand = { act: 'flees', pink, runs: 0 };
      }
    } else if (this.mood === 'hiding') {
      const p = this.peek.tick(now, owl, { x: PILE.bell, y: PILE.y - 90 }, this.friendNear, calm);
      const inIt = smooth(t / 400);
      this.wasUp = p.up;
      g.leaves = true;
      g.foot = { ...SPRIG_FEET.pile };
      // From the start in there (for looking at it), nobody has just put it there.
      const put = this.hidden || calm ? STUFFS.ms : t;
      g.hat = put < STUFFS.hatAt ? null : 0;
      const act = put < STUFFS.ms ? 'cowers' : hidingAct(p);
      g.up = HIDE.shows * 0.5 + (Math.min(p.up, put < STUFFS.ms ? HIDE.shows : 1) - HIDE.shows * 0.5) * inIt;
      // Up, it holds it out of the leaves toward the owl, half as far as it means to.
      const out = act === 'offers' ? smooth((g.up - HIDE.shows) / (1 - HIDE.shows)) : 0;
      g.hook = inLeaves(g.up, out);
      g.hook.y -= p.jump;
      g.open = 0.4 + 0.5 * smooth((g.up - 0.5) / 0.3);
      g.light = 0.6 + 0.4 * smooth((g.up - 0.4) / 0.4);
      g.tremble = Math.max(p.shiver, 0.16);
      f.hand = { act, pink: act === 'cowers' ? 0.8 : 0.34, runs: 0 };
      f.beckons = 0.35;
    } else if (this.mood === 'caught' || (this.mood === 'carried' && t < CAUGHT_MS + 2000)) {
      // Up out of the leaves with it, its hat left in the air; it hangs its head; and holds the lamp out to the owl.
      const out = smooth(t / 240);
      const gives = t >= FOUND.givesAt;
      g.leaves = true;
      g.foot = { ...SPRIG_FEET.pile };
      g.hat = calm || t >= HAT_OFF_MS ? null : t / HAT_OFF_MS;
      g.up = this.wasUp + (1 - this.wasUp) * out;
      g.hook = gives ? { x: g.foot.x + this.gaveTo * GIVES.x, y: g.foot.y - GIVES.y } : inLeaves(g.up, 0.2);
      if (!gives) g.hook.y += (calm ? 0 : -46 * Math.sin(clamp01(t / 420) * Math.PI)) + 34 * smooth((t - FOUND.freezeMs) / 300);
      g.flower = 1 - smooth((t - FOUND.hopsAt) / FOUND.foldMs);
      g.open = 1;
      g.tremble = t < FOUND.freezeMs ? 0 : 0.35 * (1 - smooth((t - FOUND.givesAt) / 500));
      // The gasp: a beat brighter than it has ever been.
      g.light = g.flower * (1 + 0.9 * Math.exp(-(((t - 120) / 150) ** 2)));
      if (t >= FOUND.hopsAt && t < FOUND.hopsAt + FOUND.hopMs) f.hop = { to: 'owl', t: (t - FOUND.hopsAt) / FOUND.hopMs };
      f.carried = t >= FOUND.hopsAt + FOUND.hopMs;
      f.beckons = 0.35 + 0.65 * smooth((t - FOUND.hopsAt) / 900);
      f.hand = {
        act: t < FOUND.freezeMs ? 'offers' : !gives ? 'droops' : t < FOUND.hopsAt + FOUND.openMs ? 'gives' : t < FOUND.sinksAt + 900 ? 'waves' : 'gone',
        pink: Math.max(0.34, smooth((t - FOUND.tipAt) / FOUND.tipMs)),
        runs: smooth((t - FOUND.runsAt) / FOUND.runMs),
      };
    } else if (this.mood === 'carried') {
      f.carried = true;
      f.beckons = 1;
    } else if (this.mood === 'hanging') {
      f.hop = { to: 'gate', t: clamp01(t / HANG.flyMs), ...(this.alone ? { lamp: true } : {}) };
      f.beckons = 1 - f.hop.t;
      f.bough = 'takes';
    } else if (this.mood === 'hung') {
      if (this.knows) {
        f.own = 0.3 + 0.7 * (calm ? smooth(t / HANG.openMs) : spring((t - KNOWN.opensMs) / HANG.openMs));
        const w = t - KNOWN.wavesAt;
        if (w > 0 && w < KNOWN.waveMs) {
          // Empty handed: this owl's light hangs over the gate already, and the one that hides today is not its own.
          f.hand.act = 'waves';
        }
      } else {
        f.own = calm ? smooth(t / HANG.openMs) : Math.max(0, spring(t / HANG.openMs));
        f.ring = 1 - smooth(t / HANG.ringMs);
        if (t < HANG.letsGoMs) f.bough = 'takes';
      }
    }
    if (f.carried && owl.pos.y < BECKONS_FROM) f.bough = 'beckons';
    f.blush = this.blushAt(now);
    this.line += within(line - this.line, -LAMP.lineBack * dt, LAMP.lineOut * dt);
    g.line = this.line;
    return f;
  }

  private foundAt: number | null = null;
  private blushAt(now: number): number {
    if (this.mood === 'caught') this.foundAt ??= this.at;
    if (this.foundAt === null) return 0;
    const t = now - this.foundAt - FOUND.treeAt;
    if (t <= 0) return 0;
    const up = smooth(t / FOUND.climbMs);
    return up * (1 - (1 - FOUND.blushRest) * smooth((t - FOUND.blushHoldMs) / FOUND.blushFadeMs));
  }

  /** Whether an owl may be told of it: it has been up a while; and not said all the time. */
  hint(now: number): boolean {
    if (!this.isUp(now) || this.upAt === null || now - this.upAt < LAMP.hintMs) return false;
    if (this.toldAt === null || now - this.toldAt >= LAMP.hintForMs + LAMP.hintRestMs) this.toldAt = now;
    return now - this.toldAt < LAMP.hintForMs;
  }
}

/** Where the lamp hangs in the leaves, right up and right down (room px), and how far out of them toward the ring it is held. */
const IN_LEAVES = { high: 1452, low: 1574, out: 70 } as const;
function inLeaves(up: number, out: number): Vec2 {
  return { x: PILE.bell - IN_LEAVES.out * out, y: IN_LEAVES.low + (IN_LEAVES.high - IN_LEAVES.low) * up };
}
/** Given: how far from the sprig's foot it is held out, over the leaves. */
const GIVES = { x: 206, y: 146 } as const;

/** An owl up the path past here is on its way out by the gate. */
const BY_THE_TUNNEL = 880;
/** An owl this near to where it stands in the leaves has walked right into it. */
const WALKS_IN = 176;

/** The way its foot goes from `from` to the leaves, `k` of the way along: round behind the ring from its far side, and over the log, through the grass. */
export function boltAt(k: number, from: Vec2): Vec2 {
  const mid = from.x < 2400 ? { x: 2900, y: 1130 } : { x: 3080, y: 1400 };
  const a = (1 - k) ** 2;
  const b = 2 * (1 - k) * k;
  return { x: a * from.x + b * mid.x + k * k * SPRIG_FEET.pile.x, y: a * from.y + b * mid.y + k * k * SPRIG_FEET.pile.y };
}

/** This device has a friend in the tree (localStorage): the key is as old as the friendship. */
const FRIEND_KEY = 'owlpark.treeFriend';

/** Whether this device's owl has been given its lamp before. `?meet=1` meets the tree for the first time again. */
export function treeKnows(storage: Pick<Storage, 'getItem'> | null, search: string = globalThis.location?.search ?? ''): boolean {
  if (new URLSearchParams(search).get('meet') === '1') return false;
  // Hidden somewhere for looking at: as on any later day.
  const hidden = hideFlag(search);
  if (hidden) return hidden !== 'leaves';
  try {
    return storage?.getItem(FRIEND_KEY) === '1';
  } catch {
    return false;
  }
}

export function treeMeets(storage: Pick<Storage, 'setItem'> | null): void {
  try {
    storage?.setItem(FRIEND_KEY, '1');
  } catch {
    // A page that may not store anything meets the tree again next time.
  }
}
