/**
 * The new lobby's lamps (`m3-lobby`, lobbyPlan.ts): the tree keeps a light for every owl. Lamp flowers hang on
 * twigs grown from its bark, round the gate and along the near roots: one open and lit for each owl in the room,
 * the rest still buds, for owls to come. A visitor's own is not among them until it has been given (the park's
 * shyLamp.ts): its place over the gate stands empty.
 *
 * Here is where they hang and how their one picture is cut up; apps/park lampRow.ts says whose is whose.
 */
import { lobbyArt } from './lobbyPlan';
import type { Vec2 } from './protocol';

/** Where a lamp hangs: its twig's end (room px), how big it is (1: 160 x 200 room px, stem and all), and which of the twigs. */
export interface LampPlace extends Vec2 {
  size: number;
  twig: 0 | 1 | 2;
}

/** The visitor's own lamp's place: over the middle of the gate. */
export const LOBBY3_OWN_LAMP: LampPlace = { x: 2414, y: 152, size: 1.36, twig: 2 };

/** Every other owl's: uneven, as fruit hangs, the ones round the gate first. */
export const LOBBY3_LAMPS: readonly LampPlace[] = [
  { x: 2152, y: 372, size: 1.18, twig: 0 },
  { x: 2004, y: 512, size: 1.32, twig: 1 },
  { x: 2268, y: 262, size: 0.98, twig: 1 },
  { x: 2064, y: 196, size: 0.94, twig: 0 },
  { x: 2584, y: 276, size: 1.02, twig: 0 },
  { x: 2706, y: 410, size: 1.26, twig: 1 },
  { x: 2806, y: 236, size: 1.08, twig: 0 },
  { x: 1930, y: 742, size: 0.9, twig: 0 },
  { x: 1846, y: 342, size: 1.1, twig: 1 },
  { x: 2620, y: 84, size: 0.86, twig: 1 },
  { x: 2232, y: 72, size: 0.9, twig: 0 },
  { x: 1742, y: 888, size: 0.96, twig: 2 },
  { x: 1596, y: 1000, size: 0.84, twig: 1 },
  { x: 1336, y: 968, size: 0.92, twig: 0 },
  { x: 3344, y: 944, size: 1.04, twig: 1 },
  { x: 3560, y: 1052, size: 0.86, twig: 0 },
  { x: 3690, y: 742, size: 0.9, twig: 1 },
];

/** Where blossoms open on the bark as the tree blushes, the nearest to its gate first: x, y (room px), size, turn (degrees), and which blossom. */
export const LOBBY3_BLOSSOMS: ReadonlyArray<readonly [x: number, y: number, size: number, turn: number, kind: number]> = [
  [2835, 972, 0.59, 1, 1], [1984, 755, 0.44, -47, 3], [1934, 971, 0.84, -15, 1], [1869, 859, 0.54, 55, 3], [1951, 1205, 0.88, -18, 2], [1873, 709, 0.42, -54, 0],
  [2897, 1158, 0.68, -57, 2], [1909, 609, 0.77, -33, 2], [2968, 1036, 0.51, -31, 0], [1837, 1132, 0.72, 26, 0], [1743, 842, 0.47, 35, 0], [1945, 460, 0.81, 24, 1],
  [1685, 946, 0.85, 36, 1], [3099, 1128, 0.93, 36, 3], [1629, 1177, 0.64, -12, 1], [1577, 1047, 0.38, -50, 3], [1467, 930, 0.76, -6, 3], [1506, 1150, 0.41, 25, 2],
  [1876, 189, 0.42, 20, 2], [1299, 1170, 0.79, -42, 1], [3615, 1038, 0.57, 56, 3], [3654, 771, 0.42, 39, 0], [1070, 981, 0.45, -17, 0], [1071, 1143, 0.59, -55, 0],
  [3749, 1159, 0.37, 3, 3], [1047, 489, 0.68, 37, 3], [3794, 592, 0.73, 14, 1], [856, 542, 0.59, 59, 3], [829, 1140, 0.41, -56, 2],
];

/** The buds that lie in the nest by the way out: the middle of their picture (room px). */
export const LOBBY3_NEST_BUDS: Vec2 = { x: 1922, y: 2492 };

/** The lamps' one picture: its size, and how many of its px a room px is. */
export const LOBBY3_LAMP_SHEET = { key: lobbyArt('lamps'), w: 1400, h: 501, scale: 2 } as const;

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
  'ajar': { x: 316, y: 0, w: 156, h: 233, left: 82, top: 87, boxW: 320, boxH: 400 },
  'open': { x: 476, y: 0, w: 226, h: 231, left: 47, top: 87, boxW: 320, boxH: 400 },
  'cap-ajar': { x: 706, y: 0, w: 94, h: 142, left: 113, top: 6, boxW: 320, boxH: 400 },
  'cap': { x: 804, y: 0, w: 108, h: 142, left: 106, top: 6, boxW: 320, boxH: 400 },
  'stem': { x: 0, y: 0, w: 196, h: 387, left: 44, top: 33, boxW: 240, boxH: 420 },
  'twig-0': { x: 916, y: 0, w: 131, h: 135, left: 27, top: 18, boxW: 200, boxH: 200 },
  'twig-1': { x: 1051, y: 0, w: 132, h: 134, left: 42, top: 19, boxW: 200, boxH: 200 },
  'twig-2': { x: 1187, y: 0, w: 131, h: 132, left: 27, top: 21, boxW: 200, boxH: 200 },
  'nest': { x: 0, y: 391, w: 282, h: 110, left: 29, top: 45, boxW: 360, boxH: 200 },
  'tuft': { x: 647, y: 391, w: 198, h: 81, left: 44, top: 27, boxW: 260, boxH: 110 },
  'clover-0': { x: 552, y: 391, w: 91, h: 83, left: 15, top: 18, boxW: 120, boxH: 120 },
  'clover-1': { x: 286, y: 391, w: 84, h: 91, left: 14, top: 18, boxW: 120, boxH: 120 },
  'blossom-0': { x: 374, y: 391, w: 85, h: 90, left: 17, top: 14, boxW: 120, boxH: 120 },
  'blossom-1': { x: 463, y: 391, w: 85, h: 84, left: 18, top: 15, boxW: 120, boxH: 120 },
  'blossom-2': { x: 849, y: 391, w: 74, h: 61, left: 26, top: 29, boxW: 120, boxH: 120 },
  'blossom-3': { x: 927, y: 391, w: 93, h: 58, left: 14, top: 20, boxW: 120, boxH: 120 },
} as const satisfies Record<string, LampFrame>;
export type LampFrameName = keyof typeof LOBBY3_LAMP_FRAMES;
