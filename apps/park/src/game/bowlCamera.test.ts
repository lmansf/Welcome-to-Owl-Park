import { describe, expect, it } from 'vitest';
import { BOWL_SPOT, BOWL_START, BOWL_PINS } from '@owl-park/shared';
import { BOWL_VIEW_PAD, OWL_HALF, PINS_RIGHT, bowlLookX } from './bowlCamera';

const inView = (x: number, look: number, viewW: number) => x >= look - viewW / 2 && x <= look + viewW / 2;

describe('the camera during a game of pinecone bowling (OP-531)', () => {
  const owl = BOWL_SPOT.x;

  it('follows the owl as ever when no game is on', () => {
    expect(bowlLookX('idle', owl, null, 500)).toBeNull();
  });

  it('on a wide screen keeps the owl and every pin in view for the whole game', () => {
    const viewW = 1440;
    for (const phase of ['aiming', 'rolling', 'settling'] as const) {
      const look = bowlLookX(phase, owl, BOWL_START.x + 300, viewW)!;
      expect(inView(owl - OWL_HALF, look, viewW), phase).toBe(true);
      for (const p of BOWL_PINS) expect(inView(p.x, look, viewW), phase).toBe(true);
    }
  });

  it('on a narrow screen shows the owl as it aims, follows the pinecone, and has the pins in view as they fall', () => {
    for (const viewW of [390, 520]) {
      const aim = bowlLookX('aiming', owl, null, viewW)!;
      expect(inView(owl - OWL_HALF, aim, viewW)).toBe(true);
      // The owl at the view's left, so as much of the lane as fits is ahead of it.
      expect(aim).toBeGreaterThan(owl);
      const mid = BOWL_START.x + 400;
      expect(bowlLookX('rolling', owl, mid, viewW)).toBe(mid);
      const fall = bowlLookX('settling', owl, null, viewW)!;
      for (const p of BOWL_PINS) expect(inView(p.x, fall, viewW), `${viewW}`).toBe(true);
      expect(inView(PINS_RIGHT + BOWL_VIEW_PAD - 1, fall, viewW)).toBe(true);
      // The pinecone followed no further than the pins, and no further back than the owl.
      expect(bowlLookX('rolling', owl, PINS_RIGHT + 500, viewW)).toBe(fall);
      expect(bowlLookX('rolling', owl, owl - 200, viewW)).toBe(aim);
    }
  });
});
