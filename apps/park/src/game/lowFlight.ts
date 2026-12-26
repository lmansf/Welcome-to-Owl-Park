/**
 * How an owl gets about in the painted lobby: as owls do on the ground. A step or two is a hop, both feet
 * off the grass and down again; any further and it opens its wings and skims along low over it, a beat now
 * and then, its shadow on the grass under it, and puts its feet out to land. It is where its walk says it is
 * the whole way, at a walk's pace: only the drawing leaves the ground (Owl.ts), so nothing is sent and the
 * room and every other page know nothing of it. In calm motion it walks as it always has.
 *
 * No Phaser here, so it can be tested.
 */
import { WING_TURN } from './airTrack';

export const LOW = {
  /** The hop: how long (ms) and how high (room px). */
  hopMs: 330,
  hop: 34,
  /** Skimming: how high, how it rises and dips, and how long it takes to get there (ms). */
  high: 52,
  dip: 6,
  dipMs: 1500,
  riseMs: 420,
  /** Its wings: a beat this long (ms), this often. */
  beatMs: 380,
  beatEveryMs: 1050,
  /** With this far to go (room px) it starts down; and from any height it is down in this long (ms). */
  land: 120,
  downMs: 300,
  /** How far it leans the way it goes (radians). */
  lean: 0.13,
} as const;

export interface LowPose {
  /** How high it is drawn (room px). */
  z: number;
  /** Its wings are open: how they are turned, and whether they are beating. Null: folded, its feet under it. */
  wings: { turn: number; beating: boolean } | null;
  /** How long and thin (over 1) or short and wide (under 1) it is drawn. */
  tall: number;
  /** How far it leans the way it goes (0..1). */
  lean: number;
  /** How far its feet hang below where they stand (0..1), while its wings are folded. */
  dangle: number;
}

type Mode = 'ground' | 'hop' | 'skim' | 'down';

const smooth = (t: number) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};

export class LowFlight {
  mode: Mode = 'ground';
  private t = 0;
  private z = 0;
  private from = 0;
  private lean = 0;
  /** Coming down onto where it is going: with how far to go it started down. */
  private arriving = false;
  private landFrom = 1;
  /** It just came down (ms ago). */
  private downAt = Number.POSITIVE_INFINITY;

  /** Down at once, as when its own flight takes over. */
  reset(): void {
    this.mode = 'ground';
    this.z = 0;
    this.lean = 0;
    this.arriving = false;
    this.downAt = Number.POSITIVE_INFINITY;
  }

  private go(mode: Mode): void {
    this.mode = mode;
    this.t = 0;
    this.from = this.z;
  }

  /** One frame of `dtMs`: whether it is on the move, and how far it has to go (room px). Null while it only stands. */
  tick(dtMs: number, moving: boolean, left: number): LowPose | null {
    this.t += dtMs;
    this.downAt += dtMs;
    const on = moving && left > 1;
    const aim = this.mode === 'skim' ? 1 : this.mode === 'hop' ? 0.5 : 0;
    this.lean += (aim - this.lean) * Math.min(1, dtMs / 110);
    if (this.mode === 'ground') {
      if (!on) {
        const k = 1 - this.downAt / 200;
        return k > 0 ? { z: 0, wings: null, tall: 1 - 0.1 * k * k, lean: this.lean, dangle: 0 } : null;
      }
      // A last few inches are no hop.
      if (left < 20) return null;
      this.go('hop');
    }
    if (this.mode === 'hop') {
      const k = this.t / LOW.hopMs;
      if (k >= 1) {
        this.z = 0;
        this.downAt = 0;
        // Far still to go: up again on open wings.
        const skims = on && left > LOW.land * 1.5;
        this.go(skims ? 'skim' : on ? 'hop' : 'ground');
        return { z: 0, wings: skims ? { turn: WING_TURN.up, beating: true } : null, tall: 0.9, lean: this.lean, dangle: 0 };
      }
      const up = 4 * k * (1 - k);
      this.z = LOW.hop * up;
      return { z: this.z, wings: null, tall: 0.94 + 0.12 * up, lean: this.lean, dangle: up };
    }
    if (this.mode === 'skim') {
      if (!on || left < LOW.land) {
        this.go('down');
        this.landFrom = Math.max(1, left);
      }
      else {
        const up = smooth(this.t / LOW.riseMs);
        this.z = this.from + (LOW.high - this.from) * up + LOW.dip * up * Math.sin((this.t / LOW.dipMs) * 2 * Math.PI);
        const beat = this.t % LOW.beatEveryMs;
        const beating = beat < LOW.beatMs;
        const swing = 0.5 - 0.5 * Math.cos((2 * Math.PI * beat) / LOW.beatMs);
        return { z: this.z, wings: { turn: beating ? WING_TURN.up + (WING_TURN.down - WING_TURN.up) * swing : WING_TURN.glide, beating }, tall: 1, lean: this.lean, dangle: 0 };
      }
    }
    // Coming down: wings up and back to slow it, feet out. To where it is going, just as it gets there; let go of anywhere else, in its own time.
    const arrives = on && left < LOW.land;
    if (!arrives && this.arriving) this.go('down');
    this.arriving = arrives;
    const k = arrives ? 1 - left / this.landFrom : this.t / LOW.downMs;
    if (k >= 0.97) {
      this.z = 0;
      this.downAt = 0;
      this.arriving = false;
      this.go('ground');
      return { z: 0, wings: null, tall: 0.9, lean: this.lean, dangle: 0 };
    }
    this.z = this.from * (1 - smooth(k));
    // Off again before its feet are down.
    if (on && left > LOW.land * 1.5) this.go('skim');
    return { z: this.z, wings: { turn: WING_TURN.up * 0.8, beating: false }, tall: 1.04, lean: this.lean * 0.4, dangle: 0 };
  }
}
