/**
 * How the new lobby draws a hidden light (hideSpots.ts): what it wears, the leaves it stands behind in the pile, the
 * light that comes out round whatever it is behind, and, while it is off the screen, one leaf at the screen's edge
 * that points the way to it, lit in the owl's own colour.
 */
import type Phaser from 'phaser';
import { LOBBY3_HATS, LOBBY3_HAT_FRAMES, type LobbyHat, type SpeciesId, type Vec2 } from '@owl-park/shared';
import { hexOf, onCanvas, tintedTexture } from './canvasTint';
import { HIDE_SPOTS, PILE, wayTo, type DayFrame } from './hideSpots';
import { LampBell } from './lampBell';

const SHEET = LOBBY3_HATS;
/** Where a hat sits: its own place that is held (a share of its picture), and that place's way down from the lamp's hook (room px at size 1); and its turn (degrees). */
export const HAT_WORN: Readonly<Record<LobbyHat, { origin: Vec2; down: number; turn: number; size: number }>> = {
  leaf: { origin: { x: 0.49, y: 0.12 }, down: -24, turn: -13, size: 1.12 },
  cup: { origin: { x: 0.5, y: 0.98 }, down: 44, turn: 7, size: 1 },
  lily: { origin: { x: 0.5, y: 0.5 }, down: 26, turn: 0, size: 1.2 },
  twig: { origin: { x: 0.46, y: 0.6 }, down: 20, turn: 30, size: 1.5 },
  petal: { origin: { x: 0.5, y: 0.6 }, down: 34, turn: -10, size: 1.7 },
};
export class HideView {
  private readonly hats = new Map<string, Phaser.GameObjects.Image>();
  private bell: LampBell | null = null;
  private readonly lights: Phaser.GameObjects.Image[] = [];
  private lip: Phaser.GameObjects.Image | null = null;
  private way: { leaf: Phaser.GameObjects.Image; light: Phaser.GameObjects.Image } | null = null;
  private readonly tints = new Map<Phaser.GameObjects.Image, number>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: { over: number },
  ) {}

  private get ready(): boolean {
    return this.scene.textures.exists(SHEET.key);
  }

  private hat(name: LobbyHat, use = 'worn'): Phaser.GameObjects.Image | null {
    if (!this.ready) return null;
    const id = `${use}:${name}`;
    const has = this.hats.get(id);
    if (has) return has;
    const f = LOBBY3_HAT_FRAMES[name];
    const tex = this.scene.textures.get(SHEET.key);
    const k = tex.get('__BASE').width / SHEET.w;
    if (!tex.has(name)) tex.add(name, 0, f.x * k, f.y * k, f.w * k, f.h * k);
    const img = this.scene.add.image(0, 0, SHEET.key, name).setData('size', 1 / (SHEET.scale * k)).setVisible(false);
    this.hats.set(id, img);
    return img;
  }

  /** A soft light in a colour, laid over what is there. */
  private light(i: number): Phaser.GameObjects.Image {
    this.lights[i] ??= this.scene.add.image(0, 0, 'fx-glow').setVisible(false);
    return this.lights[i]!;
  }

  private colour(img: Phaser.GameObjects.Image, colour: number): void {
    if (this.tints.get(img) === colour) return;
    this.tints.set(img, colour);
    if (onCanvas(this.scene)) img.setTexture(tintedTexture(this.scene, 'fx-glow', hexOf(colour)));
    else img.setTint(colour);
  }

  private shine(i: number, x: number, y: number, w: number, h: number, colour: number, alpha: number, depth: number): void {
    const img = this.light(i);
    this.colour(img, colour);
    img.setPosition(x, y).setDisplaySize(w, h).setAlpha(alpha).setDepth(depth).setVisible(alpha > 0.01);
  }

  /** A hat on a lamp whose hook is at `x`, `y`, leaning `turn` (degrees); or on its way off it, `off` of the way (0 to 1); none, null. */
  wear(name: LobbyHat, off: number | null, x: number, y: number, size: number, turn: number, depth: number, side: 1 | -1 = 1): void {
    const img = this.hat(name);
    if (!img) return;
    img.setVisible(off !== null);
    if (off === null) return;
    const w = HAT_WORN[name];
    const r = (turn * Math.PI) / 180;
    // Off: up in a high arc, over and over, and down past where it was.
    const up = 210 * Math.sin(Math.min(1, off * 1.05) * Math.PI) - 60 * off * off;
    const hx = x - Math.sin(r) * w.down * size + side * 170 * off;
    const hy = y + Math.cos(r) * w.down * size - up;
    img.setOrigin(w.origin.x, w.origin.y).setPosition(hx, hy).setAngle(turn + side * (w.turn + 540 * off)).setScale((img.getData('size') as number) * w.size * size).setAlpha(Math.min(1, (1 - off) * 4)).setDepth(off > 0 ? this.depth.over : depth);
  }

  /**
   * The pile's own leaves in front of the lamp that stands in it, cut out of the pile's picture, bulging as it
   * comes up; and its light out between them. `up` 0 to 1; `here`: the pile is.
   */
  pile(now: number, up: number, light: number, tremble: number, colour: number, painted: Phaser.GameObjects.Image | null, here: boolean, calm: boolean): void {
    if (!this.lip && painted) this.lip = this.cutLip(painted);
    const shake = calm ? 0 : (0.4 + tremble) * Math.sin(now / 46);
    this.lip?.setVisible(here && light > 0)
      .setPosition(PILE.bell + shake * 2.4, PILE.y + 38)
      .setScale(LIP.k * (1 + 0.05 * up), LIP.k * (1 + 0.16 * up + 0.02 * shake))
      .setDepth(PILE.y + 0.4);
    const beat = calm ? 1 : 0.88 + 0.12 * Math.sin(now / 340);
    this.shine(0, PILE.bell + 6, PILE.y - 30, 400, 230, colour, 0.5 * light * beat, PILE.y - 0.2);
    this.shine(1, PILE.bell - 4, PILE.y + 26, 300, 96, colour, 0.42 * light * beat, PILE.y + 0.5);
    this.shine(2, PILE.bell, PILE.y - 4, 130, 64, 0xfff4d8, 0.34 * light * beat, PILE.y - 0.1);
  }

  hidePile(): void {
    this.lip?.setVisible(false);
    for (const i of [0, 1, 2]) this.lights[i]?.setVisible(false);
  }

  /** A mound of the pile's leaves, its top edge as uneven as leaves are. */
  private cutLip(painted: Phaser.GameObjects.Image): Phaser.GameObjects.Image | null {
    const key = 'lobby-pile-lip';
    if (!this.scene.textures.exists(key)) {
      const src = painted.texture.getSourceImage() as HTMLImageElement;
      const c = this.scene.textures.createCanvas(key, LIP.w * 2, LIP.h * 2);
      if (!c || !src.width) return null;
      const g = c.context;
      // The pile's picture is as wide as its box: its px to a room px.
      const k = src.width / LIP.of;
      g.fillStyle = '#000';
      for (const [x, y, w, h, turn] of LIP.leaves) {
        g.beginPath();
        g.ellipse(x * 2, y * 2, w * 2, h * 2, (turn * Math.PI) / 180, 0, Math.PI * 2);
        g.fill();
      }
      g.globalCompositeOperation = 'source-in';
      g.drawImage(src, LIP.x * k, LIP.y * k, LIP.w * k, LIP.h * k, 0, 0, LIP.w * 2, LIP.h * 2);
      c.refresh();
    }
    return this.scene.add.image(0, 0, key).setOrigin(0.5, 1);
  }

  /** Leaves thrown up out of the pile, or off whatever it hid in. */
  burst(x: number, y: number, texture: string): void {
    const e = this.scene.add
      .particles(x, y, texture, {
        emitting: false,
        speed: { min: 120, max: 340 },
        angle: { min: 215, max: 325 },
        gravityY: 420,
        rotate: { start: 0, end: 460 },
        scale: { start: 0.85, end: 0.55 },
        alpha: { values: [1, 1, 0] },
        lifespan: { min: 900, max: 1600 },
        tint: [0xf2a63e, 0xfac454, 0xe27a2c, 0xc65f2c],
      })
      .setDepth(y + 60);
    e.explode(26);
    this.scene.time.delayedCall(1700, () => e.destroy());
  }

  /** The leaf at the screen's edge that points to `to`; gone while that is on the screen, or there is nothing to point to. */
  point(now: number, to: Vec2 | null, colour: number, calm: boolean): void {
    const cam = this.scene.cameras.main;
    const z = cam.zoom;
    const view = { w: cam.width / z, h: cam.height / z };
    const at = to ? wayTo({ x: cam.scrollX + cam.width / 2 - view.w / 2, y: cam.scrollY + cam.height / 2 - view.h / 2, ...view }, z, to) : null;
    if (!at) {
      this.way?.leaf.setVisible(false);
      this.way?.light.setVisible(false);
      return;
    }
    const leaf = this.way?.leaf ?? this.hat('leaf', 'way');
    if (!leaf) return;
    this.way ??= { leaf, light: this.scene.add.image(0, 0, 'fx-glow') };
    const { light } = this.way;
    this.colour(light, colour);
    // It tugs that way, as if on a string, and lets go.
    const tug = calm ? 0 : Math.max(0, Math.sin(now / 260)) * 16;
    const r = (at.turn * Math.PI) / 180;
    const x = at.x + (Math.cos(r) * tug) / z;
    const y = at.y + (Math.sin(r) * tug) / z;
    // Its tip is painted downward.
    leaf.setVisible(true).setOrigin(0.5, 0.5).setPosition(x, y).setAngle(at.turn - 90 + (calm ? 0 : 7 * Math.sin(now / 190))).setScale(((leaf.getData('size') as number) * 0.62) / z).setDepth(this.depth.over + 1);
    light.setVisible(true).setPosition(x, y).setDisplaySize(124 / z, 124 / z).setAlpha(0.55).setDepth(this.depth.over + 0.9);
  }

  /** The day's hidden light, wherever it is. */
  day(now: number, f: DayFrame, colour: number, species: SpeciesId, calm: boolean): void {
    const s = HIDE_SPOTS[f.place];
    const shown = f.shown > 0.01;
    if (!shown) {
      this.bell?.box.setVisible(false);
      return;
    }
    const found = f.hat === null || f.hat > 0;
    // On the warm air it goes round and round; anywhere else it stays put, or thinks it does.
    const round = f.place === 'air' && !calm ? { x: 105 * Math.cos(now / 900), y: 34 * Math.sin(now / 900) + 18 * Math.sin(now / 640) } : { x: 0, y: 0 };
    const shake = calm ? 0 : f.shiver * Math.sin(now / 21) * 3;
    const turn = s.tilt + shake + (calm ? 0 : (f.place === 'air' ? 16 : 2.6) * Math.sin(now / (f.place === 'air' ? 700 : 520)));
    const x = s.at.x + round.x;
    const y = s.at.y + s.drop * (1 - f.up) * 1.5 - f.jump + round.y;
    this.bell ??= new LampBell(this.scene, x, y, s.size, s.depth);
    const under = f.place === 'pool' && !found;
    const open = found ? 1 : 0.2 + 0.65 * Math.max(0, Math.min(1, (f.up - 0.5) / 0.3));
    this.bell.box.setPosition(x, y).setDepth(f.jump > 0 && found ? Math.max(s.depth, 1500) : s.depth);
    // Whose light it is shows only once it is found: an owl on it before that would be one shut in.
    this.bell.set({ open, colour, species: found ? species : null, light: 0.6 + 0.4 * f.up, turn, hop: 0, alpha: f.shown * (under ? 0.72 : 1) });
    if (f.place === 'board') this.pinned(f, x, y, s.size, turn, s.depth);
    else this.wear(HIDE_SPOTS[f.place].hat, f.hat, x, y, s.size, turn, s.depth + 0.05);
    this.givesOff(now, f, colour, x, y, calm);
  }

  /** On the board it holds one of the leaves up in front of itself, and looks round it. */
  private pinned(f: DayFrame, x: number, y: number, size: number, turn: number, depth: number): void {
    const img = this.hat('leaf');
    if (!img) return;
    if (f.hat === null || f.hat > 0) {
      this.wear('leaf', f.hat, x, y, size, turn, depth + 0.05);
      return;
    }
    const aside = Math.max(0, (f.up - 0.4) / 0.6);
    img.setVisible(true).setOrigin(0.5, 0.2).setPosition(x - 26 * aside, y + 40 * size).setAngle(-6 - 30 * aside).setScale((img.getData('size') as number) * 1.15 * size).setAlpha(1).setDepth(depth + 0.05);
  }

  /** What light comes out round what it is behind. */
  private givesOff(now: number, f: DayFrame, colour: number, x: number, y: number, calm: boolean): void {
    const k = f.shown * (0.75 + (calm ? 0 : 0.25 * Math.sin(now / 380)));
    const s = HIDE_SPOTS[f.place];
    if (f.place === 'log') {
      // Hollow: out at the open end, and through to the other, and up over the top.
      this.shine(0, 2912, 1740, 126, 104, colour, 0.7 * k, 1793.2);
      this.shine(1, 2884, 1794, 220, 54, colour, 0.36 * k, 1793.1);
      this.shine(2, 3388, 1726, 76, 72, colour, 0.36 * k, 1792.9);
    } else if (f.place === 'pool') {
      this.shine(0, x, y + 78, 400, 190, colour, 0.66 * k, s.depth - 0.01);
      for (const i of [0, 1]) {
        // Two bubbles, one after the other: it is holding its breath.
        const t = (now / 1700 + i * 0.5) % 1;
        this.shine(1 + i, x + 34 - i * 58 + 5 * Math.sin(now / 160 + i), y + 40 - 62 * t, 15 + 9 * t, 15 + 9 * t, 0xe8fbff, calm ? 0 : 0.95 * f.shown * Math.sin(t * Math.PI), s.depth + 0.06);
      }
    } else if (f.place === 'nest') {
      this.shine(0, x - 30, y + 96, 300, 170, colour, 0.6 * k, s.depth - 0.01);
      this.shine(1, 1945, 2540, 210, 100, colour, 0.36 * k, 2612.2);
    } else this.shine(0, x, y + 80 * s.size, 260, 240, colour, 0.34 * k, s.depth - 0.01);
  }

  /** Leaves out the hat of the lamp in the leaves. */
  bare(): void {
    this.hats.get('worn:leaf')?.setVisible(false);
  }
}

/** The mound of leaves cut from the pile's picture: where from (room px in its box, `of` wide), how big it is drawn, and the leaves its edge is made of. */
const LIP = {
  of: 640,
  x: 196,
  y: 104,
  w: 260,
  h: 130,
  k: 0.5,
  leaves: [
    [130, 104, 116, 30, 0],
    [130, 78, 84, 40, 0],
    [66, 74, 30, 12, -28],
    [92, 50, 30, 12, -40],
    [120, 40, 26, 11, 12],
    [150, 42, 30, 12, -14],
    [178, 56, 28, 12, 34],
    [204, 78, 30, 12, 22],
    [40, 96, 30, 12, -14],
    [222, 100, 28, 12, 16],
  ],
} as const;
