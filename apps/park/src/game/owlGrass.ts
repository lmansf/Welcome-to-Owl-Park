/**
 * The grass an owl stands in, in the painted lobby (Owl.ts): a few soft blades in front of its feet and the
 * tip of its tail, in the painting's own greens, so it is in the grass and not laid on a picture of it.
 * Each blade comes up out of nothing at its foot, so there is no edge where they meet the painted ground.
 * There are none on the path, and none once it is off the ground. No Phaser here, so it can be tested.
 */

/** A blade: where it comes up and how high it stands (owl canvas px from the owl's feet point, y down), how wide, how far its tip leans, how light it is (0..1). */
export interface Blade {
  x: number;
  y: number;
  h: number;
  w: number;
  lean: number;
  light: number;
}

/** The picture of it: its reach (owl canvas px), where the owl's feet point is on it, how much bigger it is drawn, and where it parts. */
export const GRASS = { w: 200, h: 76, x: 112, y: 48, scale: 2, part: -18 } as const;

/** Where its feet are painted (from, to), which the blades leave to be seen. */
const TOES = [-58, 22] as const;
const COUNT = 46;

/** The blades, the same for every owl, the ones further back first. */
export const BLADES: readonly Blade[] = Array.from({ length: COUNT }, (_, i) => {
  const r = (k: number) => {
    const v = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  const x = -98 + (170 * (i + r(1))) / COUNT;
  const front = x > TOES[0] && x < TOES[1];
  const edge = Math.min(1, Math.min(x + 104, 78 - x) / 26);
  return { x, y: 5 + 15 * r(2) * edge, h: (front ? 13 + 11 * r(3) : 19 + 19 * r(3)) * (0.55 + 0.45 * edge), w: 3 + 2.4 * r(4), lean: (r(5) - 0.5) * 17 + x * 0.05, light: r(6) };
}).sort((a, b) => a.y - b.y);

const mix = (a: readonly number[], b: readonly number[], k: number) => a.map((c, i) => Math.round(c + (b[i]! - c) * k));
const css = (c: readonly number[], a: number) => `rgba(${c.join(', ')}, ${a})`;
const DEEP = [34, 86, 94];
const MID = [62, 124, 126];
const TIP = [112, 172, 164];

/** Draws one side of it (0 its left, 1 its right of where it parts). */
export function drawGrass(g: CanvasRenderingContext2D, side: 0 | 1): void {
  g.save();
  g.scale(GRASS.scale, GRASS.scale);
  g.translate(GRASS.x, GRASS.y);
  for (const b of BLADES) {
    if ((b.x < GRASS.part ? 0 : 1) !== side) continue;
    const tip = { x: b.x + b.lean, y: b.y - b.h };
    const f = g.createLinearGradient(0, b.y, 0, tip.y);
    f.addColorStop(0, css(DEEP, 0));
    f.addColorStop(0.34, css(mix(DEEP, MID, 0.4 + 0.5 * b.light), 0.86));
    f.addColorStop(1, css(mix(MID, TIP, 0.25 + 0.75 * b.light), 0.92));
    g.fillStyle = f;
    g.beginPath();
    g.moveTo(b.x - b.w / 2, b.y);
    g.quadraticCurveTo(b.x - b.w * 0.45 + b.lean * 0.15, b.y - b.h * 0.6, tip.x, tip.y);
    g.quadraticCurveTo(b.x + b.w * 0.55 + b.lean * 0.15, b.y - b.h * 0.5, b.x + b.w / 2, b.y);
    g.fill();
  }
  g.restore();
}

/** How much of it there is on ground that throws a light of this tint (lobbyLight.ts): all on the teal grass, none on the gold path, and none where no light is given. */
export function grassOn(tint: number): number {
  const over = ((tint & 255) - ((tint >> 16) & 255)) / 255;
  return Math.max(0, Math.min(1, (over - 0.03) / 0.09));
}

/**
 * One frame of it: how far each side is turned (radians, the canvas's right up), and how much shows. It sways a
 * little, parts as the owl steps (`stepping`, 0..1), and is gone from under it as it goes `high` (room px).
 */
export function grassAt(now: number, x: number, stepping: number, high: number, calm: boolean): { left: number; right: number; shown: number } {
  const sway = calm ? 0 : 0.035 * Math.sin(now / 820 + x / 170) + 0.012 * Math.sin(now / 310 + x / 60);
  const parts = 0.16 * stepping * (calm ? 1 : 0.75 + 0.25 * Math.sin(now / 90));
  return { left: sway - parts, right: sway + parts, shown: Math.max(0, 1 - high / 22) };
}
