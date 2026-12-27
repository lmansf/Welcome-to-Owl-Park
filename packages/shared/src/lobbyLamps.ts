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
export const LOBBY3_OWN_LAMP: LampPlace = { x: 2408, y: 226, size: 1.5, twig: 2 };

/** Every other owl's: uneven, as fruit hangs, the ones round the gate first. */
export const LOBBY3_LAMPS: readonly LampPlace[] = [
  { x: 2152, y: 372, size: 1.44, twig: 0 },
  { x: 2016, y: 512, size: 1.5, twig: 1 },
  { x: 2268, y: 262, size: 1.2, twig: 1 },
  { x: 2064, y: 204, size: 1.15, twig: 0 },
  { x: 2584, y: 276, size: 1.24, twig: 0 },
  { x: 2706, y: 410, size: 1.54, twig: 1 },
  { x: 2796, y: 240, size: 1.32, twig: 0 },
  { x: 1930, y: 742, size: 1.1, twig: 0 },
  { x: 1846, y: 342, size: 1.34, twig: 1 },
  { x: 2620, y: 84, size: 1.05, twig: 1 },
  { x: 2232, y: 72, size: 1.1, twig: 0 },
  { x: 1742, y: 888, size: 1.17, twig: 2 },
  { x: 1596, y: 1000, size: 1.02, twig: 1 },
  { x: 1336, y: 968, size: 1.12, twig: 0 },
  { x: 3344, y: 944, size: 1.27, twig: 1 },
  { x: 3560, y: 1052, size: 1.05, twig: 0 },
  { x: 3690, y: 742, size: 1.1, twig: 1 },
];

/** Where blossoms open on the bark as the tree blushes, the nearest to its gate first: x, y (room px), size, turn (degrees), and which blossom. */
export const LOBBY3_BLOSSOMS: ReadonlyArray<readonly [x: number, y: number, size: number, turn: number, kind: number]> = [
  [1981, 892, 0.74, 48, 1], [1957, 960, 0.43, -21, 0], [2900, 973, 0.9, -10, 2], [1886, 910, 0.83, 26, 1], [2883, 1067, 0.89, 28, 0], [1909, 742, 0.82, -2, 0],
  [1929, 1127, 0.73, 12, 3], [1892, 1055, 0.49, -9, 1], [1919, 640, 0.88, 49, 0], [1951, 1205, 0.88, -18, 2], [2897, 1158, 0.68, -57, 2], [1819, 930, 0.81, -43, 3],
  [1814, 822, 0.78, -1, 0], [1817, 1013, 0.6, -48, 3], [1848, 1118, 0.97, -30, 3], [1977, 498, 0.65, 54, 2], [3011, 1025, 0.74, 18, 3], [2984, 1156, 0.58, 28, 3],
  [1745, 862, 0.49, -15, 2], [1768, 740, 0.53, 28, 1], [1863, 532, 0.79, -5, 1], [1969, 409, 0.64, 52, 3], [1669, 934, 0.93, -5, 2], [3099, 1128, 0.93, 36, 3],
  [1678, 1070, 0.83, 10, 3], [2363, 219, 0.84, 37, 3], [1604, 1051, 0.76, -11, 1], [1584, 817, 0.75, 23, 3], [1629, 1177, 0.64, -12, 0], [1556, 983, 0.65, -17, 3],
  [2564, 111, 0.87, -3, 1], [1512, 909, 0.85, 44, 3], [1534, 1104, 0.59, -30, 3], [1854, 241, 0.69, -31, 0], [1577, 530, 0.74, -51, 1], [3379, 1047, 0.58, 45, 1],
  [1407, 962, 0.56, 51, 1], [1883, 122, 0.43, 6, 1], [1412, 1140, 0.76, -52, 0], [1344, 1064, 0.49, -23, 1], [1583, 199, 0.71, 53, 3], [1240, 770, 0.67, 15, 3],
  [3592, 987, 0.6, -47, 1], [3624, 894, 0.82, -33, 2], [3635, 752, 0.71, -23, 3], [3636, 1064, 0.76, -32, 3], [1126, 1020, 0.75, 0, 3], [1181, 514, 0.54, -27, 0],
  [3689, 1150, 0.35, 49, 1], [1085, 1155, 0.61, -43, 1], [3747, 827, 0.62, -49, 3], [1081, 615, 0.5, -44, 3], [1023, 1048, 0.76, 23, 1], [3743, 580, 0.59, 32, 0],
  [3792, 1012, 0.31, -26, 3], [1056, 532, 0.43, 8, 3], [3826, 1104, 0.5, -34, 0], [1037, 447, 0.67, 38, 3], [3913, 830, 0.5, -30, 1], [882, 1139, 0.3, -12, 3],
  [3920, 598, 0.7, 17, 1], [824, 938, 0.43, -4, 1], [867, 534, 0.67, -54, 0], [762, 594, 0.69, 8, 2],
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
