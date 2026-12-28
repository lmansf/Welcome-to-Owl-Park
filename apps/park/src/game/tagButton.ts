/** Where feather tag's Start or Join button stands (OP-466, tagLayer.ts). */
import { clearTop, type Box } from '../ui/topStack';

/** The gap kept between what stands at the top of the screen and the button under it (CSS px). */
export const TAG_BUTTON_GAP = 8;

/**
 * Where the button's top stands (CSS px in the HUD), or null for its own place in the CSS. `btn` is the
 * button at its own place (`top`, its left and size); `above` is what stands at the top of the screen
 * that it must not lie over: an activity card in the top-right corner (the stage quiz's), and the
 * keepers' ribbon (OP-501: on a phone the ribbon reaches across the top, and the button lay over its ×,
 * so a kid could not close the note). The button goes just under whichever of them it would cover.
 */
export function tagButtonTop(btn: { left: number; top: number; width: number; height: number }, above: readonly Box[]): number | null {
  const shown = above.filter((b) => b.bottom > b.top && b.right > b.left);
  const top = clearTop({ left: btn.left, wide: btn.width, tall: btn.height }, btn.top, shown, TAG_BUTTON_GAP);
  return top === btn.top ? null : Math.round(top);
}

/** How far round the visitor's own owl the button counts as over it (CSS px). */
export const OWL_PAD = 6;

/**
 * Whether the button lies over the visitor's own owl on the screen (OP-532): at the Great Hollow's back
 * wall on a narrow, upright screen the camera holds still with the guardian in the picture and leaves the
 * owl in the top-right corner, right under the button. There it fades and lets taps through to the room.
 */
export function overOwl(btn: Box, owl: Box | null, pad = OWL_PAD): boolean {
  if (!owl || !(btn.right > btn.left && btn.bottom > btn.top)) return false;
  return btn.left < owl.right + pad && btn.right > owl.left - pad && btn.top < owl.bottom + pad && btn.bottom > owl.top - pad;
}
