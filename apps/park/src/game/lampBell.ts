import Phaser from 'phaser';
import { DEFAULT_SPECIES, LOBBY3_LAMP_FRAMES, LOBBY3_LAMP_SHEET, type LampFrameName, type SpeciesId } from '@owl-park/shared';
import { OWL_LAYERS, SPECIES_LAYERS } from './art';
import { hexOf, onCanvas, tintedTexture } from './canvasTint';

/**
 * One lamp flower of the new lobby (lobbyLamps.ts): a bud, or a bell of petals in its owl's colour, lit from
 * inside, with that owl's soft shadow on a perch in it. Hung by its stem, so it sways about it. Its picture is
 * pale and takes its colour as an owl's layers do (canvasTint.ts); its stem and leaves keep their own.
 */
const SHEET = LOBBY3_LAMP_SHEET;
/** Down from where it hangs, in room px at size 1: the shadow's middle, the light's, the bell's. */
const DOWN = { shadow: 100, light: 122, bell: 104 } as const;
/** A bell hangs from here in the box it was painted in (its px). */
const HOOK = { x: 160, y: 16 } as const;
const WARM = 0xfff4d8;
/** How far its colour falls round it, and its light within it (room px at size 1). */
const GLOWS = { halo: 380, core: 142 } as const;

/** Whether the lamps' picture has loaded. */
export function ready(scene: Phaser.Scene): boolean {
  return scene.textures.exists(SHEET.key);
}

/** An image of one of the sheet's pictures, its `at` (a place in the box it was painted in, that box's px) at the image's own position. */
export function lampImage(scene: Phaser.Scene, name: LampFrameName, at: { x: number; y: number }): Phaser.GameObjects.Image {
  const f = LOBBY3_LAMP_FRAMES[name];
  const tex = scene.textures.get(SHEET.key);
  // A picture shipped at twice the sheet's size, or drawn at half: the frames are cut by share.
  const k = tex.get('__BASE').width / SHEET.w;
  if (!tex.has(name)) tex.add(name, 0, f.x * k, f.y * k, f.w * k, f.h * k);
  return scene.add
    .image(0, 0, SHEET.key, name)
    .setOrigin((at.x - f.left) / f.w, (at.y - f.top) / f.h)
    .setScale(1 / (SHEET.scale * k));
}

/** The petals as a picture of their own, so a copy can be made in a colour. */
function petalsTexture(scene: Phaser.Scene, name: 'ajar' | 'open'): string {
  const key = `lobby-lamp-${name}`;
  if (scene.textures.exists(key)) return key;
  const f = LOBBY3_LAMP_FRAMES[name];
  const src = scene.textures.get(SHEET.key).getSourceImage() as HTMLImageElement;
  const k = src.width / SHEET.w;
  const c = scene.textures.createCanvas(key, f.w, f.h);
  if (!c) return SHEET.key;
  c.context.imageSmoothingQuality = 'high';
  c.context.drawImage(src, f.x * k, f.y * k, f.w * k, f.h * k, 0, 0, f.w, f.h);
  c.refresh();
  return key;
}

/** An owl's own kind's shadow, warm and soft, on a little perch; null until that kind's layers have loaded. */
function shadowTexture(scene: Phaser.Scene, species: SpeciesId): string | null {
  const key = `lobby-lamp-shadow-${species}`;
  if (scene.textures.exists(key)) return key;
  const own = species === DEFAULT_SPECIES ? OWL_LAYERS : (SPECIES_LAYERS[species] ?? OWL_LAYERS);
  const layers = own.filter((k) => /-(body|belly|accent)$/.test(k) && scene.textures.exists(k));
  if (layers.length === 0) return null;
  const make = (w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return { c, g: c.getContext('2d')! };
  };
  // Drawn small first and brought up again: its edge goes soft (a canvas's own blur is not in every browser).
  const { c: small, g: s } = make(42, 50);
  s.imageSmoothingQuality = 'high';
  for (const k of layers) s.drawImage(scene.textures.get(k).getSourceImage() as CanvasImageSource, 1, 1, 40, 48);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = '#6b3f58';
  s.fillRect(0, 0, 42, 50);
  const tex = scene.textures.createCanvas(key, 120, 150);
  if (!tex) return null;
  const g = tex.context;
  g.imageSmoothingQuality = 'high';
  g.globalAlpha = 0.6;
  g.drawImage(small, 10, 12, 100, 120);
  g.strokeStyle = '#6b3f58';
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(14, 135);
  g.quadraticCurveTo(60, 129, 106, 135);
  g.stroke();
  tex.refresh();
  return key;
}

export interface BellLook {
  /** 0 a bud, to 1 wide open. */
  open: number;
  /** Its colour (glowOf) and whose shadow is in it; none, a bud or a bell with nobody yet. */
  colour: number;
  species: SpeciesId | null;
  /** How bright, 0 to 1 (a little over for a gasp); how far round it sways (degrees); how high its shadow hops (room px). */
  light: number;
  turn: number;
  hop: number;
  /** All of it, 0 to 1. */
  alpha: number;
  /** Still a bud, how much of the light in it shows at its tip, 0 to 1. */
  ember?: number;
  /** What is under this (room px) is out of sight in the grass; none, nothing is. */
  ground?: number;
}

export class LampBell {
  readonly box: Phaser.GameObjects.Container;
  private readonly bud: Phaser.GameObjects.Image;
  private readonly halo: Phaser.GameObjects.Image;
  private readonly petals: Phaser.GameObjects.Image;
  private readonly core: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly caps: Record<'ajar' | 'open', Phaser.GameObjects.Image>;
  private shown = '';
  private shadowOf = '';
  private haloOf = WARM;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
    size: number,
    depth: number,
  ) {
    // Its colour is laid over what is round it, not added to it: added, on grass or by the gate, every colour comes out white.
    const glow = (w: number, tint: number, down: number, blend: Phaser.BlendModes) => {
      const img = scene.add.image(0, down, this.colouredGlow(tint)).setBlendMode(blend);
      if (!onCanvas(scene)) img.setTint(tint);
      return img.setDisplaySize(w, w);
    };
    this.halo = glow(GLOWS.halo, WARM, DOWN.bell + 8, Phaser.BlendModes.NORMAL);
    this.bud = lampImage(scene, 'bud', HOOK);
    this.petals = scene.add.image(0, 0, petalsTexture(scene, 'open'));
    this.core = glow(GLOWS.core, WARM, DOWN.light, Phaser.BlendModes.ADD);
    this.shadow = scene.add.image(0, DOWN.shadow, SHEET.key).setVisible(false);
    this.caps = { ajar: lampImage(scene, 'cap-ajar', HOOK), open: lampImage(scene, 'cap', HOOK) };
    this.box = scene.add.container(x, y, [this.halo, this.bud, this.petals, this.core, this.shadow, this.caps.ajar, this.caps.open]).setScale(size).setDepth(depth);
  }

  private colouredGlow(tint: number): string {
    return onCanvas(this.scene) ? tintedTexture(this.scene, 'fx-glow', hexOf(tint)) : 'fx-glow';
  }

  set(look: BellLook): this {
    const as = look.open < 0.14 ? 'bud' : look.open < 0.7 ? 'ajar' : 'open';
    this.box.setAngle(look.turn).setAlpha(look.alpha).setVisible(look.alpha > 0.01);
    const lit = as === 'bud' ? 0 : look.light * Math.min(1, look.open * 1.2);
    this.bud.setVisible(as === 'bud');
    this.petals.setVisible(as !== 'bud');
    this.caps.ajar.setVisible(as === 'ajar');
    this.caps.open.setVisible(as === 'open');
    if (as !== 'bud') this.dress(as, look.colour);
    this.halo.setVisible(lit > 0.01).setAlpha(Math.min(1, 0.72 * lit)).setY(DOWN.bell + 8);
    this.core.setVisible(lit > 0.01).setAlpha(Math.min(1, 0.42 * lit)).setY(DOWN.light);
    const shows = as === 'open' && look.species !== null && lit > 0.3;
    if (shows && this.shadowOf !== look.species) {
      const key = shadowTexture(this.scene, look.species!);
      if (key) {
        this.shadow.setTexture(key).setScale(0.49);
        this.shadowOf = look.species!;
      }
    }
    this.shadow.setVisible(shows && this.shadowOf === look.species).setY(DOWN.shadow - look.hop);
    if (as === 'bud' && look.ember) this.waits(look.ember);
    if (look.ground !== undefined) this.sink(look.ground);
    if (look.ground !== undefined && as === 'bud') this.showsThrough(look.light, look.colour);
    return this;
  }

  private dress(as: 'ajar' | 'open', colour: number): void {
    const key = `${as}:${colour}`;
    if (key === this.shown) return;
    this.shown = key;
    this.haloOf = colour;
    const f = LOBBY3_LAMP_FRAMES[as];
    const white = petalsTexture(this.scene, as);
    if (onCanvas(this.scene)) {
      this.petals.setTexture(tintedTexture(this.scene, white, hexOf(colour)));
      this.halo.setTexture(this.colouredGlow(colour)).setDisplaySize(GLOWS.halo, GLOWS.halo);
    } else {
      this.petals.setTexture(white).setTint(colour);
      this.halo.setTint(colour);
    }
    this.petals.setOrigin((HOOK.x - f.left) / f.w, (HOOK.y - f.top) / f.h).setScale(1 / SHEET.scale);
  }

  /** A bud on the tree, its light still to come: a little of it at the tip. */
  private waits(k: number): void {
    this.halo.setVisible(false);
    this.core.setVisible(true).setAlpha(0.5 * k).setY(DOWN.bell + 22);
  }

  /** Shut and down in the grass, its light still gives it away: round its head, which is all there is to see. */
  private showsThrough(light: number, colour: number): void {
    // In its owl's own colour, down there too.
    if (this.haloOf !== colour) {
      this.haloOf = colour;
      if (onCanvas(this.scene)) this.halo.setTexture(this.colouredGlow(colour)).setDisplaySize(GLOWS.halo, GLOWS.halo);
      else this.halo.setTint(colour);
    }
    this.halo.setVisible(light > 0.01).setAlpha(Math.min(0.5, 1.3 * light)).setY(66);
    this.core.setVisible(light > 0.01).setAlpha(Math.min(0.42, 1.1 * light)).setY(72);
  }

  /** Leaves out what of it is under the ground (its sway is small enough here to take it as upright). */
  private sink(ground: number): void {
    const left = (ground - this.box.y) / Math.abs(this.box.scaleY);
    for (const img of [this.bud, this.petals, this.shadow, this.caps.ajar, this.caps.open]) cropAt(img, left);
    const over = Math.max(0, Math.min(1, (left - 40) / 80));
    this.halo.setAlpha(this.halo.alpha * (0.35 + 0.65 * over));
    this.core.setAlpha(this.core.alpha * over);
  }

  destroy(): void {
    this.box.destroy();
  }
}

/** Draws an image only down to `y`, in its parent's px. */
export function cropAt(img: Phaser.GameObjects.Image, y: number): void {
  const top = img.y - img.originY * img.frame.height * img.scaleY;
  const h = Math.max(0, Math.min(img.frame.height, (y - top) / img.scaleY));
  if (h >= img.frame.height) img.setCrop();
  else if (h <= 0) img.setVisible(false);
  else img.setCrop(0, 0, img.frame.width, h);
}
