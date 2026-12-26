import { LOBBY3_DARK, LOBBY3_H, LOBBY3_W, lobbyPiece, rectCenter } from '@owl-park/shared';
import { describe, expect, it } from 'vitest';
import { canvasLight, FAR_RATE, GroundColours, LIGHT, allLit, farSize, fernBack, fernHalf, layerCentre, lightOn, lightTint, litAt, timesTint, welcomeAt } from './lobbyLight';

const ROOM = { w: LOBBY3_W, h: LOBBY3_H };
/** A computer, a phone held upright, a phone on its side, a tablet: what the town view shows of a room (room px). */
const VIEWS = [
  { w: 2400, h: 1500 },
  { w: 900, h: 1548 },
  { w: 2010, h: 928 },
  { w: 2000, h: 1500 },
];

describe('the light the tree left on (the new lobby)', () => {
  const ring = rectCenter(lobbyPiece('arrival').rect).y;
  const tunnel = lobbyPiece('gate').rect.y;

  it('is off until the owl lands, then runs from the tunnel down to the ring and is on for good', () => {
    for (const y of [tunnel, ring]) for (const t of [-1, 0, LIGHT.waitMs]) expect(litAt(y, t), `${y} ${t}`).toBe(0);
    // On the way: the tunnel is lit while the ring is still dark.
    const half = LIGHT.waitMs + LIGHT.runMs * 0.35;
    expect(litAt(tunnel, half)).toBeGreaterThan(0.9);
    expect(litAt(ring, half)).toBe(0);
    // Never brighter further from the tunnel, never dimmer later.
    for (let t = 0; t < 4000; t += 200) {
      for (let y = LOBBY3_DARK.y; y < LOBBY3_DARK.y + LOBBY3_DARK.h; y += 150) {
        expect(litAt(y + 150, t)).toBeLessThanOrEqual(litAt(y, t));
        expect(litAt(y, t + 200)).toBeGreaterThanOrEqual(litAt(y, t));
      }
    }
    expect(allLit(LOBBY3_DARK.y + LOBBY3_DARK.h, LIGHT.waitMs + LIGHT.runMs + 200)).toBe(true);
    expect(allLit(LOBBY3_DARK.y + LOBBY3_DARK.h, Number.POSITIVE_INFINITY)).toBe(true);
  });

  it('only comes up in calm motion, everywhere at once', () => {
    for (const t of [100, 500, 900, 1300]) expect(litAt(tunnel, t, true)).toBe(litAt(ring, t, true));
    expect(litAt(ring, LIGHT.waitMs + LIGHT.calmMs, true)).toBe(1);
  });

  it('lies on the grass as an owl once it has reached the ring, and settles without going out', () => {
    expect(welcomeAt(0)).toBe(0);
    const starts = LIGHT.waitMs + LIGHT.welcomeAt;
    expect(litAt(ring, starts)).toBeGreaterThan(0);
    expect(welcomeAt(starts + LIGHT.welcomeMs)).toBe(1);
    expect(welcomeAt(60_000)).toBeCloseTo(LIGHT.settled, 5);
  });
});

describe('the lobby’s layers', () => {
  it('line up with the room when the camera is at its middle, whatever their rate', () => {
    // Phaser draws a picture at (x - scroll * rate); the camera centred on `mid` has scrolled to mid - view / 2.
    for (const view of [390, 1440]) {
      for (const rate of [0.12, FAR_RATE, 1]) {
        const onScreen = (mid: number) => layerCentre(rate, ROOM.w / 2, view) - (mid - view / 2) * rate;
        expect(onScreen(ROOM.w / 2)).toBeCloseTo(view / 2, 6);
        // And go by at their rate from there.
        expect(onScreen(ROOM.w / 2 + 300)).toBeCloseTo(view / 2 - 300 * rate, 6);
      }
    }
  });

  it('never show the forest’s edge, in any view, at any end of the room', () => {
    for (const view of VIEWS) {
      const size = farSize(view, ROOM, { w: 1600, h: 900 });
      expect(size.w / size.h).toBeCloseTo(16 / 9, 5);
      for (const [v, r, s] of [
        [view.w, ROOM.w, size.w],
        [view.h, ROOM.h, size.h],
      ] as const) {
        const drift = (FAR_RATE * Math.max(0, r - v)) / 2;
        expect(s / 2 - drift).toBeGreaterThanOrEqual(v / 2 - 1e-6);
      }
    }
  });

  it('keep the ferns to the sides: over both edges, and never across the middle, a phone’s too', () => {
    for (const view of VIEWS) {
      const f = fernHalf(view);
      // Out past the screen's edge by more than they shift as the camera crosses the room.
      expect(-view.w / 2 - f.outer).toBeGreaterThan((0.12 * Math.max(0, ROOM.w - view.w)) / 2);
      expect(f.h).toBeGreaterThan(view.h + 0.12 * Math.max(0, ROOM.h - view.h));
      // The leaves' tips reach about three tenths of the half: on screen, an eighth of the view at most.
      expect(f.outer + f.w * 0.3).toBeLessThanOrEqual(-view.w / 2 + view.w * 0.131);
    }
  });
});

describe('owls in the lobby’s light', () => {
  it('are warm on the lit path, cool on the grass and dimmer in the dark, never dark themselves', () => {
    const path = lightOn([224, 168, 96]);
    const grass = lightOn([70, 140, 130]);
    const dark = lightOn([14, 24, 40]);
    expect(path[0]).toBeGreaterThan(path[2] * 1.2);
    expect(grass[1]).toBeGreaterThan(grass[0] * 1.1);
    for (const l of [path, grass, dark]) for (const c of l) expect(c).toBeGreaterThan(0.45);
    expect(Math.max(...dark)).toBeLessThan(Math.max(...path));
  });

  it('are tinted in small steps, and white leaves a colour as it is', () => {
    expect(lightTint([1, 1, 1])).toBe(0xffffff);
    expect(lightTint([1, 0.9, 0.7])).toBe(lightTint([1, 0.901, 0.702]));
    expect(canvasLight(0xffffff)).toBe(0xffffff);
    expect(canvasLight(0xfa8c46)).toBe(0xff9040);
    expect(timesTint(0x8b5a2b, 0xffffff)).toBe(0x8b5a2b);
    expect(timesTint(0xffffff, 0x336699)).toBe(0x336699);
  });

  it('read the ground’s colours between the cells of its map', () => {
    const g = new GroundColours({ x: 100, y: 0, w: 200, h: 100 }, 2, 1, [0, 0, 0, 255, 200, 100, 50, 255]);
    expect(g.at(150, 50)).toEqual([0, 0, 0]);
    expect(g.at(250, 50)).toEqual([200, 100, 50]);
    expect(g.at(200, 50)).toEqual([100, 50, 25]);
    expect([g.has(100, 0), g.has(300, 0), g.has(99, 50)]).toEqual([true, false, false]);
  });
});

describe('ferns that draw back', () => {
  const view = { w: 2880, h: 1800 };
  const half = fernHalf(view);

  it('hang in from every corner with nothing under them', () => {
    for (const side of [-1, 1] as const) for (const end of [-1, 1] as const) expect(fernBack(view, half, side, end, [])).toBe(0);
    // Something in the middle of the view is in nobody's way.
    expect(fernBack(view, half, -1, 1, [{ x: 1200, y: 1200, w: 500, h: 500 }])).toBe(0);
  });

  it('draw back just as far as what lies behind them needs, and only the corner over it', () => {
    const low = { x: 0, y: 1186, w: 370, h: 360 };
    const back = fernBack(view, half, -1, 1, [low]);
    expect(back).toBeGreaterThan(0);
    // What is left of it in view starts under the box's foot.
    expect(view.h / 2 + half.h * 0.06 + back).toBeGreaterThanOrEqual(low.y + low.h - 1);
    expect(fernBack(view, half, 1, 1, [low])).toBe(0);
    // Right down in the corner: it goes altogether.
    expect(fernBack(view, half, -1, 1, [{ x: 0, y: 1400, w: 300, h: 500 }])).toBeGreaterThanOrEqual(view.h / 2 - half.h * 0.06 - 1);
  });
});
