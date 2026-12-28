import { expect, test } from './fixtures';
import { PORTAL, toPortal } from './climbPlay';
import { cameraView, openPark, settleCamera, state, walkAndStop } from './helpers';

/**
 * In the glass realm's top right corner the prompt under the owl, "E: Climb (closed for now)", ran off the
 * screen's right side, so the words that say it is closed were the ones cut (OP-540). A prompt keeps whole
 * on screen now, moved in from the side it would run off.
 */
for (const size of [
  { width: 1440, height: 900 },
  { width: 500, height: 860 },
  { width: 390, height: 844 },
]) {
  test(`at ${size.width} wide, the climb's prompt reads whole on screen with the owl in the glass realm's corner (OP-540)`, async ({
    page,
  }) => {
    test.slow(); // walks across the realm's start to the portal, then on into its corner
    await page.setViewportSize(size);
    await openPark(page, { room: 'glass' });
    await toPortal(page);
    // At the portal, then in the top right corner of its alcove (the room is 1600 wide, its floor ending at 1560).
    for (const to of [PORTAL, { x: 1552, y: 568 }]) {
      await walkAndStop(page, to.x, to.y);
      await expect.poll(async () => (await state(page)).actions, { timeout: 10_000 }).toContain('portal');
      await expect.poll(async () => (await state(page)).promptShown, { timeout: 10_000 }).toMatch(/Climb/);
      await settleCamera(page);
      const cam = await cameraView(page);
      const box = (await state(page)).promptBox!;
      expect(box, 'the prompt shows').not.toBeNull();
      expect(box.left, `${to.x}: inside the left side`).toBeGreaterThanOrEqual(cam.viewX);
      expect(box.right, `${to.x}: inside the right side`).toBeLessThanOrEqual(cam.viewX + cam.viewW);
    }
  });
}
