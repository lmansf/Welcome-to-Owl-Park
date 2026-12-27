/**
 * How the new lobby draws the sprig of the tree's root (sprig.ts), and the root itself, humping the grass from the
 * tree's painted ones to it. Its bark is one painted picture in short lengths laid along its bend, so it is as
 * supple as a shoot and still painted; what blushes is the same bark painted pink, length by length from the tip.
 * No tints and no blending: it is the same on either renderer. All of it is one picture (LOBBY3_SPRIG) but its flowers.
 */
import type Phaser from 'phaser';
import { LOBBY3_LAYERS, LOBBY3_SPRIG, LOBBY3_SPRIG_BARK, LOBBY3_SPRIG_FRAMES, LOBBY3_TUFT_FRAMES, LOBBY3_TUFT_SHEET, type LampFrameName, type SprigFrameName, type SprigHue, type Vec2 } from '@owl-park/shared';
import { lampImage } from './lampBell';
import { Limb, along, bones, poseOf, type SprigAct, type SprigPlace, type SprigPose } from './sprig';

const BARK = LOBBY3_SPRIG_BARK;
/** Its leaves: which length of bark each grows from, which side, how it stands off it (degrees) and how big. */
const LEAVES = [
  { at: 3, side: 1, off: 52, size: 0.8 },
  { at: 5, side: -1, off: 56, size: 0.92 },
  { at: 7, side: 1, off: 50, size: 0.74 },
  { at: 9, side: -1, off: 46, size: 0.56 },
] as const;
/** The flower it always wears, and those that open on it as it blushes: which length, how far off it (room px), how big, which. */
const FLOWERS: ReadonlyArray<{ at: number; off: number; size: number; kind: LampFrameName; turn: number; blush: boolean }> = [
  { at: 6, off: -9, size: 0.62, kind: 'blossom-2', turn: 14, blush: false },
  { at: 1, off: 12, size: 0.8, kind: 'blossom-3', turn: 40, blush: true },
  { at: 4, off: -13, size: 1.15, kind: 'blossom-2', turn: -30, blush: true },
  { at: 7, off: 13, size: 0.95, kind: 'blossom-2', turn: 80, blush: true },
  { at: 9, off: -11, size: 0.85, kind: 'blossom-2', turn: -70, blush: true },
];
/** How long a hump of root is (room px), and how near the next lies. */
const HUMP = { long: 124, apart: 88 } as const;
/** Lights that run along under the grass, as sap does, from the tree to its hand. */
const PULSES = 3;

const ready = (scene: Phaser.Scene) => scene.textures.exists(LOBBY3_SPRIG.key);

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
  /** Its tip is on the lamp, wherever that goes. */
  grip?: boolean;
  /** No grass at its foot: it grows out of a bough, or the bark. */
  bare?: boolean;
}

export class SprigView {
  private readonly bark: Phaser.GameObjects.Image[] = [];
  private curl: Phaser.GameObjects.Image | null = null;
  private readonly leaves: Phaser.GameObjects.Image[] = [];
  private readonly flowers: Phaser.GameObjects.Image[] = [];
  private foot: Phaser.GameObjects.Image | null = null;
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
    for (const hue of ['half', 'pink'] as const) frameOf(this.scene, `curl-${hue}`, LOBBY3_SPRIG_FRAMES[`curl-${hue}`]);
    for (const _ of LEAVES) this.leaves.push(sprigImage(this.scene, 'leaf')!.setOrigin(0.05, 0.5));
    for (const f of FLOWERS) {
      const img = lampImage(this.scene, f.kind, { x: 60, y: 60 }).setVisible(false);
      this.flowers.push(img.setData('size', img.scaleX));
    }
    this.foot = clump(this.scene, 'low', false);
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
      return null;
    }
    if (!this.make()) return null;
    this.up = true;
    const { size } = look.at;
    const p = this.limb.tick(now, to, look.grip ?? false, calm);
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
      const long = Math.max(2, b.long);
      this.bark[i]!
        .setVisible(p.shown > 0.02)
        .setFrame(`${hue(i / BARK.n)}-${i}`)
        .setPosition(b.x, b.y)
        .setAngle(b.turn)
        .setScale(((long * (BARK.w / (real + 2))) / BARK.w) * (this.scaleOf * LOBBY3_SPRIG.scale), thick)
        .setDepth(look.depth + i * 0.0001);
    });
    const end = line[line.length - 1]!;
    const hands: 1 | -1 = Math.cos((end.turn * Math.PI) / 180) >= 0 ? 1 : -1;
    this.curl!
      .setVisible(p.shown > 0.1)
      .setFrame(`curl-${hue(1)}`)
      .setPosition(p.tip.x + shake, p.tip.y)
      .setAngle(end.turn)
      .setScale(this.scaleOf * size * 1.24 * Math.min(1, p.shown * 1.4), this.scaleOf * size * 1.24 * hands * Math.min(1, p.shown * 1.4))
      .setDepth(look.depth + 0.002);
    if (p.shown < 1) this.curl!.setPosition(end.x + (Math.cos((end.turn * Math.PI) / 180) * end.long) / 2, end.y + (Math.sin((end.turn * Math.PI) / 180) * end.long) / 2);
    LEAVES.forEach((l, i) => {
      const b = line[l.at]!;
      const flutter = calm ? 0 : 4 * Math.sin(now / 430 + i * 1.7) + (look.tremble ?? 0) * 9 * Math.sin(now / 26 + i);
      // Held out from the bark, or hanging down off it.
      const held = b.turn + l.side * l.off * Math.max(0.55, p.perk) + flutter;
      const hung = 90 - l.side * 14 + flutter;
      const k = Math.max(0, Math.min(1, p.perk * 1.5));
      const turn = hung + ((((held - hung) % 360) + 540) % 360 - 180) * k;
      const grown = Math.max(0, Math.min(1, (p.shown - 0.35 - i * 0.08) * 3));
      this.leaves[i]!.setVisible(grown > 0.02).setPosition(b.x, b.y).setAngle(turn).setScale(this.scaleOf * size * 1.18 * l.size * grown).setDepth(look.depth + (i % 2 ? 0.004 : -0.001));
    });
    FLOWERS.forEach((f, i) => {
      const b = line[f.at]!;
      const r = ((b.turn + 90) * Math.PI) / 180;
      const open = f.blush ? pop((look.pink - 0.35 - i * 0.12) / 0.3) : 1;
      const img = this.flowers[i]!;
      img
        .setVisible(p.shown > 0.6 && open > 0.02)
        .setPosition(b.x + Math.cos(r) * f.off * size, b.y + Math.sin(r) * f.off * size)
        .setAngle(b.turn + f.turn)
        .setScale((img.getData('size') as number) * f.size * size * open * Math.min(1, (p.shown - 0.6) * 4))
        .setDepth(look.depth + 0.005);
    });
    const foot = this.foot;
    foot?.setVisible(!look.bare && p.shown > 0.05).setPosition(p.root.x, p.root.y + 9).setScale((foot.getData('size') as number) * 0.62 * size).setDepth(look.depth + 0.006);
    return p;
  }

  hide(): void {
    if (!this.up) return;
    this.up = false;
    for (const img of [...this.bark, ...this.leaves, ...this.flowers, this.curl, this.foot]) img?.setVisible(false);
  }
}

/** Open with a little pop, 0 to 1. */
function pop(v: number): number {
  const t = Math.max(0, Math.min(1, v));
  return t === 0 ? 0 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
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

  /** `grown`: how much of it is up, from the tree on (0 to 1); `runs`: how far home the blush has run, from the sprig; `sap`: how bright what runs in it. */
  set(now: number, way: readonly Vec2[], grown: number, runs: number, sap: number, calm: boolean): void {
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
        frameOf(this.scene, `rose-${kind}`, LOBBY3_SPRIG_FRAMES[`rose-${kind as 0 | 1 | 2}`]);
      }
      const p = at[i]!;
      const on = Math.max(0, Math.min(1, grown * (n + 1) - i));
      const rose = runs > 0 && 1 - (i + 0.5) / n < runs * 1.15;
      const size = this.humps[i]!.getData('size') as number;
      const thick = (1.05 + 0.35 * (1 - i / n)) * (0.35 + 0.65 * on) * (rose ? 1.08 : 1);
      this.humps[i]!
        .setVisible(on > 0.02)
        .setFrame(`${rose ? 'rose' : 'root'}-${kind}`)
        .setPosition(p.x, p.y + (1 - on) * 12)
        .setAngle(p.turn)
        .setScale(size * Math.max(0.8, Math.min(1.5, (apart * 1.36) / HUMP.long)), size * thick)
        .setAlpha(Math.min(1, on * 1.6));
    }
    for (let i = 0; i < PULSES; i++) {
      const img = (this.lights[i] ??= this.glow().setDepth(this.depth + 0.01));
      const k = calm ? (i + 0.5) / PULSES : (now / 2600 + i / PULSES) % 1;
      const p = at[Math.min(n - 1, Math.floor(k * n))]!;
      const next = at[Math.min(n - 1, Math.floor(k * n) + 1)]!;
      const u = k * n - Math.floor(k * n);
      img.setVisible(sap > 0.02 && runs <= 0 && k < grown).setPosition(p.x + (next.x - p.x) * u, p.y + (next.y - p.y) * u).setAlpha(0.5 * sap * Math.sin(k * Math.PI));
    }
  }

  hide(): void {
    for (const img of [...this.humps, ...this.lights]) img.setVisible(false);
  }
}
