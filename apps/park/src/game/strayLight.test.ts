import { describe, expect, it } from 'vitest';
import { STRAY, STRAY_AT, StrayLight, type StrayMood } from './strayLight';

const owl = { x: 2400, y: 1740 };
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
/** Played for `ms` from `from`, every place it was drawn. */
function play(light: StrayLight, from: number, ms: number, mood: StrayMood, at = owl) {
  return Array.from({ length: Math.ceil(ms / 16) }, (_, i) => light.tick(from + i * 16, mood, at));
}

describe('the light that gives the tree away', () => {
  it('keeps in the gate while the tree hides', () => {
    expect(play(new StrayLight(), 0, 3000, 'hidden').some((p) => p.shown)).toBe(false);
  });

  it('comes hopping while the tree peeps, with rests, and never up to the owl', () => {
    const light = new StrayLight();
    const seen = play(light, 0, 9000, 'peeping');
    expect(seen.filter((p) => p.landed).length).toBeGreaterThanOrEqual(4);
    expect(Math.max(...seen.map((p) => p.z))).toBeGreaterThan(40);
    expect(Math.min(...seen.map((p) => far(p, owl)))).toBeGreaterThanOrEqual(STRAY.short - 1);
    // Most of the time it is down: a hop, then a rest.
    expect(seen.filter((p) => p.z === 0).length).toBeGreaterThan(seen.length * 0.4);
  });

  it('starts, then scrambles home as the tree hides, much quicker than it came', () => {
    const light = new StrayLight();
    const out = play(light, 0, 9000, 'peeping').at(-1)!;
    expect(out.shown).toBe(true);
    const back = play(light, 9000, 3000, 'hidden');
    expect(far(back[4]!, out)).toBeLessThan(40);
    expect(back.at(-1)!.shown).toBe(false);
  });

  it('goes ahead of a friend and shows it in, and never comes after it', () => {
    const light = new StrayLight();
    const there = play(light, 0, 6000, 'friend').at(-1)!;
    expect(far(there, STRAY_AT.waits)).toBeLessThan(20);
    const on = play(light, 6000, 6000, 'friend', { x: 2400, y: 1200 }).at(-1)!;
    expect(far(on, STRAY_AT.gate)).toBeLessThan(20);
    // The owl off by the pool: it waits on the path.
    expect(far(play(light, 12_000, 6000, 'friend', { x: 900, y: 1800 }).at(-1)!, STRAY_AT.waits)).toBeLessThan(20);
  });
});
