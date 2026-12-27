/**
 * The new lobby's lamps (`m3-lobby`, lobbyPlan.ts): the tree keeps a light for every owl. Lamp flowers hang on
 * boughs grown from its bark, round the gate and along the near roots: one open and lit for each owl in the room,
 * the rest shut buds that wait for theirs, a feather of its owl's tied to each.
 * A visitor's own is not among them until it has been given (the park's shyLamp.ts): its place over the gate stands empty.
 *
 * Here is where they hang and how their one picture is cut up; apps/park lampRow.ts says whose is whose.
 */
import { lobbyArt } from './lobbyPlan';
import type { Vec2 } from './protocol';

/** Where a lamp hangs (room px): its bough's end, how big it is (1: 160 x 200 room px, stem and all), how it leans (degrees), and where its bough's picture lies. */
export interface LampPlace extends Vec2 {
  size: number;
  tilt: number;
  bough: Vec2;
}

/** The visitor's own lamp's place: over the middle of the gate, on a branch grown across the tunnel's mouth; low enough that nothing on the screen's top edge covers it. */
export const LOBBY3_OWN_LAMP: LampPlace = { x: 2408, y: 400, size: 1.3, tilt: 0, bough: { x: 2216, y: 206 } };

/** Every other owl's: uneven, as fruit hangs, the ones round the gate first. */
export const LOBBY3_LAMPS: readonly LampPlace[] = [
  { x: 2152, y: 398, size: 1.42, tilt: 3, bough: { x: 2032, y: 278 } },
  { x: 2016, y: 528, size: 1.52, tilt: -2, bough: { x: 1894, y: 408 } },
  { x: 2266, y: 300, size: 1.14, tilt: -4, bough: { x: 2150, y: 182 } },
  { x: 2064, y: 214, size: 1.02, tilt: 4, bough: { x: 1944, y: 106 } },
  { x: 2582, y: 304, size: 1.22, tilt: 3, bough: { x: 2536, y: 180 } },
  { x: 2712, y: 422, size: 1.56, tilt: -3, bough: { x: 2666, y: 302 } },
  { x: 2800, y: 250, size: 1.24, tilt: 4, bough: { x: 2754, y: 140 } },
  { x: 1932, y: 756, size: 1.0, tilt: -3, bough: { x: 1816, y: 644 } },
  { x: 1838, y: 356, size: 1.3, tilt: 2, bough: { x: 1792, y: 246 } },
  { x: 2622, y: 96, size: 0.98, tilt: -2, bough: { x: 2576, y: -8 } },
  { x: 2234, y: 86, size: 1.08, tilt: 3, bough: { x: 2122, y: -14 } },
  { x: 1744, y: 896, size: 1.2, tilt: -4, bough: { x: 1646, y: 776 } },
  { x: 1600, y: 1010, size: 0.92, tilt: 5, bough: { x: 1554, y: 900 } },
  { x: 1338, y: 984, size: 1.16, tilt: -2, bough: { x: 1216, y: 864 } },
  { x: 3340, y: 960, size: 1.3, tilt: 3, bough: { x: 3220, y: 836 } },
  { x: 3566, y: 1078, size: 0.94, tilt: -5, bough: { x: 3448, y: 958 } },
  { x: 3706, y: 760, size: 1.14, tilt: 3, bough: { x: 3602, y: 640 } },
];

/** The short twigs out of the bark that blossoms open on: x, y (room px, its root), which, its turn (degrees), whether it is flipped, and its size. */
export const LOBBY3_SPRAYS: ReadonlyArray<readonly [x: number, y: number, which: 0 | 1 | 2, turn: number, flip: 0 | 1, size: number]> = [
  [1990, 640, 0, -20, 0, 0.8],
  [2098, 436, 1, -42, 0, 0.72],
  [2752, 408, 0, -10, 1, 0.8],
  [1896, 880, 2, -16, 0, 0.95],
  [2838, 968, 1, 12, 1, 0.8],
  [1806, 700, 1, -26, 0, 0.7],
  [1742, 806, 0, -12, 0, 0.74],
  [3010, 1064, 0, -24, 0, 0.92],
  [1486, 1120, 0, -16, 0, 0.95],
  [1640, 948, 2, -70, 1, 0.66],
  [3196, 900, 2, -28, 0, 0.86],
  [3368, 1010, 1, -34, 0, 0.72],
  [3690, 824, 0, 4, 1, 0.74],
];
/** Where blossoms open on them as the tree blushes, the nearest to its gate first: x, y (room px), size, turn (degrees), and which blossom (4 and up lie far from the gate's light). */
export const LOBBY3_BLOSSOMS: ReadonlyArray<readonly [x: number, y: number, size: number, turn: number, kind: number]> = [
  [2739, 904, 0.34, -2, 2], [2760, 889, 0.77, 10, 1], [2780, 939, 0.48, 10, 3], [2807, 921, 0.33, 23, 2], [1996, 808, 0.74, -9, 3], [1962, 827, 0.99, 16, 0],
  [2059, 587, 0.55, 18, 2], [2083, 550, 0.81, -4, 0], [2030, 586, 0.37, 9, 3], [1839, 735, 0.82, -22, 0], [1877, 625, 0.31, 3, 2], [1812, 767, 0.48, -13, 2],
  [1849, 663, 0.44, -6, 3], [2666, 397, 0.58, -17, 2], [2626, 377, 0.89, 0, 0], [2130, 388, 0.41, 8, 3], [1856, 617, 0.61, -6, 1], [1786, 762, 0.41, -8, 3],
  [1822, 653, 0.26, 17, 2], [2690, 381, 0.39, 6, 3], [2101, 385, 0.27, -21, 2], [3052, 999, 0.43, 9, 3], [2147, 342, 0.36, 14, 2], [2123, 339, 0.67, -18, 1],
  [3085, 998, 0.73, -5, 2], [3110, 953, 0.83, -16, 0], [1600, 991, 0.64, 20, 0], [1604, 1021, 0.88, -7, 0], [1585, 1014, 0.49, 10, 3], [1573, 1064, 0.73, 18, 6],
  [3245, 841, 0.88, 16, 4], [3271, 817, 0.71, 22, 7], [1538, 1060, 0.48, 18, 7], [3378, 960, 0.29, 13, 6], [3407, 918, 0.67, -21, 5], [3407, 967, 0.42, -4, 7],
  [3429, 923, 0.36, -14, 6], [3584, 768, 0.82, -23, 4], [3615, 795, 0.55, -19, 6], [3641, 786, 0.4, -2, 7],
];

/** The buds that lie in the nest by the way out: the middle of their picture (room px). */
export const LOBBY3_NEST_BUDS: Vec2 = { x: 1922, y: 2492 };

/** The lamps' one picture: its size, and how many of its px a room px is. */
export const LOBBY3_LAMP_SHEET = { key: lobbyArt('lamps'), w: 1400, h: 969, scale: 2 } as const;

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
  'bud': { x: 200, y: 0, w: 112, h: 339, left: 104, top: 6, boxW: 320, boxH: 400 },
  'bud-far': { x: 316, y: 0, w: 103, h: 339, left: 101, top: 6, boxW: 320, boxH: 400 },
  'ajar': { x: 423, y: 0, w: 146, h: 232, left: 87, top: 87, boxW: 320, boxH: 400 },
  'open': { x: 573, y: 0, w: 258, h: 232, left: 31, top: 87, boxW: 320, boxH: 400 },
  'cap-ajar': { x: 465, y: 391, w: 94, h: 142, left: 113, top: 6, boxW: 320, boxH: 400 },
  'cap': { x: 563, y: 391, w: 108, h: 142, left: 106, top: 6, boxW: 320, boxH: 400 },
  'stem': { x: 0, y: 0, w: 196, h: 387, left: 44, top: 33, boxW: 240, boxH: 420 },
  'nest': { x: 1022, y: 674, w: 282, h: 110, left: 29, top: 45, boxW: 360, boxH: 200 },
  'blades': { x: 0, y: 539, w: 420, h: 131, left: 0, top: 37, boxW: 420, boxH: 190 },
  'clover-0': { x: 1019, y: 801, w: 91, h: 83, left: 15, top: 18, boxW: 120, boxH: 120 },
  'clover-1': { x: 575, y: 801, w: 84, h: 91, left: 14, top: 18, boxW: 120, boxH: 120 },
  'blossom-0': { x: 663, y: 801, w: 85, h: 90, left: 17, top: 14, boxW: 120, boxH: 120 },
  'blossom-1': { x: 841, y: 801, w: 85, h: 84, left: 18, top: 15, boxW: 120, boxH: 120 },
  'blossom-2': { x: 1267, y: 801, w: 74, h: 61, left: 26, top: 29, boxW: 120, boxH: 120 },
  'blossom-3': { x: 78, y: 908, w: 93, h: 58, left: 14, top: 20, boxW: 120, boxH: 120 },
  'blossom-4': { x: 752, y: 801, w: 85, h: 90, left: 17, top: 14, boxW: 120, boxH: 120 },
  'blossom-5': { x: 930, y: 801, w: 85, h: 84, left: 18, top: 15, boxW: 120, boxH: 120 },
  'blossom-6': { x: 0, y: 908, w: 74, h: 61, left: 26, top: 29, boxW: 120, boxH: 120 },
  'blossom-7': { x: 175, y: 908, w: 93, h: 58, left: 14, top: 20, boxW: 120, boxH: 120 },
  'spray-0': { x: 0, y: 801, w: 175, h: 103, left: 0, top: 21, boxW: 200, boxH: 130 },
  'spray-1': { x: 618, y: 674, w: 156, h: 113, left: 0, top: 11, boxW: 200, boxH: 130 },
  'spray-2': { x: 1114, y: 801, w: 149, h: 82, left: 0, top: 43, boxW: 200, boxH: 130 },
  'mark-great-horned': { x: 1244, y: 0, w: 109, h: 144, left: 5, top: 0, boxW: 120, boxH: 144 },
  'mark-barn': { x: 0, y: 391, w: 108, h: 144, left: 6, top: 0, boxW: 120, boxH: 144 },
  'mark-burrowing': { x: 112, y: 391, w: 110, h: 144, left: 5, top: 0, boxW: 120, boxH: 144 },
  'mark-snowy': { x: 226, y: 391, w: 114, h: 144, left: 2, top: 0, boxW: 120, boxH: 144 },
  'mark-screech': { x: 344, y: 391, w: 117, h: 144, left: 2, top: 0, boxW: 120, boxH: 144 },
  'feather-0': { x: 179, y: 801, w: 62, h: 100, left: 2, top: 3, boxW: 80, boxH: 110 },
  'feather-1': { x: 245, y: 801, w: 62, h: 100, left: 2, top: 3, boxW: 80, boxH: 110 },
  'feather-2': { x: 311, y: 801, w: 62, h: 100, left: 2, top: 3, boxW: 80, boxH: 110 },
  'feather-3': { x: 377, y: 801, w: 62, h: 100, left: 2, top: 3, boxW: 80, boxH: 110 },
  'feather-4': { x: 443, y: 801, w: 62, h: 100, left: 2, top: 3, boxW: 80, boxH: 110 },
  'feather-5': { x: 509, y: 801, w: 62, h: 100, left: 2, top: 3, boxW: 80, boxH: 110 },
  'bough-0': { x: 669, y: 539, w: 131, h: 130, left: 17, top: 21, boxW: 166, boxH: 154 },
  'bough-1': { x: 931, y: 391, w: 134, h: 132, left: 16, top: 19, boxW: 168, boxH: 154 },
  'bough-2': { x: 939, y: 539, w: 125, h: 129, left: 19, top: 20, boxW: 162, boxH: 152 },
  'bough-3': { x: 486, y: 674, w: 128, h: 118, left: 20, top: 21, boxW: 166, boxH: 142 },
  'bough-4': { x: 809, y: 391, w: 118, h: 134, left: 28, top: 21, boxW: 162, boxH: 158 },
  'bough-5': { x: 424, y: 539, w: 128, h: 131, left: 25, top: 20, boxW: 168, boxH: 154 },
  'bough-6': { x: 128, y: 674, w: 120, h: 122, left: 28, top: 19, boxW: 164, boxH: 144 },
  'bough-7': { x: 0, y: 674, w: 124, h: 123, left: 20, top: 20, boxW: 162, boxH: 146 },
  'bough-8': { x: 365, y: 674, w: 117, h: 119, left: 28, top: 22, boxW: 160, boxH: 144 },
  'bough-9': { x: 778, y: 674, w: 115, h: 112, left: 28, top: 23, boxW: 160, boxH: 138 },
  'bough-10': { x: 897, y: 674, w: 121, h: 112, left: 19, top: 19, boxW: 158, boxH: 134 },
  'bough-11': { x: 556, y: 539, w: 109, h: 131, left: 18, top: 20, boxW: 144, boxH: 154 },
  'bough-12': { x: 252, y: 674, w: 109, h: 120, left: 28, top: 21, boxW: 154, boxH: 144 },
  'bough-13': { x: 804, y: 539, w: 131, h: 130, left: 19, top: 21, boxW: 168, boxH: 154 },
  'bough-14': { x: 675, y: 391, w: 130, h: 135, left: 18, top: 20, boxW: 166, boxH: 158 },
  'bough-15': { x: 1068, y: 539, w: 126, h: 129, left: 20, top: 22, boxW: 164, boxH: 154 },
  'bough-16': { x: 1198, y: 539, w: 113, h: 129, left: 19, top: 22, boxW: 150, boxH: 154 },
  'bough-own': { x: 835, y: 0, w: 405, h: 181, left: 19, top: 20, boxW: 436, boxH: 218 },
} as const satisfies Record<string, LampFrame>;
export type LampFrameName = keyof typeof LOBBY3_LAMP_FRAMES;
