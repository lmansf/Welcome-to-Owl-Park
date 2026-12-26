import { describe, expect, it, vi } from 'vitest';
import { SPECIES } from '@owl-park/shared';
import { LOOK_AROUND } from './headTurn';
import { MOVE_LAYERS, STEP, TURN_WAYS, footAt, turnWay, turnedGlasses } from './paintedMoves';
import { ART, FLIGHT_LAYERS, GLOBAL_ART, OWL_LAYERS, SPECIES_FLIGHT_LAYERS, SPECIES_LAYERS, paintedOwlFiles } from './art';
import { PUBLISHED_ART } from './publishedArt';

// Only which file a layer loads from, no drawing.
vi.mock('phaser', () => ({ default: {} }));

const layers = [...new Set([...OWL_LAYERS, ...FLIGHT_LAYERS, 'owl-wing-body', 'owl-wing-accent', ...Object.values(SPECIES_LAYERS).flat(), ...Object.values(SPECIES_FLIGHT_LAYERS).flat()])];

describe('the painted owls (behind the nonests flag)', () => {
  it('ship every layer of every kind of owl, at both sizes, so no owl is half painted', () => {
    expect(layers.length).toBe(42);
    for (const key of layers) {
      expect(paintedOwlFiles(key, true), key).toBe(`painted-${key}`);
      expect(PUBLISHED_ART.has(`painted-${key}@2x.webp`), key).toBe(true);
    }
  });

  it('are drawn only with the flag, and only for the owls’ own layers', () => {
    for (const key of layers) expect(paintedOwlFiles(key, false), key).toBeNull();
    for (const key of ['hub', 'owl-head-back', 'm3-lobby-far', 'robot-owl']) expect(paintedOwlFiles(key, true), key).toBeNull();
  });
});

describe('the painted owls’ moves', () => {
  it('ship every turned head, body without feet and feet, for every kind, and only for the flag', () => {
    expect(MOVE_LAYERS.length).toBe(5 * (5 * 4 + 2));
    for (const key of MOVE_LAYERS) {
      expect(paintedOwlFiles(key, true), key).toBe(`painted-${key}`);
      // The turned heads load at 1x alone (loadTurnArt); what an owl walks in, as sharp as the rest of it.
      expect(PUBLISHED_ART.has(`painted-${key}@2x.webp`), key).toBe(!key.includes('-turn-'));
      expect(paintedOwlFiles(key, false), key).toBeNull();
      expect(GLOBAL_ART, key).not.toContain(key);
      expect(ART[key], key).toEqual({ w: 200, h: 240, kind: 'owl' });
    }
  });

  it('turn the head all the way round: out one way, the back of the head, home by the other', () => {
    expect(LOOK_AROUND.map((s) => turnWay(s.frame, s.side))).toEqual([...TURN_WAYS, null]);
    expect(LOOK_AROUND.map((s) => turnWay(s.frame, -s.side))).toEqual([...TURN_WAYS].reverse().concat([null as never]));
  });

  it('keep glasses on the face, and off the back of the head', () => {
    for (const { id } of SPECIES) {
      expect(turnedGlasses(id, 'back')).toBeNull();
      const [r, l] = [turnedGlasses(id, '3q')!, turnedGlasses(id, '3q-l')!];
      const [sr, sl] = [turnedGlasses(id, 'side')!, turnedGlasses(id, 'side-l')!];
      expect(sr.x).toBeGreaterThan(r.x);
      expect(sl.x).toBeLessThan(l.x);
      expect(r.x - l.x).toBeGreaterThan(20);
      expect(sr.sx).toBeLessThan(r.sx);
    }
  });

  it('step one foot at a time: while one is up the other holds the ground, and neither moves before the walk comes in', () => {
    for (let phase = 0; phase < Math.PI * 2; phase += 0.1) {
      const rise = Math.abs(Math.sin(phase)) * 10;
      const [a, b] = [footAt(phase, 0, 1, rise, 1), footAt(phase, 1, 1, rise, 1)];
      expect(Math.min(a.y, b.y)).toBeLessThanOrEqual(0);
      expect(Math.max(a.y, b.y)).toBeGreaterThanOrEqual(0);
      for (const f of [a, b]) {
        expect(f.y).toBeGreaterThanOrEqual(-STEP.lift);
        expect(f.y).toBeLessThanOrEqual(rise);
        expect(Math.abs(f.x)).toBeLessThanOrEqual(STEP.reach);
      }
      expect(footAt(phase, 0, 1, rise, 0)).toEqual({ x: expect.closeTo(0), y: expect.closeTo(0) });
      // Straight up or down the room the feet only lift.
      expect(footAt(phase, 0, 0, rise, 1).x).toBeCloseTo(0);
    }
    // In the air a foot goes the way the owl does.
    expect(footAt(2.5, 0, 1, 0, 1).x).toBeGreaterThan(footAt(0.6, 0, 1, 0, 1).x);
    expect(footAt(2.5, 0, -1, 0, 1).x).toBeLessThan(footAt(0.6, 0, -1, 0, 1).x);
  });
});
