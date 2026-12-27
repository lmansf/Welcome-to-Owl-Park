import { describe, expect, it } from 'vitest';
import { BANKS, edgeBack, keptClear, puffAt } from './lobbyMist';

const view = { w: 2880, h: 1800 };

describe('the air in the new lobby', () => {
  it('lies in soft puffs that never reach the edges of their picture', () => {
    for (let i = 0; i < 46; i++) {
      const p = puffAt(i);
      expect(p.a).toBeGreaterThanOrEqual(0);
      // 1.6 times as wide as high, in a picture three times as wide as high.
      expect(p.x - (p.r * 1.6) / 3).toBeGreaterThan(-0.04);
      expect(p.x + (p.r * 1.6) / 3).toBeLessThan(1.04);
      expect(p.y + p.r).toBeLessThan(1.03);
      expect(p.y - p.r).toBeGreaterThan(0);
    }
  });

  it('is gold only by the gate, and thickest away from it', () => {
    for (const b of BANKS) if (b.colour === 'gold') expect(Math.abs(b.x - 2400)).toBeLessThan(700);
    const thick = (c: string) => Math.max(...BANKS.filter((b) => b.colour === c).map((b) => b.alpha));
    expect(thick('blue')).toBeGreaterThan(thick('gold'));
  });
});

describe('the dark leaves at the sides', () => {
  it('stay where nothing is behind them, and draw right back from the visitor’s own owl', () => {
    expect(edgeBack(view, -1, 280, [])).toBe(0);
    expect(edgeBack(view, -1, 280, [{ x: 900, y: 900, w: 300, h: 300 }])).toBe(0);
    const own = keptClear(view, { x: 0, y: 0 }, [], [{ x: 60, y: 1200 }]);
    expect(edgeBack(view, -1, 280, own)).toBe(1);
    expect(edgeBack(view, 1, 280, own)).toBe(0);
    expect(edgeBack(view, 1, 280, keptClear(view, { x: 0, y: 0 }, [], [{ x: 2860, y: 1200 }]))).toBe(1);
  });

  it('keep off the middle of a place that is whole in view, and not off one the screen cuts', () => {
    const at = (x: number) => edgeBack(view, -1, 280, keptClear(view, { x: 0, y: 0 }, [{ x, y: 900, w: 300, h: 300 }], []));
    expect(at(20)).toBeGreaterThan(0);
    expect(at(-40)).toBe(0);
  });
});
