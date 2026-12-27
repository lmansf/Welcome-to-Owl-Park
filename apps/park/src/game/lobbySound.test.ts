import { statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOBBY_ANSWERS, LOBBY_LOOPS, LOOP_FROM, LobbySound, lobbyMix, type LobbyMood } from './lobbySound';

const MOODS: LobbyMood[] = ['waiting', 'shy', 'caught', 'friend'];

describe("the lobby's sound", () => {
  it('keeps the end of the tune for an owl that has caught the tree', () => {
    for (const m of ['waiting', 'shy'] as const) expect(lobbyMix(m, { pool: 0, gate: 1 }).tune).toBe(0);
    for (const m of ['caught', 'friend'] as const) expect(lobbyMix(m, { pool: 0, gate: 0 }).tune).toBeGreaterThan(0.3);
  });

  it('never adds up to more than the recordings have room for', () => {
    // Their loudest moments, of 1, as decoded from the files: the mix's worst case leaves room for the loudest answer (0.55) under full scale.
    const peak = { bed: 0.18, tune: 0.2, night: 0.15, pool: 0.15 };
    for (const m of MOODS)
      for (const pool of [0, 0.5, 1])
        for (const gate of [0, 0.5, 1]) {
          const x = lobbyMix(m, { pool, gate });
          expect(Object.values(x).every((v) => v >= 0 && v <= 1)).toBe(true);
          expect(x.bed * peak.bed + x.tune * peak.tune + x.night * peak.night + x.pool * peak.pool).toBeLessThan(0.45);
        }
  });

  it('is louder with water by the pool, and with music by the gate', () => {
    const far = lobbyMix('shy', { pool: 0, gate: 0 });
    expect(lobbyMix('shy', { pool: 1, gate: 0 }).pool).toBeGreaterThan(far.pool * 4);
    expect(lobbyMix('shy', { pool: 1, gate: 0 }).bed).toBeLessThan(far.bed);
    expect(lobbyMix('shy', { pool: 0, gate: 1 }).bed).toBeGreaterThan(far.bed);
  });

  it('goes round inside each file, and the parts of the music keep step', () => {
    expect(LOOP_FROM).toBeGreaterThan(0.06);
    expect(LOOP_FROM).toBeLessThan(0.25);
    expect(LOBBY_LOOPS.bed.secs).toBe(LOBBY_LOOPS.tune.secs);
    expect(LOBBY_LOOPS.bed.secs % LOBBY_LOOPS.night.secs).toBe(0);
  });

  it('lays its answers one after another, none over the next', () => {
    const all = Object.values(LOBBY_ANSWERS);
    for (let i = 1; i < all.length; i++) expect(all[i]![0]).toBeGreaterThanOrEqual(all[i - 1]![0] + all[i - 1]![1] + 0.1);
  });

  it('weighs under 900 kB in all', () => {
    const files = ['bed', 'tune', 'night', 'pool', 'answers'].map((n) => statSync(join(__dirname, `audio/lobby-${n}.mp3`)).size);
    expect(files.reduce((a, b) => a + b, 0)).toBeLessThan(900 * 1000);
  });

  it('plays nothing, and asks for nothing, with the sounds off or before a press', () => {
    let asked = 0;
    const opts = { on: () => false, audio: () => null, fetch: async () => (asked++, new ArrayBuffer(0)) };
    const s = new LobbySound(opts);
    s.start();
    s.refresh();
    expect(s.play('pop')).toBe(false);
    const on = new LobbySound({ ...opts, on: () => true });
    on.start();
    on.setMood('friend');
    expect(on.play('caught')).toBe(false);
    on.stop();
    expect(asked).toBe(0);
    expect(on.heard()).toEqual([]);
  });
});
