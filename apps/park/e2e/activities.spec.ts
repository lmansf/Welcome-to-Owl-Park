import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { doAction as act, openPark, state, walkAndStop as walk, walkToDoor, walkToJetty } from './helpers';

const feathers = (page: Page) => page.evaluate(() => window.owlPark.collection()?.feathers ?? 0);

/**
 * Reel in from the page itself, in the first frame the line is `line` ('bite': the bobber dips; 'out':
 * straight after the cast). A fish stays on the hook 1.4 s and bites 2.5 s after the cast at the
 * soonest, and on a slow runner a look at the page and then a press can take longer than either.
 */
const reelWhen = (page: Page, line: 'out' | 'bite') =>
  page.evaluate(
    (want) =>
      new Promise<void>((resolve, reject) => {
        const until = performance.now() + 12_000;
        const look = () => {
          const reel = document.querySelector<HTMLElement>('[data-action="act:reel"]');
          if (reel && window.owlPark.state()?.play?.line === want) {
            reel.click();
            resolve();
          } else if (performance.now() > until) reject(new Error(`the line was never ${want}`));
          else requestAnimationFrame(look);
        };
        look();
      }),
    line,
  );

test.describe('activities (this device)', () => {
  test('OP-320 the direct talk route from the clearing entrance reaches Juniper', async ({ page }) => {
    test.slow();
    await openPark(page, { collector: 'e2e-juniper-approach' });
    await walkToDoor(page, 'to-grove');
    await expect.poll(async () => (await state(page)).room, { timeout: 25_000 }).toBe('grove');
    expect(await page.evaluate(() => window.owlPark.talk('juniper'))).toBe(true);
    await expect(page.locator('.dialogue[data-npc="juniper"]')).toBeVisible({ timeout: 20_000 });
  });

  test('one owl lights the whole lantern beam, and it glows and pays', async ({ page }) => {
    test.slow(); // seven lanterns, each a few seconds after the last
    // A minute's burn (`?burn=`, this page's own beam only): seven lights and three walks take longer than
    // the lanterns' 25 s on a slow runner, so the first went out before the seventh was lit.
    await openPark(page, { collector: 'e2e-lanterns', tz: 'UTC', burn: '60' });
    // Two lanterns from each of three places along the beam, then the last: one owl alone has to be
    // quick for the first to be still burning when the seventh is lit (each owl lights one every 2.5 s).
    const stops = [800, 800, 970, 970, 1125, 1125, 1235];
    let last = -1;
    let litAt = 0;
    for (const [i, x] of stops.entries()) {
      if (x !== last) await walk(page, x, 760);
      last = x;
      const wait = litAt + 2_550 - Date.now();
      if (wait > 0) await page.waitForTimeout(wait);
      // E lights it, as quickly as a visitor at the keyboard.
      await expect.poll(async () => (await state(page)).actions[0], { intervals: [50] }).toBe('act:light');
      await page.keyboard.press('e');
      litAt = Date.now();
      await expect.poll(async () => (await state(page)).play?.lanterns.length ?? 0, { intervals: [50] }).toBe(i + 1);
    }
    await expect.poll(async () => (await state(page)).play?.glowing).toBe(true);
    // Check the short-lived messages before a screenshot: software rendering can spend their
    // entire 3.2-second lifetime capturing the canvas on CI.
    await expect(page.getByText('The whole lantern beam is lit!')).toBeVisible();
    await expect(page.getByText(/^You helped light the whole beam! \+4 feathers/)).toBeVisible();
    await page.screenshot({ path: `e2e-screenshots/${test.info().project.name}-lanterns.png` });
    await page.screenshot({ path: `e2e-screenshots/${test.info().project.name}-beam.png` });
    // The beam glows whole: no lantern to light until it goes dark again.
    expect((await state(page)).actions).not.toContain('act:light');
    // Today's tasks are in Quests.
    await page.locator('[data-menu-btn]').click();
    await page.getByRole('dialog', { name: 'Menu' }).locator('[data-tab="quests"]').click();
    await page.locator('.journal [data-tab="today"]').click();
    await expect(page.locator('.journal .today .task')).toHaveCount(3);
  });

  test('a fish bites at the pond, and reeling in on the bite catches it', async ({ page }) => {
    await openPark(page, { collector: 'e2e-fishing', tz: 'UTC', room: 'grove' });
    await walkToJetty(page);
    const before = await feathers(page);
    await act(page, 'act:cast');
    await expect.poll(async () => (await state(page)).play?.line).toBe('out');
    await page.screenshot({ path: `e2e-screenshots/${test.info().project.name}-fishing.png` });
    // The bobber dips: reel in at once.
    await reelWhen(page, 'bite');
    await expect(page.getByText(/^(You caught .+!|You fished out an old boot!)/)).toBeVisible();
    await expect.poll(async () => (await state(page)).play?.line).toBe('idle');
    expect(await feathers(page)).toBeGreaterThanOrEqual(before);
    // Reeling in before the bite loses the fish.
    await page.waitForTimeout(1600);
    await act(page, 'act:cast');
    await reelWhen(page, 'out');
    await expect(page.getByText('Too soon! Wait for the bobber to dip.')).toBeVisible();
  });

  test("the robot owl plays a tune and the owl copies it note by note", async ({ page }) => {
    test.slow(); // Cold art plus browser assertions can exceed the default on software-rendered CI.
    await openPark(page, { collector: 'e2e-copy', tz: 'UTC', room: 'market' });
    await walk(page, 1480, 755);
    // Browser round trips must not spend the visitor's six-second note window. Only Date is fixed;
    // frames and timers still draw the real card. The activity unit tests cover deadline expiry.
    const copyTime = Date.UTC(2026, 10, 8, 18);
    await page.clock.setFixedTime(new Date(copyTime));
    await act(page, 'act:copy');
    const card = page.locator('.play-card.copy');
    await expect(card).toBeVisible();
    // The tune plays first; on a slow machine (a shard's first test, the page still warming) it can be
    // over before the card is seen, so the card may already be waiting for the owl's notes.
    await expect(card).toHaveAttribute('data-phase', /^(listen|play)$/);
    await page.screenshot({ path: `e2e-screenshots/${test.info().project.name}-copy.png` });
    const game = (await state(page)).play?.copy;
    expect(game?.tune).toHaveLength(3);
    await page.clock.setFixedTime(new Date(copyTime + 3_000));
    await expect(card).toHaveAttribute('data-phase', 'play', { timeout: 6_000 });
    const before = await feathers(page);
    for (const [i, note] of game!.tune.entries()) {
      // Honour the room's 250 ms note rate limit while keeping browser latency off the game clock.
      await page.clock.setFixedTime(new Date(copyTime + 3_000 + i * 300));
      // Each note has a few seconds: press it at once rather than wait for the card to sit still,
      // which on a slow machine drawing the neon street can take longer than the note's window.
      await card.locator(`[data-note="${note}"]`).dispatchEvent('click');
      if (i < game!.tune.length - 1) await expect.poll(async () => (await state(page)).play?.copy?.got).toBe(i + 1);
    }
    await expect(page.getByText(/^Tune copied! \+1 feather/)).toBeVisible();
    await expect.poll(async () => (await state(page)).play?.copy?.level).toBe(1);
    // One feather for the tune (and more if it finished one of today's tasks).
    expect(await feathers(page)).toBeGreaterThanOrEqual(before + 1);
    // A wrong note ends the game.
    const next = (await state(page)).play!.copy!.tune;
    await page.clock.setFixedTime(new Date(copyTime + 8_000));
    await expect(card).toHaveAttribute('data-phase', 'play', { timeout: 8_000 });
    await card.locator(`[data-note="${next[0] === 'hoot' ? 'flap' : 'hoot'}"]`).dispatchEvent('click');
    await expect(page.getByText(/^Not quite: the robot owl played/)).toBeVisible();
    await expect(card).toBeHidden();
  });
});

test.describe('the stage quiz (this device)', () => {
  test('standing on the right answer when the question closes pays', async ({ page }) => {
    // A question every 90 seconds on the park clock: this waits for the next one with time to walk over.
    test.setTimeout(160_000);
    await openPark(page, { collector: 'e2e-quiz', tz: 'UTC', spawn: 'from-market' });
    let quiz = (await state(page)).play?.quiz;
    expect(quiz).toBeTruthy();
    if (quiz!.revealAt - Date.now() < 10_000) {
      const n = quiz!.n;
      await expect.poll(async () => (await state(page)).play?.quiz?.n, { timeout: 20_000 }).toBe(n + 1);
      quiz = (await state(page)).play?.quiz;
    }
    const zones = { a: 3660, b: 3900, c: 4140 } as const;
    await walk(page, zones[quiz!.right], 810);
    const card = page.locator('.play-card.quiz');
    await expect(card).toBeVisible();
    await expect.poll(async () => card.getAttribute('data-phase'), { timeout: 100_000 }).toBe('open');
    await expect(card.locator(`.ans.mine[data-zone="${quiz!.right}"]`)).toBeVisible();
    await page.screenshot({ path: `e2e-screenshots/${test.info().project.name}-quiz.png` });
    const before = await feathers(page);
    await expect(card).toHaveAttribute('data-phase', 'reveal', { timeout: 25_000 });
    await expect(page.getByText(/^Right answer! \+3 feathers/)).toBeVisible();
    await expect(card.locator(`.ans.right[data-zone="${quiz!.right}"]`)).toBeVisible();
    expect(await feathers(page)).toBeGreaterThanOrEqual(before + 3);
    await page.screenshot({ path: `e2e-screenshots/${test.info().project.name}-quiz-answer.png` });
  });
});
