import { describe, expect, it } from 'vitest';
import { ROOMS, groundOf } from '@owl-park/shared/rooms';
import { CHIP_GAP, chipBox, chipReach, type ScreenRect, SIDE_HINT_OVER, SIGN_HOLD, SIGN_REACH, doorHintTarget, farSignX, nearTargets, nearestOffSides, placeHints, signFocus, signWaits, signX, touchBottom, type ScreenBox, type ViewRect, CHIP_WORDS, sideChipWords } from './hints';

// A 1000 x 600 screen showing room pixels 1000-2000 by 0-600 (one CSS pixel per room pixel).
const view: ViewRect = { x: 1000, y: 0, w: 1000, h: 600 };
const screen: ScreenBox = { w: 1000, h: 600, top: 50, bottom: 50, side: 30 };

describe('placeHints', () => {
  it('shows nothing for a target on screen', () => {
    expect(placeHints([{ id: 'door', x: 1500, y: 300 }], view, screen)).toEqual([]);
  });

  it('puts a chip on the right edge, pointing right, for a target off to the right', () => {
    const [p] = placeHints([{ id: 'door', x: 3000, y: 300 }], view, screen);
    expect(p).toMatchObject({ id: 'door', x: 970, y: 300 });
    expect(p!.angle).toBeCloseTo(0);
  });

  it('puts a chip on the left edge, pointing left, for a target off to the left', () => {
    const [p] = placeHints([{ id: 'door', x: 200, y: 300 }], view, screen);
    expect(p!.x).toBe(30);
    expect(Math.abs(p!.angle)).toBeCloseTo(Math.PI);
  });

  it('follows the line toward the target, so a target low and to the right sits low on the right edge', () => {
    const [p] = placeHints([{ id: 'door', x: 2400, y: 580 }], view, screen);
    expect(p!.x).toBe(970);
    expect(p!.y).toBeGreaterThan(300);
    expect(p!.y).toBeLessThanOrEqual(550);
    expect(p!.angle).toBeGreaterThan(0);
  });

  it('meets the top edge for a target far above', () => {
    const tall: ViewRect = { x: 0, y: 900, w: 1000, h: 600 };
    const [p] = placeHints([{ id: 'spot', x: 500, y: 100 }], tall, screen);
    expect(p!.y).toBe(50);
    expect(p!.angle).toBeCloseTo(-Math.PI / 2);
  });

  it('keeps chips on the same edge apart, inside the edge', () => {
    const ps = placeHints(
      [
        { id: 'a', x: 3000, y: 300 },
        { id: 'b', x: 3000, y: 305 },
        { id: 'c', x: 3000, y: 310 },
      ],
      view,
      screen,
      52,
    );
    const ys = ps.map((p) => p.y).sort((a, b) => a - b);
    expect(ys[1]! - ys[0]!).toBeGreaterThanOrEqual(52);
    expect(ys[2]! - ys[1]!).toBeGreaterThanOrEqual(52);
    expect(Math.max(...ys)).toBeLessThanOrEqual(550);
  });
});

describe('chips keep off the stage quiz (OP-435)', () => {
  // A 1440 x 813 screen; the quiz card at the top right, as the HUD lays it on a computer (activities.ts: 380 wide, 62 down).
  const wide: ScreenBox = { w: 1440, h: 813, top: 64, bottom: 84, side: 30 };
  const seen: ViewRect = { x: 1000, y: 0, w: 1440, h: 813 };
  const card: ScreenRect = { left: 1048, top: 62, right: 1428, bottom: 330 };
  const meets = (a: ScreenRect, b: ScreenRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

  it('a doorway off to the right, level with answer B, no longer sits on the card (fails on main: it sat at y 200)', () => {
    const t = { id: 'to-canopy', x: 4000, y: 200 };
    const [was] = placeHints([t], seen, wide);
    expect(meets(chipBox(was!, wide.w), card)).toBe(true); // the fault as filed
    const [p] = placeHints([t], seen, wide, 52, [card]);
    expect(p!.x).toBe(was!.x);
    expect(meets(chipBox(p!, wide.w), card)).toBe(false);
    expect(chipBox(p!, wide.w).top).toBeGreaterThanOrEqual(card.bottom + CHIP_GAP);
    expect(p!.y).toBeLessThanOrEqual(wide.h - wide.bottom);
  });

  it('a chip on the bottom edge slides along it off the answer plates', () => {
    const plates: ScreenRect[] = [
      { left: 520, top: 700, right: 690, bottom: 780 },
      { left: 700, top: 700, right: 870, bottom: 780 },
      { left: 880, top: 700, right: 1050, bottom: 780 },
    ];
    const reach = chipReach('Down to Neon Roost, the arcade');
    const [p] = placeHints([{ id: 'down', x: 1780, y: 2000, reach }], seen, wide, 52, plates);
    expect(p!.y).toBe(wide.h - wide.bottom);
    for (const r of plates) expect(meets(chipBox({ ...p!, reach }, wide.w), { left: r.left - CHIP_GAP, top: r.top - CHIP_GAP, right: r.right + CHIP_GAP, bottom: r.bottom + CHIP_GAP })).toBe(false);
  });

  it('two worded chips on the bottom edge, as in the Great Hollow, no longer lie over one another (OP-467)', () => {
    const a = { id: 'to-brush', x: 1500, y: 2000, reach: chipReach('Up to Brushstroke Bridges') };
    const b = { id: 'to-arcade', x: 1700, y: 2000, reach: chipReach('Down to Neon Roost, the arcade') };
    // Laid as before, by the spacing alone (their words not given):
    const [was1, was2] = placeHints([a, b].map(({ reach: _r, ...t }) => t), seen, wide);
    expect(meets(chipBox({ ...was1!, reach: a.reach }, wide.w), chipBox({ ...was2!, reach: b.reach }, wide.w))).toBe(true); // the fault as filed
    const [p1, p2] = placeHints([a, b], seen, wide);
    expect(meets(chipBox({ ...p1!, reach: a.reach }, wide.w), chipBox({ ...p2!, reach: b.reach }, wide.w))).toBe(false);
    // Both still inside the edges kept for chips, so the HUD never has to move one down over its buttons.
    for (const p of [p1!, p2!]) {
      expect(p.y).toBeLessThanOrEqual(wide.h - wide.bottom);
      expect(p.y).toBeGreaterThanOrEqual(wide.top);
      expect(p.x).toBeGreaterThanOrEqual(wide.side);
      expect(p.x).toBeLessThanOrEqual(wide.w - wide.side);
    }
  });

  it("keeps a chip off the HUD's own buttons and the guardian when they are kept out (OP-467)", () => {
    const reach = chipReach('Down to Neon Roost, the arcade');
    const guardian: ScreenRect = { left: 640, top: 560, right: 980, bottom: 813 };
    const [p] = placeHints([{ id: 'down', x: 1780, y: 2000, reach }], seen, wide, 52, [guardian]);
    expect(meets(chipBox({ ...p!, reach }, wide.w), guardian)).toBe(false);
  });

  it("on a phone, where the card runs the screen's width, a chip on the top edge goes below it", () => {
    const phone: ScreenBox = { w: 390, h: 844, top: 64, bottom: 160, side: 30 };
    const v: ViewRect = { x: 1000, y: 1000, w: 390, h: 844 };
    const across: ScreenRect = { left: 12, top: 62, right: 378, bottom: 300 };
    const [p] = placeHints([{ id: 'up', x: 1200, y: 100 }], v, phone, 52, [across]);
    expect(meets(chipBox(p!, phone.w), across)).toBe(false);
  });

  it('on an upright phone, the arcade chip keeps off the owl when the owl is kept out (OP-527)', () => {
    const phone: ScreenBox = { w: 500, h: 860, top: 64, bottom: 160, side: 30 };
    const v: ViewRect = { x: 1000, y: 1000, w: 500, h: 860 };
    const reach = chipReach('Down to Neon Roost, the arcade');
    // The arcade's doorway off the top of the view, in line with the owl, which stands just under the top edge.
    const target = { id: 'down', x: 1250, y: 500, reach };
    const [natural] = placeHints([target], v, phone);
    const owl: ScreenRect = { left: natural!.x - 30, top: natural!.y - 20, right: natural!.x + 30, bottom: natural!.y + 60 };
    expect(meets(chipBox({ ...natural!, reach }, phone.w), owl)).toBe(true);
    const [p] = placeHints([target], v, phone, 52, [owl]);
    expect(meets(chipBox({ ...p!, reach }, phone.w), owl)).toBe(false);
  });

  it('with nothing to keep off, every chip is where it always was', () => {
    const ts = [
      { id: 'a', x: 4000, y: 200 },
      { id: 'b', x: 200, y: 700 },
      { id: 'c', x: 1500, y: 2000 },
    ];
    expect(placeHints(ts, seen, wide, 52, [])).toEqual(placeHints(ts, seen, wide));
  });
});

describe('hints seen from the side (an Updraft Canopy room, as an owl stands by the hatch up)', () => {
  const ROOM = ROOMS['canopy-2a']!;
  const GROUND = groundOf(ROOM);
  const HATCH = ROOM.doors.find((d) => d.id === 'hatch-up')!;
  const HATCH_TOP = HATCH.top!;
  // The hatch's ledge filling a phone held sideways: the room's width, about 540 room px high.
  const owlAt = GROUND - HATCH_TOP;
  const phone: ViewRect = { x: 0, y: owlAt - 400, w: 1600, h: 540 };
  const doorways = ROOM.doors.filter((d) => d.to);

  it('points at each doorway on its own ledge, not at the floor its rect lies on', () => {
    expect(doorHintTarget(HATCH, GROUND).y).toBe(GROUND - HATCH_TOP - SIDE_HINT_OVER);
    expect(doorHintTarget(HATCH, null).y).toBe(HATCH.rect.y + HATCH.rect.h / 2);
  });

  it('shows no chip for the hatch the owl stands under, and one for the way down on the floor below', () => {
    const near = nearTargets(doorways.map((d) => doorHintTarget(d, GROUND)), phone, 900);
    const places = placeHints(near, phone, { w: 844, h: 330, top: 64, bottom: touchBottom(190, 330), side: 30 });
    expect(places.map((p) => p.id)).toEqual(['down']);
    expect(places[0]!.angle).toBeGreaterThan(0); // pointing down
  });

  it('on the floor, points at its own doorway and the hatch up on its ledge', () => {
    const floor: ViewRect = { x: 0, y: GROUND - 400, w: 1600, h: 540 };
    const near = nearTargets(doorways.map((d) => doorHintTarget(d, GROUND)), floor, 900);
    expect(near.map((t) => t.id).sort()).toEqual(['down', 'hatch-up']);
  });

  it("keeps a phone's bottom inset to a quarter of a short screen, and the full inset on a tall one", () => {
    expect(touchBottom(190, 330)).toBe(83);
    expect(touchBottom(190, 900)).toBe(190);
  });
});

describe('hints seen from above (the Great Hollow, a huge oval of doorways)', () => {
  const HALL = ROOMS['m3-hall']!;
  const doorways = HALL.doors.filter((d) => d.to).map((d) => doorHintTarget(d, null));
  // A phone held upright at the glass realm's doorway, at the back of the oval: about 500 room px across.
  const glass = doorways.find((d) => d.id === 'to-glass')!;
  const phone: ViewRect = { x: glass.x - 250, y: glass.y - 330, w: 500, h: 700 };

  it('points at the nearest two doorways off each side, not at every doorway round the room', () => {
    expect(doorways.filter((t) => t.x > phone.x + phone.w).length).toBeGreaterThan(4);
    const near = nearestOffSides(doorways, phone);
    // East of it, the hatch down and the knothole up; west, the ink garden's doorway and the ink-wash
    // course's gate (the glass course's gate is shut, so it has no chip).
    expect(near.filter((t) => t.x > phone.x + phone.w).map((t) => t.id)).toEqual(['up', 'down']);
    expect(near.filter((t) => t.x < phone.x).map((t) => t.id)).toEqual(['to-ink', 'course-ink']);
  });

  it('always keeps a doorway it is told to keep, however far', () => {
    const near = nearestOffSides(doorways, phone, 2, new Set(['to-market']));
    expect(near.map((t) => t.id)).toContain('to-market');
  });
});

describe('one doorway sign at a time, seen from above (OP-309)', () => {
  // The owner on his phone in the Great Hollow, Nov 8: "We're back to clutter on screen from all the directions".
  const HALL = ROOMS['m3-hall']!;
  const doorways = HALL.doors.filter((d) => d.to).map((d) => doorHintTarget(d, null));

  it('shows none where the owl lands in the middle of the Great Hollow, clear of every doorway', () => {
    expect(signFocus(doorways, HALL.spawns['default']!, null)).toBeNull();
  });

  it('shows the doorway the owl stands by, and only that one', () => {
    expect(signFocus(doorways, HALL.spawns['from-grove']!, null)).toBe('to-grove');
    expect(signFocus(doorways, HALL.spawns['from-lobby']!, null)).toBe('up');
    expect(signFocus(doorways, HALL.spawns['from-under']!, null)).toBe('down');
    expect(signFocus(doorways, { x: HALL.size.w / 2, y: HALL.spawns['from-lobby']!.y + SIGN_REACH + 500 }, null)).toBeNull();
  });

  it('shows the doorway a tap walk is going to, however far, over the one the owl passes', () => {
    const market = doorways.find((d) => d.id === 'to-market')!;
    expect(signFocus(doorways, HALL.spawns['from-grove']!, { x: market.x - 60, y: market.y })).toBe('to-market');
    // A walk to open floor names no doorway: the nearest by the owl shows.
    expect(signFocus(doorways, HALL.spawns['from-grove']!, { x: HALL.size.w / 2, y: HALL.size.h / 2 })).toBe('to-grove');
  });

  it('keeps the sign showing between two near doorways until another is clearly nearer, so they never flicker', () => {
    // Two doorways 400 apart (the oval's ways stand far wider apart than this), the owl between them.
    const pair = [
      { id: 'west', x: 1000, y: 500 },
      { id: 'east', x: 1400, y: 500 },
    ];
    const mid = { x: 1200, y: 500 };
    const shown = signFocus(pair, mid, null);
    expect(['west', 'east']).toContain(shown);
    const other = shown === 'west' ? 'east' : 'west';
    const step = (shown === 'west' ? 1 : -1) * (SIGN_HOLD / 2 - 5);
    expect(signFocus(pair, { x: mid.x + step, y: mid.y }, null, shown)).toBe(shown);
    expect(signFocus(pair, { x: mid.x + 4 * step, y: mid.y }, null, shown)).toBe(other);
  });
});

describe('the doorway an owl came in by keeps its sign back (OP-337)', () => {
  // The first words an owl read in the Great Hollow were the way back out: "Up to the Treetop Commons".
  const HALL = ROOMS['m3-hall']!;
  const doorways = HALL.doors.filter((d) => d.to).map((d) => doorHintTarget(d, null));
  const up = doorways.find((d) => d.id === 'up')!;
  const landing = HALL.spawns['from-lobby']!;

  it('shows no sign to an owl standing where it arrived, where the way back would have shown', () => {
    expect(signFocus(doorways, landing, null)).toBe('up');
    expect(signFocus(doorways, landing, null, null, 'up')).toBeNull();
    // Nor does it hold on to a sign that was showing.
    expect(signFocus(doorways, landing, null, 'up', 'up')).toBeNull();
  });

  it('still shows it for a walk to that doorway, and shows any other doorway in reach as ever', () => {
    expect(signFocus(doorways, landing, { x: up.x, y: up.y + 40 }, null, 'up')).toBe('up');
    expect(signFocus(doorways, HALL.spawns['from-grove']!, null, null, 'up')).toBe('to-grove');
  });

  it('waits until the owl has been out of the sign’s reach once, and not after', () => {
    // 190 px from the knothole, where the turnstiles land an owl: still waiting.
    expect(Math.hypot(landing.x - up.x, landing.y - up.y)).toBeLessThan(SIGN_REACH);
    expect(signWaits(true, up, landing)).toBe(true);
    expect(signWaits(true, up, { x: up.x, y: up.y + SIGN_REACH })).toBe(true);
    // A step further: it has left, and from then the sign is the doorway's own again.
    expect(signWaits(true, up, { x: up.x, y: up.y + SIGN_REACH + 1 })).toBe(false);
    expect(signWaits(false, up, landing)).toBe(false);
    // A room with no doorway back (come by travel, or the page opened there) keeps nothing back.
    expect(signWaits(true, undefined, landing)).toBe(false);
  });
});

describe('a sign by a doorway at the screen’s edge slides in so all its words show', () => {
  const view = { x: 1000, w: 400 };
  it('stays over its own spot when it fits', () => {
    expect(signX(1200, 200, view, 10)).toBe(1200);
  });
  it('slides in from either edge, never past it', () => {
    expect(signX(1000, 200, view, 10)).toBe(1110);
    expect(signX(1400, 200, view, 10)).toBe(1290);
  });
  it('stands in the middle when it is wider than the screen', () => {
    expect(signX(900, 600, view, 10)).toBe(1200);
  });
});

describe('a sign named from afar goes out with its doorway (OP-370)', () => {
  const view = { x: 1000, w: 400 };
  it('stands at its spot, or slides in whole, while its spot is on screen', () => {
    expect(farSignX(1200, 200, view, 10)).toBe(1200);
    expect(farSignX(1010, 200, view, 10)).toBe(1110);
    expect(farSignX(1400, 200, view, 10)).toBe(1290);
  });
  it('is slid no further once its spot has left the screen, so it leaves with it', () => {
    // 50 px past the right edge: 50 px less of it on screen, not held whole at the edge.
    expect(farSignX(1450, 200, view, 10)).toBe(1340);
    // Far off: where its spot is, less the same slide.
    expect(farSignX(3000, 200, view, 10)).toBe(2890);
    expect(farSignX(-500, 200, view, 10)).toBe(-390);
  });
  it('never jumps as the camera passes its spot', () => {
    let last = farSignX(1500, 200, view, 10);
    for (let x = 1499; x >= 1300; x--) {
      const at = farSignX(x, 200, view, 10);
      expect(Math.abs(at - last)).toBeLessThanOrEqual(1);
      last = at;
    }
  });
});

describe('sideChipWords: what a chip says for a doorway seen from the side (OP-346)', () => {
  it('names the place the doorway leads to, where it has a name', () => {
    expect(sideChipWords({ way: 'down' }, 'the Great Hollow', { finish: false })).toBe('To the Great Hollow');
    expect(sideChipWords({}, 'the quiet landing', null)).toBe('To the quiet landing');
  });

  it('says which way along a course a doorway goes, and names the finish', () => {
    expect(sideChipWords({ way: 'up' }, null, { finish: false })).toBe(CHIP_WORDS.on);
    expect(sideChipWords({ way: 'down' }, null, { finish: false })).toBe(CHIP_WORDS.back);
    expect(sideChipWords({}, null, { finish: true })).toBe(CHIP_WORDS.finish);
    expect(sideChipWords({ way: 'up' }, null, { finish: true })).toBe(CHIP_WORDS.finish);
  });

  it('says nothing for a side room of a course, or for a doorway out of a course that leads nowhere named', () => {
    expect(sideChipWords({}, null, { finish: false })).toBeUndefined();
    expect(sideChipWords({ way: 'up' }, null, null)).toBeUndefined();
  });
});
