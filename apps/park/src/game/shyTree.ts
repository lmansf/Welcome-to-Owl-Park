/**
 * The great tree is shy (the new lobby, lobbyView.ts). It left a light on for the owl that is coming, and
 * two folds in the bark over its gate are its eyes. It wakes with the light, sees who has come, and hides
 * its face; after that it peeks: an eye opens only while the owl's back is to it, and shuts the moment the
 * owl turns its way. An owl can turn its head right round without turning its body, and that is how it is
 * caught looking. Caught, it is delighted, and it never hides from that owl again, on this visit or the next.
 *
 * No Phaser here, so it can be tested. Each page has its own: the tree is shy of the visitor's own owl.
 */
import type { Vec2 } from '@owl-park/shared';

/** The eyes' picture: frames six across and five down, in the order of the names below. */
export const SHY_SHEET = { cols: 6, rows: 5 } as const;
/** Which ways an eye looks, from the owl far to its left to far to its right. */
const GAZES = 5;
const FRAME = { asleep: 0, hiding: 1, slit: 2, wide: 3, peek: 4, shy: 9, open: 14, fond: 19, laugh: 24 } as const;

export const SHY = {
  /** After the light has reached it: how long it takes to wake, then how long it looks before it hides. */
  wakeMs: 900,
  seesYouMs: 1500,
  /** An eye behind the owl: how long before it dares to open, and how long it only peeks; and how often it blinks as it looks. */
  daresMs: 650,
  looksMs: 700,
  bashfulMs: 2700,
  /** Hiding: how fast it shuts. */
  shutMs: 110,
  /** Caught: how long it is wide eyed, then how long it laughs with its eyes shut. */
  caughtMs: 420,
  laughMs: 1900,
  /** How long a blink is; and a friend: how often it smiles so wide its eyes shut, and for how long. */
  blinkMs: 150,
  smileEveryMs: 6400,
  smileMs: 1300,
  /** How far to one side an owl is for the eye to be turned all the way (room px), and how squarely it must stand in front to be looking. */
  side: 1300,
  /** Out of the owl's sight has to last this long on the ground before a prompt says how to look (ms). */
  hintMs: 1600,
  /** The prompt is for an owl in front of the tree (this far to either side of its gate, room px), and has said enough after this long (ms). */
  hintReach: 900,
  hintForMs: 14_000,
} as const;

export type TreeMood = 'asleep' | 'waking' | 'shy' | 'caught' | 'friend';

/** What the tree can tell about the owl this frame. */
export interface Watched {
  pos: Vec2;
  /** Which way its body faces (1: right). */
  facing: 1 | -1;
  /** How fast it is going up or down the room (room px a second; negative: toward the tree). */
  vy: number;
  /** Its head is turned right round to its back. */
  lookingBack: boolean;
}

/** Whether an owl can see an eye at `x`: it is on the side it faces. Walking toward the tree it sees both, walking away neither. */
export function inSight(x: number, owl: Watched): boolean {
  if (owl.vy < -60) return true;
  if (owl.vy > 60) return false;
  return (x - owl.pos.x) * owl.facing > 0;
}

/** The step (0 to 4) an eye at `x` is turned to look at an owl at `at`. */
export function gazeAt(x: number, at: number): number {
  const k = Math.max(-1, Math.min(1, (at - x) / SHY.side));
  return Math.round(((k + 1) / 2) * (GAZES - 1));
}

interface Eye {
  readonly x: number;
  /** Since when the owl has had its back to it, or has seen it. */
  unseenAt: number | null;
  seenAt: number;
  open: boolean;
}

export class ShyTree {
  mood: TreeMood = 'asleep';
  private at = 0;
  /** How long the owl has been told it is peeking (ms), and when that was last asked. */
  private told = 0;
  private askedAt = 0;
  private readonly eyes: Eye[];
  /** Just caught, for whoever shakes the leaves loose. */
  onCaught: (() => void) | null = null;

  constructor(
    xs: readonly number[],
    /** This owl has caught it before: it never hides from it again. */
    private readonly knows: boolean,
  ) {
    this.eyes = xs.map((x) => ({ x, unseenAt: null, seenAt: Number.NEGATIVE_INFINITY, open: false }));
  }

  private become(mood: TreeMood, now: number): void {
    this.mood = mood;
    this.at = now;
  }

  /** One frame: `lit` once the light is on at the tree. The frame of the picture for each eye. */
  frames(now: number, owl: Watched, lit: boolean): number[] {
    const since = () => now - this.at;
    if (this.mood === 'asleep') {
      if (!lit) return this.eyes.map(() => FRAME.asleep);
      this.become('waking', now);
    }
    if (this.mood === 'waking' && since() >= SHY.wakeMs + SHY.seesYouMs) {
      this.become(this.knows ? 'friend' : 'shy', now);
      // It has been seen looking: it hides from where the owl stands, whichever way it faces.
      for (const e of this.eyes) Object.assign(e, { unseenAt: now + 750, seenAt: now, open: false });
    }
    if (this.mood === 'shy' && owl.lookingBack && this.eyes.some((e) => e.open)) {
      this.become('caught', now);
      this.onCaught?.();
    }
    if (this.mood === 'caught' && since() >= SHY.caughtMs + SHY.laughMs) this.become('friend', now);
    return this.eyes.map((e) => this.frame(e, now, since(), owl));
  }

  private frame(e: Eye, now: number, t: number, owl: Watched): number {
    const gaze = gazeAt(e.x, owl.pos.x);
    switch (this.mood) {
      case 'asleep':
        return FRAME.asleep;
      case 'waking':
        if (t < SHY.wakeMs * 0.4) return FRAME.slit;
        if (t < SHY.wakeMs) return FRAME.peek + gaze;
        // An owl it knows is greeted with a laugh; a new one looked at in wonder.
        if (this.knows && t > SHY.wakeMs + 500) return FRAME.laugh;
        return FRAME.open + gaze;
      case 'caught':
        return t < SHY.caughtMs ? FRAME.wide : FRAME.laugh;
      case 'friend':
        // It looks fondly after its friend, blinks, and every so often smiles so wide its eyes shut.
        if (t % SHY.smileEveryMs < SHY.smileMs) return FRAME.laugh;
        return Math.abs((t % SHY.smileEveryMs) - SHY.smileEveryMs * 0.6) < SHY.blinkMs / 2 ? FRAME.hiding : FRAME.fond + gaze;
      case 'shy': {
        if (inSight(e.x, owl)) {
          if (e.unseenAt !== null) {
            e.unseenAt = null;
            e.seenAt = now;
          }
          e.open = false;
          // Shut, with a smile it cannot help.
          return now - e.seenAt < SHY.shutMs ? FRAME.slit : FRAME.hiding;
        }
        e.unseenAt ??= now;
        const hidden = now - e.unseenAt - SHY.daresMs;
        e.open = hidden >= 0;
        if (hidden < 0) return FRAME.hiding;
        if (hidden < SHY.looksMs) return FRAME.peek + gaze;
        // Bashful for as long as it looks: lids half down, a blush, and a blink now and then. It never stares.
        return hidden % SHY.bashfulMs > SHY.bashfulMs - SHY.blinkMs ? FRAME.hiding : FRAME.shy + gaze;
      }
    }
  }

  /**
   * Whether it is peeking and has been a while, so an owl standing at `x` may be told. Only in front of the
   * tree, where its eyes are to be seen, and not for ever: said for `hintForMs` in all, it is left for the owl to find.
   */
  peeking(now: number, x: number): boolean {
    const gate = this.eyes.reduce((t, e) => t + e.x, 0) / this.eyes.length;
    const can = this.mood === 'shy' && Math.abs(x - gate) < SHY.hintReach && this.eyes.some((e) => e.open && e.unseenAt !== null && now - e.unseenAt > SHY.hintMs);
    const dt = now - this.askedAt;
    this.askedAt = now;
    if (!can || this.told >= SHY.hintForMs) return false;
    if (dt > 0 && dt < 500) this.told += dt;
    return true;
  }
}

/** This device has a friend in the tree (localStorage). */
const FRIEND_KEY = 'owlpark.treeFriend';

/** Whether this device's owl has caught the tree before. `?meet=1` meets it for the first time again. */
export function treeKnows(storage: Pick<Storage, 'getItem'> | null, search: string = globalThis.location?.search ?? ''): boolean {
  if (new URLSearchParams(search).get('meet') === '1') return false;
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
