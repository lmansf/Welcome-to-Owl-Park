/**
 * The new lobby's lamps (`m3-lobby`, lobbyPlan.ts): the tree keeps a light for every owl. Lamp flowers hang on
 * boughs grown from its bark (painted in the ground), a few to a bough, round the gate and along the near roots: one
 * open and lit for each owl in the room, the rest shut buds that wait for theirs, a feather of its owl's tied to each.
 * A visitor's own is not among them until it has been given (the park's shyLamp.ts): its place over the gate stands empty.
 *
 * Here is where they hang and how their one picture is cut up; apps/park lampRow.ts says whose is whose.
 */
import { lobbyArt } from './lobbyPlan';
import type { Vec2 } from './protocol';

/** Where a lamp hangs (room px): the end of its painted stem, how big it is (1: 160 x 200 room px, stem and all), how it leans (degrees), and which of the three painted buds it is while it is shut. */
export interface LampPlace extends Vec2 {
  size: number;
  tilt: number;
  bud: 0 | 1 | 2;
}

/** The visitor's own lamp's place: over the middle of the gate, on a root grown across the tunnel's mouth; low enough that nothing on the screen's top edge covers it. */
export const LOBBY3_OWN_LAMP: LampPlace = { x: 2408, y: 400, size: 1.3, tilt: 0, bud: 0 };

/** Every other owl's: in clusters, as fruit hangs, the ones round the gate first. */
export const LOBBY3_LAMPS: readonly LampPlace[] = [
  { x: 2262, y: 330, size: 1.12, tilt: -3, bud: 1 },
  { x: 2148, y: 330, size: 1.46, tilt: 3, bud: 0 },
  { x: 2036, y: 392, size: 0.96, tilt: -2, bud: 1 },
  { x: 2572, y: 270, size: 1.2, tilt: 3, bud: 0 },
  { x: 2688, y: 292, size: 1.5, tilt: -3, bud: 2 },
  { x: 2788, y: 352, size: 1.0, tilt: 4, bud: 1 },
  { x: 1982, y: 548, size: 0.86, tilt: 3, bud: 1 },
  { x: 1838, y: 512, size: 1.06, tilt: -3, bud: 2 },
  { x: 1556, y: 898, size: 1.16, tilt: 3, bud: 0 },
  { x: 3398, y: 886, size: 1.24, tilt: -4, bud: 2 },
  { x: 3722, y: 690, size: 1.06, tilt: 3, bud: 1 },
  { x: 1222, y: 918, size: 1.1, tilt: -3, bud: 0 },
];

/** Where blossoms open on the painted twigs and boughs as the tree blushes, the nearest to its gate first: x, y (room px), size, turn (degrees), and which blossom (4 and up lie far from the gate's light). */
export const LOBBY3_BLOSSOMS: ReadonlyArray<readonly [x: number, y: number, size: number, turn: number, kind: number]> = [
  [2768, 924, 1.04, -13, 2], [2767, 938, 0.76, -16, 3], [2788, 941, 0.44, 24, 1], [2793, 965, 0.58, -9, 2], [1976, 850, 1.04, 13, 2], [1963, 861, 0.76, -3, 1],
  [1950, 866, 0.44, 3, 3], [1944, 881, 0.58, -25, 0], [2030, 637, 0.58, -3, 3], [2050, 610, 0.76, 20, 3], [2036, 618, 0.44, 25, 1], [2052, 600, 1.04, -13, 0],
  [1867, 636, 0.7, -4, 3], [2737, 429, 0.58, 23, 1], [2711, 402, 0.76, -2, 3], [2732, 399, 0.44, 23, 2], [2712, 388, 1.04, 15, 3], [1972, 437, 0.57, 18, 0],
  [3063, 1048, 0.58, 5, 3], [1715, 892, 0.57, 24, 1], [1832, 548, 0.44, -22, 1], [3088, 1017, 0.76, 6, 2], [3094, 1004, 1.04, 25, 3], [2223, 262, 0.46, 23, 0],
  [3116, 1021, 0.44, -24, 0], [2057, 294, 0.47, 22, 1], [1649, 831, 0.59, 6, 1], [2832, 328, 0.74, 11, 0], [2607, 219, 0.35, 12, 0], [1752, 486, 0.38, -21, 2],
  [2737, 236, 0.53, 8, 3], [3229, 859, 0.55, 7, 5], [1570, 850, 0.43, -24, 4], [1572, 1060, 1.04, 0, 7], [1549, 1078, 0.44, 9, 6], [1523, 1076, 0.58, -9, 5],
  [1516, 1048, 0.76, 0, 7], [3304, 818, 0.46, 6, 4], [3388, 843, 0.37, -18, 6], [1352, 897, 0.55, 17, 5], [1299, 849, 0.5, 21, 7], [3530, 989, 0.58, -9, 7],
  [3553, 960, 0.76, 10, 6], [3560, 948, 1.04, 24, 7], [1229, 875, 0.48, -1, 7], [3577, 961, 0.44, -7, 7], [3575, 675, 0.53, 21, 7], [3637, 611, 0.48, 0, 4],
  [3721, 638, 0.38, 15, 5],
];

/** The buds that lie in the nest by the way out: the middle of their picture (room px). */
export const LOBBY3_NEST_BUDS: Vec2 = { x: 1922, y: 2492 };

/** The lamps' one picture: its size, and how many of its px a room px is. */
export const LOBBY3_LAMP_SHEET = { key: lobbyArt('lamps'), w: 1200, h: 876, scale: 2 } as const;

/** A frame of it: where it is cut from, and where that lay in the box it was painted in (a bell and its stem hang from the top middle of theirs). */
export interface LampFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  left: number;
  top: number;
  boxW: number;
  boxH: number;
}
export const LOBBY3_LAMP_FRAMES = {
  'bud': { x: 201, y: 0, w: 170, h: 348, left: 79, top: 1, boxW: 320, boxH: 400 },
  'bud-far': { x: 375, y: 0, w: 129, h: 337, left: 103, top: 2, boxW: 320, boxH: 400 },
  'bud-old': { x: 508, y: 0, w: 220, h: 322, left: 50, top: 2, boxW: 320, boxH: 400 },
  'ajar': { x: 0, y: 411, w: 182, h: 244, left: 69, top: 80, boxW: 320, boxH: 400 },
  'open': { x: 778, y: 0, w: 251, h: 251, left: 34, top: 78, boxW: 320, boxH: 400 },
  'cap-ajar': { x: 705, y: 411, w: 110, h: 151, left: 106, top: 2, boxW: 320, boxH: 400 },
  'cap': { x: 574, y: 411, w: 127, h: 152, left: 97, top: 2, boxW: 320, boxH: 400 },
  'stem': { x: 0, y: 0, w: 197, h: 407, left: 43, top: 13, boxW: 240, boxH: 420 },
  'nest': { x: 246, y: 659, w: 282, h: 123, left: 29, top: 41, boxW: 360, boxH: 200 },
  'blades': { x: 186, y: 411, w: 384, h: 153, left: 36, top: 23, boxW: 420, boxH: 190 },
  'strand': { x: 732, y: 0, w: 42, h: 320, left: 12, top: 0, boxW: 60, boxH: 320 },
  'clover-0': { x: 910, y: 659, w: 90, h: 89, left: 12, top: 21, boxW: 120, boxH: 120 },
  'clover-1': { x: 0, y: 807, w: 82, h: 69, left: 18, top: 26, boxW: 120, boxH: 120 },
  'blossom-0': { x: 1004, y: 659, w: 90, h: 89, left: 12, top: 21, boxW: 120, boxH: 120 },
  'blossom-1': { x: 258, y: 807, w: 94, h: 65, left: 12, top: 28, boxW: 120, boxH: 120 },
  'blossom-2': { x: 86, y: 807, w: 82, h: 69, left: 18, top: 26, boxW: 120, boxH: 120 },
  'blossom-3': { x: 454, y: 807, w: 87, h: 55, left: 12, top: 35, boxW: 120, boxH: 120 },
  'blossom-4': { x: 1098, y: 659, w: 90, h: 89, left: 12, top: 21, boxW: 120, boxH: 120 },
  'blossom-5': { x: 356, y: 807, w: 94, h: 65, left: 12, top: 28, boxW: 120, boxH: 120 },
  'blossom-6': { x: 172, y: 807, w: 82, h: 69, left: 18, top: 26, boxW: 120, boxH: 120 },
  'blossom-7': { x: 545, y: 807, w: 87, h: 55, left: 12, top: 35, boxW: 120, boxH: 120 },
  'mark-great-horned': { x: 819, y: 411, w: 112, h: 144, left: 3, top: 0, boxW: 120, boxH: 144 },
  'mark-barn': { x: 935, y: 411, w: 110, h: 144, left: 5, top: 0, boxW: 120, boxH: 144 },
  'mark-burrowing': { x: 1049, y: 411, w: 113, h: 144, left: 4, top: 0, boxW: 120, boxH: 144 },
  'mark-snowy': { x: 0, y: 659, w: 118, h: 144, left: 0, top: 0, boxW: 120, boxH: 144 },
  'mark-screech': { x: 122, y: 659, w: 120, h: 144, left: 0, top: 0, boxW: 120, boxH: 144 },
  'feather-0': { x: 532, y: 659, w: 59, h: 106, left: 2, top: 4, boxW: 80, boxH: 110 },
  'feather-1': { x: 595, y: 659, w: 59, h: 106, left: 2, top: 4, boxW: 80, boxH: 110 },
  'feather-2': { x: 658, y: 659, w: 59, h: 106, left: 2, top: 4, boxW: 80, boxH: 110 },
  'feather-3': { x: 721, y: 659, w: 59, h: 106, left: 2, top: 4, boxW: 80, boxH: 110 },
  'feather-4': { x: 784, y: 659, w: 59, h: 106, left: 2, top: 4, boxW: 80, boxH: 110 },
  'feather-5': { x: 847, y: 659, w: 59, h: 106, left: 2, top: 4, boxW: 80, boxH: 110 },
} as const satisfies Record<string, LampFrame>;
export type LampFrameName = keyof typeof LOBBY3_LAMP_FRAMES;
