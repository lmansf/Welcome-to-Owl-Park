/**
 * How the painted owls move (behind the `nonests` flag with the lobby they were painted for): the look
 * around's turned heads, painted for every kind, and feet that step.
 *
 * A turned head is painted whole with the owl's own standing body under it, in the owl's tintable
 * layers (`owl-turn-<way>-body`, `-belly`, `-accent`, `-face`; `owl-<kind>-turn-...` for a kind of its
 * own), so the head meets the shoulders as one painting and the body never moves. The ways are as seen
 * on the canvas: three quarters and side on to its right, the back of the head, and the same two to
 * its left.
 *
 * To step, an owl wears its body without feet (`owl-walk-body`) and its two feet from a layer of their
 * own (`owl-feet`), each moved by itself. No Phaser here, so the ways and the steps can be tested.
 */
import { DEFAULT_SPECIES, SPECIES, type SpeciesId } from '@owl-park/shared';
import type { HeadFrame } from './headTurn';

/** The ways a head is painted turned, in the order of a look all the way round. */
export const TURN_WAYS = ['3q', 'side', 'back', 'side-l', '3q-l'] as const;
export type TurnWay = (typeof TURN_WAYS)[number];

const own = (id: SpeciesId, name: string): string => (id === DEFAULT_SPECIES ? `owl-${name}` : `owl-${id}-${name}`);

/** The way painted for a head frame looking to the canvas's right (1) or left (-1); null for the front, the owl's own face. */
export function turnWay(frame: HeadFrame, toward: number): TurnWay | null {
  if (frame === 'front') return null;
  if (frame === 'back') return 'back';
  return toward >= 0 ? frame : `${frame}-l`;
}

/** A kind's four layers with its head turned one way: body, belly, accent and face, in the order the owl wears its own. */
export function turnLayers(id: SpeciesId, way: TurnWay): readonly string[] {
  return ['body', 'belly', 'accent', 'face'].map((l) => own(id, `turn-${way}-${l}`));
}

/** Every layer of a kind's look around. */
export function turnArt(id: SpeciesId): readonly string[] {
  return TURN_WAYS.flatMap((w) => turnLayers(id, w));
}

/** What a kind steps with: its body without feet, and its feet. */
export function stepArt(id: SpeciesId): { body: string; feet: string } {
  return { body: own(id, 'walk-body'), feet: own(id, 'feet') };
}

/** Every layer painted for the moves, of every kind. */
export const MOVE_LAYERS: readonly string[] = SPECIES.flatMap((s) => [...turnArt(s.id), ...Object.values(stepArt(s.id))]);
const MOVES: ReadonlySet<string> = new Set(MOVE_LAYERS);

/** Whether a layer is one of the moves': loaded when an owl first makes one, never at boot. */
export function isMoveLayer(key: string): boolean {
  return MOVES.has(key);
}

/**
 * Where a kind's eyes are painted with its head turned to the canvas's right (owl canvas pixels: the
 * middle of the two at three quarters, the one eye side on), and the middle of its neck, which a head
 * turned to the left is mirrored about.
 */
const EYES: Readonly<Record<SpeciesId, { '3q': number; side: number; neck: number }>> = {
  'great-horned': { '3q': 105, side: 115, neck: 86 },
  barn: { '3q': 106, side: 115, neck: 91.5 },
  snowy: { '3q': 98, side: 113, neck: 83.5 },
  burrowing: { '3q': 118, side: 120, neck: 102 },
  screech: { '3q': 96, side: 120, neck: 83 },
};

/** Where glasses sit on a turned head (the middle of them, canvas pixels) and how wide, as a share of front on; null from behind. */
export function turnedGlasses(id: SpeciesId, way: TurnWay): { x: number; sx: number } | null {
  if (way === 'back') return null;
  const e = EYES[id];
  const side = way.startsWith('side');
  // Side on, the one lens lies a little toward the beak.
  const x = side ? e.side + 4 : e['3q'];
  return { x: way.endsWith('-l') ? 2 * e.neck - x : x, sx: side ? 0.42 : 0.9 };
}

/** Where a hat's middle sits on a turned head (canvas pixels): over the neck, as the crown then is. Front on, it follows the crown. */
export function turnedHat(id: SpeciesId): number {
  return EYES[id].neck;
}

/**
 * A kind's feet on the owl canvas: the row its feet start at (its face layer is cut there while they
 * step), where the gap between them is, whether they are feathered in its body's colour, and whether
 * they are legs, that go up behind the body.
 */
export const FEET_ART: Readonly<Record<SpeciesId, { top: number; split: number; feathered?: true; legs?: true }>> = {
  'great-horned': { top: 225, split: 79 },
  barn: { top: 226, split: 87 },
  snowy: { top: 224, split: 77, feathered: true },
  burrowing: { top: 208, split: 98.5, legs: true },
  screech: { top: 227.5, split: 79 },
};

/** How a foot steps (owl canvas pixels): how high it lifts, how far it reaches, and how far a planted one holds the ground as the body rises. */
export const STEP = { lift: 7, reach: 3.5, hold: 0.2 } as const;

/**
 * Where a foot is drawn on a walk, from where it stands: `phase` the walk's own (the body rises once a
 * step), `foot` 0 the canvas's left and 1 its right, `toward` the way the owl goes on the canvas (1
 * right, -1 left, 0 up or down the room), `rise` how far the body is up, `amount` how far the walk has
 * come in (0..1). One foot is in the air while the other holds the ground.
 */
export function footAt(phase: number, foot: 0 | 1, toward: number, rise: number, amount: number): { x: number; y: number } {
  const p = phase + (foot === 0 ? 0 : Math.PI);
  const up = Math.max(0, Math.sin(p));
  // Reaching forward while it is up, passing back under the owl while it is down.
  return { x: -Math.cos(p) * STEP.reach * toward * amount, y: up > 0 ? -up * STEP.lift * amount : rise * STEP.hold * amount };
}

/**
 * The row of the owl canvas its head is parted from its body at, under the ruff round its face: above it the
 * painting is the head's, that turns and leads by itself (owlBody.ts), and below it the body's.
 */
export const HEAD_CUT: Readonly<Record<SpeciesId, number>> = { 'great-horned': 121, barn: 117, snowy: 118, burrowing: 112, screech: 119 };
/** How far the body's own painting goes on up under the head, so no gap opens as the head tips. */
export const HEAD_LAP = 4;
