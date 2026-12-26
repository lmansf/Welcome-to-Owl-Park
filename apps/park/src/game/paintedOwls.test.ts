import { describe, expect, it, vi } from 'vitest';
import { FLIGHT_LAYERS, OWL_LAYERS, SPECIES_FLIGHT_LAYERS, SPECIES_LAYERS, paintedOwlFiles } from './art';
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
