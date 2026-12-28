/**
 * Paints the new lobby's tree rose where it is looked at (lobbyGaze.ts): over its bark and nothing else.
 *
 * Which part of the painting is bark is worked out once, as the room opens, from the painting itself and from the painted
 * blush (lobbyShade.ts), so nothing is loaded for it: not the windows, the map, the board, the gate's light, the moss or the grass.
 * What is drawn is two small pictures stretched over the tree: one the bark is multiplied by, so all its strokes stay, and
 * one of rose light added to it. They are drawn again only while the blush changes, and hidden while there is none.
 */
import Phaser from 'phaser';
import { LOBBY3_BLUSH, LOBBY3_GROUND, LOBBY3_LAYERS, LOBBY3_VIEWS, ROOM_H, ROOM_W, lobbyPiece, type Rect } from '@owl-park/shared';
import { SPOTS, SPOT_R } from './lobbyGaze';
import type { Rgb } from './lobbyLight';

/** The size it is drawn at: eight room px to one. */
const DRAWN = { w: LOBBY3_BLUSH.w / 8, h: Math.round(LOBBY3_BLUSH.h / 8) } as const;
/** What the bark is multiplied by, and what is added to it, where it is rosiest. */
export const ROSE = { times: [255, 204, 210], adds: [82, 34, 44] } as const;
/** Over the painted ground and the tree's own blush, under its blossoms' owls and lamps. */
const DEPTH = -0.855;
/** How often at most it is drawn again (ms), and for how small a change. */
const REDRAW = { ms: 48, by: 0.012 } as const;

const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** Parts of the trunk the painted blush leaves out: middles and reaches (room px). */
const TRUNK = [
  [2350, 120, 1150, 330],
  [3080, 300, 330, 420],
  [3560, 560, 260, 560],
  [1700, 330, 330, 330],
  [3300, 900, 420, 220],
  [2950, 1000, 200, 330],
  [1340, 780, 420, 260],
] as const;
const past = (r: Rect, x: number, y: number, from: number, soft: number) => clamp((Math.hypot((x - r.x - r.w / 2) / (r.w / 2), (y - r.y - r.h / 2) / (r.h / 2)) - from) / soft);

/** How far a place of the tree (room px) can blush, 0 to 1: `ground` is the painting's colour there, `painted` how much of the painted blush lies on it (0 to 1). */
export function barkAt(x: number, y: number, ground: Rgb, painted: number): number {
  let k = painted;
  for (const [cx, cy, rx, ry] of TRUNK) k = Math.max(k, clamp((1 - Math.hypot((x - cx) / rx, (y - cy) / ry)) / 0.35));
  if (k <= 0) return 0;
  const [r, g, b] = ground;
  // Moss, grass and the woods far behind are blue-green; the gate's own light is too bright to blush.
  k *= 1 - 0.88 * clamp(((g + b) / 2 - r * 1.05 - 22) / 38);
  k *= clamp((222 - (0.3 * r + 0.59 * g + 0.11 * b)) / 70);
  for (const v of LOBBY3_VIEWS) k *= past(v.rect, x, y, 1.08, 0.2);
  k *= past(lobbyPiece('park-map').rect, x, y, 1.0, 0.2) * past(lobbyPiece('notice-board').rect, x, y, 1.1, 0.2);
  k *= clamp((Math.hypot((x - 2400) / 430, (y - 760) / 640) - 0.85) / 0.3);
  return k * clamp((1330 - y) / 160);
}

function canvasOf(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = DRAWN.w;
  c.height = DRAWN.h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

/** The bark as a picture: opaque where it can blush. */
function barkMask(scene: Phaser.Scene): HTMLCanvasElement | null {
  const picture = (key: string) => scene.textures.get(key).getSourceImage() as CanvasImageSource;
  if (!scene.textures.exists(LOBBY3_LAYERS.blush) || !LOBBY3_GROUND.every((t) => t.y >= LOBBY3_BLUSH.h || scene.textures.exists(t.key))) return null;
  try {
    const [ground, g] = canvasOf();
    const at = (v: number) => v / 8;
    g.imageSmoothingQuality = 'high';
    for (const t of LOBBY3_GROUND) if (t.y < LOBBY3_BLUSH.h) g.drawImage(picture(t.key), at(t.x - LOBBY3_BLUSH.x), at(t.y - LOBBY3_BLUSH.y), at(ROOM_W), at(ROOM_H));
    const [painted, p] = canvasOf();
    p.drawImage(picture(LOBBY3_LAYERS.blush), 0, 0, DRAWN.w, DRAWN.h);
    const from = g.getImageData(0, 0, DRAWN.w, DRAWN.h);
    const blush = p.getImageData(0, 0, DRAWN.w, DRAWN.h).data;
    for (let i = 0; i < DRAWN.w * DRAWN.h; i++) {
      const x = LOBBY3_BLUSH.x + ((i % DRAWN.w) + 0.5) * 8;
      const y = LOBBY3_BLUSH.y + (Math.floor(i / DRAWN.w) + 0.5) * 8;
      const d = from.data;
      d[4 * i + 3] = Math.round(255 * barkAt(x, y, [d[4 * i]!, d[4 * i + 1]!, d[4 * i + 2]!], blush[4 * i + 3]! / 255));
    }
    p.clearRect(0, 0, DRAWN.w, DRAWN.h);
    p.putImageData(from, 0, 0);
    // A little softer than a cell of it.
    g.clearRect(0, 0, DRAWN.w, DRAWN.h);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      g.globalAlpha = 0.25;
      g.globalCompositeOperation = 'lighter';
      g.drawImage(painted, dx - 0.5, dy - 0.5);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    return ground;
  } catch {
    return null;
  }
}

export class GazeView {
  private readonly bark: HTMLCanvasElement | null;
  private readonly field: [HTMLCanvasElement, CanvasRenderingContext2D] | null = null;
  private readonly layers: Array<{ img: Phaser.GameObjects.Image; tex: Phaser.Textures.CanvasTexture; ground: string; colour: string }> = [];
  private drawn: number[] = SPOTS.map(() => 0);
  private drawnAt = 0;

  constructor(scene: Phaser.Scene) {
    this.bark = barkMask(scene);
    if (!this.bark) return;
    this.field = canvasOf();
    const { x, y, w, h } = LOBBY3_BLUSH;
    const css = (c: readonly number[]) => `rgb(${c.join(', ')})`;
    for (const [key, ground, colour, blend] of [
      ['lobby-gaze-times', '#ffffff', css(ROSE.times), Phaser.BlendModes.MULTIPLY],
      ['lobby-gaze-adds', '#000000', css(ROSE.adds), Phaser.BlendModes.ADD],
    ] as const) {
      if (scene.textures.exists(key)) scene.textures.remove(key);
      const tex = scene.textures.createCanvas(key, DRAWN.w, DRAWN.h);
      if (!tex) continue;
      this.layers.push({ tex, ground, colour, img: scene.add.image(x, y, key).setOrigin(0).setDisplaySize(w, h).setBlendMode(blend).setDepth(DEPTH).setVisible(false) });
    }
  }

  /** One frame: how rose each spot is, and how much of it there is room for beside the tree's own blush (0 to 1). */
  show(now: number, heat: readonly number[], room: number): void {
    if (!this.field || !this.bark) return;
    const most = Math.max(...heat) * room;
    for (const l of this.layers) l.img.setVisible(most > 0.01).setAlpha(room);
    if (most <= 0.01) return;
    if (now - this.drawnAt < REDRAW.ms || !heat.some((h, i) => Math.abs(h - this.drawn[i]!) > REDRAW.by)) return;
    this.drawnAt = now;
    this.drawn = [...heat];
    const [c, g] = this.field;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, c.width, c.height);
    const r = SPOT_R / 8;
    SPOTS.forEach((s, i) => {
      if (heat[i]! < 0.01) return;
      const x = (s.x - LOBBY3_BLUSH.x) / 8;
      const y = (s.y - LOBBY3_BLUSH.y) / 8;
      const f = g.createRadialGradient(x, y, 0, x, y, r);
      for (const [t, a] of [[0, 0.9], [0.35, 0.72], [0.7, 0.26], [1, 0]] as const) f.addColorStop(t, `rgba(0, 0, 0, ${(a * heat[i]!).toFixed(3)})`);
      g.fillStyle = f;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    });
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(this.bark, 0, 0);
    for (const l of this.layers) {
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = l.colour;
      g.fillRect(0, 0, c.width, c.height);
      const to = l.tex.context;
      to.globalCompositeOperation = 'source-over';
      to.fillStyle = l.ground;
      to.fillRect(0, 0, c.width, c.height);
      to.drawImage(c, 0, 0);
      l.tex.refresh();
    }
  }
}
