import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { BlendModes: { MULTIPLY: 1, SCREEN: 2, ADD: 3 } } }));

const { CLEAR, GLOW, SHADE, behindLeaves, thinAt, blushAt, fallsOn, poolAt } = await import('./lobbyShade');
import { LOBBY3_BLUSH, LOBBY3_FOOT_LEAVES, LOBBY3_H, LOBBY3_W, lobbyPiece, rectCenter } from '@owl-park/shared';

const bright = (c: readonly number[]) => 0.3 * c[0]! + 0.59 * c[1]! + 0.11 * c[2]!;

describe('the new lobby’s one light (lobbyShade.ts)', () => {
  it('leaves the gate and the path as they are painted, and cools and darkens the room away from them', () => {
    const gate = fallsOn(2400, 700).shade;
    for (const c of gate) expect(c).toBeGreaterThan(0.95);
    const corner = fallsOn(60, LOBBY3_H - 60).shade;
    expect(bright(corner)).toBeLessThan(0.5);
    // Cooler: less red left than blue.
    expect(corner[0]).toBeLessThan(corner[2]);
    // Further is never lighter, along the room's middle.
    let was = 1;
    for (let x = 2400; x < LOBBY3_W; x += 100) {
      const now = bright(fallsOn(x, 1050).shade);
      expect(now).toBeLessThanOrEqual(was + 1e-9);
      was = now;
    }
  });

  it('keeps the ring and every place to use light enough to read', () => {
    for (const id of ['arrival', 'notice-board', 'park-map', 'mirror', 'rising-air', 'benches', 'leaves', 'gate']) {
      const c = rectCenter(lobbyPiece(id).rect);
      expect(bright(fallsOn(c.x, c.y).shade), id).toBeGreaterThan(0.75);
    }
  });

  it('adds warm light at the gate and cool at the pool, and next to none at the room’s sides', () => {
    const gate = fallsOn(2400, 480).glow;
    expect(gate[0]).toBeGreaterThan(2 * gate[2]);
    const pool = rectCenter(lobbyPiece('mirror').rect);
    const water = fallsOn(pool.x, pool.y).glow;
    expect(water[2]).toBeGreaterThan(water[0]);
    expect(Math.max(...fallsOn(4700, 1200).glow)).toBeLessThan(3);
  });

  it('reads a pool between its stops, and past its reach as its last', () => {
    for (const p of [...SHADE, ...GLOW]) {
      expect(p.stops[0]![0]).toBe(0);
      expect(p.stops[p.stops.length - 1]![0]).toBe(1);
      expect(poolAt(p, 5)).toEqual(p.stops[p.stops.length - 1]![1]);
      const [a, b] = [p.stops[0]!, p.stops[1]!];
      const mid = poolAt(p, (a[0] + b[0]) / 2);
      mid.forEach((c, i) => expect(c).toBeCloseTo((a[1][i]! + b[1][i]!) / 2, 6));
    }
  });

  it('never hides the visitor’s own owl behind the foot leaves: they thin out round it', () => {
    const r = LOBBY3_FOOT_LEAVES;
    expect(behindLeaves({ x: r.x + 900, y: r.y + 200 })).toBe(true);
    expect(behindLeaves({ x: r.x + 900, y: r.y - 5 })).toBe(false);
    expect(behindLeaves({ x: r.x - 200, y: r.y + 200 })).toBe(false);
    // All of an owl (some 110 by 165 px, its feet at its place) is in the thin of it.
    for (const [dx, dy] of [[0, 0], [55, -20], [-55, -20], [50, -150], [-50, -150]] as const) expect(thinAt(Math.hypot(dx / CLEAR.rx, (dy + CLEAR.up) / CLEAR.ry), 1)).toBeLessThan(0.36);
    expect(thinAt(1, 1)).toBe(1);
    expect(thinAt(0, 0)).toBe(1);
    expect(CLEAR.ms).toBeLessThanOrEqual(250);
  });

  it('blushes from the foot of the tree up, all of it by the end', () => {
    for (const up of [0, 0.5, 1]) {
      expect(blushAt(up, 0)).toBe(0);
      expect(blushAt(up, 1)).toBe(1);
    }
    expect(blushAt(0.1, 0.4)).toBeGreaterThan(blushAt(0.4, 0.4));
    expect(blushAt(0.9, 0.4)).toBe(0);
  });

  it('keeps the leaves along the foot in the room’s width, clear above the nest’s rim, and the blush over the trunk', () => {
    expect(LOBBY3_FOOT_LEAVES.x).toBeGreaterThanOrEqual(0);
    expect(LOBBY3_FOOT_LEAVES.x + LOBBY3_FOOT_LEAVES.w).toBeLessThanOrEqual(LOBBY3_W);
    expect(LOBBY3_FOOT_LEAVES.y + LOBBY3_FOOT_LEAVES.h).toBeGreaterThanOrEqual(LOBBY3_H);
    const gate = lobbyPiece('gate').rect;
    expect(LOBBY3_BLUSH.x).toBeLessThan(gate.x);
    expect(LOBBY3_BLUSH.x + LOBBY3_BLUSH.w).toBeGreaterThan(gate.x + gate.w);
  });
});
