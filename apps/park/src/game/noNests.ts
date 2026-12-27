import { LOBBY_ROOM, STREET_ROOM, isNestRoom, type RoomDef, type WalkMap } from '@owl-park/shared';
import { HALL_ROOM, LOBBY3_FROM_HALL, LOBBY3_ROOM } from '@owl-park/shared/rooms';
import { TREE_ARRIVAL } from '../rooms';

/**
 * Nests out (the New Year's plan), behind the `nonests` flag: every owl starts in the lobby, the nests
 * and the park's lane to their street are gone, and Your owl opens where the owl stands in place of the
 * nest's mirror. Saved nests and furniture stay on the server, untouched, until the owner decides how
 * they say goodbye. Kept apart from Phaser so it can be tested.
 *
 * On the new map (3) the lobby is the new one (`m3-lobby`, rooms/newLobby.ts), seen from above with its
 * gate into the Great Hollow, and the Great Hollow's knothole leads back to it instead of the Treetop
 * Commons. On today's park (1) it is the lobby as it is, and in the tree as it was (2) the tree's arrival.
 */

/** What the park says where a nest used to be asked for. */
export const NO_NESTS_WORDS = {
  gone: 'The nests have moved out. Change your look in Your owl, wherever you are.',
  /** The sign on the Great Hollow's knothole while it leads back to the new lobby. */
  backToLobby: 'Back to the lobby',
} as const;

/** What an owl can do at the new lobby's notice board, at the map carved in its trunk, and when its light is behind it; and what finding the light where it hides does: its own it takes, any other day's it hangs up for an owl still to come. */
export const LOBBY_WORDS = { board: 'Read the notice board', map: 'Open the park map', behind: 'Turn to find your light', found: 'Take your light', hang: 'Hang this light for a new owl' } as const;

/** The action that turns the owl's head to catch the tree at it (RoomScene). */
export const LOOK_BEHIND = 'look-behind';
/** The action that finds the hidden light an owl has come upon (RoomScene): before anything else to do there. */
export const FOUND_YOU = 'found-you';

/** The lobby every owl starts in with the nests gone: the new lobby on the new map, else the lobby as it is. */
function lobbyOf(map: WalkMap): string {
  return map === 3 ? LOBBY3_ROOM.id : LOBBY_ROOM;
}

/**
 * Where a room start lands with the nests gone: a nest, or the park's nests' street, becomes the lobby (in
 * the tree as it was, its arrival). On the new map a start in the old lobby (Leave the park, a ticket that
 * ended) lands in the new lobby too, at the spawn of the same name where it has one, else its arrival.
 */
export function startWithoutNests<T extends { room: string; spawn: string | undefined }>(start: T, map: WalkMap): T {
  if (map === 3 && start.room === LOBBY_ROOM) {
    const spawn = start.spawn !== undefined && Object.hasOwn(LOBBY3_ROOM.spawns, start.spawn) ? start.spawn : undefined;
    return { ...start, room: LOBBY3_ROOM.id, spawn };
  }
  if (!isNestRoom(start.room) && start.room !== STREET_ROOM) return start;
  const to = map === 2 ? TREE_ARRIVAL : { room: lobbyOf(map), spawn: undefined };
  return { ...start, room: to.room, spawn: to.spawn };
}

/** Where Play lands an owl with the nests gone: the lobby, the new one on the new map (in the tree as it was, its arrival). */
export function playLandingWithoutNests(map: WalkMap): { room: string; spawn: string | undefined } {
  return map === 2 ? { room: TREE_ARRIVAL.room, spawn: TREE_ARRIVAL.spawn } : { room: lobbyOf(map), spawn: undefined };
}

/** The room drawn with the nests gone: no doorway into a nest or onto the nests' street; anything else is the room itself. */
export function roomWithoutNests(room: RoomDef): RoomDef {
  const doors = room.doors.filter((d) => !d.to || (d.to.room !== STREET_ROOM && !isNestRoom(d.to.room)));
  return doors.length === room.doors.length ? room : { ...room, doors };
}

/** The Great Hollow's way up through the knothole (rooms/hollowHall.ts). */
export const HALL_WAY_UP = 'up';

/**
 * The room as an owl walking `map` finds it with the nests gone: on the new map the Great Hollow's knothole
 * leads back to the new lobby, landing in front of the gate it came in by, under its own sign. The room
 * server checks no doorway, only where an owl comes in, so the page alone turns it round. Any other room,
 * or map, is the room itself.
 */
export function roomWithNewLobby(room: RoomDef, map: WalkMap): RoomDef {
  if (map !== 3 || room.id !== HALL_ROOM.id) return room;
  const doors = room.doors.map((d) => {
    if (d.id !== HALL_WAY_UP) return d;
    const { toNew: _toNew, labelNew: _labelNew, ...rest } = d;
    return { ...rest, to: { room: LOBBY3_ROOM.id, spawn: LOBBY3_FROM_HALL }, label: NO_NESTS_WORDS.backToLobby };
  });
  return { ...room, doors };
}
