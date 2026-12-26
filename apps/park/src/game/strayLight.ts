/**
 * What gives the shy tree away (shyTree.ts): its light. The tree hides, but the light it left on is part of
 * it and is not shy at all. While the tree peeps, a puddle of light slips out of the gate and hops down the
 * path to see who has come: clumsy hops with a rest after each, in plain sight all the way, and always
 * stopping well short of the owl. When the tree hides, the light starts, then scrambles for home. Once the
 * tree has been caught it has what it wanted: it never follows an owl about, it goes on ahead and shows it in.
 *
 * No Phaser here, so it can be tested; lobbyView.ts draws it.
 */
import type { Vec2 } from '@owl-park/shared';

export const STRAY = {
  /** A hop toward the owl: how far (room px), how long, how high, and the rest after it (ms). */
  hop: 150,
  hopMs: 460,
  high: 58,
  restMs: 420,
  /** It stops this far short of the owl. */
  short: 300,
  /** Startled this long, then home in hops this much quicker. */
  startMs: 260,
  scramble: 2.6,
} as const;

/** Where it lives, where the path leaves the gate's roots, where it waits to show an owl in, and just inside the gate. */
export const STRAY_AT = { home: { x: 2400, y: 700 }, path: { x: 2400, y: 1240 }, waits: { x: 2400, y: 1130 }, gate: { x: 2400, y: 790 } } as const;

/** The light as it is drawn: where it lies, how high off the ground it is, how flat (1: as it lies at rest) and whether it shows at all. */
export interface Puddle {
  x: number;
  y: number;
  z: number;
  flat: number;
  shown: boolean;
  /** It just came down from a hop here. */
  landed: boolean;
}

export type StrayMood = 'hidden' | 'peeping' | 'caught' | 'friend';

export class StrayLight {
  private pos: Vec2 = { ...STRAY_AT.home };
  private from: Vec2 = { ...STRAY_AT.home };
  private to: Vec2 = { ...STRAY_AT.home };
  /** How far through the hop it is on, or the rest after it (ms). */
  private t = 0;
  private hopping = false;
  private startled = 0;
  private was: StrayMood = 'hidden';
  private last: number | null = null;

  /** One frame: what the tree is doing, and where the owl is. */
  tick(now: number, mood: StrayMood, owl: Vec2): Puddle {
    const dt = this.last === null ? 0 : Math.min(100, Math.max(0, now - this.last));
    this.last = now;
    if (mood !== this.was) {
      // Seen: it starts where it is, then runs for it.
      if (mood === 'hidden' || mood === 'caught') this.startled = STRAY.startMs;
      this.was = mood;
    }
    const quick = mood === 'hidden' || mood === 'caught' ? STRAY.scramble : 1;
    if (this.startled > 0 && !this.hopping) {
      this.startled -= dt;
      // Up on its toes.
      return this.drawn(0, 0.62, false);
    }
    this.t += dt * quick;
    if (this.hopping) {
      if (this.t < STRAY.hopMs) {
        const k = this.t / STRAY.hopMs;
        this.pos = { x: this.from.x + (this.to.x - this.from.x) * k, y: this.from.y + (this.to.y - this.from.y) * k };
        const up = 4 * k * (1 - k);
        return this.drawn(up * STRAY.high * (quick > 1 ? 0.5 : 1), 1 - 0.3 * up, false);
      }
      this.pos = { ...this.to };
      this.hopping = false;
      this.t = 0;
      return this.drawn(0, 1.25, true);
    }
    const next = this.next(mood, owl);
    if (next && this.t >= STRAY.restMs * (quick > 1 ? 0.15 : 1)) {
      this.from = { ...this.pos };
      this.to = next;
      this.hopping = true;
      this.t = 0;
      return this.drawn(0, 1.1, false);
    }
    // A friend waiting to show the way bounces on the spot.
    if (!next && mood === 'friend') {
      const up = Math.abs(Math.sin(now / 330));
      return this.drawn(up * 26, 1.12 - 0.26 * up, false);
    }
    return this.drawn(0, 1 + 0.25 * Math.max(0, 1 - this.t / 220) + 0.03 * Math.sin(now / 300), false);
  }

  private drawn(z: number, flat: number, landed: boolean): Puddle {
    const home = Math.hypot(this.pos.x - STRAY_AT.home.x, this.pos.y - STRAY_AT.home.y);
    return { ...this.pos, z, flat, shown: home > 30, landed: landed && home > 30 };
  }

  /** Where its next hop comes down, or null to stay where it is. */
  private next(mood: StrayMood, owl: Vec2): Vec2 | null {
    if (mood === 'peeping') {
      // Down the path first, then toward the owl; and no nearer than `short`.
      if (Math.hypot(owl.x - this.pos.x, owl.y - this.pos.y) <= STRAY.short + 20) return null;
      const goal = this.pos.y < STRAY_AT.path.y - 10 && owl.y > STRAY_AT.path.y ? STRAY_AT.path : owl;
      return this.hopTo(goal, goal === owl ? STRAY.short : 0);
    }
    if (mood === 'friend') {
      const near = Math.hypot(owl.x - STRAY_AT.waits.x, owl.y - STRAY_AT.waits.y) < 420 || owl.y < STRAY_AT.waits.y;
      return this.hopTo(near ? STRAY_AT.gate : STRAY_AT.waits, 0);
    }
    return this.hopTo(this.pos.y > STRAY_AT.path.y + 10 ? STRAY_AT.path : STRAY_AT.home, 0);
  }

  /** A hop toward `goal`, ending `short` of it; null when it is as near as it goes. */
  private hopTo(goal: Vec2, short: number): Vec2 | null {
    const dx = goal.x - this.pos.x;
    const dy = goal.y - this.pos.y;
    const d = Math.hypot(dx, dy);
    const go = Math.min(STRAY.hop, d - short);
    if (go < 12) return null;
    return { x: this.pos.x + (dx / d) * go, y: this.pos.y + (dy / d) * go };
  }
}
