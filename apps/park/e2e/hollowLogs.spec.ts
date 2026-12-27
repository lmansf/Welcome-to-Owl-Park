import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { HALL_ROOM, RUN_HALF, RUN_Y, rootArt, rootId } from '../../../packages/shared/rooms/hollowHall';
import { openPark, state, walkAndStop } from './helpers';

/**
 * Walking straight down onto a Great Hollow log from behind it (OP-497, reopened by the QA walk on
 * Dec 23). A log is a solid perch, a wall to an owl on the floor, so the owl stops at its strip's back
 * edge, the log's foot, where the log's art stands over it: it hid the owl down to its feet, and
 * holding on took it no further. Now the log goes see-through while the visitor's own owl is behind
 * it, as tall art does (seeThrough.ts), and stands solid again once the owl steps back out.
 */
const ROOT_LINE = RUN_Y - RUN_HALF;

/** Hold one arrow key for `ms`, then let it go and let the owl come to rest. */
async function hold(page: Page, key: string, ms: number): Promise<void> {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
  await expect.poll(async () => (await state(page)).walking, { timeout: 10_000, intervals: [50] }).toBe(false);
}

for (const level of ['ink', 'grove'] as const) {
  test(`walking straight down onto the ${level === 'ink' ? 'left' : 'right'} inner log, the whole owl stays in view`, async ({
    page,
  }, info) => {
    test.slow(); // a walk across the hall, and two holds of a key
    if (info.project.name === 'desktop') await page.setViewportSize({ width: 500, height: 860 });
    await openPark(page, { room: 'm3-hall', keeper: '1', newmap: '1' });
    const id = rootId(level, 'log');
    const key = rootArt(level, 'log');
    const log = HALL_ROOM.pieces!.find((p) => p.id === id)!;
    expect(log.y).toBe(ROOT_LINE);

    // Above the log, out on the open floor behind it: nothing hides the owl.
    const above = await walkAndStop(page, log.x, ROOT_LINE - 160);
    expect(above.y, 'the owl stood out behind the log').toBeLessThan(ROOT_LINE - 100);
    expect((await state(page)).seeThrough).not.toContain(key);

    // Down onto it: the log stops the owl at its back edge, and goes see-through so the owl shows.
    await hold(page, 'ArrowDown', 2_500);
    const at = await state(page);
    expect(at.pos.y, 'stopped behind the log').toBeLessThan(ROOT_LINE);
    expect(at.pos.y, 'up against it').toBeGreaterThan(ROOT_LINE - 40);
    expect(Math.abs(at.pos.x - log.x)).toBeLessThan(150);
    await expect.poll(async () => (await state(page)).seeThrough, { timeout: 5_000 }).toContain(key);

    // Back up and out from behind it: the log stands solid again.
    await hold(page, 'ArrowUp', 1_200);
    await expect.poll(async () => (await state(page)).seeThrough, { timeout: 5_000 }).not.toContain(key);
  });
}
