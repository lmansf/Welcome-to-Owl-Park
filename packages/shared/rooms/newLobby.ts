/**
 * The new lobby (`m3-lobby`, the New Year's plan, behind the page's `nonests` flag): where every owl walking
 * the new map starts once the nests are gone, seen from above like the Great Hollow. Its plan, pieces and
 * story are src/lobbyPlan.ts's; this is the room built from them.
 *
 * Its one way is the gate at the top, into the Great Hollow where the knothole up to the Treetop Commons
 * lands (`from-lobby`). With the flag on, the page turns that knothole round to lead back here
 * (apps/park noNests.ts); the room server checks no doorway, only where an owl comes in, so nothing on it
 * changes. The way out along the front is a piece with no doorway: leaving the old lobby led nowhere but
 * the nests, and "Leave the park" from inside lands an owl here already, so what it does is the owner's call.
 *
 * It is painted (Dec 26): the ground in nine screens here, the layers in front of and behind it drawn by
 * the park (apps/park lobbyView.ts), so no piece of it is a set piece of the room's own.
 *
 * TODO-DOCS (nonests): docs/MAP.md gains `m3-lobby`: its plan, its one doorway, its spots (the pool, the
 * notice board, the park map) and its layers; docs/ART-PIPELINE.md the painting's files.
 */
import { GLIDE_SLOPE } from '../src/flight';
import { rectCenter } from '../src/geometry';
import type { Vec2 } from '../src/protocol';
import type { DoorDef, RoomDef } from '../src/room';
import type { Thermal } from '../src/thermal';
import { LEFT_PARK_SPAWN } from '../src/wayout';
import {
  LOBBY3_BACK,
  LOBBY3_FLOOR,
  LOBBY3_GROUND,
  LOBBY3_H,
  LOBBY3_ID,
  LOBBY3_PIECES,
  LOBBY3_W,
  lobbyFoot,
  lobbyPiece,
} from '../src/lobbyPlan';
import { HALL_ID } from './hollowHall';

export { LOBBY3_ID } from '../src/lobbyPlan';

/** The gate's doorway into the Great Hollow, and where an owl stands in front of it coming back out. */
export const LOBBY3_GATE = 'to-hall';
export const LOBBY3_FROM_HALL = 'from-hall';
/** Where an owl arrives in the Great Hollow through the gate: where the knothole up to the Treetop Commons lands. */
export const LOBBY3_TO_HALL = { room: HALL_ID, spawn: 'from-lobby' } as const;
/** The spot on the pool's shore where Your owl opens (RoomScene's `mirror` spot, as a nest's mirror is). */
export const LOBBY3_MIRROR_SPOT = 'mirror';
/** The spots on the path beside the notice board, and on the grass under the map, where the Menu opens at the quests and at the map. */
export const LOBBY3_BOARD_SPOT = 'notice-board';
export const LOBBY3_MAP_SPOT = 'park-map';

const gate = lobbyPiece('gate').rect;
const arrival = lobbyPiece('arrival').rect;
const air = lobbyPiece('rising-air').rect;

/** On the path in front of the tunnel, clear of its doorway. */
const BEFORE_GATE: Vec2 = { x: gate.x + gate.w / 2, y: LOBBY3_BACK + 240 };

const SPAWNS: Record<string, Vec2> = {
  // Every owl lands in the arrival's ring of roots, a little to the front of its middle: the light in its own shape lies behind it.
  default: { x: arrival.x + arrival.w / 2, y: arrival.y + arrival.h / 2 + 50 },
  // An owl that came to look around (the old lobby's first-look, OP-363): in the ring too, beside the rising air and outside it.
  'first-look': { x: arrival.x + arrival.w / 2 + 180, y: arrival.y + 170 },
  // Back out of the Great Hollow by the gate, and an owl that left the park (C43): in front of the gate.
  [LOBBY3_FROM_HALL]: BEFORE_GATE,
  [LEFT_PARK_SPAWN]: { x: BEFORE_GATE.x, y: BEFORE_GATE.y + 60 },
};

const DOORS: DoorDef[] = [
  // The tunnel's far end, where its light is: walked into, the owl goes through to the Great Hollow.
  {
    id: LOBBY3_GATE,
    rect: { x: gate.x + 160, y: LOBBY3_BACK - 30, w: gate.w - 320, h: 110 },
    to: { ...LOBBY3_TO_HALL },
    marker: { x: gate.x + gate.w / 2, y: LOBBY3_BACK + 10 },
    label: 'Into the Great Hollow',
    labelAt: { x: gate.x + gate.w / 2, y: LOBBY3_BACK + 150 },
  },
  // On the grass by the pool's stones: standing here, Look in the mirror opens Your owl.
  { id: LOBBY3_MIRROR_SPOT, rect: { x: 1250, y: 1770, w: 320, h: 120 } },
  // On the path beside the notice board, and on the grass below the map.
  { id: LOBBY3_BOARD_SPOT, rect: { x: 2440, y: 830, w: 180, h: 270 } },
  { id: LOBBY3_MAP_SPOT, rect: { x: 3230, y: 1335, w: 330, h: 140 } },
];

/**
 * The rising air (src/thermal.ts), as the Treetop Commons has (COMMONS_THERMAL): 400 across, in the light
 * between the arrival and the gate. Its top is as high as a held glide (one down for three along) needs
 * to set an owl down at any piece of the room, and a little over for a turn on the way.
 */
export const LOBBY3_THERMAL: Thermal = (() => {
  const pos = rectCenter(air);
  const far = Math.max(...LOBBY3_PIECES.map((p) => Math.hypot(lobbyFoot(p.rect).x - pos.x, lobbyFoot(p.rect).y - pos.y)));
  return { id: 'lobby-air', pos, r: air.w / 2, top: Math.ceil((far / GLIDE_SLOPE + 40) / 10) * 10 };
})();

export const LOBBY3_ROOM: RoomDef = {
  id: LOBBY3_ID,
  size: { w: LOBBY3_W, h: LOBBY3_H },
  background: LOBBY3_GROUND[0]!.key,
  backgrounds: LOBBY3_GROUND.map((t) => ({ ...t })),
  foregrounds: [],
  // Drawn a third bigger than in today's park: the camera stands far enough back to show the whole tree.
  owlScale: 1.35,
  mood: 'hub',
  walkable: [LOBBY3_FLOOR.map((p) => ({ ...p }))],
  spawns: SPAWNS,
  doors: DOORS,
  thermals: [LOBBY3_THERMAL],
};
