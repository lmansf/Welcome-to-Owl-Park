/**
 * The new lobby's light and depth (lobbyView.ts), the sums of it: kept apart from Phaser so they are
 * tested on their own.
 *
 * The room's story is that the tree left a light on for you. As an owl lands in the ring its light
 * comes on: it starts in the tunnel, runs down the path and reaches the ring, where it lies on the
 * grass in the shape of that very owl. What stands in the light takes its colour: an owl is warmed
 * by the path and cooled by the grass, read off the painting under it.
 */

/** When the light comes on, counted from the owl's landing (ms), and how it runs (room px). */
export const LIGHT = {
  /** How long after landing it starts (the camera draws back from the owl as it runs: LOBBY_LANDING, townView.ts), and how long it takes from the tunnel to past the ring. */
  waitMs: 1200,
  runMs: 2600,
  /** Where its front starts, how far it runs, and how soft the front is. */
  from: 250,
  run: 2150,
  soft: 420,
  /** In calm motion the light only comes up, all of it at once, over this long. */
  calmMs: 900,
  /** The welcome (the light in the owl's own shape): when it shows, how long it comes up, when it settles and to how much. */
  welcomeAt: 1900,
  welcomeMs: 1100,
  settleAt: 7000,
  settleMs: 2500,
  settled: 0.8,
} as const;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

/** How lit the ground is (0 to 1) at height `y` of the room, `since` ms after the owl landed (negative: not yet). */
export function litAt(y: number, since: number, calm = false): number {
  const t = since - LIGHT.waitMs;
  if (t <= 0) return 0;
  if (calm) return smooth(t / LIGHT.calmMs);
  const front = LIGHT.from + (t / LIGHT.runMs) * LIGHT.run;
  return clamp01((front - y) / LIGHT.soft);
}

/** Whether the light is on all the way down to `bottom` (room px): the dark layer can go. */
export function allLit(bottom: number, since: number, calm = false): boolean {
  return litAt(bottom, since, calm) >= 1;
}

/** How strongly the welcome shows (0 to 1), `since` ms after the owl landed. */
export function welcomeAt(since: number): number {
  const up = smooth((since - LIGHT.waitMs - LIGHT.welcomeAt) / LIGHT.welcomeMs);
  const down = smooth((since - LIGHT.waitMs - LIGHT.settleAt) / LIGHT.settleMs);
  return up * (1 - (1 - LIGHT.settled) * down);
}

/**
 * Where the anchor of a picture that scrolls at `rate` goes (room px) so that its middle is at the
 * middle of the screen when the camera is at the middle of the room, and drifts from there by its
 * rate. `view` is the camera's size along this axis in its own pixels: Phaser zooms about the view's
 * middle, whatever the zoom (room.ts tilePlacement does the same for a screen's tile).
 */
export function layerCentre(rate: number, roomMiddle: number, view: number): number {
  return rate * roomMiddle + (1 - rate) * (view / 2);
}

/** How fast the forest behind the trunks goes by against the room's 1; and the ferns close to the eye, which keep to the screen's edges and only shift a little as it moves. */
export const FAR_RATE = 0.5;
export const NEAR_RATE = 0.12;

/** The size (room px) a far picture shaped `art` needs so its edge never comes into a `view` over a `room`. */
export function farSize(view: { w: number; h: number }, room: { w: number; h: number }, art: { w: number; h: number }): { w: number; h: number } {
  const need = { w: view.w + FAR_RATE * Math.max(0, room.w - view.w), h: view.h + FAR_RATE * Math.max(0, room.h - view.h) };
  const k = Math.max(need.w / art.w, need.h / art.h);
  return { w: art.w * k, h: art.h * k };
}

/** How much of a screen's width the ferns may cover at each side, at most: a phone held upright keeps its middle clear. */
const FERN_REACH = 0.3;

/**
 * The ferns close to the eye: the picture is drawn in two halves, each kept to its own side, so a wide
 * screen and a phone held upright both have leaves at their edges and never across their middle.
 * Returned for the left half (the right mirrors it), from the middle of the screen: where its outer
 * edge is, and its size (room px).
 */
export function fernHalf(view: { w: number; h: number }): { outer: number; w: number; h: number } {
  const h = view.h * 1.5;
  const w = h * (8 / 9);
  // The leaves reach about FERN_REACH of the half in from its outer edge; what shows of that is at most a tenth of the screen's width more than its edge.
  // On a screen taller than it is wide only the longest tips come in, so none hangs over the tree's eyes.
  const shows = view.h > view.w ? -view.w * 0.06 : Math.min(w * FERN_REACH * 0.4, view.w * 0.11);
  return { outer: -view.w / 2 - (w * FERN_REACH - shows), w, h };
}

/**
 * How far a corner's fern draws back out of the screen (room px), so that none of it lies over what is to be
 * kept `clear` (boxes in the view, from its top left). `side` -1 is the left and `end` -1 the top. Its
 * leaves start a little in from the middle of the side and reach to the corner; one that would have to go
 * further than it reaches is out of sight.
 */
export function fernBack(view: { w: number; h: number }, half: { outer: number; w: number; h: number }, side: 1 | -1, end: 1 | -1, clear: ReadonlyArray<{ x: number; y: number; w: number; h: number }>): number {
  // How far in from its side the leaves reach, and how far up or down from the corner they start.
  const reach = half.outer + view.w / 2 + half.w * FERN_REACH;
  const tall = view.h / 2 - half.h * FERN_STARTS;
  let back = 0;
  for (const r of clear) {
    const across = side < 0 ? r.x < reach && r.x + r.w > 0 : r.x + r.w > view.w - reach && r.x < view.w;
    if (!across || r.y > view.h || r.y + r.h < 0) continue;
    // From the corner's edge to the far side of the box: what of it the fern may still cover is past that.
    const free = end < 0 ? r.y : view.h - (r.y + r.h);
    if (free < tall) back = Math.max(back, tall - Math.max(0, free));
  }
  return back;
}

/** How far from the middle of the ferns' picture (a share of its height) their leaves start: it is clear between. */
const FERN_STARTS = 0.06;

/** A colour, 0 to 255 a channel. */
export type Rgb = readonly [number, number, number];

/** How much of the ground's hue an owl standing on it takes, and how dark the darkest ground makes it. */
const TAKES = 0.42;
const DARKEST = 0.74;

/**
 * The light an owl standing on ground of this colour is drawn in, as what its own colours are
 * multiplied by (0 to 1 a channel): the ground's hue, a good part of it, dimmer where the ground is dark.
 */
export function lightOn(ground: Rgb): Rgb {
  const top = Math.max(...ground, 1);
  const bright = clamp01((0.3 * ground[0] + 0.59 * ground[1] + 0.11 * ground[2]) / 140);
  const level = DARKEST + (1 - DARKEST) * bright;
  return ground.map((c) => (1 - TAKES + TAKES * (c / top)) * level) as unknown as Rgb;
}

/** A light as a tint, in steps too small to see, so an owl walking is not redrawn for every pixel it moves. */
export function lightTint(light: Rgb): number {
  const c = light.map((v) => Math.min(255, Math.round((v * 255) / 5) * 5));
  return (c[0]! << 16) | (c[1]! << 8) | c[2]!;
}

/** A light in steps of a sixteenth, for the Canvas renderer, which needs a baked copy of a layer for each. */
export function canvasLight(tint: number): number {
  const ch = (s: number) => Math.min(255, Math.round(((tint >> s) & 255) / 16) * 16);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Two tints multiplied: an owl's own colour in a light. */
export function timesTint(a: number, b: number): number {
  const ch = (s: number) => Math.round((((a >> s) & 255) * ((b >> s) & 255)) / 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** A small map of the ground's colours over a rectangle of the room, read between its cells. */
export class GroundColours {
  constructor(
    private readonly rect: { x: number; y: number; w: number; h: number },
    private readonly cols: number,
    private readonly rows: number,
    /** RGBA, a cell each, row by row. */
    private readonly data: ArrayLike<number>,
  ) {}

  has(x: number, y: number): boolean {
    return x >= this.rect.x && y >= this.rect.y && x < this.rect.x + this.rect.w && y < this.rect.y + this.rect.h;
  }

  at(x: number, y: number): Rgb {
    const u = Math.max(0, Math.min(this.cols - 1, ((x - this.rect.x) / this.rect.w) * this.cols - 0.5));
    const v = Math.max(0, Math.min(this.rows - 1, ((y - this.rect.y) / this.rect.h) * this.rows - 0.5));
    const c = Math.floor(u);
    const r = Math.floor(v);
    const c1 = Math.min(this.cols - 1, c + 1);
    const r1 = Math.min(this.rows - 1, r + 1);
    const cell = (cc: number, rr: number, k: number) => this.data[(rr * this.cols + cc) * 4 + k] ?? 0;
    const mix = (k: number) => {
      const top = cell(c, r, k) * (1 - (u - c)) + cell(c1, r, k) * (u - c);
      const low = cell(c, r1, k) * (1 - (u - c)) + cell(c1, r1, k) * (u - c);
      return top * (1 - (v - r)) + low * (v - r);
    };
    return [mix(0), mix(1), mix(2)];
  }
}
