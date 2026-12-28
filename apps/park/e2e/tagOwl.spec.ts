import { expect, test } from './fixtures';
import { openPark, state, toScreen, walkAndStop } from './helpers';

/**
 * On a narrow, upright screen, walking the Great Hollow's back wall toward the treehouse clearing's
 * doorway, the camera holds still with the guardian in the picture and left the visitor's own owl in the
 * top-right corner, under the Start feather tag button: only its feet or ear tips showed (OP-532). The
 * button fades there now and lets taps through to the room.
 */
for (const size of [
  { width: 390, height: 844 },
  { width: 500, height: 860 },
]) {
  test(`at ${size.width} wide, along the back wall, the tag button never stands solid over the owl (OP-532)`, async ({ page }) => {
    test.slow(); // a walk along the back wall, stopping at each spot
    await page.setViewportSize(size);
    await openPark(page, { room: 'm3-hall', newmap: '1', spawn: 'from-lobby' });
    const btn = page.locator('#hud .tag-btn[data-tag="join"]');
    await expect(btn).toBeVisible({ timeout: 15_000 });
    const s = await state(page);
    const knot = s.doors.find((d) => d.id === 'up')!;
    const grove = s.doors.find((d) => d.id === 'to-grove')!;
    // Stops along the back wall, from just right of the knothole to just before the clearing's doorway.
    for (let i = 1; i <= 5; i++) {
      const x = knot.x + ((grove.x - knot.x) * i) / 6;
      const y = Math.max(knot.y, grove.y) + 120;
      await walkAndStop(page, x, y);
      await page.waitForTimeout(400);
      const owl = (await state(page)).owlBox!;
      const a = await toScreen(page, owl.left, owl.top);
      const z = await toScreen(page, owl.right, owl.bottom);
      const b = (await btn.boundingBox())!;
      const over = b.x < z.x && b.x + b.width > a.x && b.y < z.y && b.y + b.height > a.y;
      const faded = (await state(page)).tag!.buttonFaded;
      const seen = { over, faded };
      expect(!seen.over || seen.faded, `stop ${i}: the button over the owl and not faded`).toBe(true);
    }
  });
}
