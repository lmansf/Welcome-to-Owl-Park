/**
 * How the new lobby draws a hidden light (hideSpots.ts): what it wears, the leaves it stands behind in the pile, the
 * light that comes out round whatever it is behind, the sprig that stands by it (sprigView.ts), and, while it is off the screen, one leaf at the screen's edge
 * that points the way to it, lit in the owl's own colour.
 */
import type Phaser from 'phaser';
import { LOBBY3_HATS, LOBBY3_HAT_FRAMES, LOBBY3_LOGLIGHT, type LobbyHat, type Vec2 } from '@owl-park/shared';
import { hexOf, onCanvas, tintedTexture } from './canvasTint';
import { HIDE_SPOTS, PILE, wayTo, type DayFrame } from './hideSpots';
import { LampBell } from './lampBell';
import { rootWay } from './sprig';
import { RootView, SprigView, sprigImage } from './sprigView';

const SHEET = LOBBY3_HATS;
/** Where a hat sits: its own place that is held (a share of its picture), and that place's way down from the lamp's hook (room px at size 1); and its turn (degrees). */
export const HAT_WORN: Readonly<Record<LobbyHat, { origin: Vec2; down: number; turn: number; size: number }>> = {
  leaf: { origin: { x: 0.49, y: 0.12 }, down: -24, turn: -13, size: 1.12 },
  cup: { origin: { x: 0.5, y: 0.98 }, down: 44, turn: 7, size: 1 },
  lily: { origin: { x: 0.5, y: 0.5 }, down: 26, turn: 0, size: 1.2 },
  twig: { origin: { x: 0.46, y: 0.6 }, down: 20, turn: 30, size: 1.5 },
  petal: { origin: { x: 0.5, y: 0.6 }, down: 34, turn: -10, size: 1.7 },
};
/** The day's light: gold, and nobody's yet. */
export const DAY_GOLD = 0xffcf6e;
export class HideView {
  private readonly hats = new Map<string, Phaser.GameObjects.Image>();
  private bell: LampBell | null = null;
  private readonly lights: Phaser.GameObjects.Image[] = [];
  private lip: Phaser.GameObjects.Image | null = null;
  private way: { leaf: Phaser.GameObjects.Image; light: Phaser.GameObjects.Image } | null = null;
  private logLight: Phaser.GameObjects.Image | null = null;
  private readonly sprig: SprigView;
  private readonly root: RootView;
  private grown = 0;
  /** Where the day's light burns in its flower, as last seen (room px): it leaves from there. */
  heart: Vec2 = { x: 0, y: 0 };
  private seenAt = 0;
  private readonly tints = new Map<Phaser.GameObjects.Image, number>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: { over: number; line: number },
    glow: () => Phaser.GameObjects.Image,
    /** The light the ground throws at a place (a tint), for the sprig and its root. */
    private readonly lit: (p: Vec2) => number = () => 0xffffff,
  ) {
    this.sprig = new SprigView(scene);
    this.root = new RootView(scene, 6, depth.line, glow);
  }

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
    // Where it lies in the picture under it, so nothing shows of the cut; only its top heaves a little.
    this.lip?.setVisible(here && light > 0)
      .setPosition(LIP.at.x + shake * 0.6, LIP.at.y + LIP.h)
      .setScale(0.5, 0.5 * (1 + 0.014 * up + 0.006 * shake))
      .setDepth(PILE.y + 0.4);
    const beat = calm ? 1 : 0.88 + 0.12 * Math.sin(now / 340);
    this.shine(0, PILE.bell + 6, PILE.y - 60, 420, 280, colour, 0.5 * light * beat, PILE.y - 0.2);
    this.shine(1, PILE.bell + 4, PILE.y + 10, 320, 150, colour, 0.4 * light * beat, PILE.y + 0.5);
    this.shine(2, PILE.bell, PILE.y - 4, 130, 64, 0xfff4d8, 0.34 * light * beat, PILE.y - 0.1);
  }

  hidePile(): void {
    this.lip?.setVisible(false);
    for (const i of [0, 1, 2]) this.lights[i]?.setVisible(false);
  }

  /** The side of the pile the lamp stands behind, cut out of the pile's picture along the pile's own edge. */
  private cutLip(painted: Phaser.GameObjects.Image): Phaser.GameObjects.Image | null {
    const key = 'lobby-pile-lip';
    if (!this.scene.textures.exists(key)) {
      const src = painted.texture.getSourceImage() as HTMLImageElement;
      const c = this.scene.textures.createCanvas(key, LIP.w * 2, LIP.h * 2);
      if (!c || !src.width) return null;
      const g = c.context;
      // The pile's picture is as wide as its box: its px to a room px.
      const k = src.width / LIP.of;
      g.drawImage(src, 0, 0, LIP.w * k, LIP.h * k, 0, 0, LIP.w * 2, LIP.h * 2);
      // Over the middle of the pile it thins away, on the same leaves.
      const fade = g.createLinearGradient(LIP.w * 1.7, 0, LIP.w * 2, 0);
      fade.addColorStop(0, 'rgba(0,0,0,0)');
      fade.addColorStop(1, 'rgba(0,0,0,1)');
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = fade;
      g.fillRect(0, 0, LIP.w * 2, LIP.h * 2);
      c.refresh();
    }
    return this.scene.add.image(0, 0, key).setOrigin(0, 1);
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
    leaf.setVisible(true).setOrigin(0.5, 0.5).setPosition(x, y).setAngle(at.turn - 90 + (calm ? 0 : 7 * Math.sin(now / 190))).setScale(((leaf.getData('size') as number) * 0.34) / z).setDepth(this.depth.over + 1);
    light.setVisible(true).setPosition(x, y).setDisplaySize(124 / z, 124 / z).setAlpha(0.55).setDepth(this.depth.over + 0.9);
  }

  /** The day's hidden light, wherever it is, and the sprig that hid it. `owl`: where the visitor's is. */
  day(now: number, f: DayFrame, owl: Vec2, calm: boolean): void {
    const s = HIDE_SPOTS[f.place];
    const found = f.hat === null || f.hat > 0;
    // On the warm air it goes round and round; anywhere else it stays put, or thinks it does.
    const round = f.place === 'air' && !calm ? { x: 105 * Math.cos(now / 900), y: 34 * Math.sin(now / 900) + 18 * Math.sin(now / 640) } : { x: 0, y: 0 };
    const want = { x: s.at.x + round.x, y: s.at.y + s.drop * (1 - f.up) * 1.5 - f.jump + round.y };
    this.twig(now, f, owl, want, calm);
    // It hangs from the sprig's curl, wherever that has got to; and is not there before it.
    const { x, y } = this.sprig.hook;
    const held = f.shown * Math.min(1, this.sprig.hook.shown * 1.5);
    if (held > 0.01) this.heart = { x, y: y + 112 * s.size };
    if (held <= 0.01) {
      this.bell?.box.setVisible(false);
      this.logLight?.setVisible(false);
      for (const i of [0, 1, 2]) this.lights[i]?.setVisible(false);
      for (const hat of ['leaf', 'cup', 'lily', 'twig', 'petal'] as const) this.hats.get(`worn:${hat}`)?.setVisible(false);
      return;
    }
    const shake = calm ? 0 : f.shiver * Math.sin(now / 21) * 3;
    const turn = s.tilt + shake + (calm ? 0 : (f.place === 'air' ? 16 : 2.6) * Math.sin(now / (f.place === 'air' ? 700 : 520)));
    this.bell ??= new LampBell(this.scene, x, y, s.size, s.depth);
    const under = f.place === 'pool' && !found;
    const open = found ? 1 : 0.2 + 0.65 * Math.max(0, Math.min(1, (f.up - 0.5) / 0.3));
    this.bell.box.setPosition(x, y).setScale(s.size * (f.hat === null ? 0.4 + 0.6 * f.shown : 1)).setDepth(f.jump > 0 && found ? Math.max(s.depth, 1500) : s.depth);
    // Gold, and its ring of leaves with no owl in it: it is a light for one still to come.
    this.bell.set({ open, colour: DAY_GOLD, species: null, kept: true, light: 0.6 + 0.4 * f.up, turn, hop: 0, alpha: held * (under ? 0.72 : 1) });
    if (f.place === 'board') this.pinned(f, x, y, s.size, turn, s.depth);
    else this.wear(HIDE_SPOTS[f.place].hat, f.hat, x, y, s.size, turn, s.depth + 0.05);
    this.givesOff(now, f, DAY_GOLD, x, y, calm);
  }

  /** The sprig beside it, and the end of root it comes from. */
  private twig(now: number, f: DayFrame, owl: Vec2, lamp: Vec2, calm: boolean): void {
    const { root, size, depth, home } = HIDE_SPOTS[f.place].sprig;
    const dt = this.seenAt ? Math.min(0.1, (now - this.seenAt) / 1000) : 0;
    this.seenAt = now;
    this.grown += Math.max(-dt * 1.4, Math.min(dt * 2.2, (f.act === 'gone' ? 0 : 1) - this.grown));
    if (home) this.root.set(now, rootWay(home, root), this.grown, f.hat !== 0 && f.pink > 0.5 ? (f.pink - 0.5) * 2 : 0, 0.5, calm, false, this.lit);
    // Not before the whole of its root is there.
    const act = f.act !== 'gone' && this.grown < 0.98 ? 'gone' : f.act;
    this.sprig.set(now, { act, at: { root, lamp, owl: owl.x < root.x ? -1 : 1, size }, depth, pink: f.pink, tremble: Math.max(f.shiver, f.act === 'offers' ? 0.16 : 0), light: this.lit(root), capped: f.hat !== null && f.hat > 0.2, bare: f.place === 'board' || f.place === 'nest' }, calm);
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
      // The log is hollow: it lights the inside of its open end, and the grass before that. Painted so, to lie exactly there.
      this.logLight ??= sprigImage(this.scene, 'loglight', 1);
      this.logLight?.setOrigin(0, 0).setPosition(LOBBY3_LOGLIGHT.x, LOBBY3_LOGLIGHT.y).setAlpha(Math.min(1, 0.95 * k)).setDepth(1793.2).setVisible(k > 0.01);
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

/** What the lamp stands behind: the pile's box in the room (its left top corner, `of` wide), and how much of its picture is cut out (room px). */
const LIP = { at: { x: 3440, y: 1520 }, of: 640, w: 360, h: 330 } as const;
