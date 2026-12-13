import { describe, expect, it } from 'vitest';
import { LOBBY_ROOM, STREET_ROOM, TREE_STREET_ROOM, isNestRoom } from '@owl-park/shared';
import { ROOMS } from '@owl-park/shared/rooms';
import { FLAGS, flagOn } from '../flags';
import { TREE_ARRIVAL } from '../rooms';
import { NO_NESTS_WORDS, playLandingWithoutNests, roomWithoutNests, startWithoutNests } from './noNests';

describe('nests out (the New Year’s plan)', () => {
  it('is behind a flag of its own: off unless the address asks', () => {
    expect(FLAGS.nonests.param).toBe('nonests');
    expect(flagOn('nonests', '')).toBe(false);
    expect(flagOn('nonests', '?nonests=0')).toBe(false);
    expect(flagOn('nonests', '?room=lobby&nonests=1')).toBe(true);
  });

  it('Play lands every owl in the lobby; in the tree as it was, at its arrival', () => {
    expect(playLandingWithoutNests(1)).toEqual({ room: LOBBY_ROOM, spawn: undefined });
    expect(playLandingWithoutNests(3)).toEqual({ room: LOBBY_ROOM, spawn: undefined });
    expect(playLandingWithoutNests(2)).toEqual({ room: TREE_ARRIVAL.room, spawn: TREE_ARRIVAL.spawn });
  });

  it('a start in a nest or on the nests’ street becomes the lobby, keeping the rest of the start', () => {
    const from = { room: 'arcade', spawn: 'default' };
    expect(startWithoutNests({ room: 'nest-k3x9q2ab', spawn: 'mirror', from }, 3)).toEqual({ room: LOBBY_ROOM, spawn: undefined, from });
    expect(startWithoutNests({ room: STREET_ROOM, spawn: 'from-nest-0' }, 1)).toEqual({ room: LOBBY_ROOM, spawn: undefined });
    expect(startWithoutNests({ room: 'nest-k3x9q2ab', spawn: 'mirror' }, 2)).toEqual({ room: TREE_ARRIVAL.room, spawn: TREE_ARRIVAL.spawn });
    // Anywhere else, and the tree's own street (its arrival), is the start itself.
    const arcade = { room: 'arcade', spawn: 'default' };
    expect(startWithoutNests(arcade, 3)).toBe(arcade);
    const tree = { room: TREE_STREET_ROOM, spawn: 'from-nest-0' };
    expect(startWithoutNests(tree, 2)).toBe(tree);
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
