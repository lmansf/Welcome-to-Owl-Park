import { expect, test } from './fixtures';
import { BACK_FLOOR_Y, TELESCOPE_FEET_Y } from '../../../packages/shared/rooms/hollowHall';
import { openPark, walkAndStop } from './helpers';

/**
 * In the Great Hollow an owl holding up beside the knothole walked on up the painted back wall, over the
 * mushrooms and roots, and along it at that height (OP-533). The floor stops at the painted wall's foot
 * now, all along the back but at its doorways and the telescope.
 */
for (const size of [
  { width: 1440, height: 900 },
  { width: 500, height: 860 },
  { width: 390, height: 844 },
]) {
  test(`at ${size.width} wide, walking up at the back wall stops the owl on the painted floor (OP-533)`, async ({ page }) => {
    test.slow(); // walks out to the back wall and up it at three places
    await page.setViewportSize(size);
    await openPark(page, { room: 'm3-hall', newmap: '1', spawn: 'from-lobby' });
    // Either side of the knothole and the telescope, and short of the treehouse clearing's doorway.
    for (const x of [2050, 3200, 3400]) {
      await walkAndStop(page, x, BACK_FLOOR_Y + 160);
      const stopped = await walkAndStop(page, x, BACK_FLOOR_Y - 220);
      expect(stopped.y, `at ${x}`).toBeGreaterThanOrEqual(BACK_FLOOR_Y - 12);
    }
    // At the telescope's left side the floor runs up to its feet and no further (the QA walk, Dec 27, at 500 wide).
    await walkAndStop(page, 2400, BACK_FLOOR_Y + 160);
    const atScope = await walkAndStop(page, 2400, TELESCOPE_FEET_Y - 200);
    expect(atScope.y, 'at the telescope').toBeGreaterThanOrEqual(TELESCOPE_FEET_Y - 12);
  });
}
