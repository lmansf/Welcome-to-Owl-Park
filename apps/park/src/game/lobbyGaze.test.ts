import { describe, expect, it, vi } from 'vitest';
import { LOBBY3_LAMPS, LOBBY3_VIEWS, lobbyPiece, rectCenter } from '@owl-park/shared';
import { ALL, LOOKS, NOTICES, SPOTS, TreeGaze, falls, type Looker } from './lobbyGaze';

vi.mock('phaser', () => ({ default: { BlendModes: { MULTIPLY: 1, ADD: 3 } } }));
const { ROSE, barkAt } = await import('./lobbyGazeView');

const owl = (id: string, x: number, facing: 1 | -1 = 1, more: Partial<Looker> = {}): Looker => ({ id, pos: { x, y: 1690 }, facing, lookingBack: false, ...more });

/** Runs the tree for so long, a frame every 20 ms; the owls as they are at each. */
function room(owls: (t: number) => Looker[], landed: (t: number) => number = () => 60000) {
  const g = new TreeGaze();
  let t = 0;
  const bursts: number[] = [];
  const to = (ms: number) => {
    for (; t <= ms; t += 20) {
      g.tick(1e6 + t, owls(t), landed(t));
      if (g.bursts(1e6 + t)) bursts.push(t);
    }
    return g;
  };
  return { g, to, bursts };
}
const side = (g: TreeGaze, right: boolean) => Math.max(...g.heat.filter((_, i) => (right ? SPOTS[i]!.x > 2900 : SPOTS[i]!.x < 1900)));
const ducks = (g: TreeGaze, right: boolean) => LOBBY3_LAMPS.flatMap((l, i) => ((right ? l.x > 3000 : l.x < 1900) ? [g.duck(i)] : []));

describe('the tree that is shy wherever it is looked at', () => {
  it('blushes within half a second where an owl turns its face, and not on the other side', () => {
    const r = room((t) => [owl('me', 2400, t < 1000 ? 1 : -1, { mine: true })]);
    expect(side(r.to(980), false)).toBeLessThan(0.05);
    r.to(1500);
    expect(side(r.g, false)).toBeGreaterThan(0.6);
    expect(side(r.g, true)).toBeLessThan(0.05);
    // And the owl keeps its eyes there meanwhile.
    expect(r.g.looks('me', 1e6 + 1500)).toBe(true);
    expect(r.g.looks('me', 1e6 + 1500 + LOOKS.hold)).toBe(false);
  });

  it('goes nearer its crown the longer it is looked at, and gets over it after a while', () => {
    const r = room((t) => [owl('me', 2400, t < 200 ? -1 : 1, { mine: true })]);
    const crown = SPOTS.findIndex((s) => s.x === 3260 && s.up > 0.85);
    r.to(900);
    const soon = r.g.heat[crown]!;
    r.to(4000);
    expect(r.g.heat[crown]!).toBeGreaterThan(soon + 0.3);
    r.to(200 + LOOKS.hold + LOOKS.fades + 6000);
    expect(side(r.g, true)).toBeLessThan(0.1);
  });

  it('has its lanterns there hide, and peek out again one after another once nobody looks', () => {
    const r = room((t) => [owl('me', 2400, t < 200 || t > 3000 ? -1 : 1, { mine: true })]);
    r.to(1200);
    for (const d of ducks(r.g, true)) expect(d).toBeGreaterThan(0.8);
    for (const d of ducks(r.g, false)) expect(d).toBeLessThan(0.4);
    r.to(2990);
    const out = new Set<number>();
    const right = LOBBY3_LAMPS.flatMap((l, i) => (l.x > 3000 ? [i] : []));
    for (let t = 3000; t < 8000; t += 100) {
      r.to(t);
      const peeking = right.filter((i) => r.g.duck(i) > 0.35 && r.g.duck(i) < 0.65).length;
      if (peeking) out.add(peeking);
    }
    expect(out.size).toBeGreaterThan(0);
    for (const d of ducks(r.g, true)) expect(d).toBeLessThan(0.1);
  });

  it('feels a head turned right round the most: straight ahead of it and to both sides', () => {
    const r = room((t) => [owl('me', 2400, 1, { mine: true, lookingBack: t > 500 && t < 900 })]);
    r.to(1500);
    expect(side(r.g, true)).toBeGreaterThan(0.4);
    expect(side(r.g, false)).toBeGreaterThan(0.4);
    LOBBY3_LAMPS.forEach((l, i) => Math.abs(l.x - 2400) < 500 && expect(r.g.duck(i)).toBeGreaterThan(0.8));
    expect(falls({ x: 2400, way: 0 }, 2400)).toBeGreaterThan(falls({ x: 2400, way: 1 }, 2400));
  });

  it('is turned more of by several, and all of it by every owl at once: rose to the crown, every lantern in, then its blossoms burst, once', () => {
    const three = (back: (t: number, i: number) => boolean) => room((t) => [1900, 2400, 3000].map((x, i) => owl(`o${i}`, x, 1, { mine: i === 1, lookingBack: back(t, i) })));
    const all = three((t, i) => t > 500 + i * 300 && t < 1000 + i * 300);
    all.to(1100 + ALL.bursts + 600);
    expect(Math.min(...all.g.heat)).toBeGreaterThan(0.8);
    LOBBY3_LAMPS.forEach((_, i) => expect(all.g.duck(i)).toBeGreaterThan(0.8));
    all.to(9000);
    expect(all.bursts).toHaveLength(1);
    const two = three((t, i) => i < 2 && t > 500 && t < 1000);
    two.to(6000);
    expect(two.bursts).toHaveLength(0);
  });

  it('sees the visitor’s owl come down: warm round its gate for a moment, and calm again before long', () => {
    const r = room(() => [owl('me', 2400, 1, { mine: true })], (t) => t);
    r.to(NOTICES.from + 900);
    expect(Math.max(...r.g.heat.filter((_, i) => Math.abs(SPOTS[i]!.x - 2400) < 500))).toBeGreaterThan(0.6);
    r.to(10000);
    expect(Math.max(...r.g.heat)).toBeLessThan(0.05);
  });

  it('is not kept rose by a crowd that only stands there', () => {
    const r = room(() => Array.from({ length: 40 }, (_, i) => owl(`o${i}`, 700 + i * 85, i % 2 ? 1 : -1, { mine: i === 0 })));
    r.to(14000);
    expect(Math.max(...r.g.heat)).toBeLessThan(0.05);
    LOBBY3_LAMPS.forEach((_, i) => expect(r.g.duck(i)).toBeLessThan(0.5));
  });
});

describe('where it can blush', () => {
  const wood = [92, 74, 62] as const;
  it('is bark: never a window, the map, the board, the gate’s own light, the grass or the moss', () => {
    for (const r of [...LOBBY3_VIEWS.map((v) => v.rect), lobbyPiece('park-map').rect, lobbyPiece('notice-board').rect]) {
      const c = rectCenter(r);
      expect(barkAt(c.x, c.y, wood, 1)).toBe(0);
      for (const [dx, dy] of [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]] as const) expect(barkAt(c.x + dx * r.w, c.y + dy * r.h, wood, 1)).toBeLessThan(0.05);
    }
    expect(barkAt(2400, 700, wood, 1)).toBe(0);
    expect(barkAt(1900, 1360, wood, 1)).toBe(0);
    expect(barkAt(1900, 1000, [70, 150, 160], 1)).toBeLessThan(0.15);
    expect(barkAt(1900, 1000, wood, 1)).toBeGreaterThan(0.95);
  });

  it('is a rose, and a soft one: the strokes of the bark stay', () => {
    expect(Math.min(...ROSE.times)).toBeGreaterThan(180);
    expect(ROSE.adds[0]).toBeGreaterThan(1.5 * ROSE.adds[1]);
    expect(Math.max(...ROSE.adds)).toBeLessThan(110);
  });
});
