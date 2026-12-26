import { expect, test } from './fixtures';
import { BOWL_PINS, BOWL_SPOT } from '../../../packages/shared/src/party/bowling';
import { TAG_ROOM } from '../../../packages/shared/src/party/tag';
import { doAction, openPark, state, toScreen, walkAndStop } from './helpers';

/**
 * Pinecone bowling in the Great Hollow (OP-403, D5; the Party Grove's until Nov 19), on for every visitor since Nov 20, on this page alone:
 * walk to the head of the lane, Bowl a pinecone, Roll it! three times, and the game's score is said.
 * Its rules are packages/shared/src/party/bowling.test.ts.
 */
const HOLLOW = { room: TAG_ROOM, spawn: 'default' };
/** The head of the lane. */
const SPOT = BOWL_SPOT;

test.describe('pinecone bowling in the Great Hollow (OP-403)', () => {
  test('a plain address has bowling, on for every visitor', async ({ page }) => {
    await openPark(page, HOLLOW);
    await expect.poll(async () => (await state(page)).bowl).not.toBeNull();
  });

  test('three rolls at the head of the lane make a game, and every roll knocks pins down', async ({ page }) => {
    test.slow(); // a walk across the hollow and three rolls
    await openPark(page, HOLLOW);
    expect((await state(page)).bowl?.atSpot).toBe(false);
    expect((await state(page)).actions).not.toContain('bowl:start');
    await walkAndStop(page, SPOT.x, SPOT.y);
    await expect.poll(async () => (await state(page)).bowl?.atSpot).toBe(true);

    await doAction(page, 'bowl:start');
    await expect.poll(async () => (await state(page)).bowl?.phase).toBe('aiming');
    await expect.poll(async () => (await state(page)).bowl?.line).toMatch(/Roll 1 of 3/);
    await page.screenshot({ path: 'e2e-screenshots/bowl-aiming.png' });
    for (let k = 1; k <= 3; k++) {
      await expect.poll(async () => (await state(page)).bowl?.phase, { timeout: 10_000 }).toBe('aiming');
      await doAction(page, 'bowl:roll');
      await expect.poll(async () => (await state(page)).bowl?.rolls.length, { timeout: 10_000 }).toBe(k);
      expect((await state(page)).bowl!.rolls[k - 1]).toBeGreaterThan(0);
    }
    await expect.poll(async () => (await state(page)).bowl?.games, { timeout: 10_000 }).toBe(1);
    const s = (await state(page)).bowl!;
    expect(s.phase).toBe('idle');
    expect(s.score).toBe(s.rolls.reduce((a, b) => a + b, 0));
    expect(s.line).toMatch(new RegExp(`^${s.score} of 18 pins`));
    expect(s.standing).toHaveLength(6);
    await page.screenshot({ path: 'e2e-screenshots/bowl-done.png' });

    // Bowl again starts a new game.
    await doAction(page, 'bowl:start');
    await expect.poll(async () => (await state(page)).bowl?.rolls).toEqual([]);
  });
});

/**
 * On a narrow, upright screen the camera stayed on the owl at the head of the lane, the lane ran off the
 * screen, and the pins were never seen to fall; the game's line lay over the stage quiz's card and the
 * keepers' note (OP-531). The camera looks along the lane while a game is on now, and the line goes
 * under whatever stands at the top of the screen.
 */
test.describe('bowling on a narrow screen (OP-531)', () => {
  for (const size of [
    { width: 390, height: 844 },
    { width: 500, height: 860 },
    { width: 1440, height: 900 },
  ]) {
    test(`at ${size.width} wide the pins are in view as they fall, and the line covers nothing at the top`, async ({ page }) => {
      test.slow(); // a walk across the hollow and a roll
      await page.setViewportSize(size);
      await openPark(page, HOLLOW);
      await walkAndStop(page, SPOT.x, SPOT.y);
      await expect.poll(async () => (await state(page)).bowl?.atSpot).toBe(true);
      await doAction(page, 'bowl:start');
      await expect.poll(async () => (await state(page)).bowl?.phase).toBe('aiming');
      // The line under the stage quiz's card, the keepers' note and the rest of the top, never over them.
      const covered = await page.evaluate(() => {
        const line = document.querySelector('#hud .bowl-line')?.getBoundingClientRect();
        if (!line) return ['no line'];
        return [...document.querySelectorAll<HTMLElement>('#hud [data-ribbon], #hud .cards > *, #hud .welcome.show, #hud .tag-btn')]
          .filter((el) => el.offsetParent !== null)
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.left < line.right && r.right > line.left && r.top < line.bottom && r.bottom > line.top;
          })
          .map((el) => el.className || el.tagName);
      });
      expect(covered).toEqual([]);
      await doAction(page, 'bowl:roll');
      await expect.poll(async () => (await state(page)).bowl?.phase, { timeout: 10_000 }).toBe('settling');
      // Give the camera a moment to come along the lane, then every pin is on the screen.
      await expect
        .poll(
          async () => {
            const xs = await Promise.all(BOWL_PINS.map(async (p) => (await toScreen(page, p.x, p.y)).x));
            return xs.every((x) => x >= 0 && x <= size.width);
          },
          { timeout: 3_000 },
        )
        .toBe(true);
    });
  }
});
