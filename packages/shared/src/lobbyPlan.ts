/**
 * The new lobby's plan (`m3-lobby`, the New Year's plan): where every owl starts once the nests are gone,
 * a room seen from above at the roots of the great tree, three screens by three (4800 x 2700), with
 * room for a crowd of 80. Its places are where the painting has them (repainted Dec 26): the painting
 * came first from the owner-approved floor plan, then the plan was measured back off it, so what an owl
 * sees, where it can walk and what it can use agree.
 *
 * The story it tells: the tree left a light on for you. A lit tunnel through the roots, top centre, is
 * the way into the Great Hollow, and its light runs down the path to the ring of woven roots an owl
 * lands in. Windows grown into the roots look out on other places (scenery, not doors). The notice
 * board (a slab of bark, notes pinned as leaves) and the park map (carved in the trunk) are beside the
 * path. West is the pool an owl sees itself in; east a fallen log to wait on with the leaves blown up
 * past it, and by the way out a nest where things that were dropped get kept. In the two corners at the
 * room's foot, off the floor, are the tree's oldest lamp flower, long since gone to seed and big enough to
 * sleep in (west), and an acorn's cup as big as a table with the seeds of the next ones in it (east).
 *
 * Kept apart from the room's definition (rooms/newLobby.ts) so the leaf pile (interactables.ts) and the
 * free rooms (wayout.ts) can name its places without importing the rooms.
 */
import type { Rect } from './geometry';
import { NEW_MAP_LOBBY } from './newMap';
import type { Vec2 } from './protocol';
import { ROOM_H, ROOM_W, type RoomTile } from './room';

export const LOBBY3_ID = NEW_MAP_LOBBY;
export const LOBBY3_W = 4800;
export const LOBBY3_H = 2700;

/** Where the floor stops at the back: inside the gate's tunnel, before its light. */
export const LOBBY3_BACK = 620;
/** Where the floor stops along the front (the way out runs on past it). */
export const LOBBY3_FRONT = 2690;

/**
 * The floor owls walk on, measured off the painting: the grass and the path, the edge running along the
 * foot of the painted roots, round the pool's shore and up the tunnel. Clockwise from the tunnel's back.
 */
export const LOBBY3_FLOOR: readonly Vec2[] = [
  // The tunnel's back, and down its east wall to the path.
  { x: 2240, y: LOBBY3_BACK },
  { x: 2560, y: LOBBY3_BACK },
  { x: 2620, y: 780 },
  { x: 2680, y: 960 },
  { x: 2650, y: 1090 },
  // Round the foot of the trunk the notice board leans on.
  { x: 2600, y: 1230 },
  { x: 2790, y: 1310 },
  { x: 3000, y: 1385 },
  { x: 3190, y: 1390 },
  // Along the east roots under the map, to the leaves.
  { x: 3230, y: 1270 },
  { x: 3420, y: 1250 },
  { x: 3580, y: 1340 },
  { x: 3810, y: 1370 },
  { x: 3950, y: 1400 },
  { x: 3790, y: 1500 },
  { x: 4010, y: 1460 },
  { x: 4205, y: 1440 },
  { x: 4335, y: 1520 },
  // Down the great root that closes the clearing on the east.
  { x: 4300, y: 1720 },
  { x: 4215, y: 1905 },
  { x: 4085, y: 2050 },
  { x: 3890, y: 2145 },
  { x: 3690, y: 2210 },
  { x: 3630, y: 2335 },
  { x: 3540, y: 2490 },
  { x: 3450, y: LOBBY3_FRONT },
  // The front, and up the west roots.
  { x: 1690, y: LOBBY3_FRONT },
  { x: 1520, y: 2450 },
  { x: 1400, y: 2340 },
  { x: 1210, y: 2265 },
  { x: 1140, y: 2160 },
  { x: 990, y: 2040 },
  { x: 838, y: 1945 },
  { x: 745, y: 1828 },
  // The pool's shore: under its front root, round its stones.
  { x: 900, y: 1790 },
  { x: 1060, y: 1760 },
  { x: 1240, y: 1760 },
  { x: 1370, y: 1725 },
  { x: 1500, y: 1690 },
  { x: 1590, y: 1630 },
  { x: 1520, y: 1530 },
  // Along the foot of the west trunk to the path, and up the tunnel's west wall.
  { x: 1560, y: 1510 },
  { x: 1840, y: 1500 },
  { x: 1770, y: 1410 },
  { x: 1690, y: 1345 },
  { x: 1860, y: 1320 },
  { x: 2040, y: 1330 },
  { x: 2210, y: 1330 },
  { x: 2340, y: 1260 },
  { x: 2200, y: 1130 },
  { x: 2110, y: 1010 },
  { x: 2130, y: 880 },
  { x: 2190, y: 760 },
];

/** Whether a piece stands up off the floor (drawn among the owls by its foot), or lies flat on it (walked across). */
export type LobbyPieceLay = 'stands' | 'flat';

export interface LobbyPiece {
  /** The piece's id in the room, and for a cut-out its art key's last part (`m3-lobby-<id>`). */
  id: string;
  /** Its box on the plan (room px): where the painting has it. */
  rect: Rect;
  lay: LobbyPieceLay;
  /**
   * A cut-out: a picture of its own over the painted ground, so an owl can walk behind it. Its foot is
   * how far down its box it touches the ground (the rest is what lies in front of it: the log's acorns).
   * Every other piece is painted in the ground and has no picture of its own.
   */
  cutOut?: { foot: number };
}

/** The art key of a lobby piece's cut-out. */
export const lobbyArt = (id: string) => `${LOBBY3_ID}-${id}`;

/** The painted ground: a picture for each screen of the room, three by three, clear where the far forest shows through. */
export const LOBBY3_GROUND: readonly RoomTile[] = [0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => ({ key: lobbyArt(`floor-${row}${col}`), x: col * ROOM_W, y: row * ROOM_H })));

/**
 * What the lobby's painting is drawn in besides its ground (lobbyView.ts in the park): the forest far
 * behind the trunks, the ferns close to the eye, and the ground round the path with the tree's light
 * still off, laid over the lit ground at `LOBBY3_DARK` until the light comes on; and, laid by lobbyShade.ts,
 * the grass and ferns along the room's foot, nearer than any owl, and the rose light under the tree's bark when it blushes.
 */
export const LOBBY3_LAYERS = { far: lobbyArt('far'), near: lobbyArt('near'), dark: lobbyArt('dark'), front: lobbyArt('front'), blush: lobbyArt('blush') } as const;
export const LOBBY3_DARK: Rect = { x: 1500, y: 150, w: 1800, h: 1800 };
export const LOBBY3_FOOT_LEAVES: Rect = { x: 1400, y: 2370, w: 2000, h: 340 };
export const LOBBY3_BLUSH: Rect = { x: 600, y: 0, w: 3600, h: 1410 };

/**
 * The windows' views: each a picture of its own behind its opening in the ground (`x`, `y`, `w`, `h`, room px),
 * bigger than it by LOBBY3_VIEW_MARGIN on every side, so it can slide a little as an owl walks past.
 */
export const LOBBY3_VIEW_MARGIN = 26;
export const LOBBY3_VIEWS: ReadonlyArray<{ key: string; rect: Rect }> = [
  { key: lobbyArt('view-meadow'), rect: { x: 712, y: 644, w: 444, h: 241 } },
  { key: lobbyArt('view-autumn'), rect: { x: 1221, y: 235, w: 455, h: 273 } },
  { key: lobbyArt('view-hills'), rect: { x: 1479, y: 551, w: 247, h: 232 } },
  { key: lobbyArt('view-sea'), rect: { x: 3801, y: 876, w: 340, h: 317 } },
];

/** The tree's face over the gate (apps/park shyTree.ts): where its two eyes are, a frame of their picture's size, and the sprays of leaves it hides them behind. */
export const LOBBY3_EYE_FRAME = 300;
export const LOBBY3_EYES: ReadonlyArray<{ key: string; pos: Vec2 }> = [
  { key: lobbyArt('shy-left'), pos: { x: 2068, y: 262 } },
  { key: lobbyArt('shy-right'), pos: { x: 2728, y: 268 } },
];
export const LOBBY3_HANDS: readonly string[] = [lobbyArt('hand-left'), lobbyArt('hand-right')];

/** Its smile, in the bark over the gate: two frames, one over the other (smiling, laughing), each `w` by `h`. */
export const LOBBY3_SMILE: { key: string; pos: Vec2; w: number; h: number } = { key: lobbyArt('smile'), pos: { x: 2398, y: 300 }, w: 420, h: 200 };

/** What the pool shows of the tree: its lit gate, upside down in the water. No face: eyes looking up out of water are not friendly to everyone. */
export const LOBBY3_POOL: { key: string; pos: Vec2; w: number; h: number } = { key: lobbyArt('pool-tells'), pos: { x: 900, y: 1490 }, w: 720, h: 330 };

/** The one acorn that rolls, out of the row set along the log: where it lies, how big it is, and how far to either side it may roll. */
export const LOBBY3_ACORN: { key: string; pos: Vec2; size: number; reach: number } = { key: lobbyArt('acorn'), pos: { x: 3165, y: 1884 }, size: 36, reach: 190 };

const at = (id: string, x: number, y: number, w: number, h: number, lay: LobbyPieceLay = 'stands', cutOut?: { foot: number }): LobbyPiece => ({ id, rect: { x, y, w, h }, lay, ...(cutOut ? { cutOut } : {}) });

/** Every piece, from the back wall to the front. */
export const LOBBY3_PIECES: readonly LobbyPiece[] = [
  // The roots weave open into a lit tunnel: the way into the Great Hollow, top centre.
  at('gate', 2080, 270, 640, 360),
  // The windows grown into the roots: a meadow, autumn woods and hills west of the gate, the sea east of it.
  at('eye-1', 700, 630, 500, 250),
  at('eye-2', 1210, 220, 480, 300),
  at('eye-3', 1470, 550, 260, 250),
  at('eye-4', 3780, 870, 370, 330),
  // By the path: the notice board (quests) on the trunk's foot, and the park map carved in the trunk past it.
  at('notice-board', 2840, 500, 260, 430),
  at('park-map', 3130, 350, 350, 440),
  // The light of the rising air, on the path between the arrival and the gate.
  at('rising-air', 2200, 820, 400, 400, 'flat'),
  // The ring of woven roots every owl lands in.
  at('arrival', 2050, 1480, 700, 420, 'flat'),
  // The pool under the west roots, where an owl sees itself and changes its look.
  at('mirror', 450, 1340, 880, 360),
  // A few steps east: a fallen log to wait on (an owl's seat, no higher than its middle), acorns set out along it, and the leaves blown up past it.
  at('benches', 2880, 1660, 520, 230, 'stands', { foot: 133 }),
  at('leaves', 3440, 1520, 640, 330, 'flat', { foot: 330 }),
  // By the way out: a nest where what other owls dropped is kept for them.
  at('crate', 1810, 2440, 279, 259, 'stands', { foot: 172 }),
  // The path runs on out of the clearing, bottom centre.
  at('way-out', 2200, 2580, 400, 120, 'flat'),
];

/** A piece of the plan by id (every id above). */
export function lobbyPiece(id: string): LobbyPiece {
  const p = LOBBY3_PIECES.find((x) => x.id === id);
  if (!p) throw new Error(`${id} is no piece of the lobby`);
  return p;
}

/** The middle of a piece's box's bottom edge. */
export const lobbyFoot = (r: Rect): Vec2 => ({ x: r.x + r.w / 2, y: r.y + r.h });

/** The hop-in leaf pile, in the middle of the leaves (interactables.ts). */
export const LOBBY3_LEAVES: Vec2 = { x: 3750, y: 1690 };
