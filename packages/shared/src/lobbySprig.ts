/**
 * The tree's own hand in the new lobby (`m3-lobby`): the smallest, leafiest sprig of its root, which comes up out of
 * the grass with a lamp in its curled tip (the park's sprig.ts says what it does with it). One picture, 2 px a room
 * px: its bark (straightened from a painted root) in short lengths from its foot to its tip, as it is, half blushed
 * and blushed; its curl; a leaf; the root that runs under the grass to it (`root`, and blushed, `rose`); the small
 * lamp flower an owl carries its light in (`spark`, pale, for a colour; its light, `heart`); and the light that comes out
 * of the hollow log (`loglight`, 1 px a room px, lying at `LOBBY3_LOGLIGHT`).
 */
import { lobbyArt } from './lobbyPlan';
import type { Vec2 } from './protocol';

export const LOBBY3_SPRIG = { key: lobbyArt('sprig'), w: 1000, h: 590, scale: 2 } as const;
/** Its bark: `n` lengths in a row, `step` px from one to the next, each `lap` px longer at both ends than it is; and the rows. */
export const LOBBY3_SPRIG_BARK = { n: 12, w: 60, h: 72, step: 62, lap: 8, rows: { bark: 0, half: 74, pink: 148 } } as const;
export type SprigHue = keyof typeof LOBBY3_SPRIG_BARK.rows;
export const LOBBY3_SPRIG_FRAMES = {
  'curl-bark': { x: 748, y: 0, w: 104, h: 96 },
  'curl-half': { x: 856, y: 0, w: 104, h: 96 },
  'curl-pink': { x: 748, y: 98, w: 104, h: 96 },
  'leaf': { x: 856, y: 98, w: 128, h: 66 },
  'heart': { x: 748, y: 196, w: 96, h: 120 },
  'spark': { x: 848, y: 196, w: 120, h: 140 },
  'root-0': { x: 0, y: 222, w: 248, h: 92 },
  'rose-0': { x: 252, y: 222, w: 248, h: 92 },
  'root-1': { x: 0, y: 316, w: 248, h: 92 },
  'rose-1': { x: 252, y: 316, w: 248, h: 92 },
  'root-2': { x: 0, y: 410, w: 248, h: 92 },
  'rose-2': { x: 252, y: 410, w: 248, h: 92 },
  'loglight': { x: 504, y: 410, w: 230, h: 180 },
} as const satisfies Record<string, { x: number; y: number; w: number; h: number }>;
export type SprigFrameName = keyof typeof LOBBY3_SPRIG_FRAMES;
/** Where the log's light lies: its left top corner (room px). */
export const LOBBY3_LOGLIGHT: Vec2 = { x: 2830, y: 1670 };
