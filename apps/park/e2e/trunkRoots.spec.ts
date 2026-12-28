import { expect, test } from './fixtures';
import { rootsFloorY } from '../../../packages/shared/rooms/hollowHall';
import { openPark, state, walkAndStop } from './helpers';

/**
 * The hollow's painting still shows the trunk's old door to the Party Grove as an open, lit archway at
 * the front, between the arcade's hatch and Blackout Circuit's door, and an owl walked right into it and
 * nothing happened (OP-530). Roots stand over it now, as over the hollow's other ways that lead nowhere
 * yet, and the floor stops in front of them.
 */
for (const size of [
  { width: 1440, height: 900 },
  { width: 500, height: 860 },
  { width: 390, height: 844 },
]) {
  test(`at ${size.width} wide an owl heading into the old trunk door stops at the roots, with no way out offered (OP-530)`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await openPark(page, { room: 'm3-hall', newmap: '1', spawn: 'default' });
    const s = await state(page);
    expect(s.doors.some((d) => d.id === 'to-party')).toBe(false);
    // Where the arch stands: on the rim between the arcade's hatch and Blackout Circuit's door.
    const hatch = s.doors.find((d) => d.id === 'down')!;
    const circuit = s.doors.find((d) => d.id === 'course-market')!;
    const x = Math.round(hatch.x + (circuit.x - hatch.x) * 0.5);
    // First out onto the floor above it, then straight down at it.
    await walkAndStop(page, x, hatch.y - 400);
    const stopped = await walkAndStop(page, x, hatch.y + 200);
    expect(stopped.y, 'the floor stops short of the arch').toBeLessThan(hatch.y - 100);
    expect(Math.abs(stopped.x - x)).toBeLessThan(80);
  });
}

/**
 * In the Great Hollow the roots over the trunk's closed arch hid it from a distance, but an owl holding down
 * from the floor just above walked in behind them: they went see-through, and the lit, open arch showed
 * again with no sign (OP-530, the QA walk, Dec 28). The floor stops at their top now, and they stay whole.
 */
for (const size of [
  { width: 1440, height: 900 },
  { width: 500, height: 860 },
]) {
  test(`at ${size.width} wide, holding down over the trunk's roots stops the owl on top of them, and they stay whole (OP-530)`, async ({
    page,
  }) => {
    test.slow(); // comes in by the trunk, then walks along over the roots and holds down at three places
    await page.setViewportSize(size);
    await openPark(page, { room: 'm3-hall', newmap: '1', spawn: 'from-party' });
    // An owl coming in by the trunk stands on the floor above the roots, not in the arch behind them.
    const start = (await state(page)).pos;
    expect(start.y, 'the arrival spot is above the roots').toBeLessThan(rootsFloorY(start.x)!);
    for (const x of [3200, 3260, 3360]) {
      await walkAndStop(page, x, rootsFloorY(x)! - 60);
      // Held down for two seconds, looked at in the page every 50 ms: how far down the owl got, and whether the roots faded.
      const seen = page.evaluate(
        () =>
          new Promise<{ maxY: number; x: number; faded: boolean }>((done) => {
            let out = { maxY: 0, x: 0, faded: false };
            const look = setInterval(() => {
              const s = window.owlPark.state();
              if (!s) return;
              if (s.pos.y > out.maxY) out = { ...out, maxY: s.pos.y, x: s.pos.x };
              if (s.seeThrough.includes('to-party-grown')) out.faded = true;
            }, 50);
            setTimeout(() => {
              clearInterval(look);
              done(out);
            }, 2000);
          }),
      );
      await page.keyboard.down('ArrowDown');
      const held = await seen;
      await page.keyboard.up('ArrowDown');
      expect(held.maxY, `at ${x}: the owl stops on top of the roots`).toBeLessThanOrEqual(rootsFloorY(held.x)! + 4);
      expect(held.faded, `at ${x}: the roots stay whole`).toBe(false);
    }
  });
}
