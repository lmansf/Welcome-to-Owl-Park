import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import {
  cameraView,
  heldCameraAtRest,
  heldPass,
  heldUntil,
  holdTheClock,
  openHeld,
  openPark,
  state,
  stateNow,
  toScreen,
  walkToDoor,
} from './helpers';

/**
 * On an upright phone the arcade's walk-there chip lay over the visitor's own owl arriving at the
 * Great Hollow's knothole, only its head showing, until the owl walked off (OP-527). The chips keep off
 * the owl now, as they keep off the HUD's buttons, the guardian and the cards (OP-435, OP-467).
 */
async function chipsOverOwl(page: Page): Promise<string[]> {
  const s = await stateNow(page);
  if (!s.owlBox) return ['no owl'];
  const a = await toScreen(page, s.owlBox.left, s.owlBox.top);
  const b = await toScreen(page, s.owlBox.right, s.owlBox.bottom);
  const chips = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('#hud [data-hint]')]
      .filter((el) => el.offsetParent !== null)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { id: el.dataset['hint'] ?? '', left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      }),
  );
  return chips.filter((c) => c.left < b.x && c.right > a.x && c.top < b.y && c.bottom > a.y).map((c) => c.id);
}

for (const size of [
  { width: 390, height: 844 },
  { width: 500, height: 860 },
  { width: 1440, height: 900 },
]) {
  test(`in through the turnstiles at ${size.width} wide, no walk-there chip covers the owl at the knothole (OP-527)`, async ({ page }) => {
    test.slow(); // the opening look over the whole hollow, a frame at a go
    await page.setViewportSize(size);
    await holdTheClock(page);
    await openHeld(page, { room: 'm3-hall', newmap: '1', spawn: 'from-lobby' });
    const hallW = (await stateNow(page)).doors.find((d) => d.id === 'up')!.x * 2;
    await heldUntil(page, 'the camera in on the owl', async () => (await cameraView(page)).viewW < hallW * 0.75);
    await heldCameraAtRest(page);
    await heldPass(page, 500);
    // The arcade is named at the screen's edge once the camera rests on a newcomer (OP-370).
    expect((await stateNow(page)).firstWays).toContain('down');
    await expect(page.locator('#hud [data-hint="down"]')).toBeVisible();
    // And no chip lies over the owl, now or as it stands there.
    for (let i = 0; i < 4; i++) {
      expect(await chipsOverOwl(page)).toEqual([]);
      await heldPass(page, 500);
    }
  });
}

/** The walk-there chips showing that lie over an action button showing (CSS px), by chip id and the button's words. */
async function chipsOverActions(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const boxes = (sel: string) =>
      [...document.querySelectorAll<HTMLElement>(sel)]
        .filter((el) => el.offsetParent !== null)
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && r.height > 0);
    const chips = boxes('#hud [data-hint]');
    const acts = boxes('#hud [data-actions] > button');
    return chips.flatMap((c) =>
      acts
        .filter((a) => c.r.left < a.r.right && c.r.right > a.r.left && c.r.top < a.r.bottom && c.r.bottom > a.r.top)
        .map((a) => `${c.el.dataset['hint'] ?? ''} over ${a.el.textContent ?? ''}`),
    );
  });
}

for (const size of [
  { width: 390, height: 844 },
  { width: 500, height: 860 },
]) {
  test(`at the glass idol at ${size.width} wide, the arcade's chip keeps off Vote for this realm (OP-527)`, async ({ page }) => {
    test.slow(); // the opening look over the whole hollow, and a walk across it
    await page.setViewportSize(size);
    await openPark(page, { room: 'm3-hall', newmap: '1', spawn: 'from-lobby', collector: `e2e-chips-actions-${size.width}` });
    await walkToDoor(page, 'idol-glass');
    await expect.poll(async () => (await state(page)).actions, { timeout: 20_000 }).toContain('idol');
    await expect(page.locator('#hud [data-actions] > button').first()).toBeVisible();
    // The arcade is still named at the screen's edge (OP-370), and no chip lies over the action buttons, as the owl stands there.
    await expect(page.locator('#hud [data-hint="down"]')).toBeVisible();
    for (let i = 0; i < 4; i++) {
      expect(await chipsOverActions(page)).toEqual([]);
      await page.waitForTimeout(500);
    }
  });
}
