/**
 * The visitor's own lamp in the new lobby (lobbyLamps.ts; lobbyView.ts draws it), and the sprig of the tree's root
 * that holds it (`hand`; sprig.ts). The tree has a light for every owl, and is too shy to hand this one its own: so it
 * tries when it thinks nobody is looking.
 *
 * - Once the light has run down to the ring, a root humps the grass from the tree's foot, and its sprig comes up behind
 *   the owl's back, on the side it is not facing, holding the lamp out in its curled tip.
 * - While the owl keeps still it dares a little nearer, a step at a time.
 * - The owl turns to face it, or comes at it, and it whips the lamp behind itself, trembling; and a little later it
 *   comes up on the other side.
 * - Only an owl can catch it: by turning its head right round without turning its body. It starts up straight, and pulls
 *   the lamp off through the grass to the leaf pile, stuffs it in, and pats a leaf on top (hideSpots.ts). Then it is
 *   only a twig that happens to stand there; and every time the lamp pops up it pats it down again.
 * - Found there, the sprig droops and blushes, from its tip down and home along the root into the tree; its blossoms
 *   open, and it takes the lamp up and gives the owl its light.
 * - An owl that never looks for it, and goes to the gate, gets its light all the same: it comes flying after.
 * - The owl carries the light. Up the path a twig lets itself down out of the bough over the gate (`bough`), takes the
 *   light in and hangs it in the place kept for it, with everyone else's, in the owl's own colour.
 * - An owl it has met before (kept on this device) finds its lamp already lit; the sprig in the grass only comes up to wave it.
 *
 * The sums of it, apart from Phaser. Times are ms, places room px.
 */
import type { Vec2 } from '@owl-park/shared';
import { HIDE, PILE, Peek, hideFlag, hidingAct } from './hideSpots';
import type { SprigAct } from './sprig';

export const LAMP = {
  /** The light has reached the ring: how long until it first dares. */
  firstMs: 900,
  /** Coming up out of the grass, and ducking down into it. */
  upMs: 620,
  duckMs: 260,
  /** Ducked: how long until it comes up on the other side. */
  hidesMs: 1700,
  /** How far off it comes up, how near it dares, a step, and how long the owl keeps still for one. */
  far: 400,
  near: 215,
  step: 62,
  stepMs: 1500,
  /** It stands a little further back than the owl, so it is not in front of anything the owl is. */
  back: 46,
  /** An owl faster than this straight at it (room px a second), nearer than `scared`, scares it as much as a look. */
  charge: 90,
  scared: 330,
  /** How much of it still shows ducked: it is bad at hiding. */
  tip: 0.42,
  /** The line of lights: how fast it runs out and back (its whole length a second), and how much is left while it hides. */
  lineOut: 1.5,
  lineBack: 2.6,
  lineHid: 0.42,
  /** The words about it: once it has been up this long, for so long, and then not for so long. */
  hintMs: 700,
  hintForMs: 10_000,
  hintRestMs: 4000,
} as const;

/**
 * Caught at the owl's back: it freezes, leaps, and is off to the leaves (its run takes this long from beside the
 * ring; it bobs up this often on the way), and it dives in. In calm motion it is there at once.
 */
export const BOLT = { freezeMs: 520, leapMs: 380, leap: 58, runMs: 2100, bobs: 6, diveMs: 420, trailBack: 0.5 } as const;
/** In the leaves: the sprig is at it for so long, and the hat is on by then. */
export const STUFFS = { ms: 1250, hatAt: 620 } as const;
/** Found in the leaves: its hat flies off, for this long. */
export const HAT_OFF_MS = 1500;

/** Found out, from that moment (ms): it freezes; the sprig blushes from its tip, and the blush runs home along the root; the tree's own climbs; it takes the lamp and leans down; its light hops over; and then the owl has it. */
export const FOUND = { freezeMs: 420, tipAt: 300, tipMs: 800, runsAt: 900, runMs: 650, treeAt: 1350, climbMs: 1400, takesAt: 1250, leansAt: 1500, leanMs: 650, hopsAt: 2150, hopMs: 800, blushHoldMs: 4300, blushFadeMs: 6000, blushRest: 0.1, sinksAt: 3600 } as const;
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

/** How the lamp in the grass is drawn just now. */
export interface GroundLamp {
  /** Its foot; which side of the owl it is on, so which way its bell hangs (toward the owl). */
  x: number;
  y: number;
  side: 1 | -1;
  /** Out of the grass, 0 to 1 (LAMP.tip: only its tip), and open, 0 to 1. */
  up: number;
  open: number;
  /** Leaning toward the owl, 0 to 1; trembling, 0 to 1; waving. */
  lean: number;
  tremble: number;
  waving: boolean;
  /** Its light, 0 to 1. */
  light: number;
  /** How far the line of lights has run from the tree to it, 0 to 1. */
  line: number;
  /** Above its foot, in the air (room px). */
  jump: number;
  /** It is in the leaf pile, not the grass. */
  leaves: boolean;
  /** Its hat: on (0), or how far off it has flown (to 1); none, null. */
  hat: number | null;
  /** Where it bolted from, while the way it went still shows, and how far along that it shows (0 to 1). */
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
  /** Where its next step takes it, how far from the owl that is, and when it took the last. */
  private toX = 2400;
  private away: number = LAMP.far;
  private steppedAt = 0;
  /** Since when it has been up (or, `null`, has ducked) and since when it hides. */
  private upAt: number | null = null;
  private hidAt = 0;
  private stillAt = 0;
  private line = 0;
  private last = 0;
  private toldAt: number | null = null;
  private litAt: number | null = null;

  /** Where it bolted from; how far up it was as it was found; and whether its light went to the gate by itself. */
  private boltFrom: Vec2 | null = null;
  private wasUp = 1;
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

  /** It is in the leaves, and an owl at `pos` is near enough to have found it. */
  canFind(pos: Vec2): boolean {
    return this.mood === 'hiding' && Math.hypot(pos.x - PILE.from.x, pos.y - PILE.from.y) <= PILE.reach;
  }

  /** Found in the leaves. */
  find(now: number, owl: Vec2): boolean {
    if (this.mood !== 'hiding') return false;
    this.side = owl.x > this.x ? -1 : 1;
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

  /** Off through the grass: how far it has run, 0 to 1; and into the leaves at the end. */
  private bolt(now: number, calm: boolean): void {
    const run = now - this.at - BOLT.freezeMs - BOLT.leapMs;
    if (run >= BOLT.runMs || calm) {
      this.intoLeaves();
      this.become('hiding', now);
      this.onEvent?.('dive', this.x);
    }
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
    if (this.upAt === null) {
      if (now - this.hidAt < LAMP.hidesMs) return;
      this.away = LAMP.far;
      this.stand(owl);
      this.upAt = now;
      this.stillAt = now;
      this.onEvent?.('pop', this.x);
      return;
    }
    if (owl.lookingBack && this.isUp(now)) {
      this.boltFrom = { x: this.x, y: this.y };
      this.become('bolting', now);
      this.onEvent?.('spotted', this.x);
      return;
    }
    const d = { x: this.x - owl.pos.x, y: this.y - owl.pos.y };
    const far = Math.hypot(d.x, d.y);
    const coming = far > 0 ? (owl.vx * d.x + owl.vy * d.y) / far : 0;
    // Its own way of turning its head to look round (either side, on the way to right round) scares nobody: only a turn of the owl itself.
    const seen = owl.facing === Math.sign(d.x) && far < LAMP.far * 1.6;
    if (seen || (coming > LAMP.charge && far < LAMP.scared)) return this.duck(now);
    // The owl has gone off: it follows, under the grass.
    if (far > LAMP.far * 1.7) return this.duck(now);
    if (Math.hypot(owl.vx, owl.vy) > 30) this.stillAt = now;
    else if (now - this.stillAt >= LAMP.stepMs && Math.abs(d.x) > LAMP.near) {
      this.away = Math.max(LAMP.near, Math.abs(d.x) - LAMP.step);
      this.toX = within(owl.pos.x + this.side * this.away, LAMP_GROUND.left, LAMP_GROUND.right);
      this.stillAt = now;
      this.steppedAt = now;
    }
    // A step is one quick stretch, not a slide.
    this.x += (this.toX - this.x) * Math.min(1, dt * 11);
  }

  private duck(now: number): void {
    this.upAt = null;
    this.hidAt = now;
    this.onEvent?.('duck', this.x);
  }

  private drawn(now: number, dt: number, calm: boolean, owl: Watched): LampFrame {
    const t = now - this.at;
    const g: GroundLamp = { x: this.x, y: this.y, side: this.side, up: 0, open: 0, lean: 0, tremble: 0, waving: false, light: 0, line: 0, jump: 0, leaves: false, hat: null, trail: null };
    const f: LampFrame = { ground: g, blush: 0, hop: null, carried: false, own: 0, beckons: 0, ring: 0, hand: { act: 'gone', pink: 0, runs: 0 }, bough: 'gone' };
    let line = 0;
    if (this.mood === 'shy') {
      f.beckons = 0.35;
      f.hand.act = this.upAt === null ? (this.litAt !== null && this.hidAt < this.litAt ? 'gone' : 'hides') : 'holds';
      if (this.upAt === null) {
        const h = now - this.hidAt;
        const first = this.litAt !== null && this.hidAt < this.litAt;
        g.up = first ? 0 : LAMP.tip + (1 - LAMP.tip) * (1 - smooth(h / LAMP.duckMs));
        // It goes right under only just before it moves over to the other side.
        if (!first) g.up *= 1 - smooth((h - LAMP.hidesMs + 260) / 220);
        g.light = first ? 0 : 0.3 * (g.up / LAMP.tip > 1 ? 1 : g.up / LAMP.tip);
        g.tremble = first ? 0 : 1 - smooth((h - 900) / 500);
        line = first ? smooth(h / LAMP.hidesMs) : LAMP.lineHid;
      } else {
        const u = (now - this.upAt) / LAMP.upMs;
        g.up = calm ? smooth(u) : Math.max(0, spring(u));
        g.open = smooth((u - 0.55) / 0.7);
        g.light = 0.3 + 0.7 * g.open;
        g.lean = 0.35 * clamp01((LAMP.far - this.away) / (LAMP.far - LAMP.near)) + (calm ? 0 : 0.4 * Math.sin(Math.PI * clamp01((now - this.steppedAt) / 420)));
        line = 1;
      }
    } else if (this.mood === 'bolting' && this.boltFrom) {
      const leap = clamp01((t - BOLT.freezeMs) / BOLT.leapMs);
      const run = clamp01((t - BOLT.freezeMs - BOLT.leapMs) / BOLT.runMs);
      f.beckons = 0.35;
      f.hand.act = run <= 0 ? 'startles' : 'pulls';
      g.open = 1 - 0.8 * smooth(leap * 1.4 - 0.4);
      g.light = 1 + 0.9 * Math.exp(-(((t - 120) / 150) ** 2));
      g.tremble = t < BOLT.freezeMs ? 0.5 : 0;
      g.up = 1;
      if (run <= 0) g.jump = BOLT.leap * Math.sin(leap * Math.PI);
      else {
        const p = boltAt(smooth(run), this.boltFrom);
        const next = boltAt(smooth(Math.min(1, run + 0.02)), this.boltFrom);
        Object.assign(g, p);
        g.side = next.x >= p.x ? -1 : 1;
        // Down among the blades, and it cannot help bobbing up to see whether it is followed; and the dive at the end.
        const dive = clamp01((run * BOLT.runMs - BOLT.runMs + BOLT.diveMs) / BOLT.diveMs);
        g.up = LAMP.tip + 0.24 * Math.abs(Math.sin(run * Math.PI * BOLT.bobs)) * (1 - dive);
        g.jump = 70 * Math.sin(dive * Math.PI);
        g.lean = -0.5;
        g.light = 0.75;
        g.open = 0.2;
        g.trail = { from: this.boltFrom, k: smooth(run) };
      }
      line = run > 0 ? 0 : 1;
    } else if (this.mood === 'hiding') {
      const p = this.peek.tick(now, owl, { x: PILE.bell, y: PILE.y - 90 }, this.friendNear, calm);
      const inIt = smooth(t / 500);
      this.wasUp = p.up;
      g.leaves = true;
      // From the start in there (for looking at it), nobody has just put it there.
      const put = this.hidden || calm ? STUFFS.ms : t;
      g.hat = put < STUFFS.hatAt ? null : 0;
      f.hand.act = put < STUFFS.ms ? 'stuffs' : hidingAct(p, now, owl, PILE.from);
      g.up = HIDE.shows * 0.4 + (Math.min(p.up, put < STUFFS.ms ? HIDE.shows : 1) - HIDE.shows * 0.4) * inIt;
      g.open = 0.2 + 0.65 * smooth((p.up - 0.5) / 0.3);
      g.light = 0.55 + 0.45 * smooth((p.up - 0.4) / 0.4);
      g.lean = calm ? 0.2 : 0.35 + 0.5 * Math.sin(now / 620) * smooth((p.up - 0.6) / 0.3);
      g.tremble = p.shiver;
      g.jump = p.jump;
      f.beckons = 0.35;
      if (this.boltFrom) g.trail = { from: this.boltFrom, k: 1 };
    } else if (this.mood === 'caught' || (this.mood === 'carried' && t < CAUGHT_MS + 2000)) {
      // Out of the leaves with a leap, its hat left in the air.
      const out = smooth(t / 240);
      g.leaves = true;
      g.jump = calm ? 0 : 46 * Math.sin(clamp01(t / 420) * Math.PI);
      g.hat = calm || t >= HAT_OFF_MS ? null : t / HAT_OFF_MS;
      if (this.boltFrom && t < FOUND.sinksAt) g.trail = { from: this.boltFrom, k: 1 };
      g.up = (this.wasUp + (1 - this.wasUp) * out) * (1 - smooth((t - FOUND.sinksAt) / 700));
      const gave = smooth((t - FOUND.hopsAt) / 300);
      g.open = 1 - 0.75 * smooth((t - FOUND.sinksAt + 400) / 500);
      g.lean = t < FOUND.leansAt ? 0.35 : 0.35 + 0.65 * smooth((t - FOUND.leansAt) / FOUND.leanMs) * (1 - smooth((t - FOUND.sinksAt + 500) / 500));
      g.tremble = t < FOUND.freezeMs ? 0 : 0.3 * (1 - smooth((t - FOUND.leansAt) / 300));
      // The gasp: a beat brighter than it has ever been.
      g.light = (1 + 0.9 * Math.exp(-(((t - 120) / 150) ** 2))) * (1 - 0.92 * gave);
      if (t >= FOUND.hopsAt && t < FOUND.hopsAt + FOUND.hopMs) f.hop = { to: 'owl', t: (t - FOUND.hopsAt) / FOUND.hopMs };
      f.carried = t >= FOUND.hopsAt + FOUND.hopMs;
      f.beckons = 0.35 + 0.65 * smooth((t - FOUND.hopsAt) / 900);
      f.hand = {
        act: t < FOUND.freezeMs ? 'startles' : t < FOUND.takesAt ? 'droops' : t < FOUND.sinksAt ? 'gives' : t < FOUND.sinksAt + 900 ? 'waves' : 'gone',
        pink: smooth((t - FOUND.tipAt) / FOUND.tipMs),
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
          g.up = smooth(w / LAMP.upMs) * (1 - smooth((w - KNOWN.waveMs + 500) / 450));
          g.open = smooth((w - 250) / 400);
          g.light = g.open;
          g.waving = true;
          f.hand.act = 'holds';
          line = 1;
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

/** An owl up the path past here is on its way out by the gate. */
const BY_THE_TUNNEL = 880;
/** An owl this near to where it stands in the leaves has walked right into it. */
const WALKS_IN = 176;

/** The way it is pulled from `from` to the leaves, `k` of the way along: round behind the ring from its far side, and over the log, through the grass. */
export function boltAt(k: number, from: Vec2): Vec2 {
  const mid = from.x < 2400 ? { x: 2900, y: 1130 } : { x: 3080, y: 1400 };
  const a = (1 - k) ** 2;
  const b = 2 * (1 - k) * k;
  return { x: a * from.x + b * mid.x + k * k * PILE.x, y: a * from.y + b * mid.y + k * k * PILE.y };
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
