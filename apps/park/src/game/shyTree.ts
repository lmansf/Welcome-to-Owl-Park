/**
 * The great tree is shy, and terrible at hiding (the new lobby, lobbyView.ts). It left a light on for the
 * owl that is coming. As the owl lands it claps two sprays of leaves over its eyes; but it cannot help
 * looking, and as soon as the owl stands still they come down a little and it peeps over them. Any turn of
 * the owl's and up they go again. An owl can turn its head right round without turning its body, and that
 * is how it is caught. Caught, it throws up its hands, hides, and comes out laughing, and it never hides
 * from that owl again: next time it waves. (What gives it away meanwhile is its light: strayLight.ts.)
 *
 * Both eyes are always drawn alike and together, and the leaves say it all without them, so it is a game of
 * peekaboo at any size and never something watching from the dark.
 *
 * No Phaser here, so it can be tested. Each page has its own: the tree is shy of the visitor's own owl.
 */
import type { Vec2 } from '@owl-park/shared';

/** The eyes' picture: frames three across and three down, in the order of the names below. */
export const SHY_SHEET = { cols: 3, rows: 3 } as const;
/** Which ways the eyes look, from the owl far to the tree's left to far to its right. */
const GAZES = 5;
/** `none` is the bare bark: until it has something to hide, nothing shows that it has eyes. */
const FRAME = { none: 0, smile: 1, half: 2, look: 3, found: 8 } as const;

/** Where a hand of leaves is: `x` out from its eye, `y` down from it (room px, to its middle), `turn` outward (degrees). */
export interface Hand {
  x: number;
  y: number;
  turn: number;
}

/** The left hand; the right mirrors it. */
export const HANDS = {
  /** Beside its face, two sprays of leaves like any others. */
  rest: { x: 166, y: 70, turn: 44 },
  /** Over its eyes. */
  hide: { x: 4, y: -4, turn: -6 },
  /** Down a little, to peep over. */
  peep: { x: 70, y: 74, turn: 20 },
  /** Thrown up: found! */
  up: { x: 150, y: -50, turn: 38 },
  /** On its cheeks, laughing. */
  cheeks: { x: 150, y: 70, turn: 34 },
} as const satisfies Record<string, Hand>;

export const SHY = {
  /** After the light has reached it: how long until it sees that someone has come, and hides. */
  noticesMs: 1100,
  /** How long it keeps its face hidden: the first time, and after the owl has turned or come nearer. */
  firstMs: 1300,
  hidesMs: 1000,
  /** How long its eyes are half open as it dares to look. */
  daresMs: 180,
  /** Found out: its hands thrown up this long, over its face again this long, then laughing this long. */
  foundMs: 850,
  hideAgainMs: 700,
  laughMs: 2400,
  /** How often it blinks as it looks, and for how long; a friend: how often it laughs, and for how long. */
  blinkEveryMs: 3100,
  blinkMs: 150,
  smileEveryMs: 7000,
  smileMs: 1500,
  /** An owl it knows: how long it waves. */
  waveMs: 2600,
  /** How far to one side an owl is for its eyes to be turned all the way (room px). */
  side: 1300,
  /** Peeping this long before a prompt says how to look (ms). */
  hintMs: 1500,
  /** The prompt is for an owl in front of the tree (this far to either side of its gate, room px). It is said this long at a time, then not for a while (ms), so an owl may find out for itself and one that has not is told again. */
  hintReach: 900,
  hintForMs: 10_000,
  hintRestMs: 4000,
} as const;

/** All of being caught, from the hands thrown up to the end of the laugh. */
export const CAUGHT_MS = SHY.foundMs + SHY.hideAgainMs + SHY.laughMs;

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
  /** The tree's whole face is on the owl's screen. Off its edge, even in part, the tree keeps its face hidden: never one eye alone. */
  faceShown: boolean;
}

/** Its smile: none (plain bark, until someone has come), smiling, or laughing. It smiles even behind its leaves, so nobody can take it for anything but a game. */
export type Smile = 'none' | 'smiling' | 'laughing';

/** What the tree looks like now: its smile, the frame both eyes show, and where its left and right hands are. */
export interface Face {
  smile: Smile;
  eyes: number;
  hands: readonly [Hand, Hand];
}

/** The step (0 to 4) the eyes of a face at `x` are turned to look at an owl at `at`: the same for both. */
export function gazeAt(x: number, at: number): number {
  const k = Math.max(-1, Math.min(1, (at - x) / SHY.side));
  return Math.round(((k + 1) / 2) * (GAZES - 1));
}

export class ShyTree {
  mood: TreeMood = 'asleep';
  private at = 0;
  /** Its face is hidden until then. */
  private hiddenTill = 0;
  /** What startles it: which way the owl faced last frame, and whether it was coming nearer. */
  private faced: 1 | -1 | null = null;
  private nearing = false;
  /** Since when the owl has been told it is peeping (this page's ms), or null before it first was. */
  private toldAt: number | null = null;
  /** Just caught, for whoever shakes the leaves loose. */
  onCaught: (() => void) | null = null;

  constructor(
    /** The middle of its face (room px): its gate. */
    private readonly x: number,
    /** This owl has caught it before: it never hides from it again. */
    private readonly knows: boolean,
  ) {}

  private become(mood: TreeMood, now: number): void {
    this.mood = mood;
    this.at = now;
  }

  /** Peeping out at the owl just now: its leaves are down and its eyes are open. */
  peeps(now: number): boolean {
    return this.mood === 'shy' && now >= this.hiddenTill;
  }

  /** Hidden, but only because the owl has gone off to one side: its light is not so shy (strayLight.ts). */
  private aside = false;
  curious(now: number): boolean {
    return this.peeps(now) || (this.mood === 'shy' && this.aside);
  }

  /** How long ago it was caught (ms), or null when it is not being caught just now. */
  caughtFor(now: number): number | null {
    return this.mood === 'caught' ? now - this.at : null;
  }

  /** One frame: `lit` once the light is on at the tree. */
  face(now: number, owl: Watched, lit: boolean): Face {
    if (this.mood === 'asleep' && lit) this.become('waking', now);
    if (this.mood === 'waking' && now - this.at >= SHY.noticesMs) {
      this.become(this.knows ? 'friend' : 'shy', now);
      this.hiddenTill = now + SHY.firstMs;
    }
    if (this.mood === 'shy') {
      if (owl.lookingBack && this.peeps(now)) {
        this.become('caught', now);
        this.onCaught?.();
      } else {
        const nearing = owl.vy < -60;
        // It is startled as the owl turns or starts toward it, not for as long as it comes: it cannot help looking.
        if (!owl.faceShown) this.hiddenTill = Math.max(this.hiddenTill, now + SHY.firstMs / 2);
        if ((this.faced !== null && this.faced !== owl.facing) || (nearing && !this.nearing)) this.hiddenTill = Math.max(this.hiddenTill, now + SHY.hidesMs);
        this.nearing = nearing;
      }
    }
    this.faced = owl.facing;
    this.aside = !owl.faceShown;
    if (this.mood === 'caught' && now - this.at >= CAUGHT_MS) this.become('friend', now);
    return this.drawn(now, now - this.at, owl);
  }

  private drawn(now: number, t: number, owl: Watched): Face {
    const look = FRAME.look + gazeAt(this.x, owl.pos.x);
    const smile: Smile = 'smiling';
    const both = (h: Hand, wag = 0): Face['hands'] => [
      { ...h, turn: h.turn + wag, y: h.y + Math.abs(wag) * 0.6 },
      { ...h, turn: h.turn - wag, y: h.y + Math.abs(wag) * 0.6 },
    ];
    const blink = (since: number) => since % SHY.blinkEveryMs > SHY.blinkEveryMs - SHY.blinkMs;
    switch (this.mood) {
      case 'asleep':
      case 'waking':
        return { smile: 'none', eyes: FRAME.none, hands: both(HANDS.rest) };
      case 'shy': {
        const out = now - this.hiddenTill;
        if (out < 0) return { smile, eyes: FRAME.smile, hands: both(HANDS.hide) };
        if (out < SHY.daresMs) return { smile, eyes: FRAME.half, hands: both(HANDS.peep) };
        return { smile, eyes: blink(out) ? FRAME.smile : look, hands: both(HANDS.peep, 2 * Math.sin(now / 260)) };
      }
      case 'caught': {
        if (t < SHY.foundMs) return { smile, eyes: FRAME.found, hands: both(HANDS.up) };
        if (t < SHY.foundMs + SHY.hideAgainMs) return { smile, eyes: FRAME.smile, hands: both(HANDS.hide, 5 * Math.sin(now / 55)) };
        return { smile: 'laughing', eyes: FRAME.smile, hands: both(HANDS.cheeks, 7 * Math.sin(now / 75)) };
      }
      case 'friend': {
        if (!owl.faceShown) return { smile, eyes: FRAME.smile, hands: both(HANDS.rest) };
        // An owl it knows is waved to as it lands; after that it looks fondly after it, and every so often laughs.
        if (this.knows && t < SHY.waveMs) {
          const [left] = both(HANDS.rest);
          return { smile, eyes: t < 900 ? look : FRAME.smile, hands: [left, { ...HANDS.up, turn: 20 + 24 * Math.sin(now / 130) }] };
        }
        const laughs = t % SHY.smileEveryMs > SHY.smileEveryMs - SHY.smileMs;
        return { smile: laughs ? 'laughing' : 'smiling', eyes: laughs || blink(t) ? FRAME.smile : look, hands: laughs ? both(HANDS.cheeks, 6 * Math.sin(now / 80)) : both(HANDS.rest, 2 * Math.sin(now / 700)) };
      }
    }
  }

  /**
   * Whether it has been peeping a while, so an owl standing at `x` may be told. Only in front of the tree,
   * where its face is to be seen, and not all the time: said for `hintForMs`, then not for `hintRestMs`.
   */
  peeking(now: number, x: number): boolean {
    const can = this.peeps(now) && now - this.hiddenTill > SHY.hintMs && Math.abs(x - this.x) < SHY.hintReach;
    if (!can) return false;
    if (this.toldAt === null || now - this.toldAt >= SHY.hintForMs + SHY.hintRestMs) this.toldAt = now;
    return now - this.toldAt < SHY.hintForMs;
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
