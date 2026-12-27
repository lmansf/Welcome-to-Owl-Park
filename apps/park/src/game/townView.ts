/**
 * The town view (OP-336): how much of a room seen from above a screen shows. The owner's rule is that
 * those rooms "feel big, like a town center, rather than a room. somewhere that 80 people could
 * gather", and the Great Hollow is laid out to be read whole, its ways all round the rim. Before the
 * town view every screen showed one screen's depth of a room (ROOM_H), its owls as big as in a room
 * one screen deep: a computer saw an eighth of the Great Hollow's floor and a phone held upright 416
 * of its 6,400 px across.
 *
 * The town view draws back, by three rules:
 *
 * - a screen shows up to TOWN_VIEW.depth of a room's depth, the whole depth of most rooms;
 * - a phone held upright shows up to TOWN_VIEW.across of the room across, where the room is deep
 *   enough to fill the screen at that size;
 * - an owl is never drawn smaller than TOWN_VIEW.minCss (what a phone held sideways drew before it),
 *   and no screen ever shows less than it did without the town view.
 *
 * Coming through the turnstiles the Great Hollow opens on the whole oval for a moment and eases in on
 * the owl (the opening look). Rooms seen from the side keep their camera. Pure, so it is unit-tested;
 * the room scene sets its camera by it.
 *
 * On for every visitor since the owner's word of Nov 12 (OP-356; it was behind a `?town=1` flag until
 * then).
 *
 * TODO-DOCS (OP-336): docs/ARCHITECTURE.md's camera notes gain the town view's three rules and the
 * opening look.
 */
import { ROOM_H } from '@owl-park/shared';

export const TOWN_VIEW = {
  /** Up to this much of a room's depth on screen (room px). */
  depth: 1500,
  /** A screen narrower than it is tall shows up to this much across (room px): one screen's depth, turned. */
  across: 900,
  /** The fewest CSS px a room px is drawn at: an owl 100 room px wide is never under 42 CSS px. */
  minCss: 0.42,
} as const;

/** A room's own town view, where it has one: how deep and how far across a screen shows of it, and how high above the owl it rests (a share of the view, hudInset.ts). */
export interface TownRules {
  depth: number;
  across: number;
  lead: number;
}

/**
 * The new lobby's: far enough back, and resting high enough, that an owl landing in its ring has the whole
 * tree in front of it, the light in its gate, its windows and its eyes, on a computer and on a phone.
 */
export const LOBBY_VIEW: TownRules = { depth: 1800, across: 1190, lead: 0.38 };

/** On a phone held upright the lobby's view comes down by this much of the row of buttons along its foot: the ring clear of them, the tree's eyes still under the top of the screen. */
export const LOBBY_OVER_ROW = 0.6;

export interface Size {
  w: number;
  h: number;
}

/** The zoom of a room seen from the side, and of every room before the town view: the room covers the screen across, and a screen of it down. */
export function screenZoom(room: Size, screen: Size): number {
  return Math.max(screen.w / room.w, screen.h / Math.min(room.h, ROOM_H));
}

/** The smallest zoom at which the room still covers the screen: nothing past its edges shows. */
export function coverZoom(room: Size, screen: Size): number {
  return Math.max(screen.w / room.w, screen.h / room.h);
}

/** The zoom at which the whole room is on screen at once (the opening look). */
export function wholeZoom(room: Size, screen: Size): number {
  return Math.min(screen.w / room.w, screen.h / room.h);
}

/**
 * The town view's zoom for a room seen from above. `screen` is the game's size in its own pixels and
 * `pixelRatio` how many of them make a CSS pixel (the page's config: 1 to 2).
 */
export function townZoom(room: Size, screen: Size, pixelRatio: number, rules: Pick<TownRules, 'depth' | 'across'> = TOWN_VIEW): number {
  const wide = Math.min(screen.h / Math.min(room.h, rules.depth), screen.w / rules.across);
  const drawn = Math.max(coverZoom(room, screen), TOWN_VIEW.minCss * pixelRatio, wide);
  return Math.min(screenZoom(room, screen), drawn);
}

/** A camera's look at a room: its zoom and the point of the room at the middle of the screen. */
export interface Look {
  zoom: number;
  x: number;
  y: number;
}

/**
 * The opening look's timing (ms), counted from when the room has faded in: how long the whole room
 * holds, how long it eases in, the least the whole room shows whatever the player does, and how long a
 * player's first move takes to bring the camera in.
 *
 * Long enough to read the oval. The first timings (0.9 s held, counted from the start of the room's
 * fade, and a quarter second on a move) left about half a second of it: on the owner's look it was
 * over before he could see what was on the map (OP-336).
 */
export const OPENING = { holdMs: 2400, easeMs: 1600, minMs: 1200, cutMs: 600 } as const;

/** The new lobby's opening look: held while the light runs down the path and the tree wakes. */
export const LOBBY_OPENING: OpeningTimes = { holdMs: 5800, easeMs: 1900, minMs: 1500, cutMs: 800 };

/** Before that: close on the owl as it comes down (how many times its own view, and how far over it, room px), then back from it (ms since the room came in). */
export const LOBBY_LANDING = { closer: 2.1, over: 150, holdMs: 1500, backMs: 1900 } as const;

/** How close the camera still is to the landing owl, `ms` after the room came in: 1 on it, 0 drawn back. */
export function landingClose(ms: number): number {
  return 1 - ease((ms - LOBBY_LANDING.holdMs) / LOBBY_LANDING.backMs);
}

/** The tree caught: how much further back the camera draws (a share of its zoom), how far up it looks (a share of the view), and how long it takes each way (ms). */
export const LOBBY_CAUGHT = { back: 0.09, up: 0.06, inMs: 450, outMs: 900 } as const;

/** How far the camera is on the tree, `t` ms after it was caught, of `whole` ms: 0 to 1 and back. */
export function caughtLook(t: number, whole: number): number {
  return Math.min(ease(t / LOBBY_CAUGHT.inMs), ease((whole - t) / LOBBY_CAUGHT.outMs));
}

/** By the new lobby's ring the camera stands back as for the tree caught, so its whole face is in the picture: all the way within `full` (room px) of the ring's middle to either side, not at all from `none`. */
export const LOBBY_RING = { full: 420, none: 1050 } as const;

/** How far back the camera stands (0 to 1) for an owl `away` (room px) to one side of the ring's middle: by where it is, so it eases as the owl walks. */
export function ringLook(away: number): number {
  return ease((LOBBY_RING.none - Math.abs(away)) / (LOBBY_RING.none - LOBBY_RING.full));
}

export type OpeningTimes = { readonly [K in keyof typeof OPENING]: number };

/** Smooth at both ends. */
function ease(t: number): number {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
}

/**
 * How far drawn back the opening look is `ms` after the room came in (before that, while it fades in,
 * `ms` is under 0): 1 the whole room, 0 the owl's own view. It holds, then eases in. `cutAt` is when
 * the player first moved, if it has. The owl moves at once; the camera comes in over OPENING.cutMs
 * from wherever it was, but not before the whole room has shown for OPENING.minMs, and never slower
 * than it would have anyway.
 */
export function openingAt(ms: number, cutAt: number | null = null, times: OpeningTimes = OPENING): number {
  const plain = (t: number) => 1 - ease((t - times.holdMs) / times.easeMs);
  if (cutAt === null) return plain(ms);
  const from = Math.max(cutAt, times.minMs);
  if (ms <= from) return plain(ms);
  return Math.min(plain(ms), plain(from) * (1 - ease((ms - from) / times.cutMs)));
}

/** When the opening look is over, `ms` after the room came in. */
export function openingOver(ms: number, cutAt: number | null = null): boolean {
  return openingAt(ms, cutAt) <= 0;
}

/**
 * The look between the owl's own view (`near`) and the whole room (`far`), `k` of the way drawn back.
 * The zoom is mixed by ratio, so the room seems to come nearer at a steady pace, and the middle of
 * the screen moves with it.
 */
export function lookBetween(near: Look, far: Look, k: number): Look {
  const t = Math.min(1, Math.max(0, k));
  return {
    zoom: near.zoom * (far.zoom / near.zoom) ** t,
    x: near.x + (far.x - near.x) * t,
    y: near.y + (far.y - near.y) * t,
  };
}

/**
 * How far the camera is drawn back for an owl `z` up that a thermal is lifting, or has lifted, to `top`
 * (OP-340): not at all at the height the thermal took it at (`from`), all the way at the top, so it
 * draws back as the owl rises and comes in again as its glide brings it down.
 */
export function riseBack(z: number, top: number, from: number): number {
  if (!(top > from)) return 0;
  return ease((z - from) / (top - from));
}

/**
 * The look that shows a whole room with `head` room px of air over its back wall: an owl high over the
 * floor is drawn up the screen from its place on it, past the wall when it flies near the back.
 */
export function wholeLook(room: Size, screen: Size, head = 0): Look {
  return { zoom: Math.min(screen.w / room.w, screen.h / (room.h + head)), x: room.w / 2, y: (room.h - head) / 2 };
}

/** How much air over a room's back wall the camera shows an owl riding a thermal (room px). */
export const RISE_HEAD = 320;

/**
 * Where a camera following `at` rests: `at` at the middle of the screen, held inside `bounds` (the
 * room, and what the HUD covers past it). A view wider or taller than the bounds rests at their start,
 * as the camera does.
 */
export function restAt(at: { x: number; y: number }, view: Size, bounds: { x: number; y: number; w: number; h: number }): { x: number; y: number } {
  const hold = (v: number, lo: number, span: number, size: number) => Math.min(Math.max(v, lo + size / 2), Math.max(lo + size / 2, lo + span - size / 2));
  return { x: hold(at.x, bounds.x, bounds.w, view.w), y: hold(at.y, bounds.y, bounds.h, view.h) };
}
