import { expect, test } from './fixtures';
import { frontFloorY } from '../../../packages/shared/rooms/hollowHall';
import { openPark, walkAndStop } from './helpers';

/**
 * In the Great Hollow an owl holding down at the front walked on off the painted floor, over the roots and
 * mushrooms below the bowling lane, to the dark lower rim (OP-539, the front twin of OP-533). The floor
 * stops at the painted floor's edge now, all along the front but at its doorways.
 */
for (const size of [
  { width: 1440, height: 900 },
  { width: 500, height: 860 },
  { width: 390, height: 844 },
]) {
  test(`at ${size.width} wide, walking down at the front stops the owl on the painted floor (OP-539)`, async ({ page }) => {
    test.slow(); // walks out to the front and down at three places
    await page.setViewportSize(size);
    await openPark(page, { room: 'm3-hall', newmap: '1', spawn: 'default' });
    // Between Brushstroke Bridges' gate and the hatch, between the hatch and the big archway, and between
    // the archway and Blackout Circuit's gate.
    for (const x of [1600, 2700, 3800]) {
      await walkAndStop(page, x, frontFloorY(x) - 160);
      const stopped = await walkAndStop(page, x, frontFloorY(x) + 220);
      expect(stopped.y, `at ${x}`).toBeLessThanOrEqual(frontFloorY(x) + 12);
    }
  });
}
