import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { openPark, settleCamera, state, walkAndStop } from './helpers';

/**
 * The signs by doorways at a room's ends ("← To the nests" at the Treetop Commons' west end, "To the
 * park →" at the nests' street's east end) are whole on screen or not shown, never cut by its edge
 * (OP-505). Before, an owl coming into the Commons from the nests on a narrow screen saw "he nests"
 * at the left edge: the camera had moved on with the owl and the sign stayed where it was, half off.
 */

/** Each edge sign showing now that the screen's edge cuts: its words and by how much (room px). */
async function cut(page: Page): Promise<string[]> {
  const { edgeSigns } = await state(page);
  const cam = (await page.evaluate(() => window.owlPark.camera()))!;
  const out: string[] = [];
  for (const s of edgeSigns) {
    if (s.alpha < 0.05) continue;
    const off = Math.max(0, cam.viewX - s.left) + Math.max(0, s.right - (cam.viewX + cam.viewW));
    if (off > 1)
      out.push(
        `"${s.words}" cut by ${Math.round(off)} px (sign ${Math.round(s.left)} to ${Math.round(s.right)}, view ${Math.round(cam.viewX)} to ${Math.round(cam.viewX + cam.viewW)}), shown at ${s.alpha.toFixed(2)}`,
      );
  }
  return out;
}

test.describe('the signs at a room’s ends are whole on screen or not shown (OP-505)', () => {
  test('coming into the Treetop Commons from the nests and walking east, “To the nests” is never cut', async ({ page, isMobile }) => {
    await page.setViewportSize(isMobile ? { width: 390, height: 844 } : { width: 500, height: 860 });
    await openPark(page, { collector: 'e2e-edge-signs', tz: 'UTC', room: 'lobby', spawn: 'from-homes' });
    await expect.poll(async () => (await state(page)).edgeSigns.map((s) => s.words), { timeout: 10_000 }).toEqual(['← To the nests']);
    await settleCamera(page);
    await expect.poll(() => cut(page), { timeout: 3_000 }).toEqual([]);
    // Shown on arrival, whole: the owl has just come in by it.
    expect((await state(page)).edgeSigns[0]!.alpha).toBeGreaterThan(0.9);
    // East along the plaza, a step at a time: held whole at the left edge, then gone, never cut.
    const start = (await state(page)).pos;
    for (const x of [start.x + 150, start.x + 300, start.x + 450, start.x + 700, start.x + 1000]) {
      await walkAndStop(page, x, start.y - 20);
      await settleCamera(page);
      await expect.poll(() => cut(page), { timeout: 3_000, message: `with the owl at ${Math.round(x)}` }).toEqual([]);
    }
    // Far along the plaza its own place is off screen: it has gone.
    await expect.poll(async () => (await state(page)).edgeSigns[0]!.alpha, { timeout: 3_000 }).toBeLessThan(0.05);
    await page.screenshot({ path: `e2e-screenshots/${test.info().project.name}-edge-sign-commons.png` });
  });
});
