/**
 * The painted lobby's light on an owl (Owl.ts), so it stands in the painting and not on it: worked out
 * from its outline alone, once for each set of layers, and laid over it as a picture of its own.
 *
 * The light comes from the tree's gate, up the room, so an owl west of it is lit on its east side and
 * across its crown, one on the path on both. There are three pictures of each outline: lit from the
 * canvas's right, from its left (both with their far side and foot in cool shade that is laid on in strokes, the grass's
 * own light coming back up into it at the foot, and the painted outline taken up into the light or the shade), and the light an owl carries itself, on its face and
 * chest. A fourth is for an owl with the gate behind it, on the path and in the tunnel: its front a touch darker
 * and warmer, and a thin line of light along its crown, tufts and shoulders. A fifth is the pool's: up from below, along the undersides, near the water. No Phaser here, so it can be tested.
 */

/** Which light: from the canvas's left, its right, from behind the owl, the pool's from below, or the owl's own. */
export type LightSide = 'l' | 'r' | 'back' | 'pool' | 'own';
export const LIGHT_SIDES: readonly LightSide[] = ['l', 'r', 'back', 'pool', 'own'];

/** The size the pictures are worked out at (the owl's canvas), and their colours. */
export const LIT = {
  w: 200,
  h: 240,
  warm: [255, 221, 150],
  cool: [10, 34, 62],
  /** What the outline on the shaded side goes to: the grass's own hue, dimmed. */
  edge: [40, 92, 104],
  /** What the lit grass throws back up under it, and the pool. */
  bounce: [96, 190, 188],
  pool: [120, 236, 255],
  own: [255, 226, 150],
  /** Against the light: its front, and the line along its top. */
  front: [74, 34, 16],
  line: [255, 236, 178],
  /** How strong the grain is, dark and light. */
  grain: 0.06,
} as const;

/** Where the light comes from (room px): the gate's tunnel. */
export const GATE_LIGHT = { x: 2400, y: 480 } as const;

/** The pool (room px): its middle, how far off its shore is, and how far its light goes. */
export const POOL_LIGHT = { x: 1040, y: 1530, shore: 300, reach: 620 } as const;

/** Brushwork: short soft strokes across the feathers, -1..1, the same for every owl. */
export function grainAt(x: number, y: number): number {
  const cell = (i: number, j: number) => {
    const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return (v - Math.floor(v)) * 2 - 1;
  };
  const u = (x + y * 0.35) / 11;
  const w = (y - x * 0.22) / 3.2;
  const [i, j] = [Math.floor(u), Math.floor(w)];
  const [a, b] = [u - i, w - j].map((t) => t * t * (3 - 2 * t)) as [number, number];
  return (cell(i, j) * (1 - a) + cell(i + 1, j) * a) * (1 - b) + (cell(i, j + 1) * (1 - a) + cell(i + 1, j + 1) * a) * b;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** A box blur both ways, twice, near enough round. */
function blur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  let a = src;
  for (let pass = 0; pass < 2; pass++) {
    const b = new Float32Array(a.length);
    for (let y = 0; y < h; y++) {
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += x >= 0 ? (a[y * w + x] ?? 0) : 0;
      for (let x = 0; x < w; x++) {
        b[y * w + x] = sum / (2 * r + 1);
        sum += (x + r + 1 < w ? a[y * w + x + r + 1]! : 0) - (x - r >= 0 ? a[y * w + x - r]! : 0);
      }
    }
    const c = new Float32Array(a.length);
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let y = 0; y <= r; y++) sum += b[y * w + x]!;
      for (let y = 0; y < h; y++) {
        c[y * w + x] = sum / (2 * r + 1);
        sum += (y + r + 1 < h ? b[(y + r + 1) * w + x]! : 0) - (y - r >= 0 ? b[(y - r) * w + x]! : 0);
      }
    }
    a = c;
  }
  return a;
}

/** The picture (RGBA, `w` by `h`) laid over an owl whose outline is `alpha` (0..255 a pixel), for one light. */
export function litPicture(alpha: ArrayLike<number>, side: LightSide, w: number = LIT.w, h: number = LIT.h): Uint8ClampedArray {
  const a = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = (alpha[i] ?? 0) / 255;
  const out = new Uint8ClampedArray(w * h * 4);
  if (side === 'own') return ownLight(a, out, w, h);
  if (side === 'back') return backLight(a, out, w, h);
  if (side === 'pool') return poolLight(a, out, w, h);
  const thin = blur(a, w, h, 2);
  const wide = blur(a, w, h, 7);
  const round = blur(a, w, h, 20);
  const lx = side === 'r' ? 0.9 : -0.9;
  const ly = -0.44;
  const toward = (m: Float32Array, i: number, x: number, y: number) => {
    // How much the outline here faces the light (-1..1): it slopes away from the owl's middle.
    const gx = (m[i - (x > 0 ? 1 : 0)]! - m[i + (x < w - 1 ? 1 : 0)]!) as number;
    const gy = (m[i - (y > 0 ? w : 0)]! - m[i + (y < h - 1 ? w : 0)]!) as number;
    const g = Math.hypot(gx, gy);
    return g < 1e-4 ? 0 : (gx * lx + gy * ly) / g;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const on = a[i]!;
      if (on < 0.02) continue;
      const line = clamp01((1 - thin[i]!) * 2.3);
      const rim = clamp01((1 - wide[i]!) * 2.1 - 0.12);
      const form = clamp01((1 - round[i]!) * 1.5);
      const facesLine = toward(thin, i, x, y);
      const faces = toward(wide, i, x, y);
      const turned = toward(round, i, x, y);
      const low = clamp01((y / h - 0.54) / 0.46);
      // The rim: narrow and bright.
      // Laid on in strokes: how far it reaches in goes by the brush.
      const brush = grainAt(side === 'r' ? x : w - 1 - x, y);
      const lit = clamp01(Math.max(0, faces - 0.1 + 0.16 * brush) * 1.5) * clamp01(rim * 1.25) * (1 - 0.7 * low);
      const soft = Math.max(0, turned) * form * (0.4 + 0.12 * brush) * (1 - 0.6 * low);
      const warm = clamp01(lit * 0.92 + soft);
      const away = clamp01((-turned * 1.15 + 0.1 + 0.2 * brush) * 1.25);
      const cool = clamp01(away * clamp01(form * 1.2) * 0.78 + low * low * (3 - 2 * low) * 0.4);
      // The grass is lit too, and some of that comes back up into the shade along its foot.
      const back = rim * clamp01(0.35 - faces) * clamp01((y / h - 0.5) / 0.3) * 0.68;
      const edge = line * clamp01(0.5 - facesLine) * 0.74;
      // Laid one over another: the shade, then the outline's own hue, then the light.
      let ca: number = cool;
      let cr: number = LIT.cool[0];
      let cg: number = LIT.cool[1];
      let cb: number = LIT.cool[2];
      const over = (c: readonly number[], k: number) => {
        const na = k + ca * (1 - k);
        if (na <= 0) return;
        cr = (c[0]! * k + cr * ca * (1 - k)) / na;
        cg = (c[1]! * k + cg * ca * (1 - k)) / na;
        cb = (c[2]! * k + cb * ca * (1 - k)) / na;
        ca = na;
      };
      // The other light's picture is this one's mirror image, its grain too.
      const grain = brush * LIT.grain;
      over(LIT.cool, Math.max(0, grain));
      over(LIT.line, Math.max(0, -grain) * 0.8);
      over(LIT.edge, edge);
      over(LIT.bounce, back);
      over(LIT.warm, warm);
      out[i * 4] = cr;
      out[i * 4 + 1] = cg;
      out[i * 4 + 2] = cb;
      out[i * 4 + 3] = 255 * ca * on;
    }
  }
  return out;
}

/** The gate behind it: its front goes darker and warmer, more toward its foot, and a thin line of light runs along whatever faces up. */
function backLight(a: Float32Array, out: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const thin = blur(a, w, h, 2);
  const wide = blur(a, w, h, 5);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const on = a[i]!;
      if (on < 0.02) continue;
      const gx = wide[i - (x > 0 ? 1 : 0)]! - wide[i + (x < w - 1 ? 1 : 0)]!;
      const gy = wide[i - (y > 0 ? w : 0)]! - wide[i + (y < h - 1 ? w : 0)]!;
      const g = Math.hypot(gx, gy);
      const up = g < 1e-4 ? 0 : -gy / g;
      const line = clamp01((1 - thin[i]!) * 2.6 - 0.1) * clamp01((up + 0.25) * 1.3) * clamp01((0.72 - y / h) / 0.14);
      const spill = clamp01((1 - wide[i]!) * 1.7 - 0.1) * clamp01(up * 1.2) * 0.35 * clamp01((0.72 - y / h) / 0.2);
      const front = 0.3 + 0.24 * clamp01((y / h - 0.35) / 0.5);
      const lit = clamp01(line + spill);
      const alpha = lit + front * (1 - lit);
      for (let k = 0; k < 3; k++) out[i * 4 + k] = (LIT.line[k]! * lit + LIT.front[k]! * front * (1 - lit)) / alpha;
      out[i * 4 + 3] = 255 * alpha * on;
    }
  }
  return out;
}

/** The pool's light: up from below, a line of it along whatever faces down or out, and a little on its front. */
function poolLight(a: Float32Array, out: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const wide = blur(a, w, h, 6);
  const round = blur(a, w, h, 18);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const on = a[i]!;
      if (on < 0.02) continue;
      const slope = (m: Float32Array) => {
        const gx = m[i - (x > 0 ? 1 : 0)]! - m[i + (x < w - 1 ? 1 : 0)]!;
        const gy = m[i - (y > 0 ? w : 0)]! - m[i + (y < h - 1 ? w : 0)]!;
        const g = Math.hypot(gx, gy);
        return g < 1e-4 ? 0 : (Math.abs(gx) * 0.62 + gy * 0.78) / g;
      };
      const brush = grainAt(x, y);
      // It comes off the water: more toward the foot.
      const low = 0.3 + 0.7 * clamp01((y / h - 0.3) / 0.45);
      const line = clamp01((1 - wide[i]!) * 2 - 0.1) * clamp01(slope(wide) * 1.3 + 0.12 * brush) * low;
      const soft = clamp01((1 - round[i]!) * 1.4) * clamp01(slope(round)) * 0.34 * low;
      out.set([...LIT.pool, 255 * on * clamp01(line * 0.56 + soft)], i * 4);
    }
  }
  return out;
}

/** The light an owl carries itself: soft on its face and chest, gone toward its foot. */
function ownLight(a: Float32Array, out: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const d = Math.hypot((x / w - 0.42) / 0.5, (y / h - 0.46) / 0.52);
      const k = clamp01(1 - d);
      out.set([...LIT.own, 255 * a[i]! * k * k * (3 - 2 * k)], i * 4);
    }
  }
  return out;
}

/** How much of the light on an owl at `x` comes from the room's east side (0..1): all of it far west of the gate, half on the path. */
export function fromEast(x: number): number {
  const t = clamp01((GATE_LIGHT.x + 520 - x) / 1040);
  return t * t * (3 - 2 * t);
}

/** How strongly the light from one side is laid, where `share` (0..1) of it comes from there: whole from half way out, and softer on the path, where it comes from straight up the room. */
export function sideOf(share: number): number {
  return clamp01(share * 1.6 - 0.2);
}

/** How strong the gate's light is on an owl at a place (0..1): all of it by the path, less with every step away, never gone. */
export function gateReach(x: number, y: number): number {
  const d = Math.hypot((x - GATE_LIGHT.x) * 0.8, y - GATE_LIGHT.y);
  return 0.5 + 0.5 * clamp01(1 - (d - 700) / 1900);
}

/** How much an owl at a place has the gate's light right behind it (0..1): in the tunnel and up the path, none in the ring or out to the sides. */
export function againstGate(x: number, y: number): number {
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const across = 1 - smooth(clamp01((Math.abs(x - GATE_LIGHT.x) - 260) / 380));
  return across * (1 - smooth(clamp01((y - 1000) / 620)));
}

/** How much of the pool's light an owl at a place stands in (0..1): all of it on the shore, none a few steps off. */
export function byPool(x: number, y: number): number {
  const d = Math.hypot((x - POOL_LIGHT.x) / 1.5, y - POOL_LIGHT.y);
  const t = clamp01((POOL_LIGHT.reach - d) / (POOL_LIGHT.reach - POOL_LIGHT.shore));
  return t * t * (3 - 2 * t);
}

/** Which way an owl's long shadow falls (radians, the room's): straight away from the gate, along the ground. */
export function shadowAngle(x: number, y: number): number {
  return Math.atan2(Math.max(200, y - GATE_LIGHT.y), x - GATE_LIGHT.x);
}

/** How much of an owl's feathers comes through its accent in the painted lobby. */
const THROUGH = 0.4;

/** An owl's accent as it is painted over its feathers (two tints): still its own hue, no stronger than the body it lies on. */
export function accentOver(accent: number, body: number): number {
  const ch = (shift: number) => Math.round((((accent >> shift) & 255) * (1 - THROUGH) + ((body >> shift) & 255) * THROUGH) * 0.96) << shift;
  return ch(16) | ch(8) | ch(0);
}
