import Phaser from 'phaser';
import { LOBBY3_LAMP_FRAMES, LOBBY3_LAMP_SHEET, type LampFrameName, type LampPlace, type SpeciesId } from '@owl-park/shared';
import { hexOf, onCanvas, tintedTexture } from './canvasTint';

/**
 * One lamp flower of the new lobby (lobbyLamps.ts): a bud, or a bell of petals in its owl's colour, lit from
 * inside, with that owl painted on its front petal in a ring of little leaves, as on a festival lantern. Shut, it is one of five painted
 * paper lanterns, a small warm light always low in it and brighter now and then, with a feather tied to its stem. Hung by its stem, so it sways about it. Its
 * petals are pale and take their colour as an owl's layers do (canvasTint.ts); its stem and leaves keep their own.
 */
const SHEET = LOBBY3_LAMP_SHEET;
/** Down from where it hangs, in room px at size 1: the print's middle, the light's, the bell's; and where a feather is tied. */
const DOWN = { mark: 96, light: 148, bell: 104, tie: 17 } as const;
/** A bell hangs from here in the box it was painted in (its px). */
const HOOK = { x: 160, y: 16 } as const;
/** Its lanterns: lilac, blue in the moon, rose, a small honey one, and a pink one in the moon. */
const BUDS = ['bud', 'bud-far', 'bud-old', 'bud-small', 'bud-dusk'] as const;
/** The vine a small lamp hangs by: where its picture ends at the lamp's own hook (its box's px). */
const VINE = { x: 30, y: 312 } as const;
/** The middle of the box a print was painted in. */
const MARK_AT = { x: 60, y: 72 } as const;
/** The middle of the box the ring of leaves round a print was painted in. */
const WREATH_AT = { x: 80, y: 88 } as const;
/** What each shut lantern lays on the bark, the bough and the grass by it: its own paper's colour. */
const SPILLS = [0xc4a2f2, 0x8fb8f6, 0xf2a4b4, 0xffc470, 0xd6a4e6] as const;
const WARM = 0xfff4d8;
/** How far its colour falls round it, and its light within it (room px at size 1). */
const GLOWS = { halo: 300, core: 132, waits: 104 } as const;
/** What its light paints on the bark or the grass behind it: how wide and high (room px at size 1), how strong. */
const FALLS = { w: 250, h: 150, down: 132, alpha: 0.5 } as const;
/** The same of a shut one, which has only a small light in it: at rest, and as much more when it brightens. */
const SPILL = { rest: 0.16, more: 0.14, halo: 0.09 } as const;
/** Drawn up under its leaves: how much narrower and shorter it is, how far it turns aside (degrees), how big its leaves come down over it (each of the two: across, down, turned), and how much of its light is left. */
const DUCKED = { across: 0.24, down: 0.4, turn: 12, leaves: [[1.8, 2.25, -10], [1.66, 2.7, 7]], light: 0.3, from: 35 } as const;
/** How strong the light round a lamp is, alone. */
const HALO = 0.34;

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

/** The petals, or the brushed light they throw, as a picture of their own, so a copy can be made in a colour. */
export function petalsTexture(scene: Phaser.Scene, name: 'ajar' | 'open' | 'light'): string {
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

/** Petals with a light in them are paler than the light they throw. */
function paler(colour: number): number {
  const up = (shift: number) => Math.round(((colour >> shift) & 255) * 0.9 + 255 * 0.1) << shift;
  return up(16) | up(8) | up(0);
}

export interface BellLook {
  /** 0 a bud, to 1 wide open. */
  open: number;
  /** Its colour (glowOf) and which kind of owl is printed on it; none, a bud or a bell with nobody yet. */
  colour: number;
  species: SpeciesId | null;
  /** Hung ready for an owl still to come: the ring of leaves is there, and nobody in it. */
  kept?: boolean;
  /** How bright, 0 to 1 (a little over for a gasp); how far round it sways (degrees); how high its print hops (room px). */
  light: number;
  turn: number;
  hop: number;
  /** All of it, 0 to 1. */
  alpha: number;
  /** Still a bud, how much of the light in it shows at its tip, 0 to 1. */
  ember?: number;
  /** How much of its light falls round it (lampRow.ts haloShare); all of it, unless told. */
  share?: number;
  /** What is under this (room px) is out of sight in the grass; none, nothing is. */
  ground?: number;
  /** Down in the grass, with its light coming up between the blades. */
  low?: boolean;
  /** How far it has drawn itself up under its own leaves, 0 to 1 (lobbyGaze.ts), and which way it turns aside. */
  duck?: number;
  away?: number;
}

/** How big its owl is printed: it sits on the front petal, with some of the petal showing all round. */
const PRINT = 0.98;

/** How a lamp on the tree is told from the next: which side of the gate it hangs, which bud it is and its feather's colour; and how far over its hook the vine it hangs by goes (room px at size 1), if it has one. */
export interface BellMake {
  /** Its lit side to the right: it hangs to the left of the gate. */
  flip?: boolean;
  bud?: LampPlace['bud'];
  feather?: 0 | 1 | 2 | 3 | 4 | 5;
  vine?: number;
}

export class LampBell {
  readonly box: Phaser.GameObjects.Container;
  private readonly bud: Phaser.GameObjects.Image;
  private readonly halo: Phaser.GameObjects.Image;
  private readonly falls: Phaser.GameObjects.Image;
  private readonly petals: Phaser.GameObjects.Image;
  private readonly core: Phaser.GameObjects.Image;
  private readonly mark: Phaser.GameObjects.Image;
  private readonly wreath: Phaser.GameObjects.Image;
  private readonly feather: Phaser.GameObjects.Image | null = null;
  private readonly caps: Record<'ajar' | 'open', Phaser.GameObjects.Image>;
  /** The leaves that come down over it as it hides: only one that hangs on the tree has them. */
  private readonly hood: Phaser.GameObjects.Image[] = [];
  private shown = '';
  private low = false;
  private haloOf = WARM;
  private fallsOf = -1;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly size: number,
    depth: number,
    private readonly make: BellMake = {},
  ) {
    // Its colour is laid over what is round it, not added to it: added, on grass or by the gate, every colour comes out white.
    const glow = (w: number, tint: number, down: number, blend: Phaser.BlendModes) => {
      const img = scene.add.image(0, down, this.colouredGlow(tint)).setBlendMode(blend);
      if (!onCanvas(scene)) img.setTint(tint);
      return img.setDisplaySize(w, w);
    };
    this.halo = glow(GLOWS.halo, WARM, DOWN.bell + 8, Phaser.BlendModes.NORMAL);
    this.falls = scene.add.image(0, FALLS.down, petalsTexture(scene, 'light')).setDisplaySize(FALLS.w, FALLS.h).setVisible(false);
    if (make.flip) this.falls.setFlipX(true);
    this.bud = lampImage(scene, BUDS[make.bud ?? 0], HOOK);
    if (make.flip) this.bud.setFlipX(true).setOrigin(1 - this.bud.originX, this.bud.originY);
    this.petals = scene.add.image(0, 0, petalsTexture(scene, 'open'));
    this.core = glow(GLOWS.core, WARM, DOWN.light, Phaser.BlendModes.ADD);
    this.wreath = lampImage(scene, 'wreath', WREATH_AT).setVisible(false);
    this.mark = lampImage(scene, 'mark-great-horned', MARK_AT).setVisible(false);
    if (make.feather !== undefined) {
      this.feather = lampImage(scene, `feather-${make.feather}`, { x: 14, y: 12 }).setPosition(0, DOWN.tie);
      if (make.flip) this.feather.setFlipX(true).setOrigin(1 - this.feather.originX, this.feather.originY);
    }
    this.caps = { ajar: lampImage(scene, 'cap-ajar', HOOK), open: lampImage(scene, 'cap', HOOK) };
    if (make.bud !== undefined) this.hood = DUCKED.leaves.map((_, i) => lampImage(scene, i ? 'cap' : 'cap-ajar', HOOK).setFlipX(i === 0).setVisible(false));
    let vine: Phaser.GameObjects.Image[] = [];
    if (make.vine) {
      const img = lampImage(scene, 'strand', VINE);
      vine = [img.setScale(img.scaleX * 1.6, make.vine / img.frame.height)];
    }
    this.box = scene.add.container(x, y, [...vine, this.halo, this.falls, this.bud, this.petals, this.core, this.wreath, this.mark, this.caps.ajar, this.caps.open, ...this.hood, ...(this.feather ? [this.feather] : [])]).setScale(size).setDepth(depth);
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
    if (this.low !== !!look.low) this.lie(!!look.low);
    else if (as !== 'bud' && !this.low) this.core.setDisplaySize(GLOWS.core, GLOWS.core);
    this.halo.setVisible(lit > 0.01).setAlpha(Math.min(1, HALO * lit * (look.share ?? 1))).setY(DOWN.bell + 8);
    this.falls.setVisible(lit > 0.01 && !look.low).setAlpha(Math.min(1, FALLS.alpha * lit * (look.share ?? 1)));
    this.core.setVisible(lit > 0.01).setAlpha(Math.min(1, 0.36 * lit)).setY(DOWN.light);
    // Its feather is its owl's own to take back: tied while the owl is away, and stirring a little.
    this.feather?.setVisible(as === 'bud').setAngle(-look.turn * 1.6);
    const kind = as === 'open' && lit > 0.3 ? look.species : null;
    this.mark.setVisible(kind !== null);
    const empty = !kind && !!look.kept && as !== 'bud';
    this.wreath.setVisible(kind !== null || empty);
    if (empty) this.wreath.setY(DOWN.mark - 2).setScale(PRINT / SHEET.scale);
    if (kind) {
      this.wreath.setY(DOWN.mark - 2 - look.hop * 0.3).setScale(PRINT / SHEET.scale);
      this.print(kind).setAlpha(0.96).setY(DOWN.mark - look.hop).setScale(PRINT / SHEET.scale);
    }
    if (as === 'bud' && look.ember !== undefined) this.waits(look.ember);
    if (this.hood.length) this.hide(Math.max(0, Math.min(1.1, look.duck ?? 0)), look.away ?? 0, look.turn);
    if (look.ground !== undefined) this.sink(look.ground);
    if (look.low) this.showsThrough(look.light, look.colour, look.ground === undefined ? 58 : Math.min(58, (look.ground - this.box.y) / this.box.scaleY - 26));
    return this;
  }

  /** Shy of being looked at: up to its bough, turned aside, its leaves down over it and its light low. */
  private hide(d: number, away: number, turn: number): void {
    this.box.setScale(this.size * (1 - DUCKED.across * d), this.size * (1 - DUCKED.down * d)).setAngle(turn + away * DUCKED.turn * d);
    DUCKED.leaves.forEach(([across, down, angle], i) => {
      const img = this.hood[i]!;
      // Closed over it from the cap it has already, which they start as.
      const k = { x: 1 + (across - 1) * d, y: 1 + (down - 1) * d };
      img
        .setVisible(d > 0.06)
        .setScale(k.x / SHEET.scale, k.y / SHEET.scale)
        .setY(DUCKED.from * (1 - k.y))
        .setAngle(angle * d);
    });
    const left = 1 - (1 - DUCKED.light) * d;
    for (const img of [this.halo, this.falls, this.core]) img.setAlpha(img.alpha * left);
  }

  /** Which kind is printed on it. */
  private print(kind: SpeciesId): Phaser.GameObjects.Image {
    const f = LOBBY3_LAMP_FRAMES[`mark-${kind}`];
    if (this.mark.frame.name === `mark-${kind}`) return this.mark;
    const fresh = lampImage(this.scene, `mark-${kind}`, MARK_AT);
    this.mark.setFrame(fresh.frame.name).setOrigin((MARK_AT.x - f.left) / f.w, (MARK_AT.y - f.top) / f.h);
    fresh.destroy();
    return this.mark;
  }

  /** Its light lies flat along the ground while it is down in the grass, and is round again once it is up. */
  private lie(low: boolean): void {
    this.low = low;
    this.halo.setDisplaySize(low ? 330 : GLOWS.halo, low ? 120 : GLOWS.halo);
    this.core.setDisplaySize(low ? 150 : GLOWS.core, low ? 60 : GLOWS.core);
  }

  private dress(as: 'ajar' | 'open', colour: number): void {
    const key = `${as}:${colour}`;
    if (key === this.shown) return;
    this.shown = key;
    this.haloOf = colour;
    this.spill(colour);
    const f = LOBBY3_LAMP_FRAMES[as];
    const white = petalsTexture(this.scene, as);
    if (onCanvas(this.scene)) {
      this.petals.setTexture(tintedTexture(this.scene, white, hexOf(paler(colour))));
      this.halo.setTexture(this.colouredGlow(colour));
      this.lie(this.low);
    } else {
      this.petals.setTexture(white).setTint(paler(colour));
      this.halo.setTint(colour);
    }
    this.petals.setOrigin((HOOK.x - f.left) / f.w, (HOOK.y - f.top) / f.h).setScale(1 / SHEET.scale);
  }

  /** The colour it lays on what is behind it. */
  private spill(colour: number): void {
    if (this.fallsOf === colour) return;
    this.fallsOf = colour;
    if (onCanvas(this.scene)) this.falls.setTexture(tintedTexture(this.scene, petalsTexture(this.scene, 'light'), hexOf(colour))).setDisplaySize(FALLS.w, FALLS.h);
    else this.falls.setTint(colour);
  }

  /** A lantern on the tree, its light still to come: a little of it, warm, always low in it, and now and then more; and its paper's colour soft on the bark beside it. */
  private waits(k: number): void {
    const colour = SPILLS[this.make.bud ?? 0]!;
    this.spill(colour);
    this.falls.setVisible(true).setAlpha(SPILL.rest + SPILL.more * k);
    if (this.haloOf !== colour) {
      this.haloOf = colour;
      this.shown = '';
      if (onCanvas(this.scene)) this.halo.setTexture(this.colouredGlow(colour));
      else this.halo.setTint(colour);
      this.lie(false);
    }
    this.halo.setVisible(true).setAlpha(SPILL.halo * (0.7 + 0.6 * k)).setY(DOWN.bell + 18);
    this.core.setVisible(true).setDisplaySize(GLOWS.waits * 0.8, GLOWS.waits * 1.2).setAlpha(0.05 + 0.3 * k).setY(DOWN.bell + 10);
  }

  /** Shut and down in the grass, its light still gives it away: round its head, which is all there is to see. */
  private showsThrough(light: number, colour: number, down: number): void {
    // In its owl's own colour, down there too.
    if (this.haloOf !== colour) {
      this.haloOf = colour;
      if (onCanvas(this.scene)) this.halo.setTexture(this.colouredGlow(colour));
      else this.halo.setTint(colour);
      this.lie(true);
    }
    this.halo.setVisible(light > 0.01).setAlpha(Math.min(0.62, 1.6 * light)).setY(down);
    this.core.setVisible(light > 0.01).setAlpha(Math.min(0.4, light)).setY(down);
  }

  /** Leaves out what of it is under the ground (its sway is small enough here to take it as upright). */
  private sink(ground: number): void {
    const left = (ground - this.box.y) / Math.abs(this.box.scaleY);
    for (const img of [this.bud, this.petals, this.wreath, this.mark, this.caps.ajar, this.caps.open]) cropAt(img, left);
    const over = Math.max(0, Math.min(1, (left - 40) / 80));
    if (this.low) return;
    this.halo.setAlpha(this.halo.alpha * (0.35 + 0.65 * over));
    this.falls.setAlpha(this.falls.alpha * over);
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
