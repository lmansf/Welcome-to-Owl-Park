/**
 * The new lobby as it is painted (`m3-lobby`, lobbyPlan.ts; the New Year's plan, behind the page's
 * `nonests` flag): what is drawn round its ground, which is the room's own nine screens.
 *
 * - The forest far behind the trunks, seen through the gaps the ground's pictures leave clear, going by
 *   at half the room's pace, and dark ferns close to the eye: so a walk across the lobby shows its depth.
 * - The light the tree left on (lobbyLight.ts): the tunnel and the path are dark until the visitor's own
 *   owl lands in the ring, then their light runs down to it and lies on the grass in that owl's own shape.
 * - Every owl in the room drawn in the light of the ground it stands on.
 * - The views in the windows, each a little way behind its opening, so they slide as an owl walks past.
 * - The tree's own two eyes (shyTree.ts), which peek at the visitor's owl from behind its back.
 * - The log, the leaves and the nest, cut out so an owl can walk behind them (or, the leaves, over them).
 *
 * In calm motion the light only comes up, and the leaves and specks in the air are left out.
 */
import Phaser from 'phaser';
import { DEFAULT_SPECIES, LOBBY3_DARK, LOBBY3_EYES, LOBBY3_EYE_FRAME, LOBBY3_GROUND, LOBBY3_H, LOBBY3_ID, LOBBY3_LAYERS, LOBBY3_PIECES, LOBBY3_VIEWS, LOBBY3_VIEW_MARGIN, LOBBY3_W, ROOM_H, ROOM_W, lobbyArt, lobbyPiece, rectCenter, type OwlLook, type Vec2, speciesOf } from '@owl-park/shared';
import { OWL_H, OWL_W, SPECIES_FLIGHT_LAYERS, WING_H, WING_W } from './art';
import { FLAT_PIECE_DEPTH } from './ambience';
import { FAR_RATE, GroundColours, NEAR_RATE, allLit, farSize, fernHalf, layerCentre, lightOn, lightTint, litAt, welcomeAt } from './lobbyLight';
import { hexOf, onCanvas, tintedTexture } from './canvasTint';
import { SHY_SHEET, ShyTree, treeKnows, treeMeets } from './shyTree';
import { symbolTexture } from './symbols';

/** What shows past the lobby's edges while a camera is drawn back past them: the dark its painting ends in. */
export const LOBBY3_BEYOND = '#050d1c';
const FOOT_DARK = 0x050d1c;

/** Depths: behind the ground (the room's tiles, -1), just over it, and over every owl (as a room's overlay). */
const DEPTH = { far: -1.2, view: -1.1, dark: -0.95, eyes: -0.9, welcome: -0.7, motes: LOBBY3_H + 80, near: LOBBY3_H + 100 } as const;
/** The dark layer is drawn in this many strips, each fading down its own height, so the light's front runs smoothly over it. */
const STRIPS = 12;
/** The Canvas renderer draws a picture in one strength all over, so there the strips are thinner and each takes its middle's. */
const CANVAS_STRIPS = 60;
/** The colour map's cells: one a hundred room px. */
const CELL = 100;
/** The welcome's size on the grass, and its middle (room px): inside the ring, clear of the roots along its front. */
const WELCOME = { x: 2400, y: 1642, w: 540, h: 262 } as const;
const GOLD = 0xffce70;
/** The rising air's light here: the tunnel's gold, and fainter than the moon's over a dark floor. */
export const LOBBY3_RISING = { tint: 0xffdf9a, shaft: 0.6 } as const;
/** The foot of the painting eases into the dark past it, this deep (room px), in this many steps. */
const FOOT = { depth: 260, steps: 13 } as const;

/** How far a window's view slides for a room px the camera moves past it. */
const VIEW_SLIDE = 0.024;

/** This device's store, or none where the page may not have one. */
function store(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

export interface LitOwl {
  /** Where it stands (room px). */
  pos: Vec2;
  /** The tint of the light it stands in (Owl.setLight). */
  setLight(tint: number): void;
}

/** Whether the park draws this room by this file. */
export function isPaintedLobby(room: { id: string }): boolean {
  return room.id === LOBBY3_ID;
}

export class LobbyView {
  private readonly far: Phaser.GameObjects.Image | null;
  private readonly ferns: Array<{ img: Phaser.GameObjects.Image; side: 1 | -1 }> = [];
  private readonly strips: Array<{ img: Phaser.GameObjects.Image; top: number; bottom: number }> = [];
  private readonly lit: GroundColours[];
  private readonly unlit: GroundColours[];
  /** The painted leaf pile, for the room's own pile to throw up and gather again (LeafPile.ts). */
  leaves: Phaser.GameObjects.Image | null = null;
  private readonly views: Array<{ img: Phaser.GameObjects.Image; x: number; y: number }> = [];
  private readonly eyes: Phaser.GameObjects.Image[] = [];
  private readonly tree: ShyTree;
  /** Where the visitor's own owl was, for how fast it goes up or down the room. */
  private last: { at: number; y: number; vy: number } | null = null;
  private fittedFor = '';
  private welcome: Phaser.GameObjects.Image[] = [];
  private welcomeFor = '';
  /** No WebGL on this device: no tints, and no picture fading down its height. */
  private readonly canvas: boolean;
  /** When the visitor's own owl landed (this page's ms); null, the light is still off. */
  private landedAt: number | null = null;
  /** The light was on before the owl came in: nothing to show. */
  private readonly wasOn: boolean;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly opts: {
      calm: () => boolean;
      /** The visitor's own look: the welcome takes the shape of its kind of owl. */
      look: () => OwlLook;
      /** Whether the light waits for the owl to land (it comes in to the ring), or was on already (it comes back by the gate). */
      waits: boolean;
      /** The tree has just been caught looking. */
      onCaught?: () => void;
    },
  ) {
    const has = (key: string) => scene.textures.exists(key);
    const add = (x: number, y: number, key: string, depth: number) => scene.add.image(x, y, key).setDepth(depth);
    this.canvas = onCanvas(scene);
    this.wasOn = !opts.waits;
    this.far = has(LOBBY3_LAYERS.far) ? add(0, 0, LOBBY3_LAYERS.far, DEPTH.far).setScrollFactor(FAR_RATE) : null;
    for (const { key, rect } of LOBBY3_VIEWS) {
      if (!has(key)) continue;
      const c = rectCenter(rect);
      const img = add(c.x, c.y, key, DEPTH.view).setDisplaySize(rect.w + 2 * LOBBY3_VIEW_MARGIN, rect.h + 2 * LOBBY3_VIEW_MARGIN);
      this.views.push({ img, x: c.x, y: c.y });
    }
    this.tree = new ShyTree(LOBBY3_EYES.map((e) => e.pos.x), treeKnows(store()));
    this.tree.onCaught = () => {
      treeMeets(store());
      this.shakeLeaves();
      opts.onCaught?.();
    };
    for (const { key, pos } of LOBBY3_EYES) {
      if (!has(key)) continue;
      const img = add(pos.x, pos.y, key, DEPTH.eyes);
      const { width, height } = img.texture.get('__BASE');
      const w = width / SHY_SHEET.cols;
      const h = height / SHY_SHEET.rows;
      for (let i = 0; i < SHY_SHEET.cols * SHY_SHEET.rows; i++) if (!img.texture.has(`f${i}`)) img.texture.add(`f${i}`, 0, (i % SHY_SHEET.cols) * w, Math.floor(i / SHY_SHEET.cols) * h, w, h);
      this.eyes.push(img.setFrame('f0').setDisplaySize(LOBBY3_EYE_FRAME, LOBBY3_EYE_FRAME).setAlpha(0));
    }
    if (has(LOBBY3_LAYERS.near)) {
      for (const side of [-1, 1] as const) {
        const img = add(0, 0, LOBBY3_LAYERS.near, DEPTH.near).setScrollFactor(NEAR_RATE);
        // The whole picture's size: its first frame is a half once one has been cut.
        const { width, height } = img.texture.get('__BASE');
        const name = side < 0 ? 'left' : 'right';
        if (!img.texture.has(name)) img.texture.add(name, 0, side < 0 ? 0 : Math.floor(width / 2), 0, Math.floor(width / 2), height);
        this.ferns.push({ img: img.setFrame(name).setOrigin(side < 0 ? 0 : 1, 0.5), side });
      }
    }
    for (const p of LOBBY3_PIECES) {
      if (!p.cutOut || !has(lobbyArt(p.id))) continue;
      const img = add(p.rect.x, p.rect.y, lobbyArt(p.id), p.lay === 'flat' ? FLAT_PIECE_DEPTH : p.rect.y + p.cutOut.foot)
        .setOrigin(0)
        .setDisplaySize(p.rect.w, p.rect.h)
        .setName(p.id);
      if (p.id === 'leaves') this.leaves = img;
    }
    // Past the painting's foot (the camera shows a little of it over the buttons) there is only the dark, not the far forest.
    const foot = scene.add.graphics().setDepth(DEPTH.dark + 0.01).fillStyle(FOOT_DARK, 1).fillRect(-2000, LOBBY3_H, LOBBY3_W + 4000, 2000);
    for (let i = 0; i < FOOT.steps; i++) foot.fillStyle(FOOT_DARK, 0.13).fillRect(0, LOBBY3_H - (FOOT.depth * (FOOT.steps - i)) / FOOT.steps, LOBBY3_W, (FOOT.depth * (FOOT.steps - i)) / FOOT.steps);
    if (!this.wasOn && has(LOBBY3_LAYERS.dark)) this.layDark();
    const cells = (key: string, rect: { x: number; y: number; w: number; h: number }) => this.colours(key, rect);
    this.lit = LOBBY3_GROUND.flatMap((t) => cells(t.key, { x: t.x, y: t.y, w: ROOM_W, h: ROOM_H }));
    this.unlit = this.wasOn ? [] : cells(LOBBY3_LAYERS.dark, LOBBY3_DARK);
    this.drift();
    this.fit();
  }

  /** The dark ground, in strips. */
  private layDark(): void {
    const { x, y, w, h } = LOBBY3_DARK;
    const strips = this.canvas ? CANVAS_STRIPS : STRIPS;
    const step = h / strips;
    for (let i = 0; i < strips; i++) {
      const img = this.scene.add.image(x, y, LOBBY3_LAYERS.dark).setOrigin(0).setDisplaySize(w, h).setDepth(DEPTH.dark);
      const k = img.frame.height / h;
      img.setCrop(0, Math.round(i * step * k), img.frame.width, Math.round(step * k));
      this.strips.push({ img, top: y + i * step, bottom: y + (i + 1) * step });
    }
  }

  /** The colours of a picture as it lies on the room, a cell a hundred px; none where the page cannot read it. */
  private colours(key: string, rect: { x: number; y: number; w: number; h: number }): GroundColours[] {
    if (!this.scene.textures.exists(key)) return [];
    try {
      const cols = Math.round(rect.w / CELL);
      const rows = Math.round(rect.h / CELL);
      const canvas = document.createElement('canvas');
      canvas.width = cols;
      canvas.height = rows;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return [];
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.scene.textures.get(key).getSourceImage() as CanvasImageSource, 0, 0, cols, rows);
      return [new GroundColours(rect, cols, rows, ctx.getImageData(0, 0, cols, rows).data)];
    } catch {
      return [];
    }
  }

  /** A picture to be tinted: on the Canvas renderer, which draws no tint, a copy already in `color`. */
  private coloured(key: string, color: number): string {
    return this.canvas ? tintedTexture(this.scene, key, hexOf(color)) : key;
  }

  /** What hangs in the air: leaves coming down the path on the light, and slow specks near and far. */
  private drift(): void {
    if (this.opts.calm()) return;
    const air = rectCenter(lobbyPiece('rising-air').rect);
    const area = (x: number, y: number, w: number, h: number) => ({ type: 'random', source: new Phaser.Geom.Rectangle(x, y, w, h) }) as Phaser.Types.GameObjects.Particles.EmitZoneData;
    this.scene.add
      .particles(air.x, 0, this.coloured(symbolTexture(this.scene, 'leaf'), 0xf2a63e), {
        lifespan: 7500,
        frequency: 1100,
        speedY: { min: 80, max: 130 },
        speedX: { min: -26, max: 26 },
        rotate: { start: 0, end: 300 },
        scale: { min: 0.35, max: 0.6 },
        alpha: { values: [0, 0.95, 0.95, 0] },
        tint: [0xf2a63e, 0xfac454, 0xe27a2c, 0xec9436],
        emitZone: area(-150, 640, 300, 60),
        advance: 5000,
      })
      .setDepth(DEPTH.motes);
    for (const [rate, scale, every] of [
      [0.8, 0.1, 260],
      [1.15, 0.2, 420],
    ] as const) {
      this.scene.add
        .particles(0, 0, this.coloured(symbolTexture(this.scene, 'dot'), 0x9fe8dc), {
          lifespan: { min: 5000, max: 9000 },
          frequency: every,
          speedY: { min: -16, max: -4 },
          speedX: { min: -10, max: 10 },
          scale: { start: scale, end: scale * 0.5 },
          alpha: { values: [0, 0.75, 0.4, 0.75, 0] },
          tint: [0x9fe8dc, 0xc8f5ea, 0xffe3a0],
          blendMode: Phaser.BlendModes.ADD,
          emitZone: area(0, 200, LOBBY3_W, LOBBY3_H - 300),
          advance: 8000,
        })
        .setScrollFactor(rate)
        .setDepth(DEPTH.motes);
    }
  }

  /** The tree laughs, and leaves come down off it over the gate. */
  private shakeLeaves(): void {
    if (this.opts.calm()) return;
    const e = this.scene.add
      .particles(0, 0, this.coloured(symbolTexture(this.scene, 'leaf'), 0xf2a63e), {
        emitting: false,
        lifespan: { min: 3200, max: 5600 },
        speedY: { min: 90, max: 230 },
        speedX: { min: -70, max: 70 },
        rotate: { start: 0, end: 420 },
        scale: { min: 0.35, max: 0.75 },
        alpha: { values: [0, 1, 1, 0] },
        tint: [0xf2a63e, 0xfac454, 0xe27a2c, 0xec9436],
        emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(1700, 120, 1400, 260) } as unknown as Phaser.Types.GameObjects.Particles.EmitZoneData,
      })
      .setDepth(DEPTH.motes);
    e.explode(46);
    this.scene.time.delayedCall(6000, () => e.destroy());
  }

  /** One frame of the tree's eyes, watching the visitor's own owl. */
  watch(now: number, owl: { pos: Vec2; facing(): 1 | -1; lookingBack: boolean }): void {
    const dt = this.last ? (now - this.last.at) / 1000 : 0;
    const vy = this.last && dt > 0 && dt < 0.5 ? this.last.vy + ((owl.pos.y - this.last.y) / dt - this.last.vy) * Math.min(1, dt * 12) : 0;
    this.last = { at: now, y: owl.pos.y, vy };
    const lit = litAt(LOBBY3_EYES[0]!.pos.y + 300, this.since(now), this.opts.calm());
    const frames = this.tree.frames(now, { pos: owl.pos, facing: owl.facing(), vy, lookingBack: owl.lookingBack }, lit >= 1);
    this.eyes.forEach((img, i) => img.setFrame(`f${frames[i]!}`).setAlpha(lit));
  }

  /** The tree is peeking at the owl from behind it. */
  peeking(now: number, x: number): boolean {
    return this.tree.peeking(now, x);
  }

  /** Sizes and places what does not scroll with the room: whenever the camera is fitted again, or drawn back and in. */
  fit(): void {
    const cam = this.scene.cameras.main;
    this.fittedFor = `${cam.width}:${cam.height}:${cam.zoom}`;
    const view = { w: cam.width / cam.zoom, h: cam.height / cam.zoom };
    const mid = { x: LOBBY3_W / 2, y: LOBBY3_H / 2 };
    if (this.far) {
      const { width, height } = this.far.frame;
      const size = farSize(view, { w: LOBBY3_W, h: LOBBY3_H }, { w: width, h: height });
      this.far.setPosition(layerCentre(FAR_RATE, mid.x, cam.width), layerCentre(FAR_RATE, mid.y, cam.height)).setDisplaySize(size.w, size.h);
    }
    const half = fernHalf(view);
    for (const { img, side } of this.ferns) {
      img.setPosition(layerCentre(NEAR_RATE, mid.x, cam.width) - side * half.outer, layerCentre(NEAR_RATE, mid.y, cam.height)).setDisplaySize(half.w, half.h);
    }
  }

  /** The visitor's own owl is down: the light starts. Once only. */
  landed(now: number): void {
    this.landedAt ??= now;
  }

  /** Whether the visitor's own owl is down (or was never up). */
  get hasLanded(): boolean {
    return this.wasOn || this.landedAt !== null;
  }

  /** How long the light has been coming on (ms): negative while it waits, for ever where it was on already. */
  private since(now: number): number {
    if (this.wasOn) return Number.POSITIVE_INFINITY;
    return this.landedAt === null ? -1 : now - this.landedAt;
  }

  /** Whether the light has come as far as height `y` of the room. */
  reached(y: number, now: number): boolean {
    return litAt(y, this.since(now), this.opts.calm()) > 0.6;
  }

  frame(now: number, owls: readonly LitOwl[]): void {
    const calm = this.opts.calm();
    const cam = this.scene.cameras.main;
    if (this.fittedFor !== `${cam.width}:${cam.height}:${cam.zoom}`) this.fit();
    const slide = (d: number) => Math.max(-LOBBY3_VIEW_MARGIN + 2, Math.min(LOBBY3_VIEW_MARGIN - 2, d * VIEW_SLIDE));
    const mid = { x: cam.scrollX + cam.width / 2, y: cam.scrollY + cam.height / 2 };
    for (const v of this.views) v.img.setPosition(v.x + slide(mid.x - v.x), v.y + slide(mid.y - v.y) * 0.4);
    const since = this.since(now);
    if (this.strips.length) {
      if (allLit(LOBBY3_DARK.y + LOBBY3_DARK.h, since, calm)) {
        for (const s of this.strips.splice(0)) s.img.destroy();
      } else {
        for (const s of this.strips) {
          const top = 1 - litAt(s.top, since, calm);
          const bottom = 1 - litAt(s.bottom, since, calm);
          s.img.setVisible(top > 0 || bottom > 0);
          if (this.canvas) s.img.setAlpha((top + bottom) / 2);
          else s.img.setAlpha(top, top, bottom, bottom);
        }
      }
    }
    this.showWelcome(this.wasOn ? 0 : welcomeAt(since), now, calm);
    for (const o of owls) o.setLight(this.lightAt(o.pos, since, calm));
  }

  /** The tint of the light at a place on the ground: its colour lit, or as far as the light has not come, unlit. */
  private lightAt(p: Vec2, since: number, calm: boolean): number {
    const lit = this.lit.find((g) => g.has(p.x, p.y))?.at(p.x, p.y);
    if (!lit) return 0xffffff;
    const on = litAt(p.y, since, calm);
    const dark = on < 1 ? this.unlit.find((g) => g.has(p.x, p.y))?.at(p.x, p.y) : undefined;
    return lightTint(lightOn(dark ? [0, 1, 2].map((k) => dark[k]! + (lit[k]! - dark[k]!) * on) as unknown as readonly [number, number, number] : lit));
  }

  /** The light on the grass in the shape of the visitor's own owl, wings open, `k` strong. */
  private showWelcome(k: number, now: number, calm: boolean): void {
    if (k <= 0) {
      for (const img of this.welcome) img.setVisible(false);
      return;
    }
    const species = speciesOf(this.opts.look()).id;
    if (species !== this.welcomeFor) {
      const key = welcomeTexture(this.scene, species) ?? welcomeTexture(this.scene, DEFAULT_SPECIES);
      if (!key) return;
      for (const img of this.welcome) img.destroy();
      // Two of the one picture: gold laid over the grass, thin enough to leave the blades showing, and a little added light so it glows.
      const lay = (blend: Phaser.BlendModes) => this.scene.add.image(WELCOME.x, WELCOME.y, key).setDisplaySize(WELCOME.w, WELCOME.h).setBlendMode(blend).setDepth(DEPTH.welcome);
      const halo = this.scene.add.image(WELCOME.x, WELCOME.y, this.coloured('fx-glow', GOLD)).setTint(GOLD).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.welcome);
      halo.setDisplaySize(WELCOME.w * 1.5, WELCOME.h * 1.5);
      this.welcome = [halo, lay(Phaser.BlendModes.NORMAL), lay(Phaser.BlendModes.ADD)];
      this.welcomeFor = species;
    }
    const breath = calm ? 1 : 1 + 0.06 * Math.sin(now / 420);
    const [halo, over, glow] = this.welcome;
    halo?.setVisible(true).setAlpha(0.14 * k * breath);
    over?.setVisible(true).setAlpha(0.62 * k * breath);
    glow?.setVisible(true).setAlpha(0.1 * k * breath);
  }

  /** For the page's debug state and its tests: whether the light is on, and how strong the welcome is. */
  state(now: number): { lit: boolean; welcome: number; shape: string; tree: string } {
    const since = this.since(now);
    return { lit: this.strips.length === 0, welcome: this.wasOn ? 0 : welcomeAt(since), shape: this.welcomeFor, tree: this.tree.mood };
  }
}

/** A small, steady stream of numbers in 0..1 from a seed: the same dapples every time. */
function steady(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * The welcome's picture, drawn from this kind of owl's own flight body and wings: their shape, wings
 * open, laid flat, its edge soft, the eyes left dimmer so it reads as an owl, and the light dappled as
 * it is through leaves. Null until those pictures have loaded.
 */
function welcomeTexture(scene: Phaser.Scene, species: string): string | null {
  const key = `lobby-welcome-${species}`;
  if (scene.textures.exists(key)) return key;
  const body = SPECIES_FLIGHT_LAYERS[species as keyof typeof SPECIES_FLIGHT_LAYERS]?.[0];
  const face = species === DEFAULT_SPECIES ? 'owl-face' : `owl-${species}-face`;
  if (!body || ![body, 'owl-wing-body', face].every((k) => scene.textures.exists(k))) return null;
  const source = (k: string) => scene.textures.get(k).getSourceImage() as CanvasImageSource;
  const make = (w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return { c, g: c.getContext('2d')! };
  };
  // The owl with its wings open, in its own units (its canvas is 200 x 240): the wings' roots at its shoulders.
  const W = 460;
  const H = 250;
  const { c: shape, g } = make(W, H);
  const left = (W - OWL_W) / 2;
  const root = { x: 12, y: 72 };
  const shoulder = { x: 46, y: 132 };
  for (const side of [1, -1] as const) {
    g.save();
    g.translate(left + OWL_W / 2 - 8 + side * shoulder.x * 0.55, shoulder.y + 6);
    g.scale(side * 0.95, 0.95);
    g.rotate(0.06);
    g.drawImage(source('owl-wing-body'), -root.x, -root.y, WING_W, WING_H);
    g.restore();
  }
  g.drawImage(source(body), left, 6, OWL_W, OWL_H);
  // The eyes, let through a little.
  const { c: eyes, g: e } = make(W, H);
  e.drawImage(source(face), left, 6, OWL_W, OWL_H);
  e.clearRect(0, H * 0.7, W, H);
  g.globalCompositeOperation = 'destination-out';
  g.globalAlpha = 0.6;
  g.drawImage(eyes, 0, 0);
  // Softened by drawing it small and large again (a canvas's own blur is not in every browser), then a crisper copy over it.
  const tw = WELCOME.w;
  const th = WELCOME.h;
  const { c: small, g: s } = make(Math.round(tw / 9), Math.round(th / 9));
  s.imageSmoothingQuality = 'high';
  s.drawImage(shape, 0, 0, small.width, small.height);
  const tex = scene.textures.createCanvas(key, tw, th);
  if (!tex) return null;
  const t = tex.getContext();
  t.imageSmoothingQuality = 'high';
  const inset = 12;
  t.globalAlpha = 0.35;
  t.drawImage(small, inset, inset, tw - 2 * inset, th - 2 * inset);
  t.globalAlpha = 0.9;
  t.drawImage(shape, inset, inset, tw - 2 * inset, th - 2 * inset);
  // Its colour: palest in the middle.
  t.globalAlpha = 1;
  t.globalCompositeOperation = 'source-in';
  const gold = t.createRadialGradient(tw / 2, th / 2, 20, tw / 2, th / 2, tw / 2);
  gold.addColorStop(0, '#ffe9a6');
  gold.addColorStop(0.55, '#ffcf6c');
  gold.addColorStop(1, '#f0a33c');
  t.fillStyle = gold;
  t.fillRect(0, 0, tw, th);
  // The dapples.
  t.globalCompositeOperation = 'destination-out';
  const next = steady(7);
  for (let i = 0; i < 90; i++) {
    const x = next() * tw;
    const y = next() * th;
    const r = 10 + next() * 26;
    const d = t.createRadialGradient(x, y, 0, x, y, r);
    d.addColorStop(0, `rgba(0,0,0,${0.04 + next() * 0.12})`);
    d.addColorStop(1, 'rgba(0,0,0,0)');
    t.fillStyle = d;
    t.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  tex.refresh();
  return key;
}
