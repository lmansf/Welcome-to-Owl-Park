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
 * TODO-DOCS (nonests): docs/MAP.md gains `m3-lobby`: its plan, its one doorway, and that its pieces are
 * size boxes until their art comes.
 */
import { GLIDE_SLOPE } from '../src/flight';
import { rectCenter } from '../src/geometry';
import type { Vec2 } from '../src/protocol';
import type { DoorDef, RoomDef, RoomKit, RoomPiece } from '../src/room';
import type { Thermal } from '../src/thermal';
import { LEFT_PARK_SPAWN } from '../src/wayout';
import {
  LOBBY3_BAND,
  LOBBY3_FLOOR,
  LOBBY3_H,
  LOBBY3_ID,
  LOBBY3_PIECES,
  LOBBY3_W,
  lobbyArt,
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
/** The spot in front of the mirror where Your owl opens (RoomScene's `mirror` spot, as a nest's mirror is). */
export const LOBBY3_MIRROR_SPOT = 'mirror';

const gate = lobbyPiece('gate').rect;
const mirror = lobbyPiece('mirror').rect;
const arrival = lobbyPiece('arrival').rect;
const air = lobbyPiece('rising-air').rect;

/** In front of the gate on the floor, clear of its doorway. */
const BEFORE_GATE: Vec2 = { x: gate.x + gate.w / 2, y: LOBBY3_BAND + 200 };

const SPAWNS: Record<string, Vec2> = {
  // Every owl lands in the middle of the arrival's ring of roots.
  default: rectCenter(arrival),
  // An owl that came to look around (the old lobby's first-look, OP-363): in the ring too, beside the rising air and outside it.
  'first-look': { x: arrival.x + arrival.w / 2 + 220, y: arrival.y + 120 },
  // Back out of the Great Hollow by the gate, and an owl that left the park (C43): in front of the gate.
  [LOBBY3_FROM_HALL]: BEFORE_GATE,
  [LEFT_PARK_SPAWN]: { x: BEFORE_GATE.x, y: BEFORE_GATE.y + 60 },
};

const DOORS: DoorDef[] = [
  // The gate's mouth on the floor's back edge: walked into, the owl goes through to the Great Hollow.
  {
    id: LOBBY3_GATE,
    rect: { x: gate.x + 160, y: LOBBY3_BAND - 40, w: gate.w - 320, h: 80 },
    to: { ...LOBBY3_TO_HALL },
    marker: { x: gate.x + gate.w / 2, y: LOBBY3_BAND - 20 },
    label: 'Into the Great Hollow',
    labelAt: { x: gate.x + gate.w / 2, y: LOBBY3_BAND + 110 },
  },
  // The floor in front of the mirror's foot: standing here, Look in the mirror opens Your owl.
  { id: LOBBY3_MIRROR_SPOT, rect: { x: mirror.x + 50, y: mirror.y + mirror.h + 10, w: mirror.w - 100, h: 64 } },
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

/** Each piece, its foot at its box's bottom middle; one that lies flat is drawn under the owls (RoomPiece.flat). */
const PIECES: RoomPiece[] = LOBBY3_PIECES.map((p) => ({ id: p.id, key: lobbyArt(p.id), ...lobbyFoot(p.rect), ...(p.lay === 'flat' ? { flat: true as const } : {}) }));

/** The floor until it is painted: the trunks' bark along the band, the forest floor below (the Great Hollow's). */
const KIT: RoomKit = {
  ground: LOBBY3_H,
  surfaces: [
    { id: 'trunks', texture: 'kit-tex-bark', rect: { x: 0, y: 0, w: LOBBY3_W, h: LOBBY3_BAND } },
    { id: 'floor', texture: 'kit-tex-ground-forest-floor', rect: { x: 0, y: LOBBY3_BAND, w: LOBBY3_W, h: LOBBY3_H - LOBBY3_BAND } },
  ],
};

export const LOBBY3_ROOM: RoomDef = {
  id: LOBBY3_ID,
  size: { w: LOBBY3_W, h: LOBBY3_H },
  background: 'kit-tex-inner-wood',
  backgrounds: [],
  foregrounds: [],
  mood: 'hub',
  walkable: [LOBBY3_FLOOR.map((p) => ({ ...p }))],
  spawns: SPAWNS,
  doors: DOORS,
  pieces: PIECES,
  thermals: [LOBBY3_THERMAL],
  kit: KIT,
};
