/**
 * What stands up in the new lobby (`m3-lobby`), so an owl walks through it and not over it:
 *
 * - The clumps of grass and star flowers of LOBBY3_TUFTS, sorted among the owls by their foot. They stir in the
 *   wind, and lean out of the way of an owl that goes through them.
 * - The front of the ring's woven roots: an owl still in the ring stands behind it.
 * - A root with its leaves, hanging close to the eye at either side: it slides past faster than the ground as the
 *   camera moves. Soft and dim, over nothing an owl uses.
 * - The last lamps, down the steps of the way out: one owl leaves them on for the next.
 *
 * In calm motion all of it stands still.
 */
import Phaser from 'phaser';
import { LOBBY3_H, LOBBY3_LAMP_FRAMES, LOBBY3_LAST_LAMPS, LOBBY3_LAYERS, LOBBY3_RIM, LOBBY3_TUFTS, LOBBY3_TUFT_FRAMES, LOBBY3_TUFT_SHEET, LOBBY3_W, type Rect, type Vec2 } from '@owl-park/shared';
import { LampBell, lampImage, ready as lampsReady } from './lampBell';
import { layerCentre } from './lobbyLight';

/** A clump's root is this far up from the foot of its picture (room px at size 1): the rest runs out into the grass. */
export const ROOT = 14;
/** How far off an owl brushes a clump aside (room px across, and up and down), how far it leans (degrees), and how fast it goes and comes back (a share a second). */
export const BRUSH = { across: 96, down: 64, lean: 17, quick: 11, slow: 2.6 } as const;
/** The roots close to the eye: how fast they go by, where they hang with the camera at the room's middle (room px), and how big. */
export const BOUGHS = { rate: 1.3, size: 1.7, at: [{ x: 760, y: -120 }, { x: 4040, y: -140 }] } as const;
const DEPTH_BOUGH = LOBBY3_H + 95;
/** The last lamp: its light as an owl comes by, and how near that is (room px); its stem's root and tip in the stem's picture. */
const LAST = { light: 0.72, near: 520, colour: 0xffce70, root: { x: 150, y: 404 }, tip: { x: 62, y: 60 } } as const;

/** The box a clump covers (room px). */
export function tuftBox([x, y, which, size]: (typeof LOBBY3_TUFTS)[number]): Rect {
  const f = LOBBY3_TUFT_FRAMES[which];
  return { x: x - (f.w * size) / 2, y: y - (f.h - ROOT) * size, w: f.w * size, h: f.h * size };
}

/** How far a clump rooted at `at` leans for the owls near it (-1 to 1): away from the nearest, most as it goes through. */
export function leanFor(at: Vec2, owls: readonly Vec2[]): number {
  let lean = 0;
  for (const o of owls) {
    const dx = at.x - o.x;
    const dy = at.y - o.y;
    if (Math.abs(dx) >= BRUSH.across || Math.abs(dy) >= BRUSH.down) continue;
    const k = (1 - Math.abs(dx) / BRUSH.across) * (1 - Math.abs(dy) / BRUSH.down);
    const to = (dx < 0 ? -1 : 1) * Math.sqrt(k);
    if (Math.abs(to) > Math.abs(lean)) lean = to;
  }
  return lean;
}

export class LobbyGrass {
  private readonly tufts: Array<{ img: Phaser.GameObjects.Image; x: number; y: number; lean: number; own: number; box: Rect }> = [];
  private readonly boughs: Array<{ img: Phaser.GameObjects.Image; x: number; y: number }> = [];
  private readonly lamps: Array<{ bell: LampBell; stem: Phaser.GameObjects.Image; x: number; y: number; light: number }> = [];
  private rim: Phaser.GameObjects.Image | null = null;
  private last = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly opts: { calm: () => boolean },
  ) {
    this.scene = scene;
    if (scene.textures.exists(LOBBY3_LAYERS.tufts)) {
      LOBBY3_TUFTS.forEach((t, i) => {
        const [x, y, which, size, flip] = t;
        const f = LOBBY3_TUFT_FRAMES[which];
        const img = this.cut(which).setOrigin(0.5, 1 - ROOT / f.h).setPosition(x, y).setDepth(y).setFlipX(flip === 1);
        this.tufts.push({ img: img.setScale(img.scaleX * size), x, y, lean: 0, own: i * 1.7, box: tuftBox(t) });
      });
      this.rim = this.cut('rim').setOrigin(0).setPosition(LOBBY3_RIM.x, LOBBY3_RIM.y).setDepth(LOBBY3_RIM.foot);
      for (const [i, { x, y }] of BOUGHS.at.entries()) {
        const img = this.cut('bough').setOrigin(0.5, 0).setScrollFactor(BOUGHS.rate).setDepth(DEPTH_BOUGH).setFlipX(i === 1);
        this.boughs.push({ img: img.setScale(img.scaleX * BOUGHS.size), x, y });
      }
    }
    if (lampsReady(scene)) {
      for (const { x, y, size } of LOBBY3_LAST_LAMPS) {
        const { root, tip } = LAST;
        const stem = lampImage(scene, 'stem', root).setPosition(x, y).setDepth(y);
        stem.setScale(stem.scaleX * size * 1.2);
        const k = (size * 1.2) / 2;
        const bell = new LampBell(scene, x + (tip.x - root.x) * k, y + (tip.y - root.y) * k, size * 0.98, y + 0.1);
        this.lamps.push({ bell, stem, x, y, light: LAST.light });
      }
      // Grass at each one's root.
      const { h } = LOBBY3_LAMP_FRAMES.blades;
      for (const { x, y, size } of LOBBY3_LAST_LAMPS) {
        const img = lampImage(scene, 'blades', { x: 210, y: h }).setPosition(x, y + 12).setDepth(y + 0.2);
        img.setScale(img.scaleX * 0.62 * size);
      }
    }
  }

  private readonly scene: Phaser.Scene;

  /** One of the sheet's pictures, at a room px a room px whatever size it shipped at. */
  private cut(name: keyof typeof LOBBY3_TUFT_FRAMES): Phaser.GameObjects.Image {
    return cutTuft(this.scene, name);
  }

  /** One frame: `own` is the visitor's owl, `others` everybody else's, `lit` how lit the room is at a height of it (0 to 1). */
  tick(now: number, own: Vec2, others: readonly Vec2[], lit: (y: number) => number): void {
    const dt = this.last ? Math.min(0.1, Math.max(0, (now - this.last) / 1000)) : 0;
    this.last = now;
    const calm = this.opts.calm();
    const cam = this.scene.cameras.main;
    const view = { w: cam.width / cam.zoom, h: cam.height / cam.zoom };
    const seen = { x: cam.scrollX + cam.width / 2 - view.w / 2, y: cam.scrollY + cam.height / 2 - view.h / 2 };
    const owls = [own, ...others];
    for (const t of this.tufts) {
      const on = t.box.x < seen.x + view.w + 40 && t.box.x + t.box.w > seen.x - 40 && t.box.y < seen.y + view.h + 40 && t.box.y + t.box.h > seen.y - 40;
      t.img.setVisible(on);
      if (!on) continue;
      const to = calm ? 0 : leanFor(t, owls);
      t.lean += (to - t.lean) * Math.min(1, dt * (Math.abs(to) > Math.abs(t.lean) ? BRUSH.quick : BRUSH.slow));
      const wind = calm ? 0 : 1.5 * Math.sin(now / 1300 + t.own + t.x / 700) + 0.8 * Math.sin(now / 520 + t.own * 2);
      t.img.setAngle(t.lean * BRUSH.lean + wind).setAlpha(0.35 + 0.65 * lit(t.y));
    }
    // In the dark before the light comes on, the ground has it already.
    this.rim?.setAlpha(lit(LOBBY3_RIM.foot));
    for (const [i, b] of this.boughs.entries()) {
      const sway = calm ? 0 : Math.sin(now / 2300 + i * 2) + 0.5 * Math.sin(now / 1100 + i);
      b.img.setPosition(layerCentre(BOUGHS.rate, LOBBY3_W / 2, cam.width) + b.x - LOBBY3_W / 2, layerCentre(BOUGHS.rate, LOBBY3_H / 2, cam.height) + b.y - LOBBY3_H / 2).setAngle(1.1 * sway);
    }
    for (const [i, l] of this.lamps.entries()) {
      const near = Math.hypot(own.x - l.x, own.y - l.y) < LAST.near;
      l.light += ((near ? 1 : LAST.light) - l.light) * Math.min(1, dt * 2.4);
      const turn = calm ? 0 : 2.4 * Math.sin(now / 1200 + i * 2);
      l.bell.set({ open: 1, colour: LAST.colour, species: null, light: l.light, turn, hop: 0, alpha: 1 });
    }
  }
}

/** One of the sheet's pictures (LOBBY3_TUFT_FRAMES). */
export function cutTuft(scene: Phaser.Scene, name: keyof typeof LOBBY3_TUFT_FRAMES): Phaser.GameObjects.Image {
  const tex = scene.textures.get(LOBBY3_LAYERS.tufts);
  const k = tex.get('__BASE').width / LOBBY3_TUFT_SHEET.w;
  const f = LOBBY3_TUFT_FRAMES[name];
  if (!tex.has(name)) tex.add(name, 0, f.x * k, f.y * k, f.w * k, f.h * k);
  return scene.add.image(0, 0, LOBBY3_LAYERS.tufts, name).setScale(1 / k);
}
