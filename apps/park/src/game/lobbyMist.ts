/**
 * The new lobby's air (`m3-lobby`, lobbyView.ts): what makes one part of the room far and another near.
 *
 * - A bank of mist lies along the foot of the tree, over its roots and behind everyone in the room: blue, thicker away
 *   from the gate, and gold by it once the light is on. It drifts too slowly to watch (it lies still in calm motion).
 * - Haze over the trunks at the room's two sides, so they are paler and softer than the roots by the gate.
 * - The dark leaves nearest of all, out of focus in the screen's four corners (the picture `edge`): they go by faster
 *   than the ground, and none of them ever lies over what there is to use or to look at, or over the visitor's own owl.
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
export const MIST = { blue: [112, 198, 218], gold: [255, 216, 146] } as const;
/** The picture of it, and the puffs it is made of. */
const DRAWN = { w: 384, h: 128, puffs: 46 } as const;
/** Over the ground and what is painted in it, under all that stands on it. */
const DEPTH = -0.72;

/**
 * The dark leaves in each corner: how much of the screen's width a side of their picture takes and how much of that is out of
 * sight at rest; how much of the screen's height a corner is, and over how much of that its inner end fades; how close they
 * come to what they keep off (room px); and how much of their width is left where there is next to no room for their height.
 */
export const EDGE = { wide: 0.2, upright: 0.3, out: 0.24, tall: 0.56, fades: 0.3, by: 24, small: 0.55, rate: 1.9, most: 240, rest: 0.8, pastMs: 420 } as const;

/** One puff of the bank: where (shares of the picture), how big (a share of its height) and how thick. */
export function puffAt(i: number): { x: number; y: number; r: number; a: number } {
  const t = (i * 0.618 + 0.13) % 1;
  return { x: 0.12 + 0.76 * t, y: 0.56 + 0.17 * Math.sin(i * 2.4), r: 0.15 + 0.14 * ((i * 0.37) % 1), a: 0.2 * Math.sin(Math.PI * t) ** 0.6 };
}

/** What the leaves in the corners keep off, as boxes in the view (from its top left, which is at `seen` in the room): every place any part of which is on the screen, and whoever stands at `me` (the visitor's own owl, its lamp in the grass). */
export function keptClear(view: { w: number; h: number }, seen: Vec2, places: readonly Rect[], me: readonly Vec2[]): Rect[] {
  return [...places, ...me.map((p) => ({ x: p.x - 130, y: p.y - 230, w: 260, h: 270 }))]
    .map((r) => ({ x: r.x - seen.x, y: r.y - seen.y, w: r.w, h: r.h }))
    .filter((r) => r.x < view.w && r.x + r.w > 0 && r.y < view.h && r.y + r.h > 0);
}

/** How far into the screen a corner's leaves come at rest: across, and up or down from its edge (room px). */
export function edgeReach(view: { w: number; h: number }): { w: number; h: number } {
  return { w: view.w * (view.h > view.w ? EDGE.upright : EDGE.wide) * (1 - EDGE.out), h: view.h * EDGE.tall };
}

/** How far a corner's leaves draw back out of the screen, across or up and down (room px), to be off every box in `clear`: whichever leaves more of them to see. `side` -1 is the left and `end` -1 the top. */
export function cornerBack(view: { w: number; h: number }, side: 1 | -1, end: 1 | -1, clear: readonly Rect[]): Vec2 {
  const reach = edgeReach(view);
  let across = reach.w;
  let tall = reach.h;
  for (const r of clear) {
    const x = (side < 0 ? r.x : view.w - r.x - r.w) - EDGE.by;
    const y = (end < 0 ? r.y : view.h - r.y - r.h) - EDGE.by;
    // Off it already, on the one count or the other.
    if (x >= reach.w || y >= reach.h) continue;
    across = Math.min(across, Math.max(0, x));
    tall = Math.min(tall, Math.max(0, y));
  }
  return across / reach.w >= tall / reach.h ? { x: reach.w - across, y: 0 } : { x: 0, y: reach.h - tall };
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

/** One corner of the dark leaves: its inner end fades, so it may come and go without the other end of its side. */
function cornerTexture(scene: Phaser.Scene, side: 1 | -1, end: 1 | -1): string {
  const key = `lobby-edge${side}${end}`;
  if (scene.textures.exists(key)) return key;
  const src = scene.textures.get(LOBBY3_LAYERS.edge).getSourceImage() as HTMLImageElement;
  const w = Math.round(src.width / 2);
  const h = Math.round(src.height * EDGE.tall);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.drawImage(src, side < 0 ? 0 : src.width - w, end < 0 ? 0 : src.height - h, w, h, 0, 0, w, h);
  g.globalCompositeOperation = 'destination-in';
  const f = end < 0 ? g.createLinearGradient(0, h, 0, 0) : g.createLinearGradient(0, 0, 0, h);
  for (const [t, a] of [[0, 0], [EDGE.fades * 0.5, 0.4], [EDGE.fades, 1], [1, 1]] as const) f.addColorStop(t, `rgba(0, 0, 0, ${a})`);
  g.fillStyle = f;
  g.fillRect(0, 0, w, h);
  scene.textures.addCanvas(key, c);
  return key;
}

export class LobbyMist {
  private readonly banks: Array<{ img: Phaser.GameObjects.Image; bank: Bank }>;
  private readonly corners: Array<{ img: Phaser.GameObjects.Image; side: 1 | -1; end: 1 | -1; back: Vec2 }> = [];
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
      for (const end of [-1, 1] as const) {
        const img = scene.add.image(0, 0, cornerTexture(scene, side, end)).setScrollFactor(0).setDepth(over).setOrigin(side < 0 ? 0 : 1, end < 0 ? 0 : 1);
        this.corners.push({ img, side, end, back: { x: 0, y: 0 } });
      }
    }
  }

  /** One frame: `lit` is how far the gate's light has come on, `places` what is there to use and `me` the visitor's own owl and its lamp in the grass (room px). */
  frame(now: number, lit: number, calm: boolean, places: readonly Rect[], me: readonly Vec2[]): void {
    for (const { img, bank } of this.banks) {
      const t = calm ? 0 : (now / bank.ms) * Math.PI * 2;
      img.setX(bank.x + bank.drift * Math.sin(t)).setAlpha(bank.alpha * (0.88 + 0.12 * Math.sin(t * 1.7 + bank.x)) * (bank.colour === 'gold' ? lit : 1));
    }
    if (!this.corners.length) return;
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
    const reach = edgeReach(view);
    const w = reach.w / (1 - EDGE.out);
    for (const s of this.corners) {
      const want = cornerBack(view, s.side, s.end, boxes);
      const k = 1 - Math.exp(-dt / EDGE.pastMs);
      s.back = { x: s.back.x + (want.x - s.back.x) * k, y: s.back.y + (want.y - s.back.y) * k };
      const wind = calm ? 0 : 6 * Math.sin(now / 2300 + s.side);
      // Short of room above or below, they are smaller there.
      const across = w * (1 - (1 - EDGE.small) * (s.back.y / reach.h));
      // Out of the screen as far as it likes, and into it only as far as nothing there is in its way.
      const push = this.pushed * s.side > 0 ? this.pushed : Math.sign(this.pushed) * Math.min(want.x + want.y > 0 ? 0 : 50, Math.abs(this.pushed));
      s.img
        .setVisible(s.back.x < reach.w - 1 && s.back.y < reach.h - 1)
        .setDisplaySize(across, Math.max(1, reach.h - s.back.y))
        .setPosition(cam.width / 2 + s.side * (view.w / 2 + across * EDGE.out + s.back.x) + push + wind, cam.height / 2 + (s.end * view.h) / 2);
    }
  }
}
