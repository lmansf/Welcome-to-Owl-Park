/**
 * The Great Hollow (Nov 7, the owner's word: "this room is supposed to be top down with all the commons
 * like one super server room"; Nov 8: "can we go more top down, like almost completely top down, but
 * offset in this room, and make it a huge oval with realms kind of all the way around"): the inside of
 * the tree as one huge oval floor seen from almost straight above, its four Commons round the rim.
 *
 * Every way out stands on the rim, a step apart (src/hollowOval.ts, HALL_WAYS): clockwise from the
 * knothole up to the Treetop Commons at the back, the treehouse clearing's doorway and its course's
 * gate, the neon street's, the trunk's door out to the Party Grove and the hatch down to the arcade at
 * the front, the ink-wash realm's course gate, and the glass realm's doorway. A way with nothing behind
 * it yet (the ink-wash realm's doorway, the glass realm's course gate) is no doorway at all: the tree has
 * grown over it (OP-337, HALL_GROWN). Each Commons' idol stands on its base between its two ways, over its Realm Vote spot,
 * and its plaza, round its worn ring, lies out toward the middle. Every open way has a sign on the
 * floor in front of it naming where it leads, so a ten year old finds the Party Grove without a map.
 *
 * TODO-DOCS (OP-337): docs/MAP.md's notes on `m3-hall` gain its ways round the rim as they are now: nine
 * doorways, and two ways with nothing behind them yet that the tree has grown over (no doorway, no sign).
 *
 * The root runs (OP-308) cross the middle, where the oval is widest. The floor is built from the art
 * kit's textures until the hollow is painted (a file swap: the size list has each piece's size); the
 * scene draws the wall round it with height (RoomDef.bowl), so it reads as a room and not a painting.
 */
import {
  ringAt,
  rimAt,
  rimNormal,
  angleAt,
  floorInset,
  sized,
  GROWN_DROP,
  GROWN_OUT,
  GROWN_WAYS,
  HALL_CX,
  HALL_CY,
  HALL_H,
  HALL_RX,
  HALL_RY,
  HALL_W,
  HALL_HEART,
  HALL_LEAVES,
  HALL_RINGS,
  HALL_WAYS,
  RIM_LENGTH,
  RUN_Y,
  WALL_FACE,
  WALL_LIP,
  WAY_STEP,
  commonsS,
  idolAt,
  voteAt,
  wayAt,
  wayS,
  type HallLevel,
  type HallWay,
} from '../src/hollowOval';
import { HALL_LANTERN_ART, HALL_LANTERN_POSTS } from '../src/hallLanterns';
import type { EdgePlacement } from '../src/edges';
import { GLIDE_SLOPE } from '../src/flight';
import type { Polygon } from '../src/geometry';
import type { Perch } from '../src/perches';
import type { Vec2 } from '../src/protocol';
import type { DoorDef, RoomBowl, RoomDef, RoomKit, RoomPiece } from '../src/room';
import type { Thermal } from '../src/thermal';
import type { Downdraft } from '../src/movers';
import { KIT_ART } from '../src/kitArt';
import { FROM_STUMP_AT, FROM_STUMP_SPAWN } from '../src/party/ids';
import { BOWLING_LANE } from '../src/party/tag';

export {
  HALL_CX,
  HALL_CY,
  HALL_H,
  HALL_MIDDLE,
  HALL_RX,
  HALL_RY,
  HALL_W,
  OWL_ROOM_PX2,
  RUN_Y,
  commonsS,
  idolAt,
  plazaAt,
  voteAt,
  wayAt,
  wayS,
  type HallLevel,
  type HallWay,
} from '../src/hollowOval';

export const HALL_ID = 'm3-hall';

/** What a Commons opens on: its realm (closed while the realm has no room) and its parkour course. */
export interface CommonsOf {
  level: HallLevel;
  /** Its realm's room and spawn, or none yet (its way is grown over, HALL_GROWN). */
  realm?: { room: string; spawn: string };
  /** Its course's first room and spawn, or none yet (its way is grown over, HALL_GROWN). */
  course?: { room: string; spawn: string };
  /** The realm its idol takes the Realm Vote for, where it has one. */
  votesFor?: 'glass' | 'grove' | 'market';
  /** What the signs at its two open doorways say: its realm's public name, and its course's name. */
  realmName?: string;
  courseName?: string;
  /** The doorway's art (a kit piece), and its realm's colour, pooled softly on the floor by its ways. */
  door: string;
  /** The art of its realm's doorway, where that has its own (the ink garden's, OP-402); else `door`. */
  realmDoorArt?: string;
  colour: number;
}

/** The Commons, clockwise round the rim from the back: the clearing's, the neon street's, the ink-wash realm's and the glass realm's. */
export const HALL_COMMONS: readonly CommonsOf[] = [
  {
    level: 'grove',
    realm: { room: 'grove', spawn: 'default' },
    course: { room: 'canopy-1', spawn: 'from-gate' },
    votesFor: 'grove',
    realmName: 'The treehouse clearing',
    courseName: 'Updraft Canopy',
    door: 'kit-clearing-vine-curtain',
    colour: 0x7fd46a,
  },
  {
    level: 'market',
    realm: { room: 'market', spawn: 'default' },
    course: { room: 'circuit-1', spawn: 'from-gate' },
    votesFor: 'market',
    realmName: 'The neon street',
    courseName: 'Blackout Circuit',
    door: 'kit-neon-rooftop-door-open',
    colour: 0xff4fb8,
  },
  // The ink-wash realm's Commons: in to its room, the ink garden (OP-402), through the painted doorway
  // delivered for it, and out to its course, Brushstroke Bridges. Its idol stands in the garden, not here.
  {
    level: 'ink',
    realm: { room: 'ink', spawn: 'from-hub' },
    course: { room: 'brush-1', spawn: 'from-gate' },
    realmName: 'The ink garden',
    courseName: 'Brushstroke Bridges',
    door: 'kit-ink-door-paper-open',
    realmDoorArt: 'kit-landmark-door-ink',
    colour: 0xe8dcc0,
  },
  {
    level: 'glass',
    realm: { room: 'glass', spawn: 'from-hub' },
    votesFor: 'glass',
    realmName: 'The glass realm',
    door: 'kit-glass-door-glass-open',
    colour: 0x9fd0ff,
  },
];

/** The door ids: each Commons' way to its realm, its course's gate and its Realm Vote spot. */
export const realmDoor = (level: HallLevel) => `to-${level}` as HallWay;
export const courseDoor = (level: HallLevel) => `course-${level}` as HallWay;
export const voteDoor = (level: HallLevel) => `idol-${level}`;
/** The spawns: in front of a Commons' realm doorway, and in front of its course's gate. */
export const fromRealm = (level: HallLevel) => `from-${level}`;
export const fromCourse = (level: HallLevel) => `from-${level}-course`;

/** The Commons with an idol: the floor is cut in round each one's base. */
const IDOL_LEVELS: readonly HallLevel[] = HALL_COMMONS.filter((c) => c.votesFor).map((c) => c.level);

/**
 * The ways with nothing behind them yet (src/hollowOval.ts, GROWN_WAYS: each Commons' way that it has no
 * room for). No doorway, no blockade and no closed sign stand there. The knothole painted at each is
 * grown over with roots (GROWN_ART), a glow behind them for what is still to come, and the floor is cut
 * in round the roots.
 */
export const HALL_GROWN: readonly HallWay[] = GROWN_WAYS;
/** The roots grown over such a way: a piece the kit already has. */
export const GROWN_ART = 'kit-under-barrier-roots';
/** Where the roots' foot stands, so their middle falls on the knothole painted at the way (src/hollowOval.ts, GROWN_DROP). */
export function grownFoot(id: HallWay): Vec2 {
  const at = wayAt(id);
  return { x: Math.round(at.x + rimNormal(angleAt(wayS(id))).x * GROWN_OUT), y: at.y + GROWN_DROP };
}

/** Whether a way stands on the front half of the rim, where an owl sees the near wall's top and not its face. */
export const atFront = (id: HallWay) => rimNormal(angleAt(wayS(id))).y > 0.7;
/**
 * The grown-over ways that roots stand over: at the back and the two ends, over the knothole painted there.
 * At the front an owl sees the near wall's top, not its face, and a way there was only an opening in that top
 * (bowl gaps): grown over, the wall's top simply runs on unbroken, with no roots to stand up over the floor in
 * front of it and no floor cut in round them. The trunk's door is the one front way with roots (TRUNK_ROOTS).
 */
export const HALL_ROOTED: readonly HallWay[] = HALL_GROWN.filter((id) => !atFront(id) || id === 'to-party');
/**
 * Except the trunk's door (OP-530): the hollow's painting (the park's artTrial.ts, repainted Nov 15, before
 * the door grew over on Nov 21) paints it as an open, lit archway on the near wall's top, and an owl walked
 * into it and nothing happened. Roots stand over the painted arch, their foot on its sill and big enough
 * to fill its opening, the glow showing through them, and the floor is cut in round them as at the other
 * grown-over ways.
 */
export const TRUNK_ROOTS = { dx: 9, dy: 80, scale: 1.5 } as const;
/**
 * The top of those roots (OP-530), read off their art (GROWN_ART, 320 px square: across, and how far down
 * its first solid pixel is), end to end. The cut round them left the floor running on down over them, and
 * an owl holding down walked in behind them from the floor above; they went see-through over it, and the
 * lit, open arch showed again with no sign (the QA walk, Dec 28). They are drawn whole now (RoomPiece.whole),
 * and the floor stops at their top (rootsInset).
 */
const ROOTS_ART_TOP: ReadonlyArray<readonly [number, number]> = [
  [8, 275], [24, 221], [40, 180], [48, 133], [64, 108], [80, 77], [96, 71], [120, 56], [144, 46], [176, 45],
  [208, 48], [232, 54], [248, 81], [264, 107], [280, 128], [288, 136], [296, 233], [312, 278],
];
/** Whether a way stands at one of the oval's two ends, the rim running up and down beside it. */
const atEnd = (id: HallWay) => {
  const n = rimNormal(angleAt(wayS(id)));
  return Math.abs(n.x) > Math.abs(n.y);
};

/**
 * The floor owls walk on: the oval, measured round its rim every 40 px, cut in round each idol's base
 * so owls walk round the idol and never through it.
 */
function hollowFloor(): Polygon {
  const out: Polygon = [];
  const n = Math.round(RIM_LENGTH / 40);
  for (let i = 0; i < n; i++) {
    const s = (i / n) * RIM_LENGTH;
    out.push(rimAt(s, rootsInset(s, Math.max(floorInset(s, IDOL_LEVELS, HALL_ROOTED), backWallInset(s), frontEdgeInset(s)))));
  }
  return out;
}

/** The trunk's roots' top in the room (ROOTS_ART_TOP where TRUNK_ROOTS stands them), left to right. */
export const TRUNK_ROOTS_TOP: readonly Vec2[] = (() => {
  const at = wayAt('to-party');
  const foot = { x: at.x + TRUNK_ROOTS.dx, y: at.y + TRUNK_ROOTS.dy };
  const art = KIT_ART[GROWN_ART]!;
  return ROOTS_ART_TOP.map(([ax, ay]) => ({
    x: Math.round(foot.x + (ax - art.w / 2) * TRUNK_ROOTS.scale),
    y: Math.round(foot.y - (art.h - ay) * TRUNK_ROOTS.scale),
  }));
})();

/**
 * How far down the floor runs over the trunk's roots at `x` (room y), or none where they don't stand: their
 * top, but under the end of the bowling lane, which runs out over their left shoulder, no higher than just
 * below the lane, so the lane and its pins stay on the floor.
 */
export function rootsFloorY(x: number): number | null {
  const pts = TRUNK_ROOTS_TOP;
  if (x < pts[0]!.x || x > pts[pts.length - 1]!.x) return null;
  // The highest of their top a floor step either side (ROOTS_REACH): the floor's edge runs straight between
  // its points, 40 px apart round the rim, and must not dip below their top between two of them.
  let top = Number.POSITIVE_INFINITY;
  for (let dx = -ROOTS_REACH; dx <= ROOTS_REACH; dx += 4) top = Math.min(top, rootsTopAt(x + dx));
  top -= 6;
  return x <= BOWLING_LANE.x + BOWLING_LANE.w + 30 ? Math.max(top, BOWLING_LANE.y + BOWLING_LANE.h + 15) : top;
}
/** How far either side rootsFloorY looks: a floor step round the rim (40 px) and a little over. */
const ROOTS_REACH = 28;
/** Their top at `x` (room y), along TRUNK_ROOTS_TOP; their end's height past either end. */
function rootsTopAt(x: number): number {
  const pts = TRUNK_ROOTS_TOP;
  if (x <= pts[0]!.x) return pts[0]!.y;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    if (x <= b.x) return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
  }
  return pts[pts.length - 1]!.y;
}

/** The floor's inset at `s` round the rim, `inset` or as far further in as it takes to stand above the trunk's roots (rootsFloorY). */
function rootsInset(s: number, inset: number): number {
  let d = inset;
  for (let p = rimAt(s, d), y = rootsFloorY(p.x); y !== null && p.y > y && d < inset + 600; p = rimAt(s, d), y = rootsFloorY(p.x)) d += 4;
  return d;
}

/**
 * Where the painted floor meets the back wall (room y, OP-530's painting, artTrial.ts): the rim runs a
 * good way up the painted wall at the back, and an owl holding up walked on up it, over the mushrooms and
 * roots, and along the wall at that height (OP-533). The floor stops here instead, all along the back.
 */
export const BACK_FLOOR_Y = 490;
/** The Party Grove's telescope beside the knothole (plazaFloor.ts, the hall-stars cluster; hollowHall.test.ts holds the two together). */
export const BACK_TELESCOPE: Vec2 = { x: 2440, y: 380 };
/** How far up the floor runs at the telescope: to its feet, just behind where an owl stands to look through it. */
export const TELESCOPE_FEET_Y = BACK_TELESCOPE.y - 10;
/**
 * The ways up the painted wall that stay: the back's doorways (the knothole up to the Treetop Commons, the
 * treehouse clearing's and the glass realm's doorways), each as wide as its doorway, and the telescope
 * beside the knothole, which stands up on the wall's roots. `s` round the rim, `flat` how far either side
 * the floor runs right up to the rim (or up to `y`, where one is given), `ease` how far past that it comes
 * back down to the painted line.
 */
export const BACK_OPENINGS: ReadonlyArray<{ id: string; s: number; flat: number; ease: number; y?: number }> = [
  ...(['up', 'to-grove', 'to-glass'] as const).map((id) => ({ id, s: wayS(id), flat: id === 'up' ? 120 : 170, ease: 150 })),
  // Up to the telescope's feet and no further (OP-533, the QA walk of Dec 27): run up to the rim there, the
  // floor took an owl on up the wall behind the telescope, half hidden by it, and onto the roots beside it.
  { id: 'telescope', s: nearestS(BACK_TELESCOPE), flat: 40, ease: 80, y: TELESCOPE_FEET_Y },
];

/** Where along the rim (s) lies nearest `p`, to 10 px. */
function nearestS(p: Vec2): number {
  let best = 0;
  let bestD = Infinity;
  for (let s = 0; s < RIM_LENGTH; s += 10) {
    const q = rimAt(s);
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

/** How far in from the rim the floor stops at `s` for the painted back wall: down to BACK_FLOOR_Y, but at the openings. */
export function backWallInset(s: number): number {
  const t = angleAt(s);
  const rim = rimAt(s);
  const up = -rimNormal(t).y;
  if (up < 0.8 || rim.y >= BACK_FLOOR_Y) return 0;
  // The painted line, raised at each opening toward the rim, or toward the opening's own height where it has one.
  let line = BACK_FLOOR_Y;
  for (const o of BACK_OPENINGS) {
    let d = Math.abs(s - o.s);
    d = Math.min(d, RIM_LENGTH - d);
    const k = d <= o.flat ? 1 : d < o.flat + o.ease ? (1 + Math.cos((Math.PI * (d - o.flat)) / o.ease)) / 2 : 0;
    const top = Math.max(o.y ?? rim.y, rim.y);
    line = Math.min(line, BACK_FLOOR_Y - k * (BACK_FLOOR_Y - top));
  }
  return Math.max(0, (line - rim.y) / up);
}

/**
 * Where the painted floor ends at the front (room x, room y; OP-539, read off the same painting): below the
 * bowling lane and either side of the arcade's hatch the planks give way to raised roots and mushrooms, and
 * past them the dark lower rim. The rim runs on down through all of that, and an owl holding down walked on
 * over the roots and along the dark rim. The floor stops on this line instead, the front twin of
 * BACK_FLOOR_Y; between its points the line runs straight, and past either end it keeps the end's height.
 */
export const FRONT_FLOOR: readonly Vec2[] = [
  { x: 1300, y: 2040 },
  { x: 1500, y: 2010 },
  { x: 1700, y: 2020 },
  { x: 1900, y: 2045 },
  { x: 2400, y: 2085 },
  { x: 2900, y: 2095 },
  { x: 3500, y: 2095 },
  { x: 3800, y: 2075 },
  { x: 4100, y: 2060 },
];

/** How far down the painted floor runs at the front at `x` (FRONT_FLOOR). */
export function frontFloorY(x: number): number {
  const pts = FRONT_FLOOR;
  if (x <= pts[0]!.x) return pts[0]!.y;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    if (x <= b.x) return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
  }
  return pts[pts.length - 1]!.y;
}

/**
 * The ways down past the painted floor's edge that stay: the front's doorways (Brushstroke Bridges' gate,
 * the arcade's hatch and Blackout Circuit's gate), each as wide as its doorway (BACK_OPENINGS has the fields).
 */
export const FRONT_OPENINGS: ReadonlyArray<{ id: string; s: number; flat: number; ease: number }> = (
  ['course-ink', 'down', 'course-market'] as const
).map((id) => ({ id, s: wayS(id), flat: id === 'down' ? 100 : 120, ease: 90 }));

/** How far in from the rim the floor stops at `s` for the front's painted edge: up to frontFloorY, but at the openings. */
export function frontEdgeInset(s: number): number {
  const rim = rimAt(s);
  const down = rimNormal(angleAt(s)).y;
  const line = frontFloorY(rim.x);
  if (down < 0.5 || rim.y <= line) return 0;
  let open = 0;
  for (const o of FRONT_OPENINGS) {
    let d = Math.abs(s - o.s);
    d = Math.min(d, RIM_LENGTH - d);
    const k = d <= o.flat ? 1 : d < o.flat + o.ease ? (1 + Math.cos((Math.PI * (d - o.flat)) / o.ease)) / 2 : 0;
    open = Math.max(open, k);
  }
  return ((rim.y - line) / down) * (1 - open);
}

/** How far in from the rim a way's arrivals stand, and its marker. */
const ARRIVE = 190;
const MARK = 24;
/** How far in from the rim (out, so under zero) the foot of a doorway's art stands at the back and the two ends. */
const END_ART_OUT = -6;

/** The art standing at each way: its realm's doorway, the knothole, the trunk's door, the hatch. */
function wayArt(id: HallWay): string | null {
  if (HALL_GROWN.includes(id)) return null;
  if (id === 'up') return 'kit-doorway-knothole';
  if (id === 'to-party') return 'kit-clearing-trunk-entrance';
  if (id === 'down') return 'kit-hatch-down';
  const level = id.replace(/^(to|course)-/, '') as HallLevel;
  const c = HALL_COMMONS.find((x) => x.level === level)!;
  const open = id.startsWith('to-') ? c.realm : c.course;
  // A way with nothing behind it has no doorway: the roots grown over it instead (GROWN_ART).
  return open ? (id.startsWith('to-') && c.realmDoorArt ? c.realmDoorArt : c.door) : null;
}

/**
 * How big a doorway in the near wall is drawn: seen from almost straight above, it stands low over the
 * floor's front edge, and on a phone it never fills the screen's foot (Nov 8, the trunk's door did).
 */
export const FRONT_ART = 0.6;

/** How far in from an end doorway's art its sign's near edge stands, and how far over the doorway's middle its top (room px). */
export const END_SIGN_GAP = 16;
export const END_SIGN_UP = 30;

/** Half the width of what a way's doorway art draws (its measured box where the kit has one), in room px. */
function artHalf(id: HallWay): number {
  const art = wayArt(id);
  const a = art ? KIT_ART[art] : undefined;
  const wide = a?.left !== undefined && a.right !== undefined ? a.right - a.left : (a?.w ?? 240);
  return (wide * (atFront(id) ? FRONT_ART : 1)) / 2;
}

/**
 * An end way's sign (OP-346): beside its doorway and level with it, the sign's near edge just in from
 * the doorway's art (DoorDef.labelAnchor). Its words lie on the floor an owl walks up over whatever
 * their length, and none slips under the art (the neon street read "The neon stre", Nov 9). Before, the
 * sign's middle stood half a long label further in along the leaning rim: a short sign on a computer
 * stood 340 px from its doorway and 240 over it, across the face of the idol between the Commons' ways.
 */
function endSign(id: HallWay): Pick<DoorDef, 'labelAt' | 'labelAnchor'> {
  const out = Math.sign(rimNormal(angleAt(wayS(id))).x);
  const art = wayAt(id, END_ART_OUT);
  return { labelAt: { x: Math.round(art.x - out * (artHalf(id) + END_SIGN_GAP)), y: wayAt(id).y - END_SIGN_UP }, labelAnchor: out > 0 ? 1 : 0 };
}

/** How tall a way's doorway art is drawn (room px). */
function artTall(id: HallWay): number {
  const art = wayArt(id);
  return (art ? (KIT_ART[art]?.h ?? 320) : 320) * (atFront(id) ? FRONT_ART : 1);
}

/**
 * Where a way's sign stands: on the floor in front of it, where an owl walking up to it reads it. At
 * the front its doorway's art stands up over the floor before it, so its sign stands clear above that.
 */
export function signInset(id: HallWay): number {
  if (id === 'down') return 200;
  // At an end the doorway's art stands beside the floor, and its sign beside the art (endSign).
  if (!atFront(id)) return 150;
  return Math.min(300, artTall(id) + 20);
}

/**
 * How far in from the rim an owl coming in by a way lands: at the front just inside its doorway's
 * sign, close enough that the sign shows (hints.ts SIGN_REACH, 300 from the doorway's middle).
 */
const arriveAt = (id: HallWay) => (atFront(id) ? Math.min(280, signInset(id) + 30) : ARRIVE);

/** A way's doorway on the rim: its strip straddles the rim, across it at the back and front, down it at the two ends. */
function rimDoor(id: HallWay, to: NonNullable<DoorDef['to']>, label?: string): DoorDef {
  const s = wayS(id);
  const p = rimAt(s);
  const n = rimNormal(angleAt(s));
  const across = Math.abs(n.y) >= Math.abs(n.x);
  const [w, h] = across ? [220, 80] : [80, 220];
  return {
    id,
    rect: { x: p.x - w / 2, y: p.y - h / 2, w, h },
    to,
    marker: rimAt(s, MARK),
    ...(label ? { label, ...(atEnd(id) ? endSign(id) : { labelAt: rimAt(s, signInset(id)) }) } : {}),
  };
}

/** The hatch lies in the floor, just in from the rim at the front. */
const HATCH_IN = 70;

const DOORS: DoorDef[] = [
  // Up through the knothole at the very back: the Treetop Commons, before the turnstiles.
  rimDoor('up', { room: 'lobby', spawn: 'from-hub' }, 'Up to the Treetop Commons'),
  ...HALL_COMMONS.flatMap((c): DoorDef[] => [
    // Only the ways that lead somewhere are doorways (HALL_GROWN has the rest).
    ...(c.realm ? [rimDoor(realmDoor(c.level), c.realm, c.realmName)] : []),
    ...(c.course ? [rimDoor(courseDoor(c.level), c.course, c.courseName)] : []),
    ...(c.votesFor
      ? [{ id: voteDoor(c.level), rect: { x: voteAt(c.level).x - 110, y: voteAt(c.level).y - 35, w: 220, h: 70 }, marker: voteAt(c.level) }]
      : []),
  ]),
  // The trunk's door at the front, out to the Party Grove, grew over on Nov 21 (HALL_GROWN): its owls and games are in here now.
  ...(HALL_GROWN.includes('to-party') ? [] : [rimDoor('to-party', { room: 'hub', spawn: 'default' }, 'Out to the Party Grove')]),
  // Down the hatch in the floor at the front: straight into the arcade (OP-306, the root stair folded into it).
  (() => {
    const at = wayAt('down', HATCH_IN);
    return {
      id: 'down',
      rect: { x: at.x - 90, y: at.y - 40, w: 180, h: 80 },
      to: { room: 'arcade', spawn: 'from-cavern' },
      marker: at,
      label: 'Down to Neon Roost, the arcade',
      // Over the hatch, not under it: the hatch's art stands over the floor's edge.
      labelAt: wayAt('down', signInset('down')),
    } satisfies DoorDef;
  })(),
];

/**
 * Each way's art, its foot on the rim: at the back against the far wall's foot, at the two ends
 * against the side walls, at the front out on the near wall's top so it stands in the wall's opening.
 */
const PIECES: RoomPiece[] = HALL_WAYS.flatMap((id): RoomPiece[] => {
  const key = wayArt(id);
  // Grown over: the roots stand over the knothole painted there, their foot a little below its point on the rim
  // (at the front the wall's top runs on over it instead, HALL_ROOTED), but over the trunk's painted arch (TRUNK_ROOTS).
  if (!key && id === 'to-party') {
    const at = wayAt(id);
    return [{ id: `${id}-grown`, key: GROWN_ART, x: at.x + TRUNK_ROOTS.dx, y: at.y + TRUNK_ROOTS.dy, scale: TRUNK_ROOTS.scale, whole: true }];
  }
  if (!key) return HALL_ROOTED.includes(id) ? [{ id: `${id}-grown`, key: GROWN_ART, ...grownFoot(id) }] : [];
  if (id === 'down') {
    const at = wayAt('down', HATCH_IN);
    return [{ id: 'root-hatch', key, x: at.x, y: at.y + 50 }];
  }
  const foot = wayAt(id, atFront(id) ? -40 : END_ART_OUT);
  const p = wayAt(id);
  // Course gates face their realm's doorway along the rim.
  return [
    {
      id: id === 'up' ? 'knothole' : id === 'to-party' ? 'trunk-door' : `${id}-door`,
      key,
      x: foot.x,
      y: foot.y,
      ...(id.startsWith('course-') && p.x < HALL_CX ? { flip: true as const } : {}),
      ...(atFront(id) ? { scale: FRONT_ART } : {}),
    },
  ];
});

/**
 * The root runs (OP-308, travel as play): roots come up through the floor across the middle of the
 * hollow, each run a fallen root to step up on, a knot of roots and a cut stump, every one a single
 * jump above the last. Climb a run from near the middle and glide off its stump over the gap to the
 * next run out, climb that and glide off the end onto the floor: west toward the glass realm's end,
 * east toward the neon street's. Each glide is one a kid lands every other try or better (the bots fly
 * it, bots/sim/hollowRuns.test.ts). Walking is the same as ever; a fall lands on the floor with
 * nothing lost. The pieces are the arcade's root art, standing on the floor where an owl walks round
 * them.
 *
 * Each perch is a strip of the plan RUN_HALF either side of RUN_Y, its top the art's cut surface
 * measured off the art plus RUN_HALF, its piece's foot at the strip's back edge: an owl stood anywhere
 * on it is drawn over the root, its feet on the cut surface in the strip's middle.
 */
export const RUN_HALF = 20;

export type RootKind = 'log' | 'knot' | 'stump';

/**
 * Each root's shape: the arcade's piece it was first drawn with, how high its standing surface is over
 * its foot (measured off the art) and that surface's ends from the piece's middle. Each corner's roots
 * are painted in its own realm's look over that same outline (rootArt, OP-418), so where an owl stands
 * on one is where it stood.
 */
export const ROOT_ART: Readonly<Record<RootKind, { key: string; stands: number; span: readonly [number, number] }>> = {
  log: { key: 'kit-under-root-ledge-mid', stands: 112, span: [-150, 150] },
  knot: { key: 'kit-under-root-knot', stands: 162, span: [-64, 56] },
  stump: { key: 'kit-under-root-buttress-right', stands: 275, span: [-120, -20] },
};

/** A root's art in its corner (OP-418): the kind's outline painted for the realm whose side of the hollow it stands on. */
export const rootArt = (level: HallLevel, kind: RootKind) => `kit-landmark-hall-root-${level}-${kind}`;

export interface RootRun {
  /** The Commons whose side of the hollow it stands on. */
  level: HallLevel;
  /** Its roots from the middle outward, by kind and the piece's middle (room x). */
  steps: ReadonlyArray<readonly [RootKind, number]>;
  /** West of the middle the runs climb west: the art turned round. */
  flip?: true;
}

/** West of the middle, then east, each from the middle outward: the inner west run glides to the outer one, the inner east run to the outer east one. */
/**
 * Where the runs stand across the hollow, out from its middle (room px). The pieces are the size their
 * art is and the glides between them are flown, not painted, so a run and the gap to the next keep
 * their lengths at any size of the hollow: a fallen root from RUN_START out, its knot and its stump, a
 * glide's gap, and the next run the same. What changes with the hollow is only how far from the
 * middle they start: as far as they always did where there is room (430), and nearer in a smaller
 * hollow, so the outer stump's art still stands RUN_END_CLEAR in from the rim.
 */
export const RUN_END_CLEAR = 100;
/** A run's pieces from its start: the log's middle, the knot's, the stump's; and from one run's start to the next's. */
const RUN_LOG = 150;
const RUN_KNOT = 370;
const RUN_STUMP = 570;
const RUN_NEXT = 1400;
/** How far past its middle the outer stump's art reaches. */
const STUMP_ART_HALF = 160;
export const RUN_START = Math.min(430, Math.floor((HALL_RX - RUN_END_CLEAR - STUMP_ART_HALF - RUN_NEXT - RUN_STUMP) / 10) * 10);

/** One run's roots, `start` out from the middle on the side `way` (1 east, -1 west). */
const runSteps = (start: number, way: 1 | -1): RootRun['steps'] => [
  ['log', HALL_CX + way * (start + RUN_LOG)],
  ['knot', HALL_CX + way * (start + RUN_KNOT)],
  ['stump', HALL_CX + way * (start + RUN_STUMP)],
];

export const ROOT_RUNS: readonly RootRun[] = [
  { level: 'ink', flip: true, steps: runSteps(RUN_START, -1) },
  { level: 'glass', flip: true, steps: runSteps(RUN_START + RUN_NEXT, -1) },
  { level: 'grove', steps: runSteps(RUN_START, 1) },
  { level: 'market', steps: runSteps(RUN_START + RUN_NEXT, 1) },
];

export const rootId = (level: HallLevel, kind: RootKind) => `root-${level}-${kind}`;

/** A root's standing surface along the room (room x), its art turned round west of the middle. */
export function rootSpan(kind: RootKind, x: number, flip?: boolean): [number, number] {
  const [a, b] = ROOT_ART[kind].span;
  return flip ? [x - b, x - a] : [x + a, x + b];
}

export const ROOT_PERCHES: readonly Perch[] = ROOT_RUNS.flatMap((run) =>
  run.steps.map(([kind, x]): Perch => {
    const [x0, x1] = rootSpan(kind, x, run.flip);
    return {
      id: rootId(run.level, kind),
      area: [
        { x: x0, y: RUN_Y - RUN_HALF },
        { x: x1, y: RUN_Y - RUN_HALF },
        { x: x1, y: RUN_Y + RUN_HALF },
        { x: x0, y: RUN_Y + RUN_HALF },
      ],
      top: ROOT_ART[kind].stands + RUN_HALF,
      solid: true,
    };
  }),
);

/**
 * The Great Hollow's light (OP-348): warm, as its painted heartwood floor is lit. The idols are each
 * painted for their own realm; multiplied by the room's light they stand in the same room as the floor
 * under them. The roots were the arcade's cold-cave art and took a deeper light; since OP-418 they are
 * painted for this room, so they take a gentler one, a little deeper than the idols' so the wood still
 * reads as wood beside a realm's colours.
 */
export const HALL_LIGHT = { roots: 0xffe6c8, idols: 0xffecd2 } as const;

const ROOT_PIECES: RoomPiece[] = ROOT_RUNS.flatMap((run) =>
  run.steps.map(
    ([kind, x]): RoomPiece => ({
      id: rootId(run.level, kind),
      key: rootArt(run.level, kind),
      x,
      y: RUN_Y - RUN_HALF,
      ...(run.flip ? { flip: true as const } : {}),
      tint: HALL_LIGHT.roots,
    }),
  ),
);

/** The Party Grove's lanterns, on posts out on the floor past the grove's roots (activities.ts, LANTERN_BEAMS). */
const LANTERN_POSTS: RoomPiece[] = HALL_LANTERN_POSTS.map((p, i) => ({ id: `lantern-post-${i + 1}`, key: HALL_LANTERN_ART, x: p.x, y: p.y, tint: HALL_LIGHT.roots }));
/** Each plaza's worn ring, and the heart's (edges.ts: walked across, drawn on the floor). */
export const HALL_EDGES: readonly EdgePlacement[] = HALL_RINGS.map((m) => ({
  id: `ring-${m.id}`,
  key: 'edge-hall-plaza-ring',
  x: m.pos.x - 380,
  y: m.pos.y - 190,
}));

/** The floor: one texture under the whole room (the scene draws the wall over everything past the rim). */
const HALL_KIT: RoomKit = {
  ground: HALL_CY + HALL_RY,
  surfaces: [{ id: 'floor', texture: 'kit-tex-ground-forest-floor', rect: { x: 0, y: 0, w: HALL_W, h: HALL_H } }],
};

/** The wall round the oval, and each Commons' colour pooled on the floor by its two ways. */
export const HALL_BOWL: RoomBowl = {
  cx: HALL_CX,
  cy: HALL_CY,
  rx: HALL_RX,
  ry: HALL_RY,
  face: WALL_FACE,
  lip: WALL_LIP,
  pools: [
    ...HALL_COMMONS.map((c) => ({ ...ringAt(commonsS(c.level), 0.84), r: sized(900), color: c.colour })),
    { ...HALL_HEART, r: sized(1100), color: 0xffe2a8 },
  ],
  gaps: HALL_WAYS.filter((id) => atFront(id) && id !== 'down' && !HALL_GROWN.includes(id)).map((id) => ({ ...wayAt(id), w: 220 })),
  light: HALL_LIGHT.idols,
};

/** Whether a point is clear of every root's art (and a little round it), where a visitor can see it. */
export function clearOfRoots(p: Vec2): boolean {
  return ROOT_PIECES.every((q) => {
    const a = KIT_ART[q.key];
    if (!a) return true;
    return !(p.x > q.x - a.w / 2 - 40 && p.x < q.x + a.w / 2 + 40 && p.y > q.y - a.h && p.y < q.y + RUN_HALF * 2);
  });
}

/** The first of some places for a hiding spot that no root's art hides. */
const clearSpot = (...places: Vec2[]): Vec2 => places.find(clearOfRoots) ?? places[0]!;

/**
 * Hiding spots round the rim between the ways, out across each plaza and round the heart, so a find
 * can be anywhere a crowd stands.
 */
const SPOTS: Vec2[] = [
  // A third of the way on from each way (clear of the idols midway between a Commons' two), or a third
  // of the way back from the next where the roots across the middle would hide it. Where a run's outer
  // stump stands close to the rim (a smaller hollow), nearer the wall than its art reaches, or well out past it.
  ...HALL_WAYS.map((id) =>
    clearSpot(
      rimAt(wayS(id) + WAY_STEP * 0.3, 260),
      rimAt(wayS(id) + WAY_STEP * 0.7, 260),
      rimAt(wayS(id) + WAY_STEP * 0.3, 110),
      rimAt(wayS(id) + WAY_STEP * 0.7, 110),
      rimAt(wayS(id) + WAY_STEP * 0.5, 520),
    ),
  ),
  // Either side of each Commons' middle, out toward its plaza, or nearer in or further out where a root would hide it.
  ...HALL_COMMONS.flatMap((c) => [-300, 300].map((along) => clearSpot(...[0.55, 0.42, 0.68].map((ring) => ringAt(commonsS(c.level) + along, ring))))),
  { x: HALL_CX - sized(420), y: HALL_CY - sized(520) },
  { x: HALL_CX + sized(420), y: HALL_CY - sized(520) },
  { x: HALL_CX, y: HALL_CY + sized(420) },
];

/** Where owls arrive in the hollow: the middle of the floor, and in front of each way that leads somewhere. */
/** The stump of the inner west run: where the browser test of the first flight stands to glide (e2e/park.spec.ts, OP-347). */
const STUMP_SPAWN = 'on-stump';
const WEST_STUMP = ROOT_PERCHES.find((p) => p.id === rootId('ink', 'stump'))!;

const SPAWNS: Record<string, Vec2> = {
  default: { x: HALL_CX, y: HALL_CY + sized(260) },
  [STUMP_SPAWN]: { x: Math.round((Math.min(...WEST_STUMP.area.map((p) => p.x)) + Math.max(...WEST_STUMP.area.map((p) => p.x))) / 2), y: RUN_Y },
  'from-lobby': wayAt('up', ARRIVE),
  // On the floor just above the trunk's roots (OP-530): the arrival spot in front of the way was in its arch, behind them.
  'from-party': (() => {
    const at = wayAt('to-party', arriveAt('to-party'));
    return { x: at.x, y: Math.round(Math.min(at.y, (rootsFloorY(at.x) ?? at.y) - 50)) };
  })(),
  'from-under': wayAt('down', 330),
  // Back from a party game (OP-314): in front of the Old Stump (src/party/ids.ts).
  [FROM_STUMP_SPAWN]: { ...FROM_STUMP_AT },
  // An arrival spot in front of each way that leads somewhere (a grown-over way has none).
  ...Object.fromEntries(
    HALL_COMMONS.flatMap((c) => [
      ...(c.realm ? [[fromRealm(c.level), wayAt(realmDoor(c.level), arriveAt(realmDoor(c.level)))]] : []),
      ...(c.course ? [[fromCourse(c.level), wayAt(courseDoor(c.level), arriveAt(courseDoor(c.level)))]] : []),
    ]),
  ),
};

/**
 * The thermal at the hollow's heart (OP-340, src/thermal.ts): warm air rises where the light falls
 * brightest. An owl that glides in the heart's moonbeam is carried up to its top, sees the whole oval,
 * and from there a held glide (one down for three along) carries it to where any way's arrivals stand:
 * the top is as high as the farthest of them needs, and a little over for a turn on the way.
 */
export const HEART_THERMAL: Thermal = {
  id: 'heart',
  pos: HALL_HEART,
  r: 160,
  top: Math.ceil((Math.max(...Object.values(SPAWNS).map((at) => Math.hypot(at.x - HALL_HEART.x, at.y - HALL_HEART.y))) / GLIDE_SLOPE + 40) / 10) * 10,
};

/**
 * The Great Hollow's knot hole (OP-287, src/movers.ts), behind the page's `movers` flag: where the hatch
 * lies in the floor is a knot hole in the roots with air sinking into it. An owl that steps onto it, or
 * comes down over it from a glide (the heart's thermal reaches it), dives through to the arcade. The
 * doorway stays in the room's data, and without the flag it is the hatch it was. A diver comes down in
 * the arcade at a spot of its own (`from-dive`, rooms/index.ts), at the start of the arcade's glide lane.
 */
export const HALL_KNOT_HOLE: Downdraft = { id: 'knot-hole', door: 'down', pos: wayAt('down', HATCH_IN), r: 130, top: 640, lands: 'from-dive', hides: ['root-hatch'] };

export const HALL_ROOM: RoomDef = {
  id: HALL_ID,
  size: { w: HALL_W, h: HALL_H },
  background: 'kit-tex-inner-wood',
  backgrounds: [],
  foregrounds: [],
  mood: 'hub',
  walkable: [hollowFloor()],
  spawns: SPAWNS,
  spawnTops: { [STUMP_SPAWN]: WEST_STUMP.top },
  doors: DOORS,
  pieces: [...PIECES, ...ROOT_PIECES, ...LANTERN_POSTS],
  perches: [...ROOT_PERCHES],
  thermals: [HEART_THERMAL],
  movers: { downdrafts: [HALL_KNOT_HOLE] },
  edges: [...HALL_EDGES],
  bowl: HALL_BOWL,
  // A Realm Vote idol in each Commons of a realm that has one, each over its own spot (RoomDef.idols).
  idols: HALL_COMMONS.flatMap((c) => (c.votesFor ? [{ realm: c.votesFor, door: voteDoor(c.level) }] : [])),
  spots: SPOTS,
  kit: HALL_KIT,
};

/** The leaf piles (interactables.ts) and the plaza rings are src/hollowOval.ts's: HALL_LEAVES, HALL_RINGS. */
export { HALL_LEAVES, HALL_RINGS };

/** The idols' anchors (ANCHORS), under the names the scene draws each realm's idol at. */
export const HALL_ANCHORS: Record<string, Vec2> = {
  idol: idolAt('glass'),
  guardian: idolAt('grove'),
  gathering: voteAt('grove'),
  robot: idolAt('market'),
};
