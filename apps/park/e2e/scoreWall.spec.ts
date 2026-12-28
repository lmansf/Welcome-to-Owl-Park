import { expect, test } from './fixtures';
import { openPark, state, toScreen, walkAndStop } from './helpers';

/**
 * In Neon Roost on a narrow, upright screen the score wall and the cabinets' names hang up the back wall,
 * and the view stayed on the room's top edge, the owl count over "Moon Flap" and the keepers' note over the
 * board (OP-535). Near the back wall the view rests with the room's top under the HUD now.
 */
/** The tops of the cabinets' names and of the score board on the arcade's back wall (src/game/arcade.ts). */
const NAMES_TOP = 143;
const BOARD = { x: 2322, y: 182, w: 466, h: 206 };

for (const size of [
  { width: 360, height: 780 },
  { width: 390, height: 844 },
  { width: 500, height: 860 },
]) {
  test(`at ${size.width} wide, under the score wall, the board and the cabinets' names are clear of the HUD (OP-535)`, async ({ page }) => {
    await page.setViewportSize(size);
    await openPark(page, { room: 'arcade', spawn: 'default' });
    await expect.poll(async () => (await state(page)).room).toBe('arcade');
    await walkAndStop(page, BOARD.x + BOARD.w / 2, 760);
    const covers = async () =>
      page.evaluate(() =>
        Math.max(
          0,
          ...[...document.querySelectorAll<HTMLElement>('#hud .bar .pill, #hud .bar .feathers, #hud [data-ribbon]')]
            .filter((el) => el.offsetParent !== null)
            .map((el) => el.getBoundingClientRect().bottom),
        ),
      );
    await expect
      .poll(async () => (await toScreen(page, BOARD.x, NAMES_TOP)).y - (await covers()), { timeout: 5_000 })
      .toBeGreaterThanOrEqual(0);
    // The board whole on the screen below them, and the owl still above the bottom of the screen.
    const bottom = await toScreen(page, BOARD.x, BOARD.y + BOARD.h);
    expect(bottom.y).toBeLessThan(size.height);
    const owl = (await state(page)).owlBox!;
    expect((await toScreen(page, owl.left, owl.bottom)).y).toBeLessThan(size.height);
  });
}
