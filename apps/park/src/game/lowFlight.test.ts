import { describe, expect, it } from 'vitest';
import { LOW, LowFlight, type LowPose } from './lowFlight';

const DT = 1000 / 60;
/** A walk of `far` room px at a walk's pace, then standing `after` ms: every pose drawn. */
function go(far: number, after = 800, speed = 260) {
  const low = new LowFlight();
  const seen: Array<LowPose | null> = [];
  for (let left = far; left > 0; left -= (speed * DT) / 1000) seen.push(low.tick(DT, true, left));
  const down = seen.length;
  for (let t = 0; t < after; t += DT) seen.push(low.tick(DT, false, 0));
  return { low, seen, down };
}

describe('getting about low over the ground', () => {
  it('hops a step or two, wings folded and feet under it', () => {
    const { seen } = go(110);
    expect(Math.max(...seen.map((p) => p?.z ?? 0))).toBeGreaterThan(LOW.hop * 0.9);
    expect(seen.every((p) => !p?.wings)).toBe(true);
    expect(seen.some((p) => (p?.dangle ?? 0) > 0.9)).toBe(true);
  });

  it('opens its wings for anything further, skims, and is down again as it gets there', () => {
    const { seen, down } = go(900);
    const skim = seen.filter((p) => p?.wings);
    expect(skim.length).toBeGreaterThan(seen.length * 0.5);
    expect(skim.some((p) => p!.wings!.beating) && skim.some((p) => !p!.wings!.beating)).toBe(true);
    expect(Math.max(...seen.map((p) => p?.z ?? 0))).toBeLessThanOrEqual(LOW.high + LOW.dip + 0.01);
    expect(seen[down - 1]?.z ?? 0).toBeLessThan(12);
    expect(seen.at(-1)).toBeNull();
  });

  it('never jumps: a frame moves it only a little up or down', () => {
    const { seen } = go(1400);
    const z = seen.map((p) => p?.z ?? 0);
    expect(Math.max(...z.slice(1).map((v, i) => Math.abs(v - z[i]!)))).toBeLessThan(8);
  });

  it('comes down softly when the keys are let go far from anywhere', () => {
    const low = new LowFlight();
    for (let t = 0; t < 1200; t += DT) low.tick(DT, true, 2000);
    expect(low.mode).toBe('skim');
    const z = Array.from({ length: 30 }, () => low.tick(DT, false, 2000)?.z ?? 0);
    expect(z[0]).toBeGreaterThan(30);
    expect(z.at(-1)).toBe(0);
    low.reset();
    expect(low.tick(DT, false, 0)).toBeNull();
  });
});
