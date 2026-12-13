import { LOBBY_ROOM, STREET_ROOM, isNestRoom, type RoomDef, type WalkMap } from '@owl-park/shared';
import { TREE_ARRIVAL } from '../rooms';

/**
 * Nests out (the New Year's plan), behind the `nonests` flag: every owl starts in the lobby, the
 * nests and the park's lane to their street are gone, and Your owl opens where the owl stands in
 * place of the nest's mirror. Saved nests and furniture stay on the server, untouched, until the
 * owner decides how they say goodbye. Kept apart from Phaser so it can be tested.
 */

/** What the park says where a nest used to be asked for. */
export const NO_NESTS_WORDS = {
  gone: 'The nests have moved out. Change your look in Your owl, wherever you are.',
} as const;

/** Where a room start lands with the nests gone: a nest, or the park's nests' street, becomes the lobby (in the tree as it was, its arrival). */
export function startWithoutNests<T extends { room: string; spawn: string | undefined }>(start: T, map: WalkMap): T {
  if (!isNestRoom(start.room) && start.room !== STREET_ROOM) return start;
  const to = map === 2 ? TREE_ARRIVAL : { room: LOBBY_ROOM, spawn: undefined };
  return { ...start, room: to.room, spawn: to.spawn };
}

/** Where Play lands an owl with the nests gone: the lobby (in the tree as it was, its arrival). */
export function playLandingWithoutNests(map: WalkMap): { room: string; spawn: string | undefined } {
  return map === 2 ? { room: TREE_ARRIVAL.room, spawn: TREE_ARRIVAL.spawn } : { room: LOBBY_ROOM, spawn: undefined };
}

/** The room drawn with the nests gone: no doorway into a nest or onto the nests' street; anything else is the room itself. */
export function roomWithoutNests(room: RoomDef): RoomDef {
  const doors = room.doors.filter((d) => !d.to || (d.to.room !== STREET_ROOM && !isNestRoom(d.to.room)));
  return doors.length === room.doors.length ? room : { ...room, doors };
}
