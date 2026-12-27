/**
 * The new lobby's lamps (`m3-lobby`, lobbyPlan.ts): the tree keeps a light for every owl. Lamp flowers hang on
 * boughs grown from its bark (painted in the ground), a few to a bough, round the gate and along the near roots: one
 * open and lit for each owl in the room, the rest shut, round paper lanterns with a small light in them that wait for theirs, a feather of its owl's tied to each.
 * A visitor's own is not among them until it has been given (the park's shyLamp.ts): its place over the gate stands empty.
 *
 * Here is where they hang and how their one picture is cut up; apps/park lampRow.ts says whose is whose.
 */
import { lobbyArt } from './lobbyPlan';
import type { Vec2 } from './protocol';

/** Where a lamp hangs (room px): the end of its painted stem, how big it is (1: 160 x 200 room px, stem and all), how it leans (degrees), and which of the five painted lanterns it is while it is shut (1 and 4 are lit by the moon: they hang far from the gate). */
export interface LampPlace extends Vec2 {
  size: number;
  tilt: number;
  bud: 0 | 1 | 2 | 3 | 4;
}

/** The visitor's own lamp's place: over the middle of the gate, on a root grown across the tunnel's mouth; low enough that nothing on the screen's top edge covers it. */
export const LOBBY3_OWN_LAMP: LampPlace = { x: 2408, y: 400, size: 1.3, tilt: 0, bud: 0 };

/** Every other owl's: in clusters, as fruit hangs, the ones round the gate first. */
export const LOBBY3_LAMPS: readonly LampPlace[] = [
  { x: 2262, y: 330, size: 1.12, tilt: -3, bud: 3 },
  { x: 2148, y: 330, size: 1.46, tilt: 3, bud: 0 },
  { x: 2036, y: 392, size: 0.96, tilt: -2, bud: 2 },
  { x: 2572, y: 270, size: 1.2, tilt: 3, bud: 2 },
  { x: 2688, y: 292, size: 1.5, tilt: -3, bud: 0 },
  { x: 2788, y: 352, size: 1.0, tilt: 4, bud: 3 },
  { x: 1982, y: 548, size: 0.86, tilt: 3, bud: 3 },
  { x: 1838, y: 512, size: 1.06, tilt: -3, bud: 0 },
  { x: 1556, y: 898, size: 1.16, tilt: 3, bud: 4 },
  { x: 3398, y: 886, size: 1.24, tilt: -4, bud: 1 },
  { x: 3722, y: 690, size: 1.06, tilt: 3, bud: 4 },
  { x: 1222, y: 918, size: 1.1, tilt: -3, bud: 1 },
];

/** Where blossoms open on the painted twigs and boughs as the tree blushes, the nearest to its gate first: x, y (room px), size, turn (degrees), and which blossom (4 and up lie far from the gate's light). */
export const LOBBY3_BLOSSOMS: ReadonlyArray<readonly [x: number, y: number, size: number, turn: number, kind: number]> = [
  [2768, 924, 0.96, 167, 0], [2767, 938, 0.78, -129, 2], [2788, 941, 0.49, -22, 1], [2793, 965, 0.56, 12, 3], [1976, 850, 1.11, 101, 1], [1963, 861, 0.7, 152, 0], [1950, 866, 0.45, -135, 3], [1944, 881, 0.65, -96, 2],
  [2030, 637, 0.56, -7, 0], [2050, 610, 0.81, 83, 2], [2036, 618, 0.4, 155, 1], [2052, 600, 1.06, -176, 3], [1867, 636, 0.78, -100, 1], [2737, 429, 0.56, -6, 0], [2711, 402, 0.81, 36, 3], [2732, 399, 0.4, 128, 2],
  [2712, 388, 1.06, -173, 0], [1972, 437, 0.64, -103, 2], [3063, 1048, 0.56, -49, 1], [1715, 892, 0.61, 37, 3], [1832, 548, 0.4, 58, 1], [3088, 1017, 0.78, 153, 0], [3094, 1004, 1.16, -121, 3], [2223, 262, 0.45, -56, 2],
  [3116, 1021, 0.47, -36, 0], [2057, 294, 0.43, 77, 2], [1649, 831, 0.6, 128, 1], [2832, 328, 0.83, -160, 3], [2607, 219, 0.34, -92, 1], [1752, 486, 0.41, -58, 0], [2737, 236, 0.49, 38, 3], [3229, 859, 0.56, 104, 6],
  [1570, 850, 0.48, 140, 4], [1572, 1060, 1.01, -129, 6], [1549, 1078, 0.47, -53, 5], [1523, 1076, 0.53, -4, 7], [1516, 1048, 0.78, 72, 5], [3304, 818, 0.52, 145, 4], [3388, 843, 0.36, -172, 7], [1352, 897, 0.59, -70, 6],
  [1299, 849, 0.46, 1, 4], [3530, 989, 0.59, 38, 6], [3553, 960, 0.85, 124, 5], [3560, 948, 1.01, -155, 7], [1229, 875, 0.51, -113, 5], [3577, 961, 0.4, -52, 4], [3575, 675, 0.54, 43, 7], [3637, 611, 0.54, 89, 6],
  [3721, 638, 0.37, 171, 4],
];

/** The buds that lie in the nest by the way out: the middle of their picture (room px). */
export const LOBBY3_NEST_BUDS: Vec2 = { x: 1922, y: 2492 };

/** The lamps' one picture: its size, and how many of its px a room px is. */
export const LOBBY3_LAMP_SHEET = { key: lobbyArt('lamps'), w: 1260, h: 1127, scale: 2 } as const;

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
  'bud': { x: 746, y: 0, w: 209, h: 322, left: 56, top: 0, boxW: 320, boxH: 400 },
  'bud-far': { x: 211, y: 411, w: 182, h: 312, left: 70, top: 0, boxW: 320, boxH: 400 },
  'bud-old': { x: 1005, y: 0, w: 228, h: 319, left: 44, top: 1, boxW: 320, boxH: 400 },
  'bud-small': { x: 397, y: 411, w: 167, h: 300, left: 77, top: 0, boxW: 320, boxH: 400 },
  'bud-dusk': { x: 0, y: 411, w: 207, h: 316, left: 57, top: 0, boxW: 320, boxH: 400 },
  'ajar': { x: 506, y: 0, w: 236, h: 331, left: 41, top: 0, boxW: 320, boxH: 400 },
  'open': { x: 201, y: 0, w: 301, h: 341, left: 11, top: 1, boxW: 320, boxH: 400 },
  'cap-ajar': { x: 732, y: 411, w: 130, h: 164, left: 96, top: 0, boxW: 320, boxH: 400 },
  'cap': { x: 866, y: 411, w: 143, h: 164, left: 89, top: 0, boxW: 320, boxH: 400 },
  'stem': { x: 0, y: 0, w: 197, h: 407, left: 43, top: 13, boxW: 240, boxH: 420 },
  'nest': { x: 289, y: 888, w: 270, h: 124, left: 34, top: 43, boxW: 360, boxH: 200 },
  'blades': { x: 304, y: 731, w: 384, h: 153, left: 36, top: 23, boxW: 420, boxH: 190 },
  'strand': { x: 959, y: 0, w: 42, h: 320, left: 12, top: 0, boxW: 60, boxH: 320 },
  'clover-0': { x: 728, y: 1030, w: 90, h: 89, left: 12, top: 21, boxW: 120, boxH: 120 },
  'clover-1': { x: 822, y: 1030, w: 82, h: 69, left: 18, top: 26, boxW: 120, boxH: 120 },
  'blossom-0': { x: 941, y: 888, w: 109, h: 101, left: 9, top: 10, boxW: 120, boxH: 120 },
  'blossom-1': { x: 0, y: 1030, w: 112, h: 97, left: 8, top: 23, boxW: 120, boxH: 120 },
  'blossom-2': { x: 318, y: 1030, w: 97, h: 91, left: 15, top: 25, boxW: 120, boxH: 120 },
  'blossom-3': { x: 419, y: 1030, w: 100, h: 91, left: 11, top: 20, boxW: 120, boxH: 120 },
  'blossom-4': { x: 1054, y: 888, w: 109, h: 101, left: 9, top: 10, boxW: 120, boxH: 120 },
  'blossom-5': { x: 116, y: 1030, w: 112, h: 97, left: 8, top: 23, boxW: 120, boxH: 120 },
  'blossom-6': { x: 523, y: 1030, w: 97, h: 91, left: 15, top: 25, boxW: 120, boxH: 120 },
  'blossom-7': { x: 624, y: 1030, w: 100, h: 91, left: 11, top: 20, boxW: 120, boxH: 120 },
  'wreath': { x: 568, y: 411, w: 160, h: 176, left: 0, top: 0, boxW: 160, boxH: 176 },
  'mark-great-horned': { x: 692, y: 731, w: 94, h: 140, left: 13, top: 2, boxW: 120, boxH: 144 },
  'mark-barn': { x: 790, y: 731, w: 92, h: 140, left: 14, top: 2, boxW: 120, boxH: 144 },
  'mark-burrowing': { x: 886, y: 731, w: 94, h: 140, left: 13, top: 2, boxW: 120, boxH: 144 },
  'mark-snowy': { x: 984, y: 731, w: 100, h: 140, left: 10, top: 2, boxW: 120, boxH: 144 },
  'mark-screech': { x: 1088, y: 731, w: 104, h: 140, left: 8, top: 2, boxW: 120, boxH: 144 },
  'feather-0': { x: 563, y: 888, w: 59, h: 106, left: 2, top: 4, boxW: 80, boxH: 110 },
  'feather-1': { x: 626, y: 888, w: 59, h: 106, left: 2, top: 4, boxW: 80, boxH: 110 },
  'feather-2': { x: 689, y: 888, w: 59, h: 106, left: 2, top: 4, boxW: 80, boxH: 110 },
  'feather-3': { x: 752, y: 888, w: 59, h: 106, left: 2, top: 4, boxW: 80, boxH: 110 },
  'feather-4': { x: 815, y: 888, w: 59, h: 106, left: 2, top: 4, boxW: 80, boxH: 110 },
  'feather-5': { x: 878, y: 888, w: 59, h: 106, left: 2, top: 4, boxW: 80, boxH: 110 },
  'way-walk': { x: 232, y: 1030, w: 82, h: 96, left: 44, top: 58, boxW: 160, boxH: 170 },
  'way-fly': { x: 0, y: 888, w: 138, h: 138, left: 7, top: 6, boxW: 160, boxH: 170 },
  'way-stroll': { x: 1167, y: 888, w: 80, h: 98, left: 43, top: 58, boxW: 160, boxH: 170 },
  'way-glide': { x: 142, y: 888, w: 143, h: 138, left: 5, top: 6, boxW: 160, boxH: 170 },
  'light': { x: 0, y: 731, w: 300, h: 150, left: 0, top: 0, boxW: 300, boxH: 150 },
} as const satisfies Record<string, LampFrame>;
export type LampFrameName = keyof typeof LOBBY3_LAMP_FRAMES;

/**
 * The owls on their way here, one to a window (in LOBBY3_VIEWS' order), each carrying its own small lamp: where its
 * feet are as it comes into sight and as it goes behind the bark again (room px), how big it is then, how long that takes
 * it (ms), and the lamps far off behind it (room px), which twinkle.
 */
export interface LobbyComer {
  frame: 'way-walk' | 'way-stroll' | 'way-fly' | 'way-glide';
  from: Vec2 & { size: number };
  to: Vec2 & { size: number };
  ms: number;
  lamps: readonly Vec2[];
}
export const LOBBY3_COMERS: readonly LobbyComer[] = [
  { frame: 'way-stroll', from: { x: 1010, y: 770, size: 0.3 }, to: { x: 832, y: 862, size: 0.86 }, ms: 52000, lamps: [{ x: 900, y: 740 }, { x: 948, y: 750 }] },
  { frame: 'way-walk', from: { x: 1470, y: 412, size: 0.3 }, to: { x: 1392, y: 496, size: 0.92 }, ms: 47000, lamps: [{ x: 1445, y: 385 }, { x: 1495, y: 372 }, { x: 1409, y: 367 }] },
  { frame: 'way-fly', from: { x: 1712, y: 640, size: 0.26 }, to: { x: 1520, y: 690, size: 0.66 }, ms: 39000, lamps: [{ x: 1549, y: 695 }, { x: 1649, y: 721 }] },
  { frame: 'way-glide', from: { x: 4128, y: 966, size: 0.26 }, to: { x: 3842, y: 1060, size: 0.86 }, ms: 43000, lamps: [{ x: 3925, y: 989 }, { x: 4037, y: 983 }] },
];
/** Where an owl on its way stands in the box it was painted in (its px): its feet. Its lamp hangs this far from them. */
export const LOBBY3_COMER_FEET = { x: 76, y: 152 } as const;
