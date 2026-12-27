/**
 * The new lobby's air (`m3-lobby`, lobbyView.ts): what makes one part of the room far and another near.
 *
 * - A bank of mist lies along the foot of the tree, over its roots and behind everyone in the room: blue, thicker away
 *   from the gate, and gold by it once the light is on. It drifts too slowly to watch (it lies still in calm motion).
 * - Haze over the trunks at the room's two sides, so they are paler and softer than the roots by the gate.
 * - The dark leaves nearest of all, out of focus down both sides of the screen (the picture `edge`): they go by faster
 *   than the ground, and draw back from the visitor's own owl and from what it has come to use.
 *
 * The mist is drawn here once, in two colours, and only moved after; nothing is loaded for it.
 */
import Phaser from 'phaser';
import { LOBBY3_LAYERS, type Rect, type Vec2 } from '@owl-park/shared';

/** A bank of mist: its middle and size (room px), how thick it is, how far it drifts and how long one drift takes (ms). */
interface Bank extends Rect {
  colour: 'blue' | 'gold';
  alpha: number;
  drift: number;
  ms: number;
  flip?: boolean;
}

export const BANKS: readonly Bank[] = [
  { x: 420, y: 700, w: 1700, h: 1900, colour: 'blue', alpha: 0.36, drift: 30, ms: 47000 },
  { x: 4420, y: 720, w: 1700, h: 1900, colour: 'blue', alpha: 0.36, drift: -30, ms: 53000, flip: true },
  { x: 900, y: 1330, w: 2300, h: 440, colour: 'blue', alpha: 0.95, drift: 90, ms: 31000 },
  { x: 3900, y: 1370, w: 2400, h: 460, colour: 'blue', alpha: 0.95, drift: -90, ms: 37000, flip: true },
  { x: 1960, y: 1385, w: 900, h: 220, colour: 'gold', alpha: 0.6, drift: 45, ms: 23000 },
  { x: 2850, y: 1385, w: 900, h: 220, colour: 'gold', alpha: 0.6, drift: -45, ms: 27000, flip: true },
];
export const MIST = { blue: [142, 200, 214], gold: [255, 216, 146] } as const;
/** The picture of it, and the puffs it is made of. */
const DRAWN = { w: 384, h: 128, puffs: 46 } as const;
/** Over the ground and what is painted in it, under all that stands on it. */
const DEPTH = -0.72;

/** The dark leaves down each side: how much of the screen's width their picture takes, and how much of that is out of sight, at rest. */
export const EDGE = { wide: 0.2, upright: 0.3, out: 0.24, rate: 1.9, most: 240, rest: 0.8, pastMs: 420 } as const;

/** One puff of the bank: where (shares of the picture), how big (a share of its height) and how thick. */
export function puffAt(i: number): { x: number; y: number; r: number; a: number } {
  const t = (i * 0.618 + 0.13) % 1;
  return { x: 0.12 + 0.76 * t, y: 0.56 + 0.17 * Math.sin(i * 2.4), r: 0.15 + 0.14 * ((i * 0.37) % 1), a: 0.2 * Math.sin(Math.PI * t) ** 0.6 };
}

/** What of these places (room px) the leaves at the sides keep off, seen from `seen` (the view's top left): the middle of each that is whole in view, and whoever stands at `me` (the visitor's own owl, its lamp in the grass) wherever they are. */
export function keptClear(view: { w: number; h: number }, seen: Vec2, places: readonly Rect[], me: readonly Vec2[]): Rect[] {
  const out = places
    .map((r) => ({ x: r.x - seen.x, y: r.y - seen.y, w: r.w, h: r.h }))
    .filter((r) => r.x >= 0 && r.x + r.w <= view.w)
    .map((r) => ({ ...r, x: r.x + r.w * 0.35, w: r.w * 0.3 }));
  return [...out, ...me.map((p) => ({ x: p.x - 130 - seen.x, y: p.y - 230 - seen.y, w: 260, h: 270 }))];
}

/** How far a side's leaves draw back (0 to 1) from the boxes in the view (from its top left) that must stay clear: `reach` is how far in they come. */
export function edgeBack(view: { w: number; h: number }, side: 1 | -1, reach: number, clear: readonly Rect[]): number {
  let in_ = 0;
  for (const r of clear) {
    if (r.y > view.h || r.y + r.h < 0) continue;
    const over = side < 0 ? (r.x + r.w > 0 ? reach - r.x : 0) : r.x < view.w ? reach - (view.w - r.x - r.w) : 0;
    in_ = Math.max(in_, over);
  }
  return Math.max(0, Math.min(1, in_ / reach));
}

function mistTexture(scene: Phaser.Scene, colour: 'blue' | 'gold'): string {
  const key = `lobby-mist-${colour}`;
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = DRAWN.w;
  c.height = DRAWN.h;
  const g = c.getContext('2d')!;
  const rgb = MIST[colour].join(', ');
  for (let i = 0; i < DRAWN.puffs; i++) {
    const p = puffAt(i);
    g.save();
    g.translate(p.x * DRAWN.w, p.y * DRAWN.h);
    g.scale(1.6, 1);
    const f = g.createRadialGradient(0, 0, 0, 0, 0, p.r * DRAWN.h);
    for (const [t, k] of [[0, 1], [0.35, 0.72], [0.7, 0.22], [1, 0]] as const) f.addColorStop(t, `rgba(${rgb}, ${(p.a * k).toFixed(3)})`);
    g.fillStyle = f;
    g.fillRect(-DRAWN.w, -DRAWN.h, 2 * DRAWN.w, 2 * DRAWN.h);
    g.restore();
  }
  scene.textures.addCanvas(key, c);
  return key;
}

export class LobbyMist {
  private readonly banks: Array<{ img: Phaser.GameObjects.Image; bank: Bank }>;
  private readonly sides: Array<{ img: Phaser.GameObjects.Image; side: 1 | -1; back: number }> = [];
  private pushed = 0;
  private at = { x: Number.NaN, now: 0 };

  constructor(
    private readonly scene: Phaser.Scene,
    over: number,
  ) {
    this.banks = BANKS.map((bank) => ({
      bank,
      img: scene.add.image(bank.x, bank.y, mistTexture(scene, bank.colour)).setDisplaySize(bank.w, bank.h).setFlipX(!!bank.flip).setDepth(DEPTH).setAlpha(bank.colour === 'gold' ? 0 : bank.alpha),
    }));
    if (!scene.textures.exists(LOBBY3_LAYERS.edge)) return;
    for (const side of [-1, 1] as const) {
      const img = scene.add.image(0, 0, LOBBY3_LAYERS.edge).setScrollFactor(0).setDepth(over);
      const { width, height } = img.texture.get('__BASE');
      const name = `side:${side}`;
      if (!img.texture.has(name)) img.texture.add(name, 0, side < 0 ? 0 : width / 2, 0, width / 2, height);
      this.sides.push({ img: img.setFrame(name).setOrigin(side < 0 ? 0 : 1, 0.5), side, back: 0 });
    }
  }

  /** One frame: `lit` is how far the gate's light has come on, `places` what is there to use and `me` the visitor's own owl and its lamp in the grass (room px). */
  frame(now: number, lit: number, calm: boolean, places: readonly Rect[], me: readonly Vec2[]): void {
    for (const { img, bank } of this.banks) {
      const t = calm ? 0 : (now / bank.ms) * Math.PI * 2;
      img.setX(bank.x + bank.drift * Math.sin(t)).setAlpha(bank.alpha * (0.88 + 0.12 * Math.sin(t * 1.7 + bank.x)) * (bank.colour === 'gold' ? lit : 1));
    }
    if (!this.sides.length) return;
    const cam = this.scene.cameras.main;
    const view = { w: cam.width / cam.zoom, h: cam.height / cam.zoom };
    const seen: Vec2 = { x: cam.scrollX + cam.width / 2 - view.w / 2, y: cam.scrollY + cam.height / 2 - view.h / 2 };
    const dt = this.at.now ? Math.min(100, Math.max(0, now - this.at.now)) : 1e6;
    const d = cam.scrollX - this.at.x;
    // Pushed along as the camera moves, and slowly back: not for a camera put somewhere else at a stroke.
    const by = calm || !(Math.abs(d) < 300) ? 0 : d * EDGE.rate;
    this.pushed = calm ? 0 : Math.max(-EDGE.most, Math.min(EDGE.most, this.pushed * Math.exp(-dt / 1000 / EDGE.rest) - by));
    this.at = { x: cam.scrollX, now };
    const boxes = keptClear(view, seen, places, me);
    const w = view.w * (view.h > view.w ? EDGE.upright : EDGE.wide);
    for (const s of this.sides) {
      const want = edgeBack(view, s.side, w * 0.5, boxes);
      s.back += (want - s.back) * (1 - Math.exp(-dt / EDGE.pastMs));
      const wind = calm ? 0 : 6 * Math.sin(now / 2300 + s.side);
      // Out of the screen as far as it likes, and only a little further into it.
      const push = this.pushed * s.side > 0 ? this.pushed : Math.sign(this.pushed) * Math.min(50, Math.abs(this.pushed));
      const out = w * (EDGE.out + 0.5 * s.back);
      s.img.setDisplaySize(w, view.h * 1.06).setPosition(cam.width / 2 + s.side * (view.w / 2 + out) + push + wind, cam.height / 2);
    }
  }
}

