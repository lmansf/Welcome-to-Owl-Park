import { expect, test } from './fixtures';
import { openPark, settleCamera, state, toScreen } from './helpers';

/**
 * In Brushstroke Bridges on an upright screen the first seal, on the pine bough over the deck, lay
 * behind the "Seals found" strip under the bar, only a red edge showing above and below it, with the
 * owl on the ground and on the deck alike (OP-529). The view now rests high enough to bring the
 * course's pieces out from under the strip there, and at desktop width it rests where it did.
 */
for (const size of [
  { width: 390, height: 844 },
  { width: 500, height: 860 },
  { width: 1440, height: 900 },
]) {
  test(`at ${size.width} wide, standing on the deck, the whole first seal shows with nothing over it (OP-529)`, async ({ page }) => {
    await page.setViewportSize(size);
    // In at the deck's top, as an owl coming back down from the falls stands on it.
    await openPark(page, { room: 'brush-1', spawn: 'from-rain', kit: '1' });
    const strip = page.locator('#objective-strip');
    await expect(strip).toBeVisible();
    await settleCamera(page);
    const seal = (await state(page)).course?.pieces.find((p) => p.id === 'part:seal-1');
    expect(seal, 'the first seal is drawn').toBeTruthy();
    const a = await toScreen(page, seal!.left, seal!.top);
    const b = await toScreen(page, seal!.right, seal!.bottom);
    const s = (await strip.boundingBox())!;
    // Whole on the screen.
    expect(a.x).toBeGreaterThanOrEqual(0);
    expect(b.x).toBeLessThanOrEqual(size.width);
    expect(b.y).toBeLessThanOrEqual(size.height);
    // And nothing of it under the strip: below its foot, or clear of it to one side.
    const beside = b.x <= s.x || a.x >= s.x + s.width;
    expect(beside || a.y >= s.y + s.height, `seal ${Math.round(a.y)} to ${Math.round(b.y)}, strip foot ${Math.round(s.y + s.height)}`).toBe(
      true,
    );
    // The owl, on the deck, still in view above the bottom of the screen.
    const owl = (await state(page)).owlBox!;
    expect((await toScreen(page, owl.left, owl.bottom)).y).toBeLessThan(size.height);
  });
}
