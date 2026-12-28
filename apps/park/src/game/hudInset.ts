/**
 * The HUD's solid controls sit over the room's edges: on a computer the Menu, Emotes and Say along the
 * bottom and the owl count at the top right; on a touch screen the Menu and Say at the top right
 * (OP-278). The camera may scroll past the room's top and bottom by as much, so a doorway, landing,
 * hatch or leaf pile at an edge can always be brought out from under them: in a room seen from the
 * side (OP-278) and in one seen from above, whose floor runs to the bottom of the screen (OP-292).
 */
import { WALK_SPEED } from '@owl-park/shared';

/** How far the HUD's controls reach in from the top and the bottom of the screen, in CSS px. */
export interface CoveredEdges {
  top: number;
  bottom: number;
}

export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The camera's bounds for a room `size` wide and tall. `cssToWorld` is room units per CSS pixel
 * (the device's pixel ratio over the camera's zoom).
 *
 * `frontUp` (OP-496) is for a screen narrower than it is tall, where Menu, Emotes and Say make a row
 * right across the foot of the screen: the view's height in room px. Where the room's whole depth is on
 * screen at once (a plaza seen from above), the view is held with the room's front edge on the row's
 * top, wherever the owl is, rather than leaving the bottom of the room under the row until the owl
 * walks down to it: the sealed hollow's doorway, the owl at it and its prompt, and the neon street's
 * leaf piles all lie along the front. What that hides is the top of the back wall (as deep as the row
 * is tall), which nothing an owl uses is on. A room deeper than the view scrolls as before.
 *
 * TODO-DOCS (OP-496): docs/ARCHITECTURE.md's camera notes say that in a window narrower than it is tall,
 * a room seen from above whose depth is all on screen rests with its front edge on the HUD's bottom row,
 * the row measured again whenever it changes size (an action button wrapping it onto two lines).
 */
export function cameraBounds(
  size: { w: number; h: number },
  covered: CoveredEdges,
  cssToWorld: number,
  frontUp?: { viewH: number },
  keep?: KeepClear,
): Bounds {
  if (!(cssToWorld > 0)) return { x: 0, y: 0, w: size.w, h: size.h };
  const top = Math.max(0, covered.top) * cssToWorld;
  const bottom = Math.max(0, covered.bottom) * cssToWorld;
  const viewH = frontUp?.viewH ?? 0;
  // Bounds exactly the view's height hold the camera still up and down, the room's front on the row.
  if (bottom > 0 && viewH > 0 && viewH >= size.h - 0.5) return { x: 0, y: size.h + bottom - viewH, w: size.w, h: viewH };
  let foot = size.h + bottom;
  if (keep && keep.viewH > 0) {
    // As high as brings `keep.y` out under the strip, and no higher than keeps the ground line, and a
    // little under it, above the bottom row; never lower than the view rests already.
    const want = keep.y - keep.under * cssToWorld - KEEP_GAP;
    const floor = keep.ground + GROUND_CLEAR + bottom - keep.viewH;
    foot = Math.max(-top + keep.viewH, Math.min(foot, Math.max(want, floor) + keep.viewH));
  }
  return { x: 0, y: -top, w: size.w, h: foot + top };
}

/**
 * What a course on a screen narrower than it is tall keeps out from under its objective strip (OP-529):
 * the strip under the bar runs nearly the screen's width there, and a room seen from the side rested
 * with its foot on the bottom row, so its top lay under the strip, and with it Brushstroke Bridges'
 * first seal over the deck. `y`: the highest room y the room's seals, bells, breakers and lost feathers
 * reach; `under`: the strip's foot (CSS px from the screen's top); `ground`: the room's ground line;
 * `viewH`: the view's height (room px).
 */
export interface KeepClear {
  y: number;
  under: number;
  ground: number;
  viewH: number;
}

/** How far under the strip's foot a course's top piece stays, and how far under the ground line stays above the bottom row (room px). */
export const KEEP_GAP = 8;
export const GROUND_CLEAR = 60;

/** Whether the HUD's bottom row runs right across a screen this size (CSS or game px): it is narrower than it is tall (OP-496). */
export function rowAcross(screen: { w: number; h: number }): boolean {
  return screen.w < screen.h;
}

/**
 * The lowest the top of a label `tall` room px high may lie so that it ends above `floor` (room px),
 * or where it is (`y`) when that is higher already, or when there is no floor (OP-496): the prompt at
 * an owl's feet on the floor's front edge stays above the HUD's row rather than under it.
 */
export function keptAbove(y: number, tall: number, floor: number | null): number {
  if (floor === null || !Number.isFinite(floor) || !(tall >= 0)) return y;
  return Math.min(y, floor - tall);
}

/**
 * Measure `rects` (the HUD controls' boxes on a screen `height` CSS px tall): each box in the top half
 * covers the top down to its bottom edge, each in the bottom half the bottom up to its top edge. Boxes
 * not drawn (no size) count for nothing, and neither edge takes more than a quarter of the screen.
 */
export function coveredBy(rects: ReadonlyArray<{ top: number; bottom: number; width: number; height: number }>, height: number): CoveredEdges {
  let top = 0;
  let bottom = 0;
  for (const r of rects) {
    if (r.width <= 0 || r.height <= 0) continue;
    if (r.top + r.height / 2 < height / 2) top = Math.max(top, r.bottom);
    else bottom = Math.max(bottom, height - r.top);
  }
  const cap = height / 4;
  return { top: Math.min(Math.max(0, top), cap), bottom: Math.min(Math.max(0, bottom), cap) };
}

/**
 * How far above the owl the camera centres, in room units, in a room seen from above that is taller
 * than a screen (a plaza, Nov 8): the owl stands lower on the screen, so what is painted along the
 * back of the room (a realm's guardian, its idol, its doorways) stays in view while the owl stands on
 * the painted floor below it. One screen tall, or seen from the side, the camera centres on the owl.
 *
 * So it does in a room with ways `allRound` its rim (the Great Hollow's oval, OP-396), which has no
 * back to keep in view: its owls come in at the back, by the knothole, and three of the four places a
 * newcomer is led to (the arcade's hatch and two courses) are on its front rim, so a camera resting
 * above the owl shows less of the way there. Before OP-396 the hall had the lead on a plain address
 * and lost it after its opening look or a ride on its rising air; centred is what every owl through
 * the turnstiles had, and it is now what every owl has.
 *
 * TODO-DOCS (OP-396): docs/ARCHITECTURE.md's camera notes say where the camera rests: above the owl
 * in a plaza, on it in the Great Hollow, and back at rest after anything that had it (RoomScene's followOwl).
 */
export function followLead(roomH: number, sideView: boolean, viewH: number, screenH: number, allRound = false): number {
  if (sideView || allRound || roomH <= screenH || !(viewH > 0)) return 0;
  return Math.round(viewH * FOLLOW_LEAD);
}

/** The share of the view the camera centres above the owl in a tall room seen from above. */
export const FOLLOW_LEAD = 0.2;

/** The share of the way to the owl the camera goes each frame in a room seen from above (the engine's follow). */
export const FOLLOW_EASE = 0.12;

/**
 * That share for an owl going at `pace` (room px a second). The follow goes a share of the way each
 * frame, so an owl on the move stays ahead of the middle of the view by its frame's walk times
 * (1 - share) / share: at a walk's share an owl carried at twice a walk's pace (a glide lane, OP-287)
 * would be twice as far ahead, and on a slow phone near the edge of the view. This is the share that
 * keeps it as far ahead as a walking owl is.
 */
export function followEaseAt(pace: number): number {
  return 1 / (1 + ((1 - FOLLOW_EASE) / FOLLOW_EASE) * (WALK_SPEED / pace));
}

/** How far above the HUD's bottom row the owl's feet stay, and how far under the HUD the wall's top stays (room px). */
export const WALL_LOOK_CLEAR = 40;
export const WALL_LOOK_GAP = 8;

/**
 * Where the view's top rests (room y) so that a room's back wall reads clear of what the HUD stands over the
 * top of the screen, or null to follow the owl as ever (OP-535). In the arcade the score wall and the
 * cabinets' names hang up the back wall (`wallTop`, room y), and on a narrow, upright screen the view stayed
 * on the room's top edge, the owl count and the keepers' note over them (`topCover`, room px). The view
 * rests with the wall's top just under them while that leaves the owl's feet above the bottom row
 * (`bottomCover`); where it would not, the view follows the owl again.
 */
export function wallLookTop(owlY: number, viewH: number, wallTop: number, topCover: number, bottomCover: number): number | null {
  if (!(viewH > 0)) return null;
  const want = wallTop - Math.max(0, topCover) - WALL_LOOK_GAP;
  const lowest = owlY + WALL_LOOK_CLEAR + Math.max(0, bottomCover) - viewH;
  return lowest <= want ? want : null;
}

/**
 * The arcade's camera while it rests for its back wall (OP-535): its bounds, and where the view's top rests
 * (room y; null to follow the owl as the room's camera does). `fit` is the room's bounds as the camera was
 * fitted (cameraBounds). On an upright screen with the arcade's whole depth on it those bounds are exactly
 * the view's height and hold the camera still, its front edge on the bottom row (OP-496), so the rest alone
 * never moved the view: the score wall and the cabinets' names stayed under the HUD. The bounds reach up to
 * the wall look's top now, and with them held still the view rests there, or where the bounds held it.
 */
export function wallLookView(fit: Bounds, viewH: number, owlY: number, wallTop: number, topCover: number, bottomCover: number): { bounds: Bounds; top: number | null } {
  if (!(viewH > 0)) return { bounds: fit, top: null };
  const top = wallLookTop(owlY, viewH, wallTop, topCover, bottomCover);
  const want = wallTop - Math.max(0, topCover) - WALL_LOOK_GAP;
  const y = Math.min(fit.y, want);
  const held = fit.h <= viewH + 0.5;
  return { bounds: { x: fit.x, y, w: fit.w, h: fit.y + fit.h - y }, top: top ?? (held ? fit.y : null) };
}
