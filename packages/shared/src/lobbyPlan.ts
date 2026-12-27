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
 * board (a slab of bark where owls leave word: leaves, old lamp petals and feathers tied on) and the park map (carved in the trunk) are beside the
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
 * the grass and ferns along the room's foot, nearer than any owl, and the rose light under the tree's bark when it blushes;
 * and what lies past the room's foot, where the steps go down (`past`), what stands up in its grass (`tufts`, below), and the dark leaves nearest of all down both sides of the screen (`edge`, lobbyMist.ts).
 */
export const LOBBY3_LAYERS = { far: lobbyArt('far'), near: lobbyArt('near'), dark: lobbyArt('dark'), front: lobbyArt('front'), blush: lobbyArt('blush'), past: lobbyArt('past'), tufts: lobbyArt('tufts'), edge: lobbyArt('edge') } as const;
export const LOBBY3_DARK: Rect = { x: 1500, y: 150, w: 1800, h: 1800 };
export const LOBBY3_FOOT_LEAVES: Rect = { x: 1400, y: 2370, w: 2000, h: 340 };
/** The way out goes on past the room's foot: steps down into a misty glade, and the lit windows of the park a long way off. Only a little of it is ever seen, over the buttons. */
export const LOBBY3_PAST: Rect = { x: 0, y: LOBBY3_H, w: LOBBY3_W, h: 420 };
export const LOBBY3_BLUSH: Rect = { x: 600, y: 0, w: 3600, h: 1410 };

/**
 * The windows' views: each a picture of its own behind its opening in the ground (`x`, `y`, `w`, `h`, room px),
 * bigger than it by LOBBY3_VIEW_MARGIN on every side, so it can slide a little as an owl walks past. It is evening
 * in each, in the four places the map has signs for, with lamps lit a long way off: owls are on their way here from
 * all of them (lobbyLamps.ts LOBBY3_COMERS).
 */
export const LOBBY3_VIEW_MARGIN = 26;
export const LOBBY3_VIEWS: ReadonlyArray<{ key: string; rect: Rect }> = [
  { key: lobbyArt('view-meadow'), rect: { x: 712, y: 644, w: 444, h: 241 } },
  { key: lobbyArt('view-autumn'), rect: { x: 1221, y: 235, w: 455, h: 273 } },
  { key: lobbyArt('view-hills'), rect: { x: 1479, y: 551, w: 247, h: 232 } },
  { key: lobbyArt('view-sea'), rect: { x: 3801, y: 876, w: 340, h: 317 } },
];

/** What the pool shows of the tree: its gate's gold and its lamps' colours, broken by the ripples, and a few stars. */
export const LOBBY3_POOL: { key: string; pos: Vec2; w: number; h: number } = { key: lobbyArt('pool-tells'), pos: { x: 900, y: 1490 }, w: 720, h: 330 };

/** The one acorn that rolls, beside the small heap by the log: where it lies, how big it is, and how far to either side it may roll. */
export const LOBBY3_ACORN: { key: string; pos: Vec2; size: number; reach: number } = { key: lobbyArt('acorn'), pos: { x: 3165, y: 1884 }, size: 36, reach: 190 };

const at = (id: string, x: number, y: number, w: number, h: number, lay: LobbyPieceLay = 'stands', cutOut?: { foot: number }): LobbyPiece => ({ id, rect: { x, y, w, h }, lay, ...(cutOut ? { cutOut } : {}) });

/**
 * What stands up in the grass, so an owl walks through the lobby and not over it: clumps of grass and star flowers
 * in the painting's own colours, `gold` where the gate's light falls. Each stands at its foot, among the owls: one
 * above it goes behind it, one below it in front. None is higher than an owl's chest but for the flowers' heads, and
 * none is so wide that an owl walking past is hidden for more than a moment; none stands on a place to use.
 */
export const LOBBY3_TUFT_SHEET = { w: 1050, h: 480 } as const;
export const LOBBY3_TUFT_FRAMES = {
  'low-cool': { x: 0, y: 0, w: 170, h: 92 },
  'star-cool': { x: 174, y: 0, w: 150, h: 124 },
  'tall-cool': { x: 328, y: 0, w: 118, h: 142 },
  'broad-cool': { x: 450, y: 0, w: 164, h: 104 },
  'low-gold': { x: 0, y: 146, w: 170, h: 92 },
  'star-gold': { x: 174, y: 146, w: 150, h: 124 },
  'tall-gold': { x: 328, y: 146, w: 118, h: 142 },
  'broad-gold': { x: 450, y: 146, w: 164, h: 104 },
  // The front of the ring's woven roots, a root and its leaves close to the eye, and the crack the warm air rises from.
  'rim': { x: 0, y: 294, w: 475, h: 135 },
  'bough': { x: 745, y: 0, w: 300, h: 430 },
  'vent': { x: 480, y: 300, w: 260, h: 84 },
} as const satisfies Record<string, Rect>;
export type LobbyTuftName = Exclude<keyof typeof LOBBY3_TUFT_FRAMES, 'rim' | 'bough' | 'vent'>;
/** Where each clump stands: x and y of its foot (room px), which, how big, and whether it is flipped. */
export const LOBBY3_TUFTS: ReadonlyArray<readonly [x: number, y: number, which: LobbyTuftName, size: number, flip: 0 | 1]> = [
  // Up the path to the gate: one just off its middle, so an owl going straight up passes behind it.
  [2462, 1338, 'broad-gold', 1, 0],
  [2286, 1322, 'low-gold', 0.95, 1],
  [2678, 1296, 'star-gold', 0.95, 0],
  [2606, 1318, 'low-gold', 0.8, 0],
  [2064, 1390, 'tall-gold', 0.95, 1],
  // Either side of the ring: to the log and the leaves, and to the pool.
  [2804, 1746, 'star-cool', 1, 0],
  [2716, 1960, 'low-cool', 0.9, 1],
  [2850, 1476, 'low-cool', 0.9, 1],
  [3150, 1560, 'tall-cool', 0.9, 0],
  [3392, 1990, 'broad-cool', 1, 1],
  [1974, 1752, 'star-cool', 1, 1],
  [1896, 1772, 'broad-cool', 0.9, 0],
  [1784, 1700, 'low-cool', 1, 0],
  [1660, 1912, 'tall-cool', 1, 0],
  [1156, 1908, 'broad-cool', 1.05, 0],
  [1868, 1448, 'low-cool', 0.9, 0],
  // Down the path to the way out.
  [2306, 2086, 'tall-cool', 0.95, 1],
  [2526, 2212, 'low-cool', 1, 0],
  [2232, 2366, 'star-cool', 1, 0],
  [2158, 2386, 'low-cool', 0.9, 1],
  [2628, 2418, 'broad-cool', 1.05, 1],
  // Out on the grass.
  [3040, 2120, 'star-cool', 0.95, 1],
  [3116, 2136, 'low-cool', 0.95, 0],
  [2900, 2360, 'low-cool', 1.05, 0],
  [3560, 2180, 'tall-cool', 1, 1],
  [1460, 2140, 'low-cool', 1, 1],
  [1760, 2190, 'broad-cool', 0.95, 0],
];
/** The front of the ring's roots, as the ground has it: an owl still in the ring stands behind it. The wood itself starts at `top`. */
export const LOBBY3_RIM = { x: 2165, y: 1765, w: 475, h: 135, top: 1788, foot: 1872 } as const;
/** The last lamp, at the top of the steps on the way out: left on by whoever went for whoever comes. Its root (room px) and size; and the next one down. */
export const LOBBY3_LAST_LAMPS: ReadonlyArray<{ x: number; y: number; size: number }> = [
  { x: 2716, y: 2560, size: 0.86 },
  { x: 2192, y: 2752, size: 0.6 },
];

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
  // A few steps east: a fallen log to wait on (an owl's seat, no higher than its middle), scratched by those who waited before, with an
  // acorn cup light left burning on it and acorns set out along it. Past it the leaves, where the old lamps fall: last year's dried petals lie among them.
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
