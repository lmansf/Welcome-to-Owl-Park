/**
 * The new lobby's one light (`m3-lobby`, lobbyView.ts): what falls on everything in the room alike,
 * owls too, so it all looks like one painting.
 *
 * - A shade, multiplied: the light is the tree's gate's, and away from it the room grows cooler and darker, into its corners.
 * - A glow, added: warm haze out of the gate, the pool's own light on what is round it, and the two small lights at the
 *   foot of the room (the old lamp flower gone to seed, and the acorn cup with the seeds of new ones in it).
 * - A few shafts of the gate's light in the haze, slowly drifting (none in calm motion).
 * - The grass and ferns along the foot of the room, nearer than any owl: one walking there goes behind them,
 *   and they thin out round the visitor's own, so it is never lost in them (clearFor).
 * - The tree's blush: a rose light under its bark, climbing its roots from the ground up (setBlush).
 *
 * The shade and the glow are two small pictures stretched over the room, drawn here, so nothing is loaded for them.
 */
import Phaser from 'phaser';
import { LOBBY3_BLUSH, LOBBY3_FOOT_LEAVES, LOBBY3_H, LOBBY3_LAYERS, LOBBY3_W } from '@owl-park/shared';
import { onCanvas } from './canvasTint';
import type { Rgb } from './lobbyLight';

/** A soft ellipse of light or shade: its middle and reach (room px), and its colour from the middle (0) out (1). */
export interface Pool {
  x: number;
  y: number;
  rx: number;
  ry: number;
  stops: ReadonlyArray<readonly [number, Rgb]>;
}

/** What the room is multiplied by: nothing at the gate and the path, a cool dark at the corners. */
export const SHADE: readonly Pool[] = [
  { x: 2400, y: 1050, rx: 3000, ry: 2100, stops: [[0, [255, 255, 255]], [0.36, [250, 247, 255]], [0.6, [194, 208, 232]], [0.82, [134, 162, 196]], [1, [88, 118, 156]]] },
];
/** What is added over it: the gate, the pool, the old lamp flower and the seeds in the cup, the mist the way out goes down into, and the last lamp by it. */
export const GLOW: readonly Pool[] = [
  { x: 2400, y: 470, rx: 1700, ry: 1500, stops: [[0, [84, 58, 24]], [0.22, [46, 31, 13]], [0.55, [10, 8, 4]], [1, [0, 0, 0]]] },
  { x: 880, y: 1500, rx: 950, ry: 620, stops: [[0, [8, 44, 46]], [0.5, [3, 18, 20]], [1, [0, 0, 0]]] },
  { x: 825, y: 2270, rx: 380, ry: 260, stops: [[0, [52, 30, 8]], [0.4, [18, 10, 3]], [1, [0, 0, 0]]] },
  { x: 4090, y: 2235, rx: 380, ry: 230, stops: [[0, [48, 30, 10]], [0.4, [16, 10, 3]], [1, [0, 0, 0]]] },
  { x: 2400, y: 2860, rx: 2300, ry: 430, stops: [[0, [20, 54, 66]], [0.5, [8, 24, 32]], [1, [0, 0, 0]]] },
  { x: 2660, y: 2470, rx: 430, ry: 330, stops: [[0, [66, 44, 16]], [0.45, [20, 13, 5]], [1, [0, 0, 0]]] },
];

/** The size the two pictures are drawn at, before they are stretched over the room. */
const DRAWN = { w: 560, h: 350 } as const;
/** What they cover (room px): the room and this much past it all round, for the camera sees a little past its foot and there must be no line there. */
const SPREAD = 400;
const COVERS = { x: -SPREAD, y: -SPREAD, w: LOBBY3_W + 2 * SPREAD, h: LOBBY3_H + 2 * SPREAD } as const;
/** The foot leaves round the visitor's own owl: how far the thin patch reaches, how thin its middle is, how soon it is there (ms), and how far their picture's own edges fade (room px). */
export const CLEAR = { rx: 175, ry: 190, up: 78, leaves: 0.28, ms: 220, sides: 220, foot: 90 } as const;
/** Under the ferns close to the eye and what hangs in the air, over every owl. The blush lies on the ground, under them all. */
const DEPTH = { blush: -0.86, shade: LOBBY3_H + 50, glow: LOBBY3_H + 51, shaft: LOBBY3_H + 52, front: LOBBY3_H + 70 } as const;
/** How much of the glow there is before the tree's light has come on. */
const UNLIT = 0.2;
/** The shafts: each its turn from straight down (radians), how wide it is, how strong, and how long one drift takes (ms). */
const SHAFTS = [
  { turn: 0.42, wide: 420, alpha: 0.1, ms: 23000 },
  { turn: -0.36, wide: 520, alpha: 0.08, ms: 29000 },
  { turn: 0.05, wide: 640, alpha: 0.07, ms: 37000 },
] as const;
/** What dims round the gate once the visitor's own lamp is lit over it, so the lamp is the brightest thing there: a multiply, under the lamps near it. */
export const EASED: Pool = { x: 2400, y: 470, rx: 760, ry: 760, stops: [[0, [158, 140, 158]], [0.45, [190, 174, 184]], [1, [255, 255, 255]]] };
const EASED_DEPTH = 640;
const SHAFT = { x: 2400, y: 430, long: 1750 } as const;
/** The blush as far as it has climbed, and how finely its front is drawn. */
const THINNING = 'lobby-foot-leaves';
const BLUSHING = 'lobby-blushing';
const BLUSH_STOPS = 14;

/** Whether an owl standing at `pos` (room px) has any of the foot leaves in front of it. */
export function behindLeaves(pos: { x: number; y: number }): boolean {
  const { x, y, w, h } = LOBBY3_FOOT_LEAVES;
  return pos.x > x - 60 && pos.x < x + w + 60 && pos.y > y && pos.y - 170 < y + h;
}

/** How much of the foot leaves is left (0..1) a share `t` of the way out from the middle of the thin patch, once it has come `k` of the way. */
export function thinAt(t: number, k: number): number {
  const out = Math.max(0, Math.min(1, (t - 0.5) / 0.5));
  return 1 - (1 - CLEAR.leaves) * Math.max(0, Math.min(1, k)) * (1 - out * out * (3 - 2 * out));
}

/** The colour of a pool a share `t` of the way out from its middle. */
export function poolAt(pool: Pool, t: number): Rgb {
  const s = pool.stops;
  if (t <= s[0]![0]) return s[0]![1];
  for (let i = 1; i < s.length; i++) {
    const [b, to] = s[i]!;
    if (t > b) continue;
    const [a, from] = s[i - 1]!;
    const k = (t - a) / (b - a);
    return from.map((c, j) => c + (to[j]! - c) * k) as unknown as Rgb;
  }
  return s[s.length - 1]![1];
}

/** What falls on a spot of the room (room px): what it is multiplied by (0 to 1 a channel), and what is added to it (0 to 255). */
export function fallsOn(x: number, y: number): { shade: Rgb; glow: Rgb } {
  const out = (p: Pool) => poolAt(p, Math.hypot((x - p.x) / p.rx, (y - p.y) / p.ry));
  const shade = [1, 1, 1];
  for (const p of SHADE) out(p).forEach((c, i) => (shade[i]! *= c / 255));
  const glow = [0, 0, 0];
  for (const p of GLOW) out(p).forEach((c, i) => (glow[i] = 255 - ((255 - glow[i]!) * (255 - c)) / 255));
  return { shade: shade as unknown as Rgb, glow: glow as unknown as Rgb };
}

/** How strong the blush is (0 to 1) at a height of the tree, a share `up` of the way from its foot to its top, once it has come `k` of the way. */
export function blushAt(up: number, k: number): number {
  const soft = 0.35;
  const front = Math.max(0, Math.min(1, k)) * (1 + soft);
  const t = Math.max(0, Math.min(1, (front - up) / soft));
  return t * t * (3 - 2 * t);
}

const css = (c: Rgb) => `rgb(${c.map((v) => Math.round(v)).join(',')})`;

/** The pools drawn over one another in one small picture of the whole room. */
function draw(scene: Phaser.Scene, key: string, pools: readonly Pool[], ground: string, over: GlobalCompositeOperation): string {
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = DRAWN.w;
  c.height = DRAWN.h;
  const g = c.getContext('2d')!;
  g.fillStyle = ground;
  g.fillRect(0, 0, DRAWN.w, DRAWN.h);
  g.globalCompositeOperation = over;
  const k = { x: DRAWN.w / COVERS.w, y: DRAWN.h / COVERS.h };
  for (const p of pools) {
    g.save();
    g.translate((p.x - COVERS.x) * k.x, (p.y - COVERS.y) * k.y);
    g.scale(p.rx * k.x, p.ry * k.y);
    const f = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [t, colour] of p.stops) f.addColorStop(t, css(colour));
    g.fillStyle = f;
    // Past its reach it keeps its last colour, all the way over the picture.
    g.fillRect(-20, -20, 40, 40);
    g.restore();
  }
  scene.textures.addCanvas(key, c);
  return key;
}

/** One shaft of light: soft at its sides, gone at its far end. */
function shaftTexture(scene: Phaser.Scene): string {
  const key = 'lobby-shaft';
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d')!;
  const along = g.createLinearGradient(0, 0, 0, 256);
  along.addColorStop(0, 'rgba(255, 222, 150, 0)');
  along.addColorStop(0.12, 'rgba(255, 222, 150, 1)');
  along.addColorStop(1, 'rgba(255, 206, 130, 0)');
  g.fillStyle = along;
  g.fillRect(0, 0, 64, 256);
  g.globalCompositeOperation = 'destination-in';
  const across = g.createLinearGradient(0, 0, 64, 0);
  for (const [t, a] of [[0, 0], [0.3, 0.55], [0.5, 1], [0.7, 0.55], [1, 0]] as const) across.addColorStop(t, `rgba(0, 0, 0, ${a})`);
  g.fillStyle = across;
  g.fillRect(0, 0, 64, 256);
  scene.textures.addCanvas(key, c);
  return key;
}

/**
 * The Canvas renderer asks the browser whether it can multiply and screen before the answer has come, and
 * then lays such pictures over everything as they are: a black room. Every browser that runs the park can.
 */
function canBlend(scene: Phaser.Scene): void {
  if (!onCanvas(scene)) return;
  const modes = (scene.game.renderer as Phaser.Renderer.Canvas.CanvasRenderer).blendModes as Record<number, string>;
  modes[Phaser.BlendModes.MULTIPLY] = 'multiply';
  modes[Phaser.BlendModes.SCREEN] = 'screen';
}

export class LobbyShade {
  private readonly glow: Phaser.GameObjects.Image;
  private readonly shafts: Array<{ img: Phaser.GameObjects.Image; turn: number; alpha: number; ms: number }> = [];
  private blush: Phaser.GameObjects.Image | null = null;
  private climbing: Phaser.Textures.CanvasTexture | null = null;
  private leaves: Phaser.Textures.CanvasTexture | null = null;
  /** The thin patch in them: where it is, how far it has come, and how it was last drawn. */
  private patch = { x: 0, y: 0, k: 0, drawn: '' };
  private lit = 0;
  private readonly eased: Phaser.GameObjects.Image;
  private home = 0;
  private blushed = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly opts: { calm: () => boolean },
  ) {
    canBlend(scene);
    const over = (key: string, blend: Phaser.BlendModes, depth: number) => scene.add.image(COVERS.x, COVERS.y, key).setOrigin(0).setDisplaySize(COVERS.w, COVERS.h).setBlendMode(blend).setDepth(depth);
    over(draw(scene, 'lobby-shade', SHADE, '#ffffff', 'multiply'), Phaser.BlendModes.MULTIPLY, DEPTH.shade);
    this.eased = over(draw(scene, 'lobby-eased', [EASED], '#ffffff', 'multiply'), Phaser.BlendModes.MULTIPLY, EASED_DEPTH).setVisible(false);
    this.glow = over(draw(scene, 'lobby-glow', GLOW, '#000000', 'screen'), Phaser.BlendModes.SCREEN, DEPTH.glow).setAlpha(UNLIT);
    if (!opts.calm()) {
      for (const { turn, wide, alpha, ms } of SHAFTS) {
        const img = scene.add.image(SHAFT.x, SHAFT.y, shaftTexture(scene)).setOrigin(0.5, 0).setDisplaySize(wide, SHAFT.long).setRotation(turn).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.shaft).setAlpha(0);
        this.shafts.push({ img, turn, alpha, ms });
      }
    }
    if (scene.textures.exists(LOBBY3_LAYERS.front)) {
      const { x, y, w, h } = LOBBY3_FOOT_LEAVES;
      const { width, height } = scene.textures.get(LOBBY3_LAYERS.front).get('__BASE');
      if (scene.textures.exists(THINNING)) scene.textures.remove(THINNING);
      this.leaves = scene.textures.createCanvas(THINNING, width, height);
      scene.add.image(x, y, this.leaves ? THINNING : LOBBY3_LAYERS.front).setOrigin(0).setDisplaySize(w, h).setDepth(DEPTH.front);
      this.drawLeaves();
    }
    if (scene.textures.exists(LOBBY3_LAYERS.blush)) {
      const { x, y, w, h } = LOBBY3_BLUSH;
      const { width, height } = scene.textures.get(LOBBY3_LAYERS.blush).get('__BASE');
      if (scene.textures.exists(BLUSHING)) scene.textures.remove(BLUSHING);
      this.climbing = scene.textures.createCanvas(BLUSHING, width, height);
      this.blush = scene.add.image(x, y, this.climbing ? BLUSHING : LOBBY3_LAYERS.blush).setOrigin(0).setDisplaySize(w, h).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.blush).setVisible(false);
    }
  }

  /** How far the tree's light has come on (0 to 1): the glow and its shafts come with it. */
  setLit(k: number): void {
    if (k === this.lit) return;
    this.lit = k;
    this.dimGlow();
  }

  /** How far the visitor's own lamp is lit over the gate (0 to 1): the gate's own light goes down for it. */
  setHome(k: number): void {
    if (Math.abs(k - this.home) < 0.004 && k !== 0 && k !== 1) return;
    if (k === this.home) return;
    this.home = k;
    this.eased.setVisible(k > 0.01).setAlpha(k);
    this.dimGlow();
  }

  private dimGlow(): void {
    this.glow.setAlpha((UNLIT + (1 - UNLIT) * this.lit) * (1 - 0.4 * this.home));
  }

  /** One frame of the foot leaves, `dt` seconds on: they thin out round the visitor's own owl (at `pos`) while it is behind them. */
  clearFor(pos: { x: number; y: number }, dt: number): void {
    const p = this.patch;
    const want = behindLeaves(pos) ? 1 : 0;
    p.k += Math.sign(want - p.k) * Math.min(Math.abs(want - p.k), (dt * 1000) / CLEAR.ms);
    if (want) Object.assign(p, { x: pos.x, y: pos.y });
    const now = p.k <= 0 ? '' : `${Math.round(p.x / 6)}:${Math.round(p.y / 6)}:${Math.round(p.k * 12)}`;
    if (now === p.drawn) return;
    p.drawn = now;
    this.drawLeaves();
  }

  /** The foot leaves as they are now: soft at the ends of their picture, and thin where the patch is. */
  private drawLeaves(): void {
    const c = this.leaves;
    if (!c) return;
    const { width, height, context: g } = c;
    const { x, y, w, h } = LOBBY3_FOOT_LEAVES;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, width, height);
    g.drawImage(this.scene.textures.get(LOBBY3_LAYERS.front).getSourceImage() as CanvasImageSource, 0, 0, width, height);
    g.globalCompositeOperation = 'destination-in';
    const ends = (f: CanvasGradient, stops: ReadonlyArray<readonly [number, number]>) => {
      for (const [t, a] of stops) f.addColorStop(t, `rgba(0, 0, 0, ${a})`);
      g.fillStyle = f;
      g.fillRect(0, 0, width, height);
    };
    const side = CLEAR.sides / w;
    ends(g.createLinearGradient(0, 0, width, 0), [[0, 0], [side * 0.5, 0.35], [side, 1], [1 - side, 1], [1 - side * 0.5, 0.35], [1, 0]]);
    const foot = 1 - CLEAR.foot / h;
    ends(g.createLinearGradient(0, 0, 0, height), [[0, 1], [foot, 1], [(1 + foot) / 2, 0.45], [1, 0]]);
    const p = this.patch;
    if (p.k > 0) {
      g.globalCompositeOperation = 'destination-out';
      g.save();
      g.translate(((p.x - x) / w) * width, ((p.y - CLEAR.up - y) / h) * height);
      g.scale((CLEAR.rx / w) * width, (CLEAR.ry / h) * height);
      const f = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (const t of [0, 0.5, 0.65, 0.8, 0.9, 1]) f.addColorStop(t, `rgba(0, 0, 0, ${(1 - thinAt(t, p.k)).toFixed(3)})`);
      g.fillStyle = f;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    g.globalCompositeOperation = 'source-over';
    c.refresh();
  }

  /** How far the tree has blushed (0 to 1): from the foot of its roots up, with a soft front. */
  setBlush(k: number): void {
    if (Math.abs(k - this.blushed) < 0.008 && k !== 0 && k !== 1) return;
    if (k === this.blushed) return;
    this.blushed = k;
    this.blush?.setVisible(k > 0.004);
    const c = this.climbing;
    if (!c || k <= 0.004) return;
    const { width, height, context: g } = c;
    g.globalCompositeOperation = 'source-over';
    // On black, which adds nothing: the picture is clear where the tree is not.
    g.fillStyle = '#000000';
    g.fillRect(0, 0, width, height);
    const src = this.scene.textures.get(LOBBY3_LAYERS.blush).getSourceImage() as CanvasImageSource;
    g.drawImage(src, 0, 0, width, height);
    g.globalCompositeOperation = 'multiply';
    const up = g.createLinearGradient(0, height, 0, 0);
    for (let i = 0; i <= BLUSH_STOPS; i++) {
      const v = Math.round(255 * blushAt(i / BLUSH_STOPS, k));
      up.addColorStop(i / BLUSH_STOPS, `rgb(${v}, ${v}, ${v})`);
    }
    g.fillStyle = up;
    g.fillRect(0, 0, width, height);
    g.globalCompositeOperation = 'source-over';
    c.refresh();
  }

  /** One frame: the shafts lean to and fro, each at its own slow pace. */
  tick(now: number): void {
    for (const { img, turn, alpha, ms } of this.shafts) {
      const t = (now / ms) * Math.PI * 2;
      img.setRotation(turn + 0.05 * Math.sin(t)).setAlpha(this.opts.calm() ? 0 : this.lit * alpha * (0.7 + 0.3 * Math.sin(t * 1.7 + turn * 9)));
    }
  }
}
