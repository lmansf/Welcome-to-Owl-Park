/**
 * The tree's own hand in the new lobby. It is the tree that is shy, and this is how it shows: the smallest, leafiest
 * sprig of its root comes up out of the grass behind an owl with the owl's lamp held out in its curled tip, as a child
 * holds a present; whips it behind itself when it is looked at; pulls it off through the grass to the leaves when it is
 * caught, stuffs it in, pats a leaf on top, and stands by being an ordinary twig. Found, it droops and blushes from the
 * tip down, and the blush runs home along the root into the tree. Over the gate a twig of the bough takes the light in.
 *
 * Here is how it stands for each of those, and how it moves from one to the next (`Limb`); shyLamp.ts and hideSpots.ts
 * say which, sprigView.ts draws it. Apart from Phaser. Places are room px, angles degrees (0 to the right, 90 down).
 */
import type { Vec2 } from '@owl-park/shared';

/** What it is about. */
export type SprigAct =
  | 'gone'
  /** The lamp in its curl: held out, behind itself, held up in fright, dragged along. */
  | 'holds'
  | 'hides'
  | 'startles'
  | 'pulls'
  /** Beside a hidden light. */
  | 'stuffs'
  | 'pats'
  | 'twig'
  | 'points'
  | 'peeks'
  /** Found. */
  | 'droops'
  | 'gives'
  | 'waves'
  | 'rests'
  /** From the bough over the gate. */
  | 'beckons'
  | 'takes';

/** How it stands: its foot and tip, which way it leaves the ground and which way its tip points, its leaves (1 held out, 0 hung down), and how much of it is out. */
export interface SprigPose {
  root: Vec2;
  tip: Vec2;
  out: number;
  into: number;
  perk: number;
  shown: number;
}

/** What it stands by: its foot, the hook of the lamp there, which side the owl is, and how big it is. */
export interface SprigPlace {
  root: Vec2;
  lamp: Vec2;
  owl: 1 | -1;
  size: number;
}

const rad = (deg: number) => (deg * Math.PI) / 180;
/** An angle said for the right, on the side asked for. */
const side = (deg: number, s: 1 | -1) => (s === 1 ? deg : 180 - deg);

/** How it stands for what it is about. `now` stirs it, unless `calm`. */
export function poseOf(act: SprigAct, at: SprigPlace, now: number, calm: boolean): SprigPose {
  const { root, lamp, owl, size } = at;
  const from = (x: number, y: number): Vec2 => ({ x: root.x + x * size, y: root.y + y * size });
  const stir = calm ? 0 : Math.sin(now / 760);
  const by: 1 | -1 = lamp.x >= root.x ? 1 : -1;
  const pose = (tip: Vec2, out: number, into: number, perk = 1, shown = 1): SprigPose => ({ root, tip, out, into, perk, shown });
  switch (act) {
    case 'gone':
      return pose(from(owl * 14, -40), -90, side(40, owl), 0.4, 0);
    // Up and over, and down to the lamp.
    case 'holds':
      return pose(lamp, side(-104, by), side(42, by), 0.85 + 0.08 * stir);
    // Bent over away from the owl, its back to it and its leaves spread before what it has.
    case 'hides':
      return pose(lamp, side(-112, by), side(64, by), 1.2);
    case 'startles':
      return pose(from(by * 10, -226), -90, -90 + by * 4, 1.5);
    case 'pulls':
      return pose(lamp, side(-126, by), side(24, by), 0.35);
    case 'stuffs':
    case 'pats': {
      const pat = calm ? 0 : Math.max(0, Math.sin(now / 62)) * 20;
      return pose({ x: lamp.x - by * 4, y: lamp.y - 34 - pat }, side(-106, by), side(74, by), 0.7);
    }
    // As straight as a stick, and as still.
    case 'twig':
      return pose(from(4, -196), -90, -89, 1);
    case 'points':
      return pose(from(-by * 128, -128 + (calm ? 0 : 5 * Math.sin(now / 130))), side(-84, by === 1 ? -1 : 1), side(-14, by === 1 ? -1 : 1), 0.9);
    // Round the edge of what it stands by, to see who is coming.
    case 'peeks':
      return pose(from(owl * (66 + 16 * stir), -146 + 7 * stir), -90 - owl * 12, side(34, owl), 0.8);
    case 'droops':
      return pose(from(owl * (92 + 3 * stir), -74 + 3 * stir), -90 - owl * 10, side(86, owl), 0.1);
    case 'gives':
      return pose(lamp, side(-100, by), side(34, by), 0.75);
    case 'waves':
      return pose(from(owl * 26 + (calm ? 0 : 46 * Math.sin(now / 150)), -188), -90, -90 + (calm ? 0 : 38 * Math.sin(now / 150)), 1.2);
    case 'rests':
      return pose(from(owl * (72 + 5 * stir), -120 + 4 * stir), -90 - owl * 8, side(58, owl), 0.7);
    // Let down out of the bough, its tip crooked: here, here.
    case 'beckons':
      return pose(from(-26 + (calm ? 0 : 10 * Math.sin(now / 420)), 268 + (calm ? 0 : 16 * Math.sin(now / 210))), 118, 84 + (calm ? 0 : 26 * Math.sin(now / 210)), 0.7);
    case 'takes':
      return pose(lamp, 124, 112, 0.9);
  }
}

/** It runs up from its foot in one bend: `n` lengths of it, each its middle, its turn and how long it is. */
export function bones(p: SprigPose, n: number): Array<{ x: number; y: number; turn: number; long: number }> {
  const far = Math.hypot(p.tip.x - p.root.x, p.tip.y - p.root.y);
  const a = Math.max(26, far * 0.52);
  const b = Math.max(20, far * 0.4);
  const p1 = { x: p.root.x + Math.cos(rad(p.out)) * a, y: p.root.y + Math.sin(rad(p.out)) * a };
  const p2 = { x: p.tip.x - Math.cos(rad(p.into)) * b, y: p.tip.y - Math.sin(rad(p.into)) * b };
  const at = (t: number): Vec2 => {
    const u = 1 - t;
    const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] as const;
    return { x: w[0] * p.root.x + w[1] * p1.x + w[2] * p2.x + w[3] * p.tip.x, y: w[0] * p.root.y + w[1] * p1.y + w[2] * p2.y + w[3] * p.tip.y };
  };
  const out: Array<{ x: number; y: number; turn: number; long: number }> = [];
  let was = at(0);
  for (let i = 1; i <= n; i++) {
    const next = at((i / n) * p.shown);
    out.push({ x: (was.x + next.x) / 2, y: (was.y + next.y) / 2, turn: (Math.atan2(next.y - was.y, next.x - was.x) * 180) / Math.PI, long: Math.hypot(next.x - was.x, next.y - was.y) });
    was = next;
  }
  return out;
}

/** From one way of standing to the next, as something springy goes: a little past it and back. In calm motion it only goes there. */
export class Limb {
  pose: SprigPose | null = null;
  private vel = { rx: 0, ry: 0, tx: 0, ty: 0, out: 0, into: 0, perk: 0 };
  private last = 0;

  /** One frame. `grip`: its tip is on what it holds, whatever its spring says. `shown` takes its own time (`grows`, a share a second). */
  tick(now: number, to: SprigPose, grip: boolean, calm: boolean, grows = 3.2): SprigPose {
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    if (!this.pose || this.pose.shown <= 0.01) this.pose = { ...to, root: { ...to.root }, tip: { ...to.tip }, shown: this.pose?.shown ?? 0 };
    const p = this.pose;
    const v = this.vel;
    const [k, c] = calm ? [60, 16] : [210, 19];
    const steps = Math.max(1, Math.ceil(dt / 0.012));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      v.rx += ((to.root.x - p.root.x) * k - v.rx * (c + 8)) * h;
      v.ry += ((to.root.y - p.root.y) * k - v.ry * (c + 8)) * h;
      v.tx += ((to.tip.x - p.tip.x) * k - v.tx * c) * h;
      v.ty += ((to.tip.y - p.tip.y) * k - v.ty * c) * h;
      v.out += (turnTo(p.out, to.out) * k - v.out * c) * h;
      v.into += (turnTo(p.into, to.into) * k - v.into * c) * h;
      v.perk += ((to.perk - p.perk) * k - v.perk * c) * h;
      p.root = { x: p.root.x + v.rx * h, y: p.root.y + v.ry * h };
      p.tip = { x: p.tip.x + v.tx * h, y: p.tip.y + v.ty * h };
      p.out += v.out * h;
      p.into += v.into * h;
      p.perk += v.perk * h;
    }
    p.shown += Math.max(-grows * dt, Math.min(grows * dt, to.shown - p.shown));
    if (grip) {
      p.tip = { ...to.tip };
      v.tx = v.ty = 0;
    }
    return p;
  }
}

/** The short way round from one angle to another. */
function turnTo(from: number, to: number): number {
  return ((((to - from) % 360) + 540) % 360) - 180;
}

/** The ends of the tree's painted roots that it grows out of: by the pool's stones, by the notice board, and where one goes into the leaf pile. */
export const ROOT_ENDS = { left: { x: 1796, y: 1472 }, right: { x: 3012, y: 1372 }, pile: { x: 4080, y: 1366 } } as const satisfies Record<string, Vec2>;
/** Its foot where that root goes into the leaves, and at the bough over the gate. */
export const SPRIG_FEET = { pile: { x: 3822, y: 1562 }, bough: { x: 2478, y: 278 } } as const satisfies Record<string, Vec2>;

/** Where the painted root by the leaves lies: the blush runs home along it, from the sprig's foot up (room px). */
export const PILE_ROOT: readonly Vec2[] = [ROOT_ENDS.pile, { x: 4003, y: 1406 }, { x: 3904, y: 1462 }, { x: 3834, y: 1506 }, SPRIG_FEET.pile];

/** The root's way under the grass from `home` to `to`, wandering a little: `n` + 1 places along it. */
export function rootWay(home: Vec2, to: Vec2, n = 16): Vec2[] {
  const dx = to.x - home.x;
  const dy = to.y - home.y;
  const far = Math.hypot(dx, dy) || 1;
  const wag = Math.min(17, far * 0.045);
  return [...Array(n + 1)].map((_, i) => {
    const k = i / n;
    const w = wag * Math.sin(k * Math.PI * 2.4) * Math.sin(k * Math.PI);
    return { x: home.x + dx * k - (dy / far) * w, y: home.y + dy * k + (dx / far) * w };
  });
}

/** A way with its corners taken off; its ends stay where they are. */
export function eased(way: readonly Vec2[], times = 4): Vec2[] {
  let out = [...way];
  for (let j = 0; j < times; j++) out = out.map((p, i) => (i === 0 || i === out.length - 1 ? p : { x: (out[i - 1]!.x + 2 * p.x + out[i + 1]!.x) / 4, y: (out[i - 1]!.y + 2 * p.y + out[i + 1]!.y) / 4 }));
  return out;
}

/** `n` places spread evenly along a way, each with the way's turn there (never upside down), and how far apart they are. */
export function along(way: readonly Vec2[], n: number): { apart: number; at: Array<{ x: number; y: number; turn: number }> } {
  const runs = way.slice(1).map((p, i) => Math.hypot(p.x - way[i]!.x, p.y - way[i]!.y));
  const all = runs.reduce((a, b) => a + b, 0);
  const at: Array<{ x: number; y: number; turn: number }> = [];
  let i = 0;
  let gone = 0;
  for (let j = 0; j < n; j++) {
    const want = ((j + 0.5) / n) * all;
    while (i < runs.length - 1 && gone + runs[i]! < want) gone += runs[i++]!;
    const [a, b] = [way[i]!, way[i + 1]!];
    const k = runs[i]! > 0 ? (want - gone) / runs[i]! : 0;
    let turn = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    if (turn > 90) turn -= 180;
    else if (turn < -90) turn += 180;
    at.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, turn });
  }
  return { apart: all / n, at };
}
