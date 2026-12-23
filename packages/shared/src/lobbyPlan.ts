/**
 * The new lobby's plan (`m3-lobby`, the New Year's plan): where every owl starts once the nests are gone,
 * a room seen from above at the roots of two woven trunks, three screens by three (4800 x 2700), with
 * room for a crowd of 80. Laid out from the owner-approved floor plan; every piece is a box of its size
 * until its art is delivered under its key (a file swap, no code change).
 *
 * The story it tells, from the top: the trunks weave along the back wall, the Great Hollow's gate opening
 * between them and three eye-shaped openings in the wood either side (scenery, not doors); each trunk's
 * roots flare out into the floor at its foot, so the floor bends round them (LOBBY3_TRUNK_FEET). The
 * notice board and the park map lean on the trunks beside the gate, read on the way in. An owl lands in
 * the arrival's ring of roots in the middle of the floor, the rising air just ahead of it, the gate ahead
 * of that; the mirror (Your owl) stands a few steps west, the benches a few steps east with the leaves
 * blown up against them, and the lost-and-found crate sits by the way out, where things get dropped.
 *
 * Kept apart from the room's definition (rooms/newLobby.ts) so the leaf pile (interactables.ts) and the
 * free rooms (wayout.ts) can name its places without importing the rooms.
 */
import type { Rect } from './geometry';
import { NEW_MAP_LOBBY } from './newMap';
import type { Vec2 } from './protocol';

export const LOBBY3_ID = NEW_MAP_LOBBY;
export const LOBBY3_W = 4800;
export const LOBBY3_H = 2700;

/** How far down the trunks' band reaches: above it is bark, never floor. */
export const LOBBY3_BAND = 440;
/** Where the floor stops along the front, before the roots there (the way out is a gap in them), and in from each side wall. */
export const LOBBY3_FRONT = 2620;
export const LOBBY3_SIDE = 80;

/**
 * Each trunk's foot: where its roots flare out of the band into the floor, one west of the gate and one
 * east of the map, so the floor bends round them and the gate stands between the two trunks. As x from,
 * x to, and how far down the floor they reach.
 */
export const LOBBY3_TRUNK_FEET: ReadonlyArray<{ from: number; to: number; down: number }> = [
  { from: 700, to: 1640, down: 880 },
  { from: 3560, to: 4520, down: 880 },
];

/** A trunk's foot as the floor's edge runs round it, west to east: easing out of the band, round its deepest, and back. */
function rootFlare(foot: { from: number; to: number; down: number }): Vec2[] {
  const { from, to, down } = foot;
  const w = to - from;
  const d = down - LOBBY3_BAND;
  return [
    { x: from, y: LOBBY3_BAND },
    { x: from + Math.round(w * 0.13), y: LOBBY3_BAND + Math.round(d * 0.45) },
    { x: from + Math.round(w * 0.32), y: LOBBY3_BAND + Math.round(d * 0.86) },
    { x: from + Math.round(w * 0.53), y: down },
    { x: from + Math.round(w * 0.74), y: LOBBY3_BAND + Math.round(d * 0.86) },
    { x: from + Math.round(w * 0.88), y: LOBBY3_BAND + Math.round(d * 0.45) },
    { x: to, y: LOBBY3_BAND },
  ];
}

/** The floor owls walk on: everything below the trunks but their two feet, in from the side walls and the roots along the front. */
export const LOBBY3_FLOOR: readonly Vec2[] = [
  { x: LOBBY3_SIDE, y: LOBBY3_BAND },
  ...LOBBY3_TRUNK_FEET.flatMap(rootFlare),
  { x: LOBBY3_W - LOBBY3_SIDE, y: LOBBY3_BAND },
  { x: LOBBY3_W - LOBBY3_SIDE, y: LOBBY3_FRONT },
  { x: LOBBY3_SIDE, y: LOBBY3_FRONT },
];

/** Whether a piece stands up off the floor (drawn among the owls by its foot), or lies flat on it (walked across). */
export type LobbyPieceLay = 'stands' | 'flat';

export interface LobbyPiece {
  /** The piece's id in the room, and its art key's last part (`m3-lobby-<id>`). */
  id: string;
  /** Its box on the plan (room px): for a standing piece, the box its art fills over its foot (the box's bottom middle). */
  rect: Rect;
  lay: LobbyPieceLay;
}

/** The art key of a lobby piece. */
export const lobbyArt = (id: string) => `${LOBBY3_ID}-${id}`;

/** The floor's painting: one picture of the whole room, stretched over it (as the Great Hollow's is). */
export const LOBBY3_FLOOR_ART = lobbyArt('floor');

const at = (id: string, x: number, y: number, w: number, h: number, lay: LobbyPieceLay = 'stands'): LobbyPiece => ({ id, rect: { x, y, w, h }, lay });

/** Every piece, from the back wall to the front. Sizes are the approved plan's. */
export const LOBBY3_PIECES: readonly LobbyPiece[] = [
  // The trunks' weave opens into a tunnel: the way into the Great Hollow, top centre.
  at('gate', 2080, 80, 640, 360),
  // The eye-shaped openings, staggered and uneven, two west of the gate and one east past the board and map.
  at('eye-1', 360, 150, 360, 200),
  at('eye-2', 1260, 70, 360, 200),
  at('eye-3', 3880, 130, 360, 200),
  // Leaning on the trunks just east of the gate: news and quests first, where every realm is beside it.
  at('notice-board', 2800, 200, 320, 240),
  at('park-map', 3160, 200, 320, 240),
  // The light shaft of the rising air, between the arrival and the gate.
  at('rising-air', 2200, 880, 400, 400, 'flat'),
  // The ring of roots every owl lands in.
  at('arrival', 2050, 1440, 700, 420, 'flat'),
  // The pool in a root hollow by the west trunks, where an owl changes its look (where the painting has it).
  at('mirror', 260, 1520, 240, 360),
  // A few steps east: root seats for a crowd waiting on friends, and the leaves blown up against them.
  at('benches', 2900, 1560, 520, 180),
  at('leaves', 3540, 1500, 420, 260, 'flat'),
  // By the way out, where things get dropped on the way past.
  at('crate', 1800, 2340, 260, 200),
  // A gap in the roots along the front, bottom centre.
  at('way-out', 2200, 2580, 400, 120, 'flat'),
];

/** A piece of the plan by id (every id above). */
export function lobbyPiece(id: string): LobbyPiece {
  const p = LOBBY3_PIECES.find((x) => x.id === id);
  if (!p) throw new Error(`${id} is no piece of the lobby`);
  return p;
}

/** The middle of a piece's box's bottom edge: where a standing piece's foot is (RoomPiece). */
export const lobbyFoot = (r: Rect): Vec2 => ({ x: r.x + r.w / 2, y: r.y + r.h });

/** The hop-in leaf pile, in the middle of the leaves (interactables.ts). */
export const LOBBY3_LEAVES: Vec2 = { x: 3750, y: 1640 };
