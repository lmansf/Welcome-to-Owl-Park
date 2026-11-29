import type { DoorDef, RoomDef } from '@owl-park/shared';

/**
 * How far in from the room's own end a sign at a doorway on that end keeps (room px). The nests'
 * street's "To the park" stood at the room's very edge, over its doorway, so the screen's edge cut its
 * arrow off and the owl stepping into the doorway stood over its words (OP-461, the Nov 25 cleanup walk).
 */
export const EDGE_SIGN_IN = 96;

/**
 * Where a sign by a doorway at one end of a room stands (street.ts, edgeSign): its end nearest the
 * doorway at `x`, and which end that is (`west`: the sign runs east from x). Kept EDGE_SIGN_IN in from
 * the room's end, so its words and arrow are whole on screen with the camera at that end.
 */
export function edgeSignAt(room: Pick<RoomDef, 'size'>, d: Pick<DoorDef, 'rect' | 'marker'>): { x: number; y: number; west: boolean } {
  const m = d.marker ?? { x: d.rect.x + d.rect.w / 2, y: d.rect.y };
  const west = m.x < room.size.w / 2;
  const x = west ? Math.max(EDGE_SIGN_IN, d.rect.x + 16) : Math.min(room.size.w - EDGE_SIGN_IN, d.rect.x + d.rect.w - 16);
  return { x, y: m.y - 12, west };
}

/** How far in from the screen's edge a sign held there keeps (room px). */
export const EDGE_SIGN_MARGIN = 12;

/**
 * Where a sign by a doorway at a room's end stands across, given the camera's view now (room px), and
 * whether it shows (OP-505). At its own place while it is whole on screen there. Once the camera has
 * moved so far that the screen's edge would cut its words (the Treetop Commons on a phone: "he nests" at
 * the left edge as an owl came in from the nests), it is held whole just inside that edge, its arrow
 * still pointing the way, and once even its own place has gone off screen it goes too. So its words are
 * whole or not shown, never cut. `left` is the sign's left at its own place.
 */
export function edgeSignSpot(left: number, width: number, view: { x: number; w: number }, margin = EDGE_SIGN_MARGIN): { left: number; shown: boolean } {
  if (!(view.w > 0)) return { left, shown: true };
  if (left + width <= view.x || left >= view.x + view.w) return { left, shown: false };
  return { left: Math.min(Math.max(left, view.x + margin), view.x + view.w - margin - width), shown: true };
}
