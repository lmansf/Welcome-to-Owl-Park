/**
 * How the new lobby draws the sprig of the tree's root (sprig.ts), and the root itself, humping the grass from the
 * tree's painted ones to it. Its bark is one painted picture in short lengths laid along its bend, so it is as
 * supple as a shoot and still painted; what blushes is the same bark painted pink, length by length from the tip.
 * It is lit as an owl is, by the ground where it stands (`light`, a tint): on the Canvas renderer in copies of its
 * picture, a coarse step of light to each. All of it is one picture (LOBBY3_SPRIG) but its flower.
 */
import type Phaser from 'phaser';
import { LOBBY3_LAYERS, LOBBY3_SPRIG, LOBBY3_SPRIG_BARK, LOBBY3_SPRIG_FRAMES, LOBBY3_TUFT_FRAMES, LOBBY3_TUFT_SHEET, type LampFrameName, type SprigFrameName, type SprigHue, type Vec2 } from '@owl-park/shared';
import { hexOf, onCanvas, tintedTexture } from './canvasTint';
import { lampImage } from './lampBell';
import { Limb, along, bones, hangs, poseOf, type SprigAct, type SprigPlace, type SprigPose } from './sprig';

const BARK = LOBBY3_SPRIG_BARK;
/** Its leaves: which length of bark each grows from, which side, how it stands off it (degrees) and how big. */
const LEAVES = [
  { at: 3, side: 1, off: 52, size: 0.8 },
  { at: 5, side: -1, off: 56, size: 0.92 },
  { at: 7, side: 1, off: 50, size: 0.74 },
] as const;
/** The two broad leaves at its tip, that it holds a lamp out on or folds over it: how big, how far either side of where the lamp hangs and under that they grow (room px), and how they turn from straight down (degrees), wide open and folded. */
const PALMS = { size: 1.5, off: 17, down: 6, open: 88, folded: -27 } as const;
/** How big its curl is to its picture. */
const CURLS = 1.24;
/** Its blush: how much of the ground's light a blushed part leaves out, the light it gives off itself, on the ground under everybody, and the colour its leaves go. */
const BLUSH = { own: 0.65, glow: 0xff9db4, w: 330, h: 300, alpha: 0.45, depth: -0.68, leaf: '#ff8fa6' } as const;
/** The flower it wears: on which length, how far off it (room px), how big, which way. */
const FLOWER = { at: 6, off: -9, size: 0.62, kind: 'blossom-3', turn: 14 } as const satisfies { kind: LampFrameName } & Record<string, unknown>;
/** How long a hump of root is (room px), and how near the next lies. */
const HUMP = { long: 124, apart: 88 } as const;
/** Lights that run along under the grass, as sap does, from the tree to its hand. */
const PULSES = 3;

const ready = (scene: Phaser.Scene) => scene.textures.exists(LOBBY3_SPRIG.key);

/** Light in steps coarse enough that few copies of the picture are made for them; `own` (0 to 1) leaves so much of it out. */
export function lightStep(tint: number, own = 0): number {
  const ch = (s: number) => {
    const v = ((tint >> s) & 255) / 255;
    return Math.min(255, Math.round(((1 - (1 - v ** 1.5) * (1 - own)) * 255) / 32) * 32);
  };
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Puts one of the sheet's pictures on an image, in a light. */
function wear(scene: Phaser.Scene, img: Phaser.GameObjects.Image, name: string, f: { x: number; y: number; w: number; h: number }, tint: number): void {
  const white = tint === 0xffffff;
  const key = !white && onCanvas(scene) ? tintedTexture(scene, LOBBY3_SPRIG.key, hexOf(tint)) : LOBBY3_SPRIG.key;
  if (img.texture.key !== key || img.frame.name !== name) {
    frameOf(scene, name, f, { key, w: LOBBY3_SPRIG.w });
    img.setTexture(key, name);
  }
  if (!onCanvas(scene)) img.setTint(tint);
}

/** Its leaf blushed, as a picture of its own: the same leaf, painted over in rose. */
function blushedLeaf(scene: Phaser.Scene): string {
  const key = 'lobby-sprig-leaf-rose';
  if (scene.textures.exists(key)) return key;
  const f = LOBBY3_SPRIG_FRAMES.leaf;
  const src = scene.textures.get(LOBBY3_SPRIG.key).getSourceImage() as HTMLImageElement;
  const k = src.width / LOBBY3_SPRIG.w;
  const c = scene.textures.createCanvas(key, f.w * k, f.h * k);
  if (!c) return LOBBY3_SPRIG.key;
  const g = c.context;
  const draw = () => g.drawImage(src, f.x * k, f.y * k, f.w * k, f.h * k, 0, 0, f.w * k, f.h * k);
  draw();
  for (const [how, colour] of [['color', BLUSH.leaf], ['soft-light', '#ffe3e6']] as const) {
    g.globalCompositeOperation = how;
    g.fillStyle = colour;
    g.fillRect(0, 0, f.w * k, f.h * k);
  }
  g.globalCompositeOperation = 'destination-in';
  draw();
  g.globalCompositeOperation = 'source-over';
  c.refresh();
  return key;
}

function frameOf(scene: Phaser.Scene, name: string, f: { x: number; y: number; w: number; h: number }, sheet: { key: string; w: number } = LOBBY3_SPRIG): { name: string; k: number } {
  const tex = scene.textures.get(sheet.key);
  const k = tex.get('__BASE').width / sheet.w;
  if (!tex.has(name)) tex.add(name, 0, f.x * k, f.y * k, f.w * k, f.h * k);
  return { name, k };
}

/** One of the sheet's pictures, at its size in the room (`size` 1); none while the sheet has not loaded. */
export function sprigImage(scene: Phaser.Scene, name: SprigFrameName, px = 2): Phaser.GameObjects.Image | null {
  if (!ready(scene)) return null;
  const f = frameOf(scene, name, LOBBY3_SPRIG_FRAMES[name]);
  return scene.add.image(0, 0, LOBBY3_SPRIG.key, f.name).setScale(1 / (px * f.k)).setVisible(false);
}

/** A clump of the lobby's own grass, its foot at the image's place. */
export function clump(scene: Phaser.Scene, name: 'low' | 'broad', gold: boolean): Phaser.GameObjects.Image | null {
  if (!scene.textures.exists(LOBBY3_LAYERS.tufts)) return null;
  const n = `${name}-${gold ? 'gold' : 'cool'}` as const;
  const f = LOBBY3_TUFT_FRAMES[n];
  const { k } = frameOf(scene, n, f, { key: LOBBY3_LAYERS.tufts, w: LOBBY3_TUFT_SHEET.w });
  return scene.add.image(0, 0, LOBBY3_LAYERS.tufts, n).setOrigin(0.5, 1 - 10 / f.h).setScale(1 / k).setData('size', 1 / k).setVisible(false);
}

export interface SprigLook {
  act: SprigAct;
  at: SprigPlace;
  depth: number;
  /** How far down from its tip it has blushed, 0 to 1; trembling, 0 to 1. */
  pink: number;
  tremble?: number;
  /** What it has wears a hat of its own: its broad leaves stay beside it, not over that. */
  capped?: boolean;
  /** Its tip is where the lamp is to be, wherever that goes. */
  grip?: boolean;
  /** So much of it is out, whatever its act's own way of coming up (0 to 1). */
  shown?: number;
  /** The light of the ground it stands on (a tint; none, as painted). */
  light?: number;
  /** No grass at its foot: it grows out of a bough, or the bark. */
  bare?: boolean;
}

export class SprigView {
  private readonly bark: Phaser.GameObjects.Image[] = [];
  private curl: Phaser.GameObjects.Image | null = null;
  private readonly leaves: Phaser.GameObjects.Image[] = [];
  private flower: Phaser.GameObjects.Image | null = null;
  private readonly palms: Phaser.GameObjects.Image[] = [];
  private foot: { cool: Phaser.GameObjects.Image | null; gold: Phaser.GameObjects.Image | null } = { cool: null, gold: null };
  private rosy: Phaser.GameObjects.Image | null = null;
  private hand: 1 | -1 = 1;
  /** Where a lamp hangs from its curl just now (room px), however it is on its way; and how much of it is out. */
  readonly hook = { x: 0, y: 0, shown: 0 };
  private readonly limb = new Limb();
  private scaleOf = 1;
  private up = false;

  constructor(private readonly scene: Phaser.Scene) {}

  private make(): boolean {
    if (this.bark.length) return true;
    if (!ready(this.scene)) return false;
    for (const [hue, y] of Object.entries(BARK.rows)) for (let i = 0; i < BARK.n; i++) this.scaleOf = 1 / (LOBBY3_SPRIG.scale * frameOf(this.scene, `${hue}-${i}`, { x: i * BARK.step, y, w: BARK.w, h: BARK.h }).k);
    for (let i = 0; i < BARK.n; i++) this.bark.push(this.scene.add.image(0, 0, LOBBY3_SPRIG.key, `bark-${i}`).setVisible(false));
    this.curl = sprigImage(this.scene, 'curl-bark')!.setOrigin(12 / 104, 30 / 96);
    for (const _ of LEAVES) this.leaves.push(sprigImage(this.scene, 'leaf')!.setOrigin(0.05, 0.5));
    for (const _ of [-1, 1]) this.palms.push(sprigImage(this.scene, 'leaf')!.setOrigin(0.05, 0.5));
    // Its blush gives off a little light of its own, laid over the ground behind it.
    this.rosy = this.scene.add.image(0, 0, onCanvas(this.scene) ? tintedTexture(this.scene, 'fx-glow', hexOf(BLUSH.glow)) : 'fx-glow').setVisible(false);
    if (!onCanvas(this.scene)) this.rosy.setTint(BLUSH.glow);
    this.flower = lampImage(this.scene, FLOWER.kind, { x: 60, y: 60 }).setVisible(false);
    this.flower.setData('size', this.flower.scaleX);
    this.foot = { cool: clump(this.scene, 'low', false), gold: clump(this.scene, 'low', true) };
    return true;
  }

  /** How it stands just now. */
  get pose(): SprigPose | null {
    return this.up ? this.limb.pose : null;
  }

  set(now: number, look: SprigLook, calm: boolean): SprigPose | null {
    const to = poseOf(look.act, look.at, now, calm);
    if (look.act === 'gone' && (this.limb.pose?.shown ?? 0) <= 0.01) {
      this.hide();
      this.hook.shown = 0;
      return null;
    }
    if (!this.make()) return null;
    this.up = true;
    const { size } = look.at;
    if (look.shown !== undefined && look.act !== 'gone') to.shown = look.shown;
    const p = this.limb.tick(now, to, look.grip ?? false, calm, look.shown === undefined ? 3.2 : 12);
    const light = look.light ?? 0xffffff;
    const lit = { plain: lightStep(light), pink: lightStep(light, BLUSH.own) };
    const inLight = (h: SprigHue) => (h === 'bark' ? lit.plain : lit.pink);
    const shake = calm ? 0 : (look.tremble ?? 0) * 3 * Math.sin(now / 21);
    const line = bones(shake ? { ...p, tip: { x: p.tip.x + shake, y: p.tip.y } } : p, BARK.n);
    const hue = (k: number): SprigHue => {
      // From its tip (k 1) down to its foot (k 0).
      const on = look.pink * 1.35 - (1 - k);
      return on > 0.28 ? 'pink' : on > 0.08 ? 'half' : 'bark';
    };
    // Coming up, it is a thin shoot first.
    const thick = this.scaleOf * size * 1.22 * (0.45 + 0.55 * Math.min(1, p.shown));
    const real = BARK.step - 2 * BARK.lap;
    line.forEach((b, i) => {
      const h = hue(i / BARK.n);
      wear(this.scene, this.bark[i]!, `${h}-${i}`, { x: i * BARK.step, y: BARK.rows[h], w: BARK.w, h: BARK.h }, inLight(h));
      const long = Math.max(2, b.long);
      this.bark[i]!
        .setVisible(p.shown > 0.02)
        .setPosition(b.x, b.y)
        .setAngle(b.turn)
        .setScale(((long * (BARK.w / (real + 2))) / BARK.w) * (this.scaleOf * LOBBY3_SPRIG.scale), thick)
        .setDepth(look.depth + i * 0.0001);
    });
    const end = line[line.length - 1]!;
    // Which way round its curl goes: it does not turn over for a tip that only trembles about straight down.
    const over = Math.cos((end.turn * Math.PI) / 180);
    if (Math.abs(over) > 0.2 || this.hook.shown <= 0.02) this.hand = over >= 0 ? 1 : -1;
    const hands = this.hand;
    const at = p.shown < 1 ? { x: end.x + (Math.cos((end.turn * Math.PI) / 180) * end.long) / 2, y: end.y + (Math.sin((end.turn * Math.PI) / 180) * end.long) / 2 } : { x: p.tip.x + shake, y: p.tip.y };
    const grownCurl = size * Math.min(1, p.shown * 1.4);
    const top = hue(1);
    wear(this.scene, this.curl!, `curl-${top}`, LOBBY3_SPRIG_FRAMES[`curl-${top}`], inLight(top));
    this.curl!
      .setVisible(p.shown > 0.1)
      .setPosition(at.x, at.y)
      .setAngle(end.turn)
      .setScale(this.scaleOf * CURLS * grownCurl, this.scaleOf * CURLS * hands * grownCurl)
      .setDepth(look.depth + 0.002);
    // Whatever it holds hangs from there, wherever its spring has it.
    Object.assign(this.hook, hangs(at, end.turn, hands, grownCurl), { shown: p.shown });
    const leaf = (img: Phaser.GameObjects.Image, on: boolean) => {
      if (!on) return wear(this.scene, img, 'leaf', LOBBY3_SPRIG_FRAMES.leaf, lit.plain);
      const key = blushedLeaf(this.scene);
      const lay = onCanvas(this.scene) && lit.pink !== 0xffffff ? tintedTexture(this.scene, key, hexOf(lit.pink)) : key;
      if (img.texture.key !== lay) img.setTexture(lay);
      if (!onCanvas(this.scene)) img.setTint(lit.pink);
    };
    // Its two broad leaves: wide open under its curl, or closed over what hangs there.
    this.palms.forEach((img, i) => {
      const s = i ? 1 : -1;
      const flutter = calm ? 0 : 3 * Math.sin(now / 510 + i * 2.1) + (look.tremble ?? 0) * 6 * Math.sin(now / 24 + i * 2);
      const turn = 90 - s * (PALMS.open + (PALMS.folded - PALMS.open) * p.fold * (look.capped ? 0.2 : 1)) + flutter;
      const grown = Math.max(0, Math.min(1, (p.shown - 0.5) * 3));
      leaf(img, look.pink > 0.3);
      img.setVisible(grown > 0.02).setPosition(this.hook.x + s * PALMS.off * size, this.hook.y + PALMS.down * size).setAngle(turn).setScale(this.scaleOf * size * PALMS.size * grown, this.scaleOf * size * PALMS.size * grown * (s > 0 ? 1 : -1)).setDepth(look.depth + 0.007 + i * 0.001);
    });
    const blush = Math.max(0, Math.min(1, (look.pink - 0.25) / 0.6)) * p.shown;
    const mid = line[7]!;
    this.rosy!.setVisible(blush > 0.02).setPosition((mid.x + this.hook.x) / 2, (mid.y + this.hook.y) / 2 + 20).setDisplaySize(BLUSH.w * size, BLUSH.h * size).setAlpha(BLUSH.alpha * blush).setDepth(BLUSH.depth);
    LEAVES.forEach((l, i) => {
      const b = line[l.at]!;
      const flutter = calm ? 0 : 4 * Math.sin(now / 430 + i * 1.7) + (look.tremble ?? 0) * 9 * Math.sin(now / 26 + i);
      // Held out from the bark, or hanging down off it.
      const held = b.turn + l.side * l.off * Math.max(0.55, p.perk) + flutter;
      const hung = 90 - l.side * 14 + flutter;
      const k = Math.max(0, Math.min(1, p.perk * 1.5));
      const turn = hung + ((((held - hung) % 360) + 540) % 360 - 180) * k;
      const grown = Math.max(0, Math.min(1, (p.shown - 0.35 - i * 0.08) * 3));
      leaf(this.leaves[i]!, look.pink * 1.35 - (1 - l.at / BARK.n) > 0.28);
      this.leaves[i]!.setVisible(grown > 0.02).setPosition(b.x, b.y).setAngle(turn).setScale(this.scaleOf * size * 1.18 * l.size * grown).setDepth(look.depth + (i % 2 ? 0.004 : -0.001));
    });
    const b = line[FLOWER.at]!;
    const r = ((b.turn + 90) * Math.PI) / 180;
    this.flower!
      .setVisible(p.shown > 0.6)
      .setPosition(b.x + Math.cos(r) * FLOWER.off * size, b.y + Math.sin(r) * FLOWER.off * size)
      .setAngle(b.turn + FLOWER.turn)
      .setScale((this.flower!.getData('size') as number) * FLOWER.size * size * Math.min(1, (p.shown - 0.6) * 4))
      .setDepth(look.depth + 0.005);
    // The grass at its foot, in the colour it has there.
    const gold = ((light >> 16) & 255) > (light & 255);
    for (const [img, on] of [[this.foot.cool, !gold], [this.foot.gold, gold]] as const) img?.setVisible(on && !look.bare && p.shown > 0.05).setPosition(p.root.x, p.root.y + 9).setScale((img.getData('size') as number) * 0.62 * size).setDepth(look.depth + 0.006);
    return p;
  }

  hide(): void {
    if (!this.up) return;
    this.up = false;
    for (const img of [...this.bark, ...this.leaves, ...this.palms, this.flower, this.curl, this.rosy, this.foot.cool, this.foot.gold]) img?.setVisible(false);
  }
}

/** The root under the grass, from the tree to its sprig. */
export class RootView {
  private readonly humps: Phaser.GameObjects.Image[] = [];
  private readonly lights: Phaser.GameObjects.Image[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly most: number,
    private readonly depth: number,
    private readonly glow: () => Phaser.GameObjects.Image,
  ) {}

  /**
   * `grown`: how much of it is up, from the tree on (0 to 1), or, `sinks`, all of it at once going under: it is never left
   * lying there cut short. `runs`: how far home the blush has run, from the sprig; `sap`: how bright what runs in it; `light`:
   * the ground's at a place (a tint).
   */
  set(now: number, way: readonly Vec2[], grown: number, runs: number, sap: number, calm: boolean, sinks = false, light: (p: Vec2) => number = () => 0xffffff): void {
    if (grown <= 0.01 || !ready(this.scene)) return this.hide();
    const all = way.slice(1).reduce((a, p, i) => a + Math.hypot(p.x - way[i]!.x, p.y - way[i]!.y), 0);
    const n = Math.max(1, Math.min(this.most, Math.round(all / HUMP.apart)));
    const { at, apart } = along(way, n);
    for (let i = 0; i < Math.max(n, this.humps.length); i++) {
      if (i >= n) {
        this.humps[i]!.setVisible(false);
        continue;
      }
      const kind = (i * 2) % 3;
      if (!this.humps[i]) {
        this.humps[i] = sprigImage(this.scene, `root-${kind as 0 | 1 | 2}`)!.setOrigin(0.5, 0.56).setDepth(this.depth + i * 0.0001);
        this.humps[i]!.setData('size', this.humps[i]!.scaleX);
      }
      const p = at[i]!;
      const on = sinks ? grown : Math.max(0, Math.min(1, grown * (n + 1) - i));
      // Under the trodden path it goes, and up again in the grass; its last stretch thins out into the ground.
      const under = light(p);
      const trodden = ((under >> 16) & 255) > (under & 255) + 14;
      const up = n >= 9 && trodden && i > 1 && i < n - 2 ? 0 : i === n - 1 ? 0.55 : 1;
      const rose = runs > 0 && 1 - (i + 0.5) / n < runs * 1.15;
      const size = this.humps[i]!.getData('size') as number;
      const name = `${rose ? 'rose' : 'root'}-${kind as 0 | 1 | 2}` as const;
      wear(this.scene, this.humps[i]!, name, LOBBY3_SPRIG_FRAMES[name], lightStep(under, rose ? BLUSH.own : 0));
      const thick = (1.05 + 0.35 * (1 - i / n)) * (0.35 + 0.65 * on) * (rose ? 1.08 : 1) * (0.55 + 0.45 * up);
      this.humps[i]!
        .setVisible(on * up > 0.02)
        .setPosition(p.x, p.y + (1 - on) * 12 + (1 - up) * 5)
        .setAngle(p.turn)
        .setScale(size * Math.max(0.8, Math.min(1.5, (apart * 1.36) / HUMP.long)), size * thick)
        .setAlpha(Math.min(1, on * 1.6) * Math.min(1, up * 1.5));
    }
    for (let i = 0; i < PULSES; i++) {
      const img = (this.lights[i] ??= this.glow().setDepth(this.depth + 0.01));
      const k = calm ? (i + 0.5) / PULSES : (now / 2600 + i / PULSES) % 1;
      const p = at[Math.min(n - 1, Math.floor(k * n))]!;
      const next = at[Math.min(n - 1, Math.floor(k * n) + 1)]!;
      const u = k * n - Math.floor(k * n);
      img.setVisible(sap > 0.02 && runs <= 0 && !sinks && k < grown).setPosition(p.x + (next.x - p.x) * u, p.y + (next.y - p.y) * u).setAlpha(0.5 * sap * Math.sin(k * Math.PI));
    }
  }

  hide(): void {
    for (const img of [...this.humps, ...this.lights]) img.setVisible(false);
  }
}
