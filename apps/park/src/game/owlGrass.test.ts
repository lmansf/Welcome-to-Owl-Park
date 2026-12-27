import { describe, expect, it } from 'vitest';
import { lightOn, lightTint } from './lobbyLight';
import { BLADES, GRASS, grassAt, grassOn } from './owlGrass';

describe('the grass an owl stands in', () => {
  it('grows on the grass and not on the path, nor where no light is given', () => {
    expect(grassOn(lightTint(lightOn([64, 113, 117])))).toBe(1);
    expect(grassOn(lightTint(lightOn([95, 152, 151])))).toBe(1);
    expect(grassOn(lightTint(lightOn([243, 188, 109])))).toBe(0);
    expect(grassOn(0xffffff)).toBe(0);
  });

  it('is in front of its feet and its tail, low enough that its toes still show, and all on its picture', () => {
    const near = (from: number, to: number) => BLADES.filter((b) => b.x > from && b.x < to);
    expect(near(-58, 22).length).toBeGreaterThan(8);
    expect(near(26, 72).length).toBeGreaterThan(5);
    for (const b of near(-58, 22)) expect(b.h).toBeLessThan(25);
    for (const b of BLADES) {
      for (const x of [b.x - b.w, b.x + b.w, b.x + b.lean]) expect(Math.abs(x + GRASS.x - GRASS.w / 2)).toBeLessThan(GRASS.w / 2);
      expect(b.y - b.h).toBeGreaterThan(-GRASS.y);
      expect(b.y).toBeLessThan(GRASS.h - GRASS.y);
    }
    expect(BLADES.some((b) => b.x < GRASS.part) && BLADES.some((b) => b.x > GRASS.part)).toBe(true);
  });

  it('parts as the owl steps, is gone as it leaves the ground, and keeps still in calm motion', () => {
    const still = grassAt(1000, 0, 0, 0, false);
    const steps = grassAt(1000, 0, 1, 0, false);
    expect(steps.right - steps.left).toBeGreaterThan(still.right - still.left + 0.1);
    expect(still.shown).toBe(1);
    expect(grassAt(1000, 0, 0, 40, false).shown).toBe(0);
    expect(grassAt(5, 0, 0, 0, true)).toEqual(grassAt(900, 0, 0, 0, true));
  });
});
