import { LOBBY3_FLOOR, LOBBY3_LAMPS, LOBBY3_LAST_LAMPS, LOBBY3_PIECES, LOBBY3_RIM, LOBBY3_TUFTS, LOBBY3_TUFT_FRAMES, LOBBY3_TUFT_SHEET, WALK_SPEED, lobbyPiece, rectCenter, type Rect } from '@owl-park/shared';
import { LOBBY3_ROOM } from '@owl-park/shared/rooms';
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { BlendModes: { NORMAL: 0, ADD: 1 } } }));

const { BRUSH, leanFor, tuftBox } = await import('./lobbyGrass');
const { FED, LOBBY3_VENT, RIDE, rideAt } = await import('./lobbyAir');

/** An owl in the lobby (room px): as wide as its body, as tall as it stands. */
const OWL = { w: 110, h: 162 };
const owlBox = (x: number, y: number): Rect => ({ x: x - OWL.w / 2, y: y - OWL.h, w: OWL.w, h: OWL.h });
const over = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const touches = (a: Rect, b: Rect) => over(a, b) > 0;
/** Everything that stands in front of an owl farther back than its foot. */
const FRONT = [...LOBBY3_TUFTS.map((t) => ({ box: tuftBox(t), foot: t[1] })), { box: { x: LOBBY3_RIM.x, y: LOBBY3_RIM.top, w: LOBBY3_RIM.w, h: LOBBY3_RIM.y + LOBBY3_RIM.h - LOBBY3_RIM.top }, foot: LOBBY3_RIM.foot }];
/** What of an owl at `x`, `y` lies behind something (a share of its box; a clump is taken as solid, which it is not). */
const hidden = (x: number, y: number) => Math.max(...FRONT.map((f) => (f.foot > y ? over(f.box, owlBox(x, y)) : 0))) / (OWL.w * OWL.h);
const START = LOBBY3_ROOM.spawns.default!;

describe('what stands up in the new lobby (lobbyGrass.ts)', () => {
  it('passes in front of an owl on each way out of the ring: up to the gate, to the leaves, to the pool, and to the way out', () => {
    const met = (dx: number, dy: number, far: number) => {
      let most = 0;
      for (let d = 0; d <= far; d += 10) most = Math.max(most, hidden(START.x + dx * d, START.y + dy * d));
      return most;
    };
    expect(met(0, -1, 800)).toBeGreaterThan(0.12);
    expect(met(1, 0, 700)).toBeGreaterThan(0.12);
    expect(met(-1, 0, 700)).toBeGreaterThan(0.12);
    expect(met(0, 1, 900)).toBeGreaterThan(0.12);
  });

  it('never has more than half an owl behind it for as long as a second, whichever way it walks past', () => {
    const step = 10;
    for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
      for (let a = 700; a < 4300; a += 20) {
        let run = 0;
        for (let b = 600; b < 4300; b += step) {
          const [x, y] = dx ? [b, a] : [a, b];
          if (y > 2700) break;
          run = hidden(x, y) > 0.5 ? run + step : 0;
          expect(run / WALK_SPEED, `${x} ${y}`).toBeLessThan(1);
        }
      }
    }
  });

  it('leaves an owl’s face to be seen over the grass, and stands on nothing an owl uses, reads or lands on', () => {
    for (const t of LOBBY3_TUFTS) {
      const box = tuftBox(t);
      expect(box.h, t.join()).toBeLessThan(OWL.h * 0.95);
      if (!t[2].startsWith('tall') && !t[2].startsWith('star')) expect(box.h, t.join()).toBeLessThan(OWL.h * 0.72);
      for (const p of LOBBY3_PIECES) {
        // The ring's own rect is wider than the ring: what matters there is the spot an owl lands on and its prompt, below.
        if (p.id === 'arrival') continue;
        expect(touches(box, p.rect), `${t.join()} ${p.id}`).toBe(false);
      }
      for (const d of LOBBY3_ROOM.doors) expect(touches(box, d.rect), `${t.join()} ${d.id}`).toBe(false);
      for (const s of Object.values(LOBBY3_ROOM.spawns)) expect(touches(box, owlBox(s.x, s.y)), `${t.join()} spawn`).toBe(false);
      // The prompt over the ring, at a phone's size.
      const ring = lobbyPiece('arrival').rect;
      expect(touches(box, { x: ring.x + ring.w / 2 - 270, y: ring.y - 100, w: 540, h: 70 }), `${t.join()} prompt`).toBe(false);
    }
  });

  it('is cut from inside its sheet, no two pictures from the same place', () => {
    const all = Object.entries(LOBBY3_TUFT_FRAMES);
    for (const [name, f] of all) {
      expect(f.x + f.w, name).toBeLessThanOrEqual(LOBBY3_TUFT_SHEET.w);
      expect(f.y + f.h, name).toBeLessThanOrEqual(LOBBY3_TUFT_SHEET.h);
      for (const [other, g] of all) if (other !== name) expect(touches(f, g), `${name} ${other}`).toBe(false);
    }
  });

  it('leans away from an owl that comes through, most as it passes, and not from one a way off', () => {
    const at = { x: 1000, y: 1000 };
    expect(leanFor(at, [])).toBe(0);
    expect(leanFor(at, [{ x: 1000 - BRUSH.across, y: 1000 }, { x: 1000, y: 1000 + BRUSH.down }])).toBe(0);
    expect(leanFor(at, [{ x: 960, y: 1000 }])).toBeGreaterThan(0);
    expect(leanFor(at, [{ x: 1040, y: 1000 }])).toBeLessThan(0);
    expect(Math.abs(leanFor(at, [{ x: 990, y: 1000 }]))).toBeGreaterThan(Math.abs(leanFor(at, [{ x: 930, y: 1000 }])));
  });

  it('keeps the last lamps by the steps, clear of the way down and of the nest', () => {
    const way = lobbyPiece('way-out').rect;
    for (const { x, y, size } of LOBBY3_LAST_LAMPS) {
      // It bends over toward the steps from its root.
      const box = { x: x - 170 * size, y: y - 240 * size, w: 200 * size, h: 240 * size };
      expect(touches(box, lobbyPiece('crate').rect)).toBe(false);
      expect(x < way.x || x > way.x + way.w).toBe(true);
    }
    expect(Math.max(...LOBBY3_FLOOR.map((p) => p.y))).toBeGreaterThan(LOBBY3_LAST_LAMPS[0]!.y);
  });
});

describe('the new lobby’s warm air (lobbyAir.ts)', () => {
  it('carries what has fallen from the crack in the path up round and to a bud', () => {
    const air = lobbyPiece('rising-air').rect;
    expect(touches({ ...LOBBY3_VENT, w: 1, h: 1 }, air)).toBe(true);
    for (const place of FED) {
      const to = LOBBY3_LAMPS[place]!;
      const start = rideAt(0, 1, to);
      expect(Math.hypot(start.x - LOBBY3_VENT.x, start.y - LOBBY3_VENT.y)).toBeLessThan(60);
      const end = rideAt(1, 1, to);
      expect(end.x).toBeCloseTo(to.x, 5);
      expect(end.y).toBeCloseTo(to.y, 5);
      // It goes round in the air the owl rides, before and behind it, and is never flung across the room.
      const sides = new Set<boolean>();
      let was = start;
      for (let t = 0; t <= 1; t += 0.01) {
        const p = rideAt(t, 1, to);
        if (t < RIDE.leaves) {
          sides.add(p.far);
          expect(Math.abs(p.x - LOBBY3_VENT.x)).toBeLessThan(air.w / 2);
        }
        expect(Math.hypot(p.x - was.x, p.y - was.y)).toBeLessThan(60);
        was = p;
      }
      expect(sides.size).toBe(2);
    }
    expect(rectCenter(air).x).toBe(LOBBY3_VENT.x);
  });
});
