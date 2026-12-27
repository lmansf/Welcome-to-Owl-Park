import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { autoClimbTo, climbRun, climbState, openClimb, startClimb, tapKey, toPortal } from './climbPlay';
import { E2E_ADMIN_KEY, feedbackOffered, openPark, state, actionButton } from './helpers';

/**
 * The stained-glass climb (designs/the-stained-glass-climb.md). On this device (the local mode, the
 * night pinned to the gentle one): the card, two storeys banked and paid, Stop, the climb carried on
 * from where it was, the clouds with the Glass Circlet and the run reference. Through the room
 * server: the keepers open the realm and the portal, a storey pays, the socket drops and the climb
 * carries on, and a portal switched off shows its phrase.
 */
const ADMIN = { 'X-Admin-Key': E2E_ADMIN_KEY };
const isEdge = () => test.info().project.name === 'edge';

async function feathers(page: Page): Promise<number> {
  await expect.poll(() => page.evaluate(() => window.owlPark.collection() !== null), { timeout: 10_000 }).toBe(true);
  return page.evaluate(() => window.owlPark.collection()?.feathers ?? 0);
}

async function realms(request: APIRequestContext, body: { open: string[]; portal: boolean; night: string | null }): Promise<void> {
  const r = await request.post('/api/admin/capacity', { headers: ADMIN, data: { realms: body } });
  expect(r.status(), await r.text()).toBe(200);
}

/** Into the glass realm, at the portal, with the feathers before. */
async function atThePortal(page: Page, collector: string): Promise<number> {
  if (isEdge()) await openPark(page, { transport: 'edge', room: 'glass', spawn: 'from-hub' });
  else await openPark(page, { room: 'glass', spawn: 'from-hub', collector, tz: 'UTC', night: 'easy' });
  await expect.poll(async () => (await state(page)).room, { timeout: 20_000 }).toBe('glass');
  const before = await feathers(page);
  await toPortal(page);
  return before;
}

const bandLine = (page: Page) => page.locator('.climb [data-band]');
const card = (page: Page) => page.locator('.climb [data-result]');

// A climb to the clouds takes most of a minute at full speed, and longer on a slow runner.
test.describe.configure({ timeout: 300_000 });

test.describe('the stained-glass climb', () => {
  test('the card, two storeys paid, Stop, and the climb carried on from where it was', async ({ page }) => {
    test.skip(isEdge(), 'through the room server below');
    const before = await atThePortal(page, `e2e-climb-${test.info().project.name}`);
    await openClimb(page);
    await expect(page.locator('.climb [data-start-line]')).toHaveText('A gentle night');
    await expect(page.locator('.climb [data-sub]')).toHaveText('At the foot · 25 of 25 feathers left from games today');
    await startClimb(page);
    await expect(page.locator('.climb [data-hint]')).not.toHaveText('');
    // The keys reach the climb: a jump leaves the ground, a dash in the air moves the owl sideways.
    const foot = (await climbState(page))!;
    await page.keyboard.down('Space');
    await expect.poll(async () => (await climbState(page))?.jumpsUsed ?? 0, { timeout: 5_000 }).toBeGreaterThanOrEqual(1);
    await page.keyboard.up('Space');
    await page.keyboard.down('ArrowRight');
    await tapKey(page, 'ShiftLeft', 60);
    await page.keyboard.up('ArrowRight');
    await expect.poll(async () => (await climbState(page))?.x ?? 0, { timeout: 5_000 }).toBeGreaterThan(foot.x + 40);
    await expect.poll(async () => (await climbState(page))?.grounded ?? false, { timeout: 5_000 }).toBe(true);
    expect(await autoClimbTo(page, 2)).toBe('reached');
    await expect(bandLine(page)).toHaveText('Second storey: +1 feather', { timeout: 15_000 });
    await expect.poll(() => feathers(page)).toBe(before + 2);
    await expect(page.locator('.climb [data-sub]')).toHaveText('Second storey banked · 23 of 25 feathers left from games today');
    const seed = (await climbRun(page))!.seed;
    // Stop: the screen closes, nothing is lost.
    await page.locator('.climb [data-stop]').click();
    await expect(page.locator('.climb-layer')).toBeHidden();
    expect(await climbRun(page)).toBeNull();
    // Climb again: the same run, carried on from the second storey.
    await openClimb(page);
    await expect(page.locator('.climb [data-start-line]')).toHaveText('Your climb is where you left it.');
    await expect(page.locator('.climb [data-go]')).toHaveText('Carry on');
    await startClimb(page);
    const run = (await climbRun(page))!;
    expect(run.seed).toBe(seed);
    expect(run.banked).toBe(2);
    expect(run.state!.band).toBe(2);
    await page.locator('.climb [data-stop]').click();
  });

  test('the Feedback form opened over the climb types every key, and the owl stays put', async ({ page }) => {
    test.skip(isEdge(), 'the same in every suite');
    test.skip(!feedbackOffered(), 'the feedback bug goes at the full opening (OP-449)');
    await atThePortal(page, `e2e-climb-typing-${test.info().project.name}`);
    await openClimb(page);
    await startClimb(page);
    await expect.poll(async () => (await climbState(page))?.grounded ?? false, { timeout: 5_000 }).toBe(true);
    const foot = (await climbState(page))!;
    await page.locator('[data-feedback-bug]').click();
    const feedback = page.getByRole('dialog', { name: 'Feedback' });
    await expect(feedback).toBeVisible();
    const note = feedback.getByRole('textbox', { name: 'Your note' });
    await note.click();
    // Every letter the climb and the park move on: walk, jump, dash (Shift for the capital), interact, the Menu.
    const words = 'wasd jumps, Dash xk, emtqj 1 2 3';
    await page.keyboard.type(words);
    await expect(note).toHaveValue(words);
    const now = (await climbState(page))!;
    expect(now.jumpsUsed).toBe(foot.jumpsUsed);
    expect(Math.abs(now.x - foot.x)).toBeLessThan(1);
    // Closed, the climb hears its keys again (the focus is back on the bug button, so a walk, not the space bar).
    await feedback.getByRole('button', { name: 'Close feedback' }).click();
    await expect(feedback).toBeHidden();
    await page.keyboard.down('ArrowRight');
    await expect.poll(async () => (await climbState(page))?.x ?? 0, { timeout: 5_000 }).toBeGreaterThan(foot.x + 20);
    await page.keyboard.up('ArrowRight');
    await page.locator('.climb [data-stop]').click();
  });

  test('the clouds: ten feathers over six storeys, the Glass Circlet once, and the run reference', async ({ page }) => {
    test.skip(isEdge(), 'through the room server below');
    const before = await atThePortal(page, `e2e-clouds-${test.info().project.name}`);
    await openClimb(page);
    await startClimb(page);
    expect(await autoClimbTo(page, 6)).toBe('reached');
    await expect(card(page)).toBeVisible({ timeout: 15_000 });
    await expect(card(page).locator('[data-line]')).toHaveText('You reached the clouds!');
    await expect(card(page).locator('[data-paid]')).toHaveText('+10 feathers this climb');
    await expect(card(page).locator('[data-item]')).toHaveText('The Glass Circlet is yours.');
    await expect(card(page).locator('[data-ref]')).toHaveText(/^Climb [0-9a-f]{8}$/);
    // Play again leads, then one thing to try next (OP-379).
    await expect(card(page).locator('.c-buttons button:visible')).toHaveText(['Play again', 'Close']);
    await expect(card(page).locator('[data-again]')).toBeFocused();
    await expect(card(page).locator('[data-next]')).toHaveText('Next: try a game in the arcade.');
    await expect(card(page).locator('[data-ticket]')).toBeHidden();
    await expect.poll(() => feathers(page)).toBe(before + 10);
    await expect.poll(() => page.evaluate(() => window.owlPark.collection()?.owned.includes('glass-circlet~0') ?? false)).toBe(true);
    await card(page).locator('[data-done]').click();
    await expect(page.locator('.climb-layer')).toBeHidden();
  });
});

test.describe('the stained-glass climb through the room server', () => {
  // As deployed before and after: the portal off, the moon's night. (The realm itself is open to every owl since Nov 8.)
  const asDeployed = async ({ request }: { request: APIRequestContext }) => {
    if (isEdge()) await realms(request, { open: [], portal: false, night: null });
  };
  test.afterEach(asDeployed);

  test('a storey pays, the climb survives a dropped socket, and a portal switched off shows its phrase', async ({ page, request }) => {
    test.skip(!isEdge(), 'the room server only');
    await realms(request, { open: [], portal: true, night: 'easy' });
    const before = await atThePortal(page, 'edge');
    await openClimb(page);
    await expect(page.locator('.climb [data-start-line]')).toHaveText('A gentle night');
    await startClimb(page);
    expect(await autoClimbTo(page, 1)).toBe('reached');
    await expect(bandLine(page)).toHaveText('First storey: +1 feather', { timeout: 15_000 });
    await expect.poll(() => feathers(page)).toBe(before + 1);
    const seed = (await climbRun(page))!.seed;
    // The socket drops and comes back: the run is the same one, and the next storey pays.
    // The reconnect is quick: the status dot's changes are collected as they happen rather than polled for.
    await page.evaluate(() => {
      const dot = document.querySelector('[data-dot]')!;
      const seen: string[] = [];
      new MutationObserver(() => seen.push(dot.getAttribute('data-status') ?? '')).observe(dot, { attributes: true, attributeFilter: ['data-status'] });
      (window as unknown as { statusSeen: string[] }).statusSeen = seen;
    });
    expect(await page.evaluate(() => window.owlPark.drop())).toBe(true);
    await expect.poll(() => page.evaluate(() => (window as unknown as { statusSeen: string[] }).statusSeen), { timeout: 30_000 }).toEqual(expect.arrayContaining(['offline', 'online']));
    await expect.poll(() => page.evaluate(() => document.querySelector('[data-dot]')?.getAttribute('data-status')), { timeout: 30_000 }).toBe('online');
    expect(await autoClimbTo(page, 2)).toBe('reached');
    await expect(bandLine(page)).toHaveText('Second storey: +1 feather', { timeout: 15_000 });
    expect((await climbRun(page))!.seed).toBe(seed);
    await expect.poll(() => feathers(page)).toBe(before + 2);
    const ref = (await climbRun(page))!.ref!;
    expect(ref).toMatch(/^[0-9a-f]{8}$/);
    // The keepers can look the run up by its reference, and see no collector.
    const found = await request.get(`/api/admin/climb?ref=${ref}`, { headers: ADMIN });
    expect(found.status()).toBe(200);
    const body = (await found.json()) as { night: string; bands: Array<{ band: number; added: number }> };
    expect(body.night).toBe('easy');
    expect(body.bands.map((b) => [b.band, b.added])).toEqual([
      [1, 1],
      [2, 1],
    ]);
    expect(JSON.stringify(body)).not.toMatch(/"cid"/);
    await page.locator('.climb [data-stop]').click();
    await expect(page.locator('.climb-layer')).toBeHidden();
    // The portal switched off: Climb shows the approved phrase, says the climb is closed, and opens nothing. (The room server may
    // have placed the owl afresh when the socket came back, so it walks to the portal again first.)
    await realms(request, { open: [], portal: false, night: 'easy' });
    await toPortal(page);
    await expect.poll(async () => (await state(page)).actions, { timeout: 10_000 }).toContain('portal');
    // The room server's word that the portal is off has reached the page.
    await expect
      .poll(() => page.evaluate(() => (window.owlPark.game.scene.getScene('room') as unknown as { realms: { portal: boolean } }).realms.portal), { timeout: 10_000 })
      .toBe(false);
    // Its button and its answer say in plain words that the climb is closed (OP-522).
    await expect(actionButton(page, 'portal')).toContainText('closed for now');
    await actionButton(page, 'portal').click();
    await expect(page.locator('[data-toasts]')).toContainText('Pardon Our Feathers: the climb is closed for now.');
    await expect(page.locator('.climb-layer')).toBeHidden();
  });

  test('the east arch walks straight into the glass realm, open to every owl with the switch untouched (the whole map open, Nov 8)', async ({ page }) => {
    test.skip(!isEdge(), 'the room server only');
    await openPark(page, { transport: 'edge' });
    const settled = () => expect.poll(async () => (await state(page)).walking, { timeout: 15_000 }).toBe(false);
    // In front of the east arch (the hub's to-glass doorway), then straight on into it, where a
    // blockade once stood at y 668 while the realm was shut (OP-127).
    await page.evaluate(() => window.owlPark.walkTo(2665, 690));
    await settled();
    await page.evaluate(() => window.owlPark.walkTo(2665, 610));
    await expect.poll(async () => (await state(page)).room, { timeout: 20_000 }).toBe('glass');
    await expect(page.locator('[data-toasts]')).not.toContainText('Hatching Soon');
  });
});
