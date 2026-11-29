import { describe, expect, it } from 'vitest';
import { isStreetRoom, parkwardDoor } from '@owl-park/shared';
import { roomFor } from '../rooms';
import { EDGE_SIGN_IN, EDGE_SIGN_MARGIN, edgeSignAt, edgeSignSpot } from './edgeSign';

describe('a sign by a doorway at the end of a room (OP-461)', () => {
  it("keeps the nests' street's To the park in from the room's east end, beside its doorway", () => {
    const homes = roomFor('homes')!;
    const door = homes.doors.find((d) => d.id === parkwardDoor('homes'))!;
    const at = edgeSignAt(homes, door);
    expect(at.west).toBe(false);
    // Its arrow end, the sign's east end, stands clear of the room's edge: the camera stops there.
    expect(at.x).toBeLessThanOrEqual(homes.size.w - EDGE_SIGN_IN);
    // And still by its doorway.
    expect(door.rect.x - at.x).toBeLessThan(EDGE_SIGN_IN);
  });

  it("keeps the Treetop Commons' To the nests in from the room's west end", () => {
    const lobby = roomFor('lobby')!;
    const door = lobby.doors.find((d) => isStreetRoom(d.to?.room))!;
    const at = edgeSignAt(lobby, door);
    expect(at.west).toBe(true);
    expect(at.x).toBeGreaterThanOrEqual(EDGE_SIGN_IN);
    expect(at.x - (door.rect.x + door.rect.w)).toBeLessThan(EDGE_SIGN_IN);
  });

  it('leaves a sign by a doorway away from the ends where it was', () => {
    const at = edgeSignAt({ size: { w: 3200, h: 900 } }, { rect: { x: 1000, y: 700, w: 100, h: 40 } });
    expect(at).toEqual({ x: 1016, y: 688, west: true });
    expect(edgeSignAt({ size: { w: 3200, h: 900 } }, { rect: { x: 2000, y: 700, w: 100, h: 40 } })).toEqual({ x: 2084, y: 688, west: false });
  });
});

describe('a sign at the end of a room is whole on screen or not shown, never cut (OP-505)', () => {
  const M = EDGE_SIGN_MARGIN;
  // The Treetop Commons' "← To the nests": 96 px in from the room's west end, 220 px wide.
  const W = 220;
  it('stands at its own place while it is whole on screen there', () => {
    expect(edgeSignSpot(96, W, { x: 0, w: 700 })).toEqual({ left: 96, shown: true });
    expect(edgeSignSpot(96, W, { x: 96 - M, w: 700 })).toEqual({ left: 96, shown: true });
  });
  it("is held whole inside the screen's left edge as the camera moves east past it", () => {
    // Before, at this view its first 34 px were off screen ("he nests").
    expect(edgeSignSpot(96, W, { x: 130, w: 700 })).toEqual({ left: 130 + M, shown: true });
    // Still held whole with all but a pixel of its own place gone.
    expect(edgeSignSpot(96, W, { x: 96 + W - 1, w: 700 })).toEqual({ left: 96 + W - 1 + M, shown: true });
  });
  it('goes once its own place has gone off screen', () => {
    expect(edgeSignSpot(96, W, { x: 96 + W, w: 700 }).shown).toBe(false);
    expect(edgeSignSpot(96, W, { x: 2000, w: 700 }).shown).toBe(false);
  });
  it('does the same at a room’s east end (the nests’ street’s “To the park →”)', () => {
    // Its own place: 3000 to 3220.
    expect(edgeSignSpot(3000, W, { x: 2600, w: 700 })).toEqual({ left: 3000, shown: true });
    expect(edgeSignSpot(3000, W, { x: 2400, w: 700 })).toEqual({ left: 2400 + 700 - M - W, shown: true });
    expect(edgeSignSpot(3000, W, { x: 2300, w: 700 }).shown).toBe(false);
  });
  it('is never cut by either edge while it shows', () => {
    for (const west of [true, false]) {
      for (let x = -200; x <= 3600; x += 7) {
        const view = { x, w: 640 };
        const at = edgeSignSpot(west ? 96 : 3000, W, view);
        if (!at.shown) continue;
        expect(at.left).toBeGreaterThanOrEqual(view.x);
        expect(at.left + W).toBeLessThanOrEqual(view.x + view.w);
      }
    }
  });
});
