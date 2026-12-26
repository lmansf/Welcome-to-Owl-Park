/**
 * Where the camera looks across while a game of pinecone bowling is on (OP-531): on a narrow, upright
 * screen it stayed on the owl at the head of the lane, the lane ran off the screen's edge, and the pins
 * were never seen to fall. Rules only, nothing of the browser or the game engine in it.
 */
import { BOWL_PIN_R, BOWL_PINS } from '@owl-park/shared';

/** How much floor shows past the owl and past the pins (room px), and the owl's half width. */
export const BOWL_VIEW_PAD = 60;
export const OWL_HALF = 32;

export type BowlCamPhase = 'idle' | 'aiming' | 'rolling' | 'settling';

/** The far side of the pins' triangle (room px). */
export const PINS_RIGHT = Math.max(...BOWL_PINS.map((p) => p.x)) + BOWL_PIN_R;

/**
 * The x the camera centres on (room px), or null to follow the owl as ever. Where the owl and the pins fit
 * in the view at once, half way between them for the whole game. Where they do not: the owl at the view's
 * left while it aims, with as much of the lane as fits; the pinecone followed as it rolls; the pins in view
 * while they fall; and back to the owl for the next roll.
 */
export function bowlLookX(phase: BowlCamPhase, owlX: number, ballX: number | null, viewW: number): number | null {
  if (phase === 'idle' || !(viewW > 0)) return null;
  const left = owlX - OWL_HALF - BOWL_VIEW_PAD;
  const right = PINS_RIGHT + BOWL_VIEW_PAD;
  if (right - left <= viewW) return (left + right) / 2;
  const atOwl = left + viewW / 2;
  const atPins = right - viewW / 2;
  if (phase === 'aiming') return atOwl;
  if (phase === 'rolling') return ballX === null ? atOwl : Math.min(atPins, Math.max(atOwl, ballX));
  return atPins;
}
