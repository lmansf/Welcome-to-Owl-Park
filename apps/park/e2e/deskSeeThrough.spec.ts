import { expect, test } from './fixtures';
import { openPark, state, walkAndStop } from './helpers';

/**
 * In the Great Hollow an owl stopped behind the Realm Vote desk was gone from view, pet and all, while
 * the logs beside it went see-through (OP-528). The desk now goes see-through while the visitor's own
 * owl is behind it, as the tall art does (OP-346), and reads as before once the owl is out in front.
 */
for (const size of [
  { width: 1440, height: 900 },
  { width: 500, height: 860 },
  { width: 390, height: 844 },
]) {
  test(`at ${size.width} wide the vote desk goes see-through with the owl behind it, and back with the owl in front (OP-528)`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await openPark(page, { room: 'm3-hall', newmap: '1', spawn: 'default' });
    await expect.poll(async () => (await state(page)).desk?.at ?? null).not.toBeNull();
    const at = (await state(page)).desk!.at;
    expect((await state(page)).desk!.faded).toBe(false);
    // In front of the desk first, then straight up behind it, where the QA walk lost the owl.
    await walkAndStop(page, at.x, at.y + 60);
    expect((await state(page)).desk!.faded).toBe(false);
    const behind = await walkAndStop(page, at.x, at.y - 30);
    expect(Math.abs(behind.x - at.x)).toBeLessThan(40);
    expect(behind.y).toBeLessThan(at.y);
    await expect.poll(async () => (await state(page)).desk!.faded).toBe(true);
    await walkAndStop(page, at.x, at.y + 60);
    await expect.poll(async () => (await state(page)).desk!.faded).toBe(false);
  });
}
