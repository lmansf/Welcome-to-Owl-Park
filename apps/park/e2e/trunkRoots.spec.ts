import { expect, test } from './fixtures';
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
