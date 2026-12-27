import { describe, expect, it } from 'vitest';
import { accentOver, GATE_LIGHT, LIT, POOL_LIGHT, againstGate, byPool, fromEast, gateReach, litPicture, shadowAngle, sideOf } from './owlLight';

/** A round owl. */
const alpha = new Uint8Array(LIT.w * LIT.h);
for (let y = 0; y < LIT.h; y++) for (let x = 0; x < LIT.w; x++) if (Math.hypot((x - 100) / 60, (y - 130) / 100) < 1) alpha[y * LIT.w + x] = 255;
const at = (px: Uint8ClampedArray, x: number, y: number) => Array.from(px.slice((y * LIT.w + x) * 4, (y * LIT.w + x) * 4 + 4));

describe('the lobby’s light on an owl', () => {
  it('warms the side toward the light and shades the other, inside its outline only', () => {
    const r = litPicture(alpha, 'r');
    const [warm, cool] = [at(r, 152, 100), at(r, 48, 160)];
    expect(warm[3]).toBeGreaterThan(90);
    expect(warm[0]!).toBeGreaterThan(warm[2]!);
    expect(cool[3]).toBeGreaterThan(40);
    expect(cool[2]!).toBeGreaterThan(cool[0]!);
    expect(at(r, 5, 5)[3]).toBe(0);
    // Its middle keeps its own colours.
    expect(at(r, 100, 110)[3]).toBeLessThan(30);
    // The other light is its mirror image.
    const l = litPicture(alpha, 'l');
    expect(at(l, 200 - 152, 100)[3]).toBeCloseTo(warm[3]!, -1);
    expect(at(litPicture(alpha, 'own'), 84, 110)[3]).toBeGreaterThan(150);
  });

  it('puts its foot in the shade, and its bright edge only toward the light', () => {
    const r = litPicture(alpha, 'r');
    expect(at(r, 100, 220)[3]).toBeGreaterThan(80);
    expect(at(r, 100, 220)[2]!).toBeGreaterThan(at(r, 100, 220)[0]!);
    // Its crown's far side has no warm edge.
    const far = at(r, 62, 58);
    expect(far[0]! * far[3]!).toBeLessThan(0.5 * at(r, 138, 58)[0]! * at(r, 138, 58)[3]!);
    expect(sideOf(0)).toBe(0);
    expect(sideOf(0.5)).toBeCloseTo(0.6);
    expect(sideOf(1)).toBe(1);
  });

  it('behind it, darkens its front and draws a line of light along its top', () => {
    const b = litPicture(alpha, 'back');
    const crown = at(b, 100, 32);
    const front = at(b, 100, 150);
    expect(crown[3]).toBeGreaterThan(150);
    expect(crown[0]!).toBeGreaterThan(220);
    expect(front[0]!).toBeLessThan(90);
    expect(front[0]!).toBeGreaterThan(front[2]!);
    expect(front[3]).toBeGreaterThan(40);
    expect(front[3]).toBeLessThan(120);
    expect(at(b, 5, 5)[3]).toBe(0);
    expect(againstGate(2400, 800)).toBe(1);
    expect(againstGate(2400, 1690)).toBe(0);
    expect(againstGate(3200, 900)).toBe(0);
    expect(againstGate(2400, 1300)).toBeGreaterThan(0.2);
  });

  it('comes from the gate, wherever the owl is', () => {
    expect(fromEast(800)).toBe(1);
    expect(fromEast(GATE_LIGHT.x)).toBeCloseTo(0.5);
    expect(fromEast(4000)).toBe(0);
    expect(gateReach(2400, 1200)).toBeGreaterThan(gateReach(700, 2200));
    expect(gateReach(0, 2700)).toBeGreaterThanOrEqual(0.5);
    // Shadows fall toward the front, and out to the sides.
    expect(Math.sin(shadowAngle(2400, 1700))).toBeCloseTo(1);
    expect(Math.cos(shadowAngle(900, 1700))).toBeLessThan(0);
    expect(Math.cos(shadowAngle(4000, 1700))).toBeGreaterThan(0);
  });
});

describe('the pool’s light on an owl', () => {
  it('comes up from below, blue, and only on the shore', () => {
    const p = litPicture(alpha, 'pool');
    const [under, crown] = [at(p, 100, 226), at(p, 100, 36)];
    expect(under[3]!).toBeGreaterThan(crown[3]! + 40);
    expect(under[2]!).toBeGreaterThan(under[0]!);
    expect(at(p, 100, 110)[3]).toBeLessThan(20);
    expect(byPool(POOL_LIGHT.x + 380, POOL_LIGHT.y + 200)).toBeGreaterThan(0.5);
    expect(byPool(2400, 1705)).toBe(0);
    expect(byPool(3650, 1700)).toBe(0);
  });

  it('comes back off the grass into the shade along the foot', () => {
    const r = litPicture(alpha, 'r');
    const [low, high] = [at(r, 62, 200), at(r, 46, 100)];
    expect(low[1]! + low[2]!).toBeGreaterThan(high[1]! + high[2]!);
  });
});

describe('an accent painted over feathers', () => {
  it('keeps its own hue and is quieter for the body under it', () => {
    const violet = accentOver(0x5b21f0, 0x8b5a2b);
    const [r, g, b] = [violet >> 16, (violet >> 8) & 255, violet & 255];
    expect(b).toBeGreaterThan(r);
    expect(b).toBeGreaterThan(g);
    expect(b).toBeLessThan(0xf0 * 0.85);
  });
});
