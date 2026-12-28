import { describe, expect, it } from 'vitest';
import { LOBBY3_VIEWS, lobbyPiece, type Rect } from '@owl-park/shared';
import { fernBack, fernHalf } from './lobbyLight';
import { BANKS, EDGE, cornerBack, edgeReach, keptClear, puffAt } from './lobbyMist';
import { LOBBY_VIEW, townZoom } from './townView';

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

/** Every place no leaf close to the eye may lie over (lobbyView.ts LOBBY3_USED and LANDMARKS). */
const PLACES: Rect[] = [...['gate', 'notice-board', 'park-map', 'mirror', 'leaves', 'benches', 'crate'].map((id) => lobbyPiece(id).rect), ...LOBBY3_VIEWS.map((v) => v.rect)];

/** Where the camera rests over an owl (hudInset.ts restAt, less what the buttons cover), on a screen this size. */
function camera(screen: { w: number; h: number }, owl: { x: number; y: number }) {
  const z = townZoom({ w: 4800, h: 2700 }, screen, 1, LOBBY_VIEW);
  const v = { w: screen.w / z, h: screen.h / z };
  const at = (c: number, size: number, room: number) => Math.max(0, Math.min(room - size, c - size / 2));
  return { view: v, seen: { x: at(owl.x, v.w, 4800), y: at(owl.y - LOBBY_VIEW.lead * v.h, v.h, 2700) } };
}

const COMPUTER = { w: 1440, h: 900 };
const SMALL = { w: 1024, h: 768 };
const PHONE = { w: 500, h: 860 };
/** The cameras a picture is taken from: the arrival, the pool, in by the gate, a phone, a small screen, the leaves; and along the story. */
const CAMERAS: ReadonlyArray<[string, { w: number; h: number }, { x: number; y: number }]> = [
  ['the arrival', COMPUTER, { x: 2400, y: 1690 }],
  ['the pool', COMPUTER, { x: 1000, y: 1690 }],
  ['in by the gate', COMPUTER, { x: 2400, y: 760 }],
  ['a phone', PHONE, { x: 2400, y: 1690 }],
  ['a small screen', SMALL, { x: 2400, y: 1690 }],
  ['the leaves', SMALL, { x: 3700, y: 1690 }],
  ['by the leaves', COMPUTER, { x: 3270, y: 1700 }],
  ['on the way back', COMPUTER, { x: 2500, y: 1700 }],
  ['under the bough', COMPUTER, { x: 2400, y: 1190 }],
  ['at the lamp', COMPUTER, { x: 2400, y: 820 }],
  ['the way out', COMPUTER, { x: 2400, y: 2500 }],
  ['by the last window', COMPUTER, { x: 3900, y: 1400 }],
];

describe('the dark leaves in the corners', () => {
  it('stay where nothing is behind them, and draw back out of the way of whoever stands there, as little as they can', () => {
    const reach = edgeReach(view);
    expect(cornerBack(view, -1, -1, [])).toEqual({ x: 0, y: 0 });
    expect(cornerBack(view, -1, 1, [{ x: 900, y: 900, w: 300, h: 300 }])).toEqual({ x: 0, y: 0 });
    // One in the left of the view, low down: the leaves over it go, the ones under the other side stay.
    const own = keptClear(view, { x: 0, y: 0 }, [], [{ x: 140, y: 1500 }]);
    expect(cornerBack(view, 1, 1, own)).toEqual({ x: 0, y: 0 });
    const back = cornerBack(view, -1, 1, own);
    expect(back.x === 0).toBe(true);
    expect(back.y).toBeGreaterThan(reach.h * 0.5);
    expect(back.y).toBeLessThan(reach.h);
  });

  it('counts a place the screen cuts as well as a whole one', () => {
    for (const x of [20, -40, -260]) {
      const boxes = keptClear(view, { x: 0, y: 0 }, [{ x, y: 900, w: 300, h: 300 }], []);
      expect(boxes).toHaveLength(1);
      const b = cornerBack(view, -1, 1, boxes);
      expect(b.x + b.y).toBeGreaterThan(0);
    }
    expect(keptClear(view, { x: 0, y: 0 }, [{ x: -300, y: 900, w: 300, h: 300 }], [])).toHaveLength(0);
  });

  it.each(CAMERAS)('from %s: lie over nothing there is to use or look at, and with the ferns still frame the picture on two sides', (_, screen, owl) => {
    const { view: v, seen } = camera(screen, owl);
    const boxes = keptClear(v, seen, PLACES, [owl]);
    const reach = edgeReach(v);
    const half = fernHalf(v);
    const edges = new Set<string>();
    for (const side of [-1, 1] as const) {
      for (const end of [-1, 1] as const) {
        const b = cornerBack(v, side, end, boxes);
        const w = (reach.w - b.x) * (1 - (1 - EDGE.small) * (b.y / reach.h));
        const h = reach.h - b.y;
        if (w > 1 && h > 1) for (const r of boxes) {
          const over = Math.min(r.x + r.w, side < 0 ? w : v.w) - Math.max(r.x, side < 0 ? 0 : v.w - w) > 0 && Math.min(r.y + r.h, end < 0 ? h : v.h) - Math.max(r.y, end < 0 ? 0 : v.h - h) > 0;
          expect(over).toBe(false);
        }
        if (w > v.w * 0.03 && h > v.h * 0.12) edges.add(side < 0 ? 'left' : 'right');
        const fern = v.h / 2 - half.h * 0.06 - fernBack(v, half, side, end, boxes);
        if (Math.max(w > v.w * 0.03 ? h : 0, fern) > v.h * 0.05) edges.add(end < 0 ? 'top' : 'bottom').add(side < 0 ? 'left' : 'right');
      }
    }
    expect(edges.size).toBeGreaterThanOrEqual(2);
  });

  it('leave their picture’s own edge out of the screen', () => {
    expect(EDGE.out).toBeGreaterThan(0.1);
    expect(EDGE.tall * 2).toBeGreaterThan(1);
  });
});
