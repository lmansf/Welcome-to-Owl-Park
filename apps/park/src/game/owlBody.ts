/**
 * A painted owl's body as it gets about the lobby: weight, not a picture being moved. Everything here is
 * the drawing's own: where the owl is, its walk says (Owl.ts), and nothing is sent.
 *
 * - A few steps are walked: each foot lifts, reaches and is set down in its turn, and the body rolls over
 *   the one that stands.
 * - Any further it crouches, springs off on its wings and skims low over the grass: a stroke pushes it up,
 *   between strokes it sinks a little. It throws its wings up and leans back to land, gives at the knees,
 *   and its feathers settle after it.
 * - Its head goes first and stays level: it looks where it is about to go before the body comes round,
 *   and holds still while the body rolls and tips under it. Its tufts and wing tips come a beat late.
 * - Standing, it breathes, shifts its weight from foot to foot, glances about and now and then shakes out
 *   its feathers. It can be startled, look at something, or be delighted.
 *
 * All of it runs on springs, so one thing runs into the next with no jump. No Phaser here, so it can be tested.
 */
import { WING_TURN } from './airTrack';
import type { LookStep } from './headTurn';

export const BODY = {
  /** Up to this far to go (room px) it walks; once walking, it takes off only after this long (ms). */
  walks: 150,
  walkMs: 260,
  /** A step's length (room px), how high a foot lifts and how far it reaches (owl canvas px), and how much the body rises and rolls over it. */
  stride: 40,
  lift: 11,
  reach: 13,
  rise: 7,
  roll: 0.075,
  /** The crouch before it springs (ms), and how deep. */
  crouchMs: 95,
  crouch: 0.17,
  /** Skimming: how high (room px), how long it takes to get there, how far a stroke lifts it. */
  high: 56,
  riseMs: 380,
  stroke: 9,
  /** Its wings: a stroke this long (ms); strokes at the start with no rest between, then one this often. */
  beatMs: 360,
  firstBeats: 2,
  beatEveryMs: 1250,
  /** With this far to go (room px) it comes in to land; let go of in the air, it is down in this long (ms). */
  land: 125,
  downMs: 300,
  /** How far it leans into going off, going along, and back to land (radians). */
  leanOff: 0.2,
  leanOn: 0.11,
  leanBack: -0.1,
  /** Turning round: how long, and when in it the body comes round (the head has looked by then). */
  turnMs: 230,
  turnAt: 95,
  /** Wings opening and folding (ms). */
  openMs: 110,
  foldMs: 140,
  /** Feathers settling after a landing: from when, till when (ms). */
  ruffleFrom: 110,
  ruffleMs: 480,
} as const;

/** Which way its head is painted: ahead of it, or three quarters to a side (1 the room's right, -1 its left). */
export type HeadWay = 0 | 1 | -1;

export interface BodyPose {
  /** How high it is drawn (room px). */
  z: number;
  /** Its width and height about its feet (1: as painted). */
  sx: number;
  sy: number;
  /** How far it leans (radians, the room's clockwise). */
  lean: number;
  /** Which way its body is drawn facing: a turn's old way until the body comes round. */
  dir: 1 | -1;
  way: HeadWay;
  /** Its head from where the body carries it: the room's own directions, in owl canvas px and radians, turned about its neck. */
  head: { x: number; y: number; rot: number };
  /** Its tufts, wing tips and tail feathers, a beat behind: the same. */
  late: { x: number; y: number; rot: number };
  /** Its wings, while they are out at all: how they are turned, how far they are open (0..1), and whether they are in a stroke. */
  wings: { turn: number; open: number; beating: boolean } | null;
  /** How far its body is up over its standing foot as it walks (owl canvas px). */
  rise: number;
  /** Where each foot is from where the body carries it (owl canvas px; x the way the owl goes), so one that stands keeps to the ground. Null while both stand. */
  feet: readonly [{ x: number; y: number }, { x: number; y: number }] | null;
  /** Its eyes shut (happy, or a shake). */
  shut: boolean;
}

export interface BodyIn {
  /** This page's clock (ms). */
  now: number;
  /** Ms since the last frame. */
  dt: number;
  /** It is on its way, with this far to go (room px), having gone this far since the last frame. */
  moving: boolean;
  left: number;
  gone: number;
  /** Which way it is to face, how much of its way goes across the room (0..1), and where it is (room px). */
  dir: 1 | -1;
  across: number;
  x: number;
}

/** A value that goes after where it is wanted like a weight on a spring: `hz` how quick, `damp` 1 no swing, less a little over and back. */
class Spring {
  v = 0;
  constructor(public at = 0, private readonly hz = 3, private readonly damp = 0.6) {}
  to(want: number, ms: number): number {
    const w = 2 * Math.PI * this.hz;
    // In small steps, so a slow page swings no wider than a quick one.
    for (let left = Math.min(100, ms) / 1000; left > 1e-6; left -= 1 / 240) {
      const s = Math.min(left, 1 / 240);
      this.v += (w * w * (want - this.at) - 2 * this.damp * w * this.v) * s;
      this.at += this.v * s;
    }
    return this.at;
  }
}

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};
/** 0 at both ends of `ms`, 1 in its middle. */
const swell = (t: number, ms: number) => (t <= 0 || t >= ms ? 0 : Math.sin((Math.PI * t) / ms));

type Mode = 'stand' | 'walk' | 'crouch' | 'skim' | 'down' | 'startled' | 'delighted';

/** A small caper on the spot: how long, how high (room px). */
const CAPER = { startled: { ms: 300, high: 26 }, delighted: { ms: 620, high: 38 } } as const;

export class OwlBody {
  mode: Mode = 'stand';
  private t = 0;
  private z = 0;
  private from = 0;
  private landFrom = 1;
  private arriving = false;
  private phase = 0;
  /** How far its walk has come in (0..1): its steps grow and die away. */
  private steps = 0;
  private open = 0;
  private wingTurn: number = WING_TURN.fall;
  private drawn: 1 | -1 | null = null;
  private turnFor = Number.POSITIVE_INFINITY;
  private downFor = Number.POSITIVE_INFINITY;
  private ruffleFor = Number.POSITIVE_INFINITY;
  private lookFor = 0;
  private lookTo: HeadWay = 0;
  private gaze: number | null = null;
  /** A happy jump still to come, for this much longer (ms). */
  private owed = 0;
  private away: 1 | -1 = 1;
  private nextGlance = 2600;
  private nextRuffle = 9000;
  private readonly squash = new Spring(0, 3.6, 0.36);
  private readonly lean = new Spring(0, 3.2, 0.62);
  private readonly headRot = new Spring(0, 5.2, 0.6);
  private readonly headX = new Spring(0, 5, 0.62);
  private readonly headY = new Spring(0, 4.4, 0.5);
  private readonly lateRot = new Spring(0, 2.4, 0.3);
  private readonly lateY = new Spring(0, 2.6, 0.32);

  /** `rand` 0..1, for how long it waits between glances. */
  constructor(private readonly rand: () => number = Math.random) {}

  /** Down at once and still, as when its own flight takes over. */
  reset(): void {
    this.mode = 'stand';
    this.t = this.z = this.from = this.steps = this.open = 0;
    this.arriving = false;
    this.owed = 0;
    this.turnFor = this.downFor = this.ruffleFor = Number.POSITIVE_INFINITY;
    this.drawn = null;
    for (const s of [this.squash, this.lean, this.headRot, this.headX, this.headY, this.lateRot, this.lateY]) s.at = s.v = 0;
  }

  /** Up on its own flight's wings, turned so: when that sets it down it folds them and settles as from any other. */
  aloft(turn: number): void {
    this.mode = 'stand';
    this.z = this.steps = 0;
    this.open = 1;
    this.wingTurn = turn;
    this.downFor = 0;
  }

  /** Set down by its own flight, softly (0) or hard (1). */
  landed(hard: number): void {
    this.touchDown(0.5 + 0.7 * hard);
  }

  /** Something popped up to that side of it: a small jump away, its head round to look. Not while it is on its way. */
  startle(toward: 1 | -1): void {
    if (this.mode !== 'stand') return;
    this.go('startled');
    this.away = toward;
    this.look(toward, 1500);
  }

  /** A happy jump with its wings shaken out. */
  delight(): void {
    if (this.mode === 'stand' || this.mode === 'startled') this.go('delighted');
    // On its way somewhere: once it is there, if that is soon.
    else if (this.mode !== 'delighted') this.owed = 2500;
  }

  /** Look toward a place in the room while it stands (room px); null, wherever it likes. */
  glanceAt(x: number | null): void {
    this.gaze = x;
  }

  /** Which side of the way it faces (1) or behind it (-1) the look right round ends on: where it was looking, or behind it. */
  foundSide(dir: 1 | -1, x: number): 1 | -1 {
    if (this.gaze === null) return -1;
    return (this.gaze > x ? 1 : -1) === dir ? 1 : -1;
  }

  /** The look right round has ended on something to that side of the room: it stays on it a while. */
  found(way: 1 | -1): void {
    this.look(way, 900);
    this.nextGlance = Math.max(this.nextGlance, 2800);
  }

  private look(way: HeadWay, ms: number): void {
    this.lookTo = way;
    this.lookFor = ms;
  }

  private go(mode: Mode): void {
    this.mode = mode;
    this.t = 0;
    this.from = this.z;
  }

  private touchDown(hard: number): void {
    this.z = 0;
    this.downFor = 0;
    this.squash.v -= 4.4 * hard;
    this.headY.v += 150 * hard;
    this.lateY.v += 120 * hard;
    this.ruffleFor = -BODY.ruffleFrom;
  }

  tick(p: BodyIn): BodyPose {
    const ms = Math.max(0, Math.min(100, p.dt));
    this.t += ms;
    this.turnFor += ms;
    this.downFor += ms;
    this.ruffleFor += ms;
    this.lookFor -= ms;
    const on = p.moving && p.left > 1;
    const forward = p.dir * p.across;
    if (this.drawn === null) this.drawn = p.dir;

    // Coming round: the head looks first, then the body follows it.
    if (p.dir !== this.drawn && this.turnFor > BODY.turnMs) this.turnFor = 0;
    const turning = this.turnFor < BODY.turnMs;
    if (this.turnFor >= BODY.turnAt) this.drawn = p.dir;
    const narrow = turning ? 0.3 * (this.turnFor < BODY.turnAt ? smooth(this.turnFor / BODY.turnAt) : 1 - smooth((this.turnFor - BODY.turnAt) / (BODY.turnMs - BODY.turnAt))) : 0;

    if (this.owed > 0) {
      this.owed -= ms;
      if (this.mode === 'stand' && !on && this.downFor > 120) {
        this.owed = 0;
        this.go('delighted');
      }
    }

    let crouch = 0;
    let lean = 0;
    let wings: { turn: number; beating: boolean } | null = null;
    let feet: BodyPose['feet'] = null;
    let shut = false;
    let roll = 0;
    let bob = 0;

    if (on && (this.mode === 'stand' || this.mode === 'startled' || this.mode === 'delighted')) this.go(p.left > BODY.walks && this.z < 1 ? 'crouch' : 'walk');
    if (this.mode === 'walk') {
      if (!on) this.go('stand');
      else if (p.left > BODY.walks && this.t > BODY.walkMs) this.go('crouch');
    }
    switch (this.mode) {
      case 'stand':
      case 'walk':
        this.z = Math.max(0, this.z - ms * 0.2);
        lean = this.mode === 'walk' ? 0.06 * forward : 0;
        break;
      case 'crouch': {
        // Down on its heels, weight forward, wings loosened.
        crouch = BODY.crouch;
        lean = 0.1 * forward;
        if (!on) this.go('stand');
        else if (this.t >= BODY.crouchMs) {
          this.go('skim');
          this.squash.v += 5.5;
        }
        break;
      }
      case 'skim': {
        if (!on || p.left < BODY.land) {
          this.go('down');
          this.landFrom = Math.max(1, p.left);
          break;
        }
        const first = BODY.beatMs * BODY.firstBeats;
        const t = this.t < first ? this.t % BODY.beatMs : (this.t - first) % BODY.beatEveryMs;
        const beating = this.t < first || t > BODY.beatEveryMs - BODY.beatMs;
        const k = this.t < first ? t / BODY.beatMs : (t - (BODY.beatEveryMs - BODY.beatMs)) / BODY.beatMs;
        wings = beating ? strokeAt(k) : { turn: WING_TURN.glide + 0.05 * Math.sin(p.now / 210), beating: false };
        // A stroke pushes it up; gliding it sinks a little.
        const push = beating ? BODY.stroke * swell(k * BODY.beatMs - 60, BODY.beatMs) : -4 * swell(t, BODY.beatEveryMs - BODY.beatMs);
        const up = smooth(this.t / BODY.riseMs);
        this.z = this.from + (BODY.high - this.from) * up + push * up;
        lean = (BODY.leanOff + (BODY.leanOn - BODY.leanOff) * smooth((this.t - 260) / 400)) * forward;
        break;
      }
      case 'down': {
        const arrives = on && p.left < BODY.land;
        if (on && p.left > BODY.land * 1.5) {
          this.go('skim');
          break;
        }
        if (!arrives && this.arriving) this.go('down');
        this.arriving = arrives;
        const k = arrives ? 1 - p.left / this.landFrom : this.t / BODY.downMs;
        // Wings thrown up and forward, leaning back, feet first.
        wings = { turn: WING_TURN.up * (0.55 + 0.45 * smooth(k * 2)), beating: false };
        lean = BODY.leanBack * smooth(k * 1.6) * forward;
        this.z = this.from * (1 - smooth(k));
        if (k >= 0.96) {
          this.arriving = false;
          this.touchDown(1);
          this.go('stand');
        }
        break;
      }
      case 'startled':
      case 'delighted': {
        const { ms: long, high } = CAPER[this.mode];
        const k = this.t / long;
        if (k >= 1) {
          this.touchDown(0.7);
          this.go('stand');
          break;
        }
        const wind = this.mode === 'startled' ? 0.08 : 0.2;
        if (k < wind) crouch = BODY.crouch * 0.8;
        const air = clamp01((k - wind) / (1 - wind));
        this.z = Math.max(this.from * (1 - air), high * 4 * air * (1 - air));
        if (this.mode === 'startled') lean = -0.13 * this.away * swell(this.t, long);
        else if (air > 0) {
          wings = strokeAt((air * 3) % 1);
          shut = true;
          lean = 0.05 * Math.sin(this.t / 45);
        }
        break;
      }
    }

    // Steps: by how far it has gone, so a foot set down stays about where it was set.
    const stepping = this.mode === 'walk' && this.z < 1;
    this.steps = clamp01(this.steps + (stepping ? ms / 110 : -ms / 150));
    if (this.steps > 0) {
      this.phase += (Math.PI * Math.min(24, p.gone)) / BODY.stride + (stepping ? 0 : ms / 90);
      const amount = smooth(this.steps);
      const foot = (i: 0 | 1) => {
        const a = this.phase + (i === 0 ? 0 : Math.PI);
        const up = Math.max(0, Math.sin(a));
        return { x: -Math.cos(a) * BODY.reach * p.across * amount, y: -Math.pow(up, 0.8) * BODY.lift * amount };
      };
      if (this.z < 1 && !this.open) feet = [foot(0), foot(1)];
      // Highest over the standing foot, and leaning onto it.
      bob = Math.abs(Math.sin(this.phase)) * BODY.rise * amount;
      roll = BODY.roll * Math.sin(this.phase) * amount * p.dir;
    }

    // Wings unfold and fold; folding they come down along its sides.
    const wasOpen = this.open;
    this.open = clamp01(this.open + (wings ? ms / BODY.openMs : -ms / BODY.foldMs));
    if (wings) this.wingTurn = wasOpen ? this.wingTurn + (wings.turn - this.wingTurn) * Math.min(1, ms / (wings.beating ? 22 : 70)) : 0.95;
    else if (this.open) this.wingTurn += (1.05 - this.wingTurn) * Math.min(1, ms / 80);

    // Standing about.
    let breath = 0;
    let shift = 0;
    const idle = this.mode === 'stand' && this.downFor > 500;
    if (this.mode === 'stand') {
      breath = Math.sin(p.now / 780);
      if (idle) {
        // Its weight from one foot to the other, and a while on each.
        shift = 0.03 * Math.tanh(2.6 * Math.sin(p.now / 2300)) + 0.006 * Math.sin(p.now / 900);
        this.nextGlance -= ms;
        this.nextRuffle -= ms;
        if (this.nextGlance <= 0) {
          this.nextGlance = 2800 + 4200 * this.rand();
          if (this.gaze === null) this.look(this.rand() < 0.5 ? 1 : -1, 700 + 700 * this.rand());
        }
        if (this.nextRuffle <= 0) {
          this.nextRuffle = 9000 + 9000 * this.rand();
          this.ruffleFor = 0;
        }
      }
    }

    // A shake of its feathers: fluffed out, quick, dying away.
    const shake = this.ruffleFor >= 0 && this.ruffleFor < BODY.ruffleMs ? (1 - this.ruffleFor / BODY.ruffleMs) * Math.min(1, this.ruffleFor / 60) : 0;
    const wag = shake > 0 ? shake * Math.sin(this.ruffleFor / 21) : 0;
    if (shake > 0.35 && this.ruffleFor > 40) shut = true;

    const s = this.squash.to(-crouch, ms);
    const sy = 1 + s + 0.013 * breath;
    const sx = 1 - s * 0.72 - 0.004 * breath + 0.045 * shake + 0.018 * wag;
    const leanAt = this.lean.to(lean + shift, ms);
    const tip = leanAt + roll + 0.018 * wag;

    // Its head: on ahead of the body as it goes, held level as the body tips and level as it bobs.
    const goes = this.mode === 'skim' || this.mode === 'crouch' || this.mode === 'walk' ? 1 : 0;
    const way = this.wayNow(p, turning);
    const headTurn = way * (this.mode === 'stand' ? 0.05 : 0.02);
    const rot = this.headRot.to(-leanAt * 0.75 + headTurn + (this.mode === 'delighted' ? 0.09 * Math.sin(this.t / 60) : 0), ms) - roll * 0.9 + 0.055 * wag;
    const hx = this.headX.to(goes * 4 * forward + (this.mode === 'down' ? -3 * forward : 0) + way * 2.5, ms);
    const hy = this.headY.to(crouch ? 5 : 0, ms) + bob * 0.55 - 0.9 * breath;

    const tipped = clamp(rot, -0.13, 0.13);

    // What hangs loose follows the body late and swings past it.
    const swing = this.lateRot.to(-(leanAt + roll) * 0.9 - (turning ? 0.12 * p.dir : 0), ms);
    const lateY = this.lateY.to(clamp(-this.lean.v * 0.4, -3, 3) + (this.mode === 'down' ? -2.5 : 0), ms);

    return {
      z: this.z,
      sx: sx * (1 - narrow),
      sy,
      lean: tip,
      dir: this.drawn,
      way,
      // Tipped, it sits a little lower, so its ruff never lifts off its shoulders.
      head: { x: clamp(hx, -7, 7), y: clamp(hy, -2.5, 9) + Math.abs(tipped) * 46, rot: tipped },
      late: { x: clamp(swing * 14, -3, 3), y: clamp(lateY, -3.5, 3.5), rot: clamp(swing + 0.1 * wag, -0.14, 0.14) },
      wings: this.open > 0 ? { turn: this.wingTurn, open: smooth(this.open), beating: wings?.beating ?? false } : null,
      rise: bob,
      feet: feet && [
        { x: feet[0].x, y: feet[0].y + bob },
        { x: feet[1].x, y: feet[1].y + bob },
      ],
      shut,
    };
  }

  /** Where its head is turned. */
  private wayNow(p: BodyIn, turning: boolean): HeadWay {
    if (turning) return p.dir;
    if (this.lookFor > 0) return this.lookTo;
    if (this.mode === 'stand' && this.gaze !== null && Math.abs(this.gaze - p.x) > 60) return this.gaze > p.x ? 1 : -1;
    return 0;
  }
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A stroke `k` (0..1) of the way through: down hard, up easy. */
export function strokeAt(k: number): { turn: number; beating: boolean } {
  const down = 0.42;
  const t = k < down ? smooth(k / down) : 1 - smooth((k - down) / (1 - down));
  return { turn: WING_TURN.up + (WING_TURN.down - WING_TURN.up) * t, beating: true };
}

/**
 * The look right round of an owl with a body of its own (LOOK_AROUND's length): its head goes off the other way,
 * passes its back in a moment, and comes round to what it was after (`side` 1 the way it faces, -1 behind it),
 * and there it stays.
 */
export function lookRound(side: 1 | -1): readonly LookStep[] {
  const off = side === 1 ? -1 : 1;
  return [
    { frame: '3q', side: off, ms: 90 },
    { frame: 'side', side: off, ms: 100 },
    { frame: 'back', side: off, ms: 130 },
    { frame: 'side', side, ms: 110 },
    { frame: '3q', side, ms: 770 },
  ];
}
/** For how long it has then looked behind it, as the look every other owl takes has it (ms). */
export const BACK_MS = 400;
