import { describe, expect, it } from 'vitest';
import { OWL_BODY, SEE_THROUGH, goesSeeThrough, hiddenBehind } from './seeThrough';

/** An idol on the Great Hollow's rim: 300 wide and 520 tall, its foot at y 1600. */
const idol = { x: 4480, y: 1080, w: 300, h: 520 };
const FOOT = 1600;

describe('hiddenBehind: tall art hides the owl that stands behind it (OP-346)', () => {
  it('hides an owl standing north of its foot, inside its picture', () => {
    expect(hiddenBehind({ x: 4640, y: 1480 }, 0, idol, FOOT)).toBe(true);
    expect(hiddenBehind({ x: 4500, y: 1300 }, 0, idol, FOOT)).toBe(true);
  });

  it('does not hide an owl in front of it: that owl is drawn over the art', () => {
    expect(hiddenBehind({ x: 4640, y: 1600 }, 0, idol, FOOT)).toBe(false);
    expect(hiddenBehind({ x: 4640, y: 1660 }, 0, idol, FOOT)).toBe(false);
  });

  it('does not hide an owl beside it, or so far behind that it stands clear over the art', () => {
    expect(hiddenBehind({ x: 4400, y: 1480 }, 0, idol, FOOT)).toBe(false);
    expect(hiddenBehind({ x: 4900, y: 1480 }, 0, idol, FOOT)).toBe(false);
    expect(hiddenBehind({ x: 4640, y: 1060 }, 0, idol, FOOT)).toBe(false);
  });

  it('counts an owl half hidden, and not one that only brushes the art', () => {
    // Half its body across the art's left edge.
    expect(hiddenBehind({ x: idol.x, y: 1480 }, 0, idol, FOOT)).toBe(true);
    expect(hiddenBehind({ x: idol.x - OWL_BODY.w / 2 + 6, y: 1480 }, 0, idol, FOOT)).toBe(false);
  });

  it('follows an owl up into the air: flown up over the top of the art, it shows', () => {
    const feet = { x: 4640, y: 1480 };
    expect(hiddenBehind(feet, 200, idol, FOOT)).toBe(true);
    expect(hiddenBehind(feet, 500, idol, FOOT)).toBe(false);
  });

  it('leaves alone what an owl can be seen over: only art taller than an owl counts', () => {
    expect(SEE_THROUGH.tall).toBeGreaterThan(OWL_BODY.h);
    expect(SEE_THROUGH.alpha).toBeLessThan(0.5);
  });
});

describe('goesSeeThrough: which standing art can fade at all (OP-497)', () => {
  const solid = new Set(['root-ink-log']);

  it('counts tall art, as before', () => {
    expect(goesSeeThrough(SEE_THROUGH.tall, 'robot-owl', solid)).toBe(true);
    expect(goesSeeThrough(520, 'robot-owl', new Set())).toBe(true);
  });

  it("counts a solid perch's art however short it is: an owl walks up against its back edge", () => {
    expect(goesSeeThrough(120, 'root-ink-log', solid)).toBe(true);
  });

  it('leaves short art that is not a solid perch alone', () => {
    expect(goesSeeThrough(120, 'lantern-post-1', solid)).toBe(false);
  });

  it('never fades a piece drawn whole, however tall (OP-530): the roots over the trunk\'s closed arch', () => {
    const whole = new Set(['to-party-grown']);
    expect(goesSeeThrough(480, 'to-party-grown', solid, whole)).toBe(false);
    expect(goesSeeThrough(480, 'to-party-grown', solid)).toBe(true);
    expect(goesSeeThrough(480, 'robot-owl', solid, whole)).toBe(true);
  });
});

describe('an owl stopped at the back edge of a Great Hollow log is hidden by it (OP-497)', () => {
  // The log's art: 400 x 120 standing at its foot, the back edge of its strip; drawn over the middle 80% of its frame.
  const FOOT_Y = 1000;
  const log = { x: 2000 - 160, y: FOOT_Y - 120, w: 320, h: 120 };

  it('hides the owl that walked down onto it from above, so the log must fade', () => {
    expect(hiddenBehind({ x: 2000, y: FOOT_Y - 2 }, 0, log, FOOT_Y)).toBe(true);
  });

  it('does not hide the owl stood on its top, or out in front of it', () => {
    expect(hiddenBehind({ x: 2000, y: FOOT_Y + 20 }, 112 + 20, log, FOOT_Y)).toBe(false);
    expect(hiddenBehind({ x: 2000, y: FOOT_Y + 60 }, 0, log, FOOT_Y)).toBe(false);
  });
});
