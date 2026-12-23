import { describe, expect, it } from 'vitest';
import { LEFT_PARK_SPAWN, LOBBY3_ID, LOBBY_ROOM, STREET_ROOM, TREE_STREET_ROOM, doorTarget, isNestRoom } from '@owl-park/shared';
import { FIRST_LOOK_SPAWN, HALL_ROOM, LOBBY3_FROM_HALL, LOBBY3_GATE, LOBBY3_ROOM, ROOMS } from '@owl-park/shared/rooms';
import { FLAGS, flagOn } from '../flags';
import { TREE_ARRIVAL } from '../rooms';
import { HALL_WAY_UP, NO_NESTS_WORDS, playLandingWithoutNests, roomWithNewLobby, roomWithoutNests, startWithoutNests } from './noNests';

describe('nests out (the New Year’s plan)', () => {
  it('is behind a flag of its own: off unless the address asks', () => {
    expect(FLAGS.nonests.param).toBe('nonests');
    expect(flagOn('nonests', '')).toBe(false);
    expect(flagOn('nonests', '?nonests=0')).toBe(false);
    expect(flagOn('nonests', '?room=lobby&nonests=1')).toBe(true);
  });

  it('Play lands every owl in the lobby: the new one on the new map; in the tree as it was, at its arrival', () => {
    expect(playLandingWithoutNests(1)).toEqual({ room: LOBBY_ROOM, spawn: undefined });
    expect(playLandingWithoutNests(3)).toEqual({ room: LOBBY3_ID, spawn: undefined });
    expect(playLandingWithoutNests(2)).toEqual({ room: TREE_ARRIVAL.room, spawn: TREE_ARRIVAL.spawn });
  });

  it('a start in a nest or on the nests’ street becomes the lobby, keeping the rest of the start', () => {
    const from = { room: 'arcade', spawn: 'default' };
    expect(startWithoutNests({ room: 'nest-k3x9q2ab', spawn: 'mirror', from }, 3)).toEqual({ room: LOBBY3_ID, spawn: undefined, from });
    expect(startWithoutNests({ room: STREET_ROOM, spawn: 'from-nest-0' }, 3)).toEqual({ room: LOBBY3_ID, spawn: undefined });
    expect(startWithoutNests({ room: 'nest-k3x9q2ab', spawn: 'mirror', from }, 1)).toEqual({ room: LOBBY_ROOM, spawn: undefined, from });
    expect(startWithoutNests({ room: STREET_ROOM, spawn: 'from-nest-0' }, 1)).toEqual({ room: LOBBY_ROOM, spawn: undefined });
    expect(startWithoutNests({ room: 'nest-k3x9q2ab', spawn: 'mirror' }, 2)).toEqual({ room: TREE_ARRIVAL.room, spawn: TREE_ARRIVAL.spawn });
    // Anywhere else, and the tree's own street (its arrival), is the start itself.
    const arcade = { room: 'arcade', spawn: 'default' };
    expect(startWithoutNests(arcade, 3)).toBe(arcade);
    const tree = { room: TREE_STREET_ROOM, spawn: 'from-nest-0' };
    expect(startWithoutNests(tree, 2)).toBe(tree);
  });

  it('on the new map a start in the old lobby lands in the new one, at the spawn of the same name where it has one', () => {
    // Leave the park: in front of the gate, outside it.
    expect(startWithoutNests({ room: LOBBY_ROOM, spawn: LEFT_PARK_SPAWN }, 3)).toEqual({ room: LOBBY3_ID, spawn: LEFT_PARK_SPAWN });
    expect(startWithoutNests({ room: LOBBY_ROOM, spawn: FIRST_LOOK_SPAWN }, 3)).toEqual({ room: LOBBY3_ID, spawn: FIRST_LOOK_SPAWN });
    expect(startWithoutNests({ room: LOBBY_ROOM, spawn: 'from-homes' }, 3)).toEqual({ room: LOBBY3_ID, spawn: undefined });
    expect(startWithoutNests({ room: LOBBY_ROOM, spawn: undefined }, 3)).toEqual({ room: LOBBY3_ID, spawn: undefined });
    for (const spawn of [LEFT_PARK_SPAWN, FIRST_LOOK_SPAWN]) expect(Object.hasOwn(LOBBY3_ROOM.spawns, spawn), spawn).toBe(true);
    // On today's park, and in the tree as it was, the lobby is the lobby.
    const lobby = { room: LOBBY_ROOM, spawn: LEFT_PARK_SPAWN };
    expect(startWithoutNests(lobby, 1)).toBe(lobby);
    expect(startWithoutNests(lobby, 2)).toBe(lobby);
  });

  it('on the new map the new lobby’s gate leads into the Great Hollow, and the knothole there leads back to it', () => {
    const gate = LOBBY3_ROOM.doors.find((d) => d.id === LOBBY3_GATE)!;
    expect(doorTarget(gate, 3)).toEqual({ room: HALL_ROOM.id, spawn: 'from-lobby' });
    // The knothole up lands where the gate's owls arrive, and leads back to the gate with the nests gone.
    const up = (room: typeof HALL_ROOM) => room.doors.find((d) => d.id === HALL_WAY_UP)!;
    expect(HALL_ROOM.spawns['from-lobby']).toBeDefined();
    const hall = roomWithNewLobby(HALL_ROOM, 3);
    expect(doorTarget(up(hall), 3)).toEqual({ room: LOBBY3_ID, spawn: LOBBY3_FROM_HALL });
    expect(doorTarget(up(hall), 3, LOBBY3_ID)).toEqual({ room: LOBBY3_ID, spawn: LOBBY3_FROM_HALL });
    expect(LOBBY3_ROOM.spawns[LOBBY3_FROM_HALL]).toBeDefined();
    expect(up(hall).label).toBe(NO_NESTS_WORDS.backToLobby);
    // Only that way changes: the rest of the hollow, and the hollow itself, are as they were.
    expect(hall.doors.filter((d) => d.id !== HALL_WAY_UP)).toEqual(HALL_ROOM.doors.filter((d) => d.id !== HALL_WAY_UP));
    expect(HALL_ROOM.doors.find((d) => d.id === HALL_WAY_UP)!.to).toEqual({ room: LOBBY_ROOM, spawn: 'from-hub' });
    // On today's park and the tree as it was, and in any other room, nothing changes.
    expect(roomWithNewLobby(HALL_ROOM, 1)).toBe(HALL_ROOM);
    expect(roomWithNewLobby(HALL_ROOM, 2)).toBe(HALL_ROOM);
    for (const room of Object.values(ROOMS)) if (room.id !== HALL_ROOM.id) expect(roomWithNewLobby(room, 3), room.id).toBe(room);
  });

  it('no room keeps a doorway into a nest or onto the nests’ street; every other doorway stays', () => {
    for (const room of Object.values(ROOMS)) {
      const shown = roomWithoutNests(room);
      for (const d of shown.doors) {
        expect(d.to?.room === STREET_ROOM || isNestRoom(d.to?.room), `${room.id} ${d.id}`).toBe(false);
      }
      const kept = room.doors.filter((d) => d.to?.room !== STREET_ROOM && !isNestRoom(d.to?.room));
      expect(shown.doors).toEqual(kept);
      if (kept.length === room.doors.length) expect(shown).toBe(room);
    }
    // The lobby's lane west to the street is one of them.
    const lobby = ROOMS[LOBBY_ROOM]!;
    expect(lobby.doors.some((d) => d.to?.room === STREET_ROOM)).toBe(true);
    expect(roomWithoutNests(lobby).doors.some((d) => d.to?.room === STREET_ROOM)).toBe(false);
  });

  it('says where the look is changed now, in plain words', () => {
    expect(NO_NESTS_WORDS.gone).toMatch(/Your owl/);
  });
});
