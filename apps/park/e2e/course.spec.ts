import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { COURSE_WORDS } from '../src/ui/courseWords';
import { openPark, state, toScreen } from './helpers';

/**
 * The parkour courses (OP-224), in the test course's first act on the local transport: the dash
 * (Shift on a computer, the pad's Dash above Jump on a phone) in the air only, once a jump, back on
 * landing; a fall into a pit back to the act's way in; and the objective strip counting as the owl
 * goes. The room server's side (where the owl stands, the rewards) is in apps/edge's tests.
 */

const DASH = 162;

/** Walk to a point and wait until the owl stands there. */
async function walkTo(page: Page, x: number, y: number): Promise<void> {
  await page.evaluate(([x, y]) => window.owlPark.walkTo(x, y), [x, y] as const);
  await expect.poll(async () => (await state(page)).walking, { timeout: 10_000 }).toBe(false);
}

/** Dash as this device does: Shift on a computer, the pad's Dash on a phone. */
async function dash(page: Page, phone: boolean): Promise<void> {
  if (phone) await page.locator('[data-pad-dash]').dispatchEvent('pointerdown', { pointerId: 9, pointerType: 'touch', isPrimary: true });
  else await page.keyboard.press('Shift');
}

/**
 * Jump, and once the owl is up, dash: pressed in the page itself on the first frame the owl is off the
 * ground (Shift on a computer, the pad's Dash on a phone), since a press sent from the test comes a
 * round trip late and on a slow runner can land after the owl does.
 */
async function jumpAndDash(page: Page, phone: boolean): Promise<void> {
  expect(await page.evaluate(() => window.owlPark.jump(400))).toBe(true);
  await page.evaluate(
    (phone) =>
      new Promise<void>((done) => {
        const look = () => {
          if ((window.owlPark?.state()?.air.s ?? 0) === 0) return void requestAnimationFrame(look);
          if (phone) document.querySelector('[data-pad-dash]')?.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, pointerType: 'touch', isPrimary: true, bubbles: true }));
          else window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft', key: 'Shift' }));
          done();
        };
        look();
      }),
    phone,
  );
  if (!phone) await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft', key: 'Shift' })));
}

type Heard = { text: string; walking: boolean | null };

/**
 * From here on, the page keeps every tip it shows, with whether the owl was walking when it came up.
 * A tip is gone after a few seconds; on a busy runner the test can come round to look later than that.
 */
async function hearTips(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { tipsHeard?: Heard[]; tipsEar?: MutationObserver };
    w.tipsEar?.disconnect();
    const heard: Heard[] = [];
    w.tipsHeard = heard;
    const box = document.querySelector('[data-toasts]');
    if (!box) return;
    w.tipsEar = new MutationObserver((changes) => {
      for (const c of changes) for (const n of c.addedNodes) heard.push({ text: n.textContent ?? '', walking: window.owlPark.state()?.walking ?? null });
    });
    w.tipsEar.observe(box, { childList: true });
  });
}

/** The tips the page has shown since hearTips. */
const tipsHeard = (page: Page) => page.evaluate(() => (window as unknown as { tipsHeard?: Heard[] }).tipsHeard ?? []);

/** Down on the ground again. */
const landed = (page: Page) => expect.poll(async () => (await state(page)).air.s, { timeout: 5_000, intervals: [50] }).toBe(0);

test.describe('the parkour courses (OP-224)', () => {
  test('the dash: in the air only, once a jump, back on landing; and a fall into a pit is back at the way in', async ({ page, isMobile }) => {
    await openPark(page, { room: 'trail-1' });
    // In the first act at its way in: a run starts.
    await expect.poll(async () => (await state(page)).course?.run ?? null, { timeout: 10_000 }).not.toBeNull();
    const first = await state(page);
    expect(first.dash).toEqual({ holds: true, spent: false, dashes: 0 });
    if (isMobile) await expect(page.locator('[data-pad-dash]')).toBeVisible();
    await walkTo(page, 500, 600);
    // On the ground: no dash.
    await dash(page, isMobile);
    expect((await state(page)).dash.dashes).toBe(0);
    // Up in the air: a dash the way the owl faces (east, the way it walked), and one only.
    const from = (await state(page)).pos;
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await jumpAndDash(page, isMobile);
    const seen = async () => { const s = await state(page); return JSON.stringify({ pos: s.pos, air: s.air, dash: s.dash, walking: s.walking, errors }); };
    await expect.poll(async () => (await state(page)).dash.dashes, { timeout: 2_000, message: `no dash: ${await seen()}` }).toBe(1);
    // Spent until it lands. A slow phone runner can step past the landing before this read, and
    // landing gives the dash back, so the read only holds the owl to "spent" while it is still up
    // (the exact rule, once a jump, is pinned frame by frame in dash.test.ts).
    const mid = await state(page);
    expect(mid.dash.spent || mid.air.s === 0).toBe(true);
    await dash(page, isMobile);
    await expect.poll(async () => (await state(page)).walking, { timeout: 2_000 }).toBe(false);
    const to = (await state(page)).pos;
    expect(to.x - from.x).toBeGreaterThan(DASH - 4);
    expect(to.x - from.x).toBeLessThan(DASH + 4);
    expect(Math.abs(to.y - from.y)).toBeLessThan(2);
    expect((await state(page)).dash.dashes).toBe(1);
    // Landed: it is back.
    await landed(page);
    expect((await state(page)).dash.spent).toBe(false);
    // Another jump and dash from here comes down in the pit (700 to 900 across): a fall, back at the way in.
    await jumpAndDash(page, isMobile);
    await expect.poll(async () => (await state(page)).course?.falls, { timeout: 8_000 }).toBe(1);
    const back = await state(page);
    expect(back.dash.dashes).toBe(2);
    expect(Math.hypot(back.pos.x - 220, back.pos.y - 580)).toBeLessThan(2);
  });

  test("the hut at the canopy's end keeps its doorway shut until every bell is rung, and says how many are (OP-343)", async ({ page, isMobile }) => {
    // A run, started at the trail gate's way into the first act.
    await openPark(page, { room: 'canopy-1', spawn: 'from-gate', kit: '1' });
    await expect.poll(async () => (await state(page)).course?.run ?? null, { timeout: 10_000 }).not.toBeNull();
    // On the lookout's deck in the last act with no bell rung: the hut's doorway says what is missing, and the owl stays.
    await openPark(page, { room: 'canopy-3', spawn: 'on-deck', kit: '1' });
    await expect.poll(async () => (await state(page)).course?.run ?? null, { timeout: 10_000 }).not.toBeNull();
    await walkTo(page, 6200, 770);
    await expect(page.locator('[data-toasts]')).toContainText('Ring every bell to open this door (0 of 5 rung)');
    // Up pressed standing in it is no way through either (a phone held upright is asked to turn first, so the key is a computer's).
    if (!isMobile) await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(1200);
    expect((await state(page)).room).toBe('canopy-3');
    // With no run there is nothing to lose: the doorway takes the owl, as it always has.
    await page.evaluate(() => localStorage.removeItem('owl-park:courses'));
    await openPark(page, { room: 'canopy-3', spawn: 'on-deck', kit: '1' });
    await page.evaluate(() => window.owlPark.walkTo(6200, 770));
    await expect.poll(async () => (await state(page)).room, { timeout: 15_000 }).toBe('canopy-hut');
  });

  test('a course says what it asks and how it is played, where the owl is, and shows the run its clock (OP-344)', async ({ page, isMobile }) => {
    await openPark(page, { room: 'canopy-1', spawn: 'from-gate', kit: '1' });
    // At the way in from the trail gate: what the course asks, and the moves by what this device plays with.
    const touch = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
    // A phone plays with the pad, so it reads the pad's words and no key's (OP-498).
    expect(touch).toBe(isMobile);
    await expect.poll(async () => (await state(page)).tipShown, { timeout: 10_000 }).toContain('Ring all 5 bells, then reach the finish.');
    expect((await state(page)).tipShown).toContain(touch ? 'Tap Jump to jump' : 'Space to jump');
    if (touch) expect((await state(page)).tipShown).not.toMatch(/\b(Space|Shift|press)\b/i);
    // The strip shows the run's clock, and the gold time it can still beat.
    await expect(page.locator('[data-objective-clock]')).toContainText(/^0:0\d · Gold under 1:45$/);
    // At the bank where the walk first ends, past the fern hollow (OP-361): what a fall does. One tip at a time.
    await walkTo(page, 1000, 770);
    await walkTo(page, 1960, 770);
    await expect.poll(async () => (await state(page)).tipShown, { timeout: 10_000 }).toBe(COURSE_WORDS.tips.pit['canopy']);
    // The ink course's own first things: its stones.
    await openPark(page, { room: 'brush-1', spawn: 'from-gate', kit: '1' });
    await expect.poll(async () => (await state(page)).tipShown, { timeout: 10_000 }).toContain('Find all 4 seals, then reach the finish.');
    await walkTo(page, 540, 770);
    await expect.poll(async () => (await state(page)).tipShown, { timeout: 10_000 }).toBe('Land on an ink stone and it paints a bridge. Cross before it fades.');
    // The circuit's first drop to the street: its tip names the footbridge over it, not the signs either side (OP-525).
    await openPark(page, { room: 'circuit-1', spawn: 'from-gate', kit: '1' });
    await walkTo(page, 900, 770);
    await walkTo(page, 1760, 770);
    await expect.poll(async () => (await state(page)).tipShown, { timeout: 10_000 }).toBe(COURSE_WORDS.tips.pit['circuit']);
    // A room that is no course has no tip.
    await openPark(page);
    expect((await state(page)).tipShown).toBeNull();
  });

  test('the chips at the screen\'s edge say where a course\'s doorways lead (OP-346)', async ({ page }) => {
    // At the way in: the way on is off screen to the east, and its chip says so; the side room's chip is an arrow alone.
    await openPark(page, { room: 'canopy-1', spawn: 'from-gate', kit: '1' });
    await expect(page.locator('[data-hint="to-trunk"]')).toHaveText('Next part');
    await expect(page.locator('[data-hint="to-trunk"]')).toHaveAttribute('aria-label', 'Next part, off screen: walk there');
    await expect(page.locator('[data-hint="roots"]')).toHaveText('');
    // In the last room the finish is named.
    await openPark(page, { room: 'canopy-3', spawn: 'from-below', kit: '1' });
    await expect(page.locator('[data-hint="hut"]')).toHaveText('Finish');
    // Come in at the far end of the first room, the way out to the hall is off screen to the west: named by where it leads.
    await openPark(page, { room: 'canopy-1', spawn: 'from-trunk', kit: '1', keeper: '1', newmap: '1' });
    await expect(page.locator('[data-hint="to-commons"]')).toHaveText('To the Great Hollow');
  });

  test('the Next part chip walks the owl to the first hazard’s edge, never into it, and says a jump crosses, in every course at every width (OP-422)', async ({ page, isMobile }) => {
    // Each course's first room: its way on, and where its first pit starts.
    const courses = [
      { room: 'canopy-1', on: 'to-trunk', pit: 2000 },
      { room: 'brush-1', on: 'to-rain', pit: 580 },
      { room: 'circuit-1', on: 'to-cut', pit: 1800 },
    ];
    // A computer at the QA walk's two widths; a phone held on its side, as a course asks (held upright, its card covers the chip).
    const sizes = isMobile ? [{ width: 915, height: 412 }] : [{ width: 1440, height: 900 }, { width: 1024, height: 768 }];
    // Each visit opens a whole park, so the time grows with the visits: three on a phone, six on a computer
    // (a computer's six ran past a flat 135 s on a slow runner).
    test.setTimeout(45_000 * sizes.length * courses.length);
    for (const size of sizes) {
      await page.setViewportSize(size);
      for (const c of courses) {
        await openPark(page, { room: c.room, spawn: 'from-gate', kit: '1' });
        const touch = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
        expect(touch).toBe(isMobile);
        await expect(page.locator('[data-turn-phone]')).toBeHidden();
        const chip = page.locator(`[data-hint="${c.on}"]`);
        await expect(chip).toHaveText('Next part');
        await hearTips(page);
        await chip.click();
        await expect.poll(async () => (await state(page)).walking, { timeout: 15_000, intervals: [50] }).toBe(false);
        // Stood at the edge, on the floor, not put back: the walk never reached the hazard.
        const s = await state(page);
        expect(s.pos.x, `${c.room} at ${size.width}`).toBeLessThan(c.pit);
        expect(s.pos.x, `${c.room} at ${size.width}`).toBeGreaterThan(c.pit - 60);
        expect(s.air.z).toBe(0);
        expect(s.course?.falls ?? 0).toBe(0);
        // Said once the owl stood at the edge, not as it set off. Read from what the page heard, since the
        // tip shows for 3.5 s and a slow runner's round trips can take longer than that to come round to it.
        await expect
          .poll(() => tipsHeard(page), { timeout: 10_000, intervals: [100] })
          .toContainEqual({ text: touch ? 'Jump here to cross: tap Jump.' : 'Jump here to cross: press Space.', walking: false });
        // Pressed again from the edge: it stays at the edge and says so again, rather than walking in.
        await chip.click();
        await page.waitForTimeout(600);
        const again = await state(page);
        expect(again.pos.x).toBeLessThan(c.pit);
        expect(again.course?.falls ?? 0).toBe(0);
      }
      await page.screenshot({ path: `e2e-screenshots/${test.info().project.name}-walk-there-edge-${size.width}.png` });
    }
  });

  test('the objective strip counts the bells and the lost feathers; the dash is a course’s alone', async ({ page, isMobile }) => {
    await openPark(page, { room: 'trail-1' });
    const strip = page.locator('[data-objective]');
    await expect(strip).toContainText('Bells rung 0/3');
    await expect(strip).toContainText('Lost feathers 0/5');
    await expect(strip.locator('.pip')).toHaveCount(3);
    await expect.poll(async () => (await state(page)).course !== null, { timeout: 10_000 }).toBe(true);
    // The lost feather by the pit's near lip: found, for good.
    await walkTo(page, 640, 720);
    await expect(strip).toContainText('Lost feathers 1/5');
    await expect.poll(async () => (await state(page)).course?.feathers, { timeout: 5_000 }).toEqual(['f1']);
    // Out of the course (the hub): no strip, no dash, and on a phone no Dash on the pad.
    await openPark(page);
    await expect(page.locator('[data-objective]')).toHaveCount(0);
    expect((await state(page)).dash).toEqual({ holds: false, spent: false, dashes: 0 });
    if (isMobile) await expect(page.locator('[data-pad-dash]')).toBeHidden();
    await page.keyboard.press('Shift');
    expect((await state(page)).dash.dashes).toBe(0);
  });
});

test.describe('a course while the park cannot connect (OP-405)', () => {
  test('the walk east into the ink course’s pond is a fall, back at the door, with the room server out of reach', async ({ page }) => {
    test.skip(test.info().project.name !== 'edge', 'a room server whose socket closes as it opens');
    // Every room's socket closes as it opens: the room never answers the fall, so the page puts the owl back itself.
    await page.routeWebSocket(/\/ws\//, (ws) => ws.close());
    await page.goto(`/?${new URLSearchParams({ transport: 'edge', room: 'brush-1', spawn: 'from-gate', kit: '1' })}`);
    await page.waitForFunction(() => window.owlPark?.state()?.connected === true, null, { timeout: 20_000 });
    await expect(page.locator('[data-dot][data-status]')).toHaveAttribute('data-status', 'offline', { timeout: 20_000 });
    const door = (await state(page)).pos;
    // East along the bank with the walking key alone, past the first stone and into the water.
    await page.keyboard.down('ArrowRight');
    await expect.poll(async () => (await state(page)).pos.x, { timeout: 10_000 }).toBeGreaterThan(700);
    await expect(page.locator('[data-toasts]')).toContainText('Back to your last checkpoint', { timeout: 5_000 });
    await page.keyboard.up('ArrowRight');
    await expect.poll(async () => Math.abs((await state(page)).pos.x - door.x), { timeout: 5_000 }).toBeLessThan(2);
  });
});

/**
 * On a narrow upright window the Next part chip lay over a course tip's words (OP-521): in the
 * Updraft Canopy over the end of the bramble tip, and in Blackout Circuit over the end of the moves
 * under the goal. A chip now keeps off the tip showing, so every tip reads in full with its chips.
 */
test.describe('a course tip reads in full beside the chips at the screen\'s edge (OP-521)', () => {
  /** Whether any chip at the screen's edge lies over the tip showing now (CSS px). */
  async function chipOverTip(page: Page): Promise<string> {
    const s = await state(page);
    if (!s.tipBox) return 'no tip';
    const a = await toScreen(page, s.tipBox.left, s.tipBox.top);
    const b = await toScreen(page, s.tipBox.right, s.tipBox.bottom);
    const chips = await page.locator('#hud [data-hint]').evaluateAll((els) =>
      els
        .filter((e) => (e as HTMLElement).offsetParent !== null)
        .map((e) => {
          const r = e.getBoundingClientRect();
          return { id: (e as HTMLElement).dataset['hint'] ?? '', left: r.left, top: r.top, right: r.right, bottom: r.bottom };
        }),
    );
    const over = chips.filter((c) => c.left < b.x && c.right > a.x && c.top < b.y && c.bottom > a.y);
    return over.length ? `chip ${over.map((c) => c.id).join(', ')} over the tip` : 'clear';
  }

  for (const size of [
    { width: 500, height: 860 },
    { width: 390, height: 844 },
    { width: 360, height: 740 },
  ]) {
    test(`at ${size.width} wide, in all three courses`, async ({ page }) => {
      test.slow(); // three courses and a walk
      await page.setViewportSize(size);
      await openPark(page, { room: 'canopy-1', spawn: 'from-gate', kit: '1' });
      await expect.poll(async () => (await state(page)).tipShown, { timeout: 10_000 }).toContain('then reach the finish.');
      await expect(page.locator('[data-hint="to-trunk"]')).toBeVisible();
      await expect.poll(() => chipOverTip(page), { timeout: 5_000 }).toBe('clear');
      await walkTo(page, 1000, 770);
      await walkTo(page, 1960, 770);
      await expect.poll(async () => (await state(page)).tipShown, { timeout: 10_000 }).toBe(COURSE_WORDS.tips.pit['canopy']);
      await expect.poll(() => chipOverTip(page), { timeout: 5_000 }).toBe('clear');

      await openPark(page, { room: 'circuit-1', spawn: 'from-gate', kit: '1' });
      await expect.poll(async () => (await state(page)).tipShown, { timeout: 10_000 }).toContain('then reach the finish.');
      await expect.poll(() => chipOverTip(page), { timeout: 5_000 }).toBe('clear');

      // Brushstroke Bridges too (the QA walk's note on OP-521, Dec 24).
      await openPark(page, { room: 'brush-1', spawn: 'from-gate', kit: '1' });
      await expect.poll(async () => (await state(page)).tipShown, { timeout: 10_000 }).toContain('then reach the finish.');
      await expect.poll(() => chipOverTip(page), { timeout: 5_000 }).toBe('clear');
    });
  }
});

/**
 * A click on a walk-there chip left the focus on it, and Space, the jump, pressed it again and walked
 * the owl off to that doorway (OP-526). The chips are in the play bar's keys now (keyboard.ts,
 * PARK_KEYS_ATTR): Space is the jump there, as on Menu, Emotes and Say (OP-293).
 */
test("after a click on Next part, Space jumps and walks the owl nowhere (OP-526)", async ({ page, isMobile }) => {
  test.skip(isMobile, 'a keyboard on a computer');
  await openPark(page, { room: 'canopy-1', spawn: 'from-gate', kit: '1' });
  const chip = page.locator('[data-hint="to-trunk"]');
  await expect(chip).toBeVisible();
  await chip.click();
  await expect.poll(async () => (await state(page)).walking, { timeout: 5_000 }).toBe(true);
  // Stop the walk by hand, the focus still on the chip: a step on the way it was going. (A step back took a
  // runner that came round quickly through the doorway behind the owl, back to the Commons, 40 px away.)
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(600);
  await page.keyboard.up('ArrowRight');
  await expect.poll(async () => (await state(page)).walking, { timeout: 5_000 }).toBe(false);
  expect((await state(page)).room, 'still in the course').toBe('canopy-1');
  const before = (await state(page)).pos;
  // Held until the page has seen the owl in the air: a tap of Space is a hop short enough for a busy
  // runner to look before and after it and never see it airborne.
  await page.keyboard.down('Space');
  await expect.poll(async () => (await state(page)).air.s, { timeout: 2_000, intervals: [20] }).not.toBe(0);
  await page.keyboard.up('Space');
  await expect.poll(async () => (await state(page)).air.s, { timeout: 5_000 }).toBe(0);
  const after = await state(page);
  expect(after.walking, 'no walk started').toBe(false);
  expect(Math.abs(after.pos.x - before.x), 'the owl stayed where it jumped').toBeLessThan(60);
});
