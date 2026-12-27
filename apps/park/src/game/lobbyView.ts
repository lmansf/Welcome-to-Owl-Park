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
 * - The tree's own face (shyTree.ts), in its bark: a smile over the gate, two eyes, and two sprays of leaves it hides them behind, playing
 *   peekaboo with the visitor's owl. Its light gives it away (strayLight.ts), and so does the pool, which
 *   shows it whole, looking out and smiling, whatever it is doing up there.
 * - The tree's breath, slow, out of its gate and up through the rising air, with leaves turning in it.
 * - An acorn out of the row the tree has set along the log for company, nudged toward an owl that comes by.
 * - The log, the leaves and the nest, cut out so an owl can walk behind them (or, the leaves, over them).
 *
 * In calm motion the light only comes up, and the leaves and specks in the air are left out.
 */
import Phaser from 'phaser';
import { DEFAULT_SPECIES, LOBBY3_DARK, LOBBY3_ACORN, LOBBY3_EYES, LOBBY3_EYE_FRAME, LOBBY3_HANDS, LOBBY3_SMILE, LOBBY3_POOL, LOBBY3_GROUND, LOBBY3_H, LOBBY3_ID, LOBBY3_LAYERS, LOBBY3_PIECES, LOBBY3_VIEWS, LOBBY3_VIEW_MARGIN, LOBBY3_W, ROOM_H, ROOM_W, lobbyArt, lobbyPiece, rectCenter, type OwlLook, type Vec2, speciesOf } from '@owl-park/shared';
import { OWL_H, OWL_W, SPECIES_FLIGHT_LAYERS, WING_H, WING_W } from './art';
import { FLAT_PIECE_DEPTH } from './ambience';
import { FAR_RATE, GroundColours, NEAR_RATE, allLit, farSize, fernBack, fernHalf, layerCentre, lightOn, lightTint, litAt, welcomeAt } from './lobbyLight';
import { hexOf, onCanvas, tintedTexture } from './canvasTint';
import { SHY_SHEET, ShyTree, treeKnows, treeMeets, type Hand } from './shyTree';
import { StrayLight, type StrayMood } from './strayLight';
import { symbolTexture } from './symbols';

/** What shows past the lobby's edges while a camera is drawn back past them: the dark its painting ends in. */
export const LOBBY3_BEYOND = '#050d1c';
const FOOT_DARK = 0x050d1c;

/** Depths: behind the ground (the room's tiles, -1), just over it, and over every owl (as a room's overlay). */
const DEPTH = { far: -1.2, view: -1.1, dark: -0.95, smile: -0.91, eyes: -0.9, hands: -0.89, pool: -0.88, breath: -0.75, welcome: -0.7, stray: -0.65, motes: LOBBY3_H + 80, near: LOBBY3_H + 100 } as const;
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
/** The tree's hands: a spray's size (room px), and how fast one gets to where it is going (a share a second). */
const HAND = { size: 236, speed: 13 } as const;
/** The tree's breath: how long one is (ms), out for this share of it; the leaves that turn in it, how high they go and how wide. */
const BREATH = { ms: 5600, out: 0.55, leaves: 9, high: 330, wide: 118 } as const;
/** The leaves that lead the way in: how wide their light lies on the ground (room px), how many turn in it, how wide and high; and how long one lies where they have been (ms). */
const LEAD = { w: 330, h: 164, leaves: 7, wide: 74, high: 120, liesMs: 7000, lies: 14 } as const;
const LEAF_COLOURS = [0xffd873, 0xfac454, 0xf2a63e, 0xec9436] as const;
/** How near the pool or the acorn an owl has to be (room px). */
const NEAR_BY = { pool: 760, acorn: 430 } as const;

/** How far a window's view slides for a room px the camera moves past it. */
const VIEW_SLIDE = 0.024;

/** How deep an owl's shadow is drawn here (Owl.setShadowDepth): under it on the grass, and the plainer for its leaving it. */
export const LOBBY_SHADOW = 1.9;

/** What an owl uses in the room, that no fern may lie over (room px). */
const LOBBY3_USED = ['gate', 'notice-board', 'park-map', 'rising-air', 'arrival', 'mirror', 'leaves', 'benches', 'crate'].map((id) => lobbyPiece(id).rect);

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
  private readonly ferns: Array<{ img: Phaser.GameObjects.Image; side: 1 | -1; end: 1 | -1 }> = [];
  private readonly strips: Array<{ img: Phaser.GameObjects.Image; top: number; bottom: number }> = [];
  private readonly lit: GroundColours[];
  private readonly unlit: GroundColours[];
  /** The painted leaf pile, for the room's own pile to throw up and gather again (LeafPile.ts). */
  leaves: Phaser.GameObjects.Image | null = null;
  private readonly views: Array<{ img: Phaser.GameObjects.Image; x: number; y: number }> = [];
  private readonly eyes: Phaser.GameObjects.Image[] = [];
  /** The tree's hands, and where each is just now, on its way to where the tree has it. */
  private readonly hands: Array<{ img: Phaser.GameObjects.Image; eye: Vec2; out: 1 | -1; at: Hand }> = [];
  private smile: Phaser.GameObjects.Image | null = null;
  private smileIn = 0;
  /** What stands on the grass and could hide an owl behind it: seen through while the visitor's own is there. */
  private readonly screens: Array<{ img: Phaser.GameObjects.Image; rect: { x: number; y: number; w: number; h: number }; foot: number }> = [];
  private readonly stray = new StrayLight();
  private puddle: { glow: Phaser.GameObjects.Image; turning: Phaser.GameObjects.Image[]; drops: Array<{ img: Phaser.GameObjects.Image; at: number }> } | null = null;
  private pool: Phaser.GameObjects.Image | null = null;
  private poolIn = 0;
  private acorn: { img: Phaser.GameObjects.Image; x: number; from: number; to: number; at: number } | null = null;
  private readonly whirl: Phaser.GameObjects.Image[] = [];
  private breathGlow: Phaser.GameObjects.Image | null = null;
  private breathOut: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  private seenAt = 0;
  private readonly tree: ShyTree;
  /** Where the visitor's own owl was, for how fast it goes up or down the room. */
  private last: { at: number; y: number; vy: number } | null = null;
  private lastX = 0;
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
    this.tree = new ShyTree(rectCenter(lobbyPiece('gate').rect).x, treeKnows(store()));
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
    if (has(LOBBY3_SMILE.key)) {
      const { key, pos, w, h } = LOBBY3_SMILE;
      const img = add(pos.x, pos.y, key, DEPTH.smile).setAlpha(0);
      const half = img.texture.get('__BASE').height / 2;
      for (const i of [0, 1]) if (!img.texture.has(`f${i}`)) img.texture.add(`f${i}`, 0, 0, i * half, img.texture.get('__BASE').width, half);
      this.smile = img.setFrame('f0').setDisplaySize(w, h);
    }
    LOBBY3_HANDS.forEach((key, i) => {
      if (!has(key)) return;
      const eye = LOBBY3_EYES[i]!.pos;
      this.hands.push({ img: add(eye.x, eye.y, key, DEPTH.hands).setDisplaySize(HAND.size, HAND.size).setAlpha(0), eye, out: i === 0 ? -1 : 1, at: { x: 0, y: 0, turn: 0 } });
    });
    if (has(LOBBY3_POOL.key)) this.pool = add(LOBBY3_POOL.pos.x, LOBBY3_POOL.pos.y, LOBBY3_POOL.key, DEPTH.pool).setDisplaySize(LOBBY3_POOL.w, LOBBY3_POOL.h).setAlpha(0);
    if (has(LOBBY3_ACORN.key)) {
      const { x, y } = LOBBY3_ACORN.pos;
      this.acorn = { img: add(x, y, LOBBY3_ACORN.key, y + LOBBY3_ACORN.size / 2).setDisplaySize(LOBBY3_ACORN.size, LOBBY3_ACORN.size), x, from: x, to: x, at: 0 };
    }
    if (has(LOBBY3_LAYERS.near)) {
      // Four corners of leaves, each its own: it draws back out of the way of what lies behind it.
      for (const side of [-1, 1] as const) {
        for (const end of [-1, 1] as const) {
          const img = add(0, 0, LOBBY3_LAYERS.near, DEPTH.near).setScrollFactor(NEAR_RATE);
          const { width, height } = img.texture.get('__BASE');
          const w = Math.floor(width / 2);
          const h = Math.floor(height / 2);
          const name = `${side}:${end}`;
          if (!img.texture.has(name)) img.texture.add(name, 0, side < 0 ? 0 : w, end < 0 ? 0 : h, w, h);
          this.ferns.push({ img: img.setFrame(name).setOrigin(side < 0 ? 0 : 1, end < 0 ? 1 : 0), side, end });
        }
      }
    }
    for (const p of LOBBY3_PIECES) {
      if (!p.cutOut || !has(lobbyArt(p.id))) continue;
      const img = add(p.rect.x, p.rect.y, lobbyArt(p.id), p.lay === 'flat' ? FLAT_PIECE_DEPTH : p.rect.y + p.cutOut.foot)
        .setOrigin(0)
        .setDisplaySize(p.rect.w, p.rect.h)
        .setName(p.id);
      if (p.id === 'leaves') this.leaves = img;
      if (p.lay !== 'flat') this.screens.push({ img, rect: p.rect, foot: p.rect.y + p.cutOut.foot });
    }
    // Past the painting's foot (the camera shows a little of it over the buttons) there is only the dark, not the far forest.
    const foot = scene.add.graphics().setDepth(DEPTH.dark + 0.01).fillStyle(FOOT_DARK, 1).fillRect(-2000, LOBBY3_H, LOBBY3_W + 4000, 2000);
    for (let i = 0; i < FOOT.steps; i++) foot.fillStyle(FOOT_DARK, 0.13).fillRect(0, LOBBY3_H - (FOOT.depth * (FOOT.steps - i)) / FOOT.steps, LOBBY3_W, (FOOT.depth * (FOOT.steps - i)) / FOOT.steps);
    if (!this.wasOn && has(LOBBY3_LAYERS.dark)) this.layDark();
    const cells = (key: string, rect: { x: number; y: number; w: number; h: number }) => this.colours(key, rect);
    this.lit = LOBBY3_GROUND.flatMap((t) => cells(t.key, { x: t.x, y: t.y, w: ROOM_W, h: ROOM_H }));
    this.unlit = this.wasOn ? [] : cells(LOBBY3_LAYERS.dark, LOBBY3_DARK);
    this.drift();
    this.breathe();
    this.puddle = opts.calm() ? null : this.layPuddle();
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
    this.lastX = owl.pos.x;
    const calm = this.opts.calm();
    const lit = litAt(LOBBY3_EYES[0]!.pos.y + 300, this.since(now), calm);
    const step = this.seenAt ? Math.min(0.1, (now - this.seenAt) / 1000) : 1;
    this.seenAt = now;
    const face = this.tree.face(now, { pos: owl.pos, facing: owl.facing(), vy, lookingBack: owl.lookingBack, faceShown: this.faceShown() }, lit >= 1);
    this.smileIn += ((face.smile === 'none' ? 0 : 1) - this.smileIn) * Math.min(1, step * 6);
    this.smile?.setFrame(face.smile === 'laughing' ? 'f1' : 'f0').setAlpha(lit * this.smileIn);
    for (const { img, rect, foot } of this.screens) {
      const behind = owl.pos.y < foot && owl.pos.y > rect.y + 40 && owl.pos.x > rect.x - 20 && owl.pos.x < rect.x + rect.w + 20;
      img.setAlpha(img.alpha + ((behind ? 0.45 : 1) - img.alpha) * Math.min(1, step * 8));
    }
    for (const img of this.eyes) img.setFrame(`f${face.eyes}`).setAlpha(lit);
    const k = calm ? Math.min(1, step * 5) : Math.min(1, step * HAND.speed);
    this.hands.forEach(({ img, eye, out, at }, i) => {
      const to = face.hands[i]!;
      at.x += (to.x - at.x) * k;
      at.y += (to.y - at.y) * k;
      at.turn += (to.turn - at.turn) * k;
      img.setPosition(eye.x + out * at.x, eye.y + at.y).setAngle(out * at.turn).setAlpha(lit);
    });
    this.showPool(now, owl.pos, lit, step);
    this.rollAcorn(now, owl.pos);
    if (!calm) this.showBreath(now, lit);
    const mood: StrayMood = this.tree.mood === 'friend' ? 'friend' : this.tree.mood === 'caught' ? 'caught' : this.tree.curious(now) ? 'peeping' : 'hidden';
    this.showPuddle(now, mood, owl.pos);
  }

  /** Both the tree's eyes are on the screen, whole. */
  private faceShown(): boolean {
    const cam = this.scene.cameras.main;
    const half = { w: cam.width / cam.zoom / 2, h: cam.height / cam.zoom / 2 };
    const mid = { x: cam.scrollX + cam.width / 2, y: cam.scrollY + cam.height / 2 };
    return LOBBY3_EYES.every(({ pos }) => Math.abs(pos.x - mid.x) < half.w - 70 && pos.y - 60 > mid.y - half.h);
  }

  /** How long ago the tree was caught (ms), while it is being caught; null otherwise. */
  caughtFor(now: number): number | null {
    return this.tree.caughtFor(now);
  }

  /** What the pool shows: the tree's whole face, plainer as the owl comes near. It never hides down there. */
  private showPool(now: number, owl: Vec2, lit: number, step: number): void {
    if (!this.pool) return;
    const near = Math.hypot(owl.x - LOBBY3_POOL.pos.x, owl.y - LOBBY3_POOL.pos.y) < NEAR_BY.pool;
    this.poolIn += ((near ? 1 : 0) - this.poolIn) * Math.min(1, step * 2);
    const calm = this.opts.calm();
    this.pool.setAlpha(lit * (0.42 + 0.46 * this.poolIn));
    if (!calm) this.pool.setPosition(LOBBY3_POOL.pos.x + 4 * Math.sin(now / 900), LOBBY3_POOL.pos.y + 3 * Math.sin(now / 640)).setDisplaySize(LOBBY3_POOL.w * (1 + 0.012 * Math.sin(now / 520)), LOBBY3_POOL.h * (1 + 0.02 * Math.sin(now / 410)));
  }

  /** The acorn rolls a little nearer an owl that has come to the log, a nudge at a time. */
  private rollAcorn(now: number, owl: Vec2): void {
    const a = this.acorn;
    if (!a || this.opts.calm()) return;
    const { pos, size, reach } = LOBBY3_ACORN;
    const t = (now - a.at) / 620;
    if (t >= 1) {
      a.x = a.to;
      const near = Math.hypot(owl.x - a.x, owl.y - pos.y) < NEAR_BY.acorn;
      // As near as its patch of grass lets it, and a rest between nudges.
      const want = near ? Math.max(pos.x - reach, Math.min(pos.x + reach, owl.x - Math.sign(owl.x - a.x) * 90)) : pos.x;
      const d = want - a.x;
      if (Math.abs(d) > 14 && t > (near ? 1.7 : 6)) Object.assign(a, { from: a.x, to: a.x + Math.sign(d) * Math.min(64, Math.abs(d)), at: now });
      return;
    }
    const k = 1 - (1 - t) ** 3;
    a.x = a.from + (a.to - a.from) * k;
    a.img.setPosition(a.x, pos.y - 7 * Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t)).setAngle(((a.x - pos.x) / (Math.PI * size)) * 360);
  }

  /** The tree breathing: a glow and wisps out of its gate and down the path, and leaves turning up through the rising air. */
  private breathe(): void {
    if (this.opts.calm()) return;
    const air = rectCenter(lobbyPiece('rising-air').rect);
    const gate = { x: air.x, y: 600 };
    this.breathGlow = this.scene.add.image(gate.x, gate.y - 120, this.coloured('fx-glow', GOLD)).setTint(GOLD).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.breath).setDisplaySize(900, 820).setAlpha(0);
    const wisp = wispTexture(this.scene);
    const area = (x: number, y: number, w: number, h: number) => ({ type: 'random', source: new Phaser.Geom.Rectangle(x, y, w, h) }) as Phaser.Types.GameObjects.Particles.EmitZoneData;
    const look = { tint: [0xfff0c4, 0xffdf9a], blendMode: Phaser.BlendModes.ADD, emitting: false };
    // Down the path to where the air rises, slowing; then up through it.
    const down = this.scene.add
      .particles(0, 0, wisp, { ...look, lifespan: 2300, frequency: 210, speedY: { min: 150, max: 200 }, speedX: { min: -26, max: 26 }, scale: { start: 0.5, end: 1.15 }, rotate: { min: -14, max: 14 }, alpha: { values: [0, 0.34, 0.26, 0] }, emitZone: area(gate.x - 110, gate.y + 20, 220, 40) })
      .setDepth(DEPTH.breath);
    const up = this.scene.add
      .particles(0, 0, wisp, { ...look, lifespan: 2600, frequency: 260, speedY: { min: -170, max: -120 }, scale: { start: 1, end: 0.55 }, rotate: { min: -10, max: 10 }, alpha: { values: [0, 0.34, 0.24, 0] }, emitZone: area(air.x - 90, air.y - 10, 180, 60) })
      .setDepth(air.y + 40);
    this.breathOut = [down, up];
    const colours = [0xf2a63e, 0xfac454, 0xe27a2c, 0xec9436];
    for (let i = 0; i < BREATH.leaves; i++) {
      const c = colours[i % colours.length]!;
      const img = this.scene.add.image(air.x, air.y, this.coloured(symbolTexture(this.scene, 'leaf'), c)).setScale(0.55 + 0.1 * (i % 3)).setAlpha(0);
      if (!this.canvas) img.setTint(c);
      this.whirl.push(img);
    }
  }

  /** One frame of the breath: how far out it is; held while the tree is found out. */
  private showBreath(now: number, lit: number): void {
    const held = this.tree.mood === 'caught' && (this.caughtFor(now) ?? 0) < 1500;
    const t = (now % BREATH.ms) / BREATH.ms;
    const out = !held && lit >= 1 && t < BREATH.out;
    const strong = held ? 0 : Math.max(0, Math.sin((Math.min(1, t / BREATH.out)) * Math.PI)) * lit;
    this.breathGlow?.setAlpha(0.3 * strong);
    for (const e of this.breathOut) if (e.emitting !== out) e.emitting = out;
    const air = rectCenter(lobbyPiece('rising-air').rect);
    this.whirl.forEach((img, i) => {
      // Round and up, wider as they go, faster on the breath out; behind the light on the far side.
      const k = ((now / 5200 + i / BREATH.leaves) % 1 + 1) % 1;
      const turn = now / 620 + i * 2.4 + k * 5;
      const wide = BREATH.wide * (0.45 + 0.55 * k);
      img.setPosition(air.x + Math.cos(turn) * wide, air.y + 30 - k * BREATH.high + Math.sin(turn) * wide * 0.34)
        .setAngle((turn * 57.3 * 0.7) % 360)
        .setDepth(air.y + Math.sin(turn) * 40)
        .setAlpha(lit * Math.min(1, k * 7, (1 - k) * 4));
    });
  }

  /** The tree's light come out to look (strayLight.ts): a few gold leaves turning in a glow, which leave a trail of leaves lying back to the gate. */
  private layPuddle(): NonNullable<LobbyView['puddle']> {
    const glow = this.scene.add.image(0, 0, puddleTexture(this.scene)).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.stray).setDisplaySize(LEAD.w, LEAD.h).setVisible(false);
    const leaf = (i: number) => {
      const c = LEAF_COLOURS[i % LEAF_COLOURS.length]!;
      const img = this.scene.add.image(0, 0, this.coloured(symbolTexture(this.scene, 'leaf'), c)).setVisible(false);
      return this.canvas ? img : img.setTint(c);
    };
    return {
      glow,
      turning: Array.from({ length: LEAD.leaves }, (_, i) => leaf(i).setScale(0.8 + 0.14 * (i % 3))),
      drops: Array.from({ length: LEAD.lies }, (_, i) => ({ img: leaf(i).setDepth(DEPTH.stray).setScale(0.62), at: Number.NEGATIVE_INFINITY })),
    };
  }

  private showPuddle(now: number, mood: StrayMood, owl: Vec2): void {
    if (!this.puddle) return;
    const p = this.stray.tick(now, mood, owl);
    const { glow, turning, drops } = this.puddle;
    glow.setVisible(p.shown).setPosition(p.x, p.y).setAlpha(0.62 * (1 - p.z / 160));
    turning.forEach((img, i) => {
      // Round and round over the light, each at its own height, drawn in as they leap and out as they land.
      const k = i / LEAD.leaves;
      const turn = now / 340 + i * 2.4;
      const wide = LEAD.wide * (0.55 + 0.45 * Math.sin(i * 1.7) ** 2) * p.flat;
      img.setVisible(p.shown)
        .setPosition(p.x + Math.cos(turn) * wide, p.y - 14 - p.z - k * LEAD.high / Math.max(0.8, p.flat) + Math.sin(turn) * wide * 0.36)
        .setAngle((turn * 57.3 * 0.8 + i * 50) % 360)
        .setDepth(p.y + Math.sin(turn) * 30);
    });
    if (p.landed) {
      const d = drops.reduce((a, b) => (b.at < a.at ? b : a));
      d.at = now;
      // Its tip toward the gate, near enough.
      d.img.setPosition(p.x + 26 * Math.sin(now), p.y + 10 * Math.cos(now * 1.3)).setAngle((Math.atan2(620 - p.y, 2400 - p.x) * 180) / Math.PI + 24 * Math.sin(now * 0.7));
    }
    for (const d of drops) {
      const k = 1 - (now - d.at) / LEAD.liesMs;
      d.img.setVisible(k > 0).setAlpha(Math.min(1, Math.max(0, k) * 3));
    }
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
    this.placeFerns();
  }

  /**
   * The ferns at the screen's corners: each hangs in from its corner as far as it may without lying over a
   * place to use, or the visitor's owl, and draws back up or down out of the way as one comes under it.
   */
  private placeFerns(): void {
    const cam = this.scene.cameras.main;
    const view = { w: cam.width / cam.zoom, h: cam.height / cam.zoom };
    const seen = { x: cam.scrollX + cam.width / 2 - view.w / 2, y: cam.scrollY + cam.height / 2 - view.h / 2 };
    const half = fernHalf(view);
    const mid = { x: LOBBY3_W / 2, y: LOBBY3_H / 2 };
    const own = this.last ? [{ x: this.lastX - 120, y: this.last.y - 210, w: 240, h: 250 }] : [];
    const clear = [...LOBBY3_USED, ...own].map((r) => ({ x: r.x - seen.x, y: r.y - seen.y, w: r.w, h: r.h }));
    for (const { img, side, end } of this.ferns) {
      const back = fernBack(view, half, side, end, clear);
      img.setPosition(layerCentre(NEAR_RATE, mid.x, cam.width) - side * half.outer, layerCentre(NEAR_RATE, mid.y, cam.height) + end * back).setDisplaySize(half.w, half.h / 2);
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
    this.placeFerns();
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

/** A puddle of light: bright in the middle, soft at its edge, a little uneven round it. */
function puddleTexture(scene: Phaser.Scene): string {
  const key = 'lobby-puddle';
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.save();
  g.scale(1, 0.5);
  const blob = (x: number, y: number, r: number, a: number) => {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, `rgba(255, 250, 220, ${a})`);
    f.addColorStop(0.45, `rgba(255, 226, 140, ${a * 0.85})`);
    f.addColorStop(0.78, `rgba(255, 200, 96, ${a * 0.34})`);
    f.addColorStop(1, 'rgba(255, 190, 84, 0)');
    g.fillStyle = f;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  blob(128, 128, 118, 0.95);
  for (const [x, y, r] of [[62, 96, 48], [196, 104, 52], [92, 186, 46], [174, 180, 50]] as const) blob(x, y, r, 0.4);
  g.restore();
  scene.textures.addCanvas(key, c);
  return key;
}

/** A wisp of warm breath: one soft curl. */
function wispTexture(scene: Phaser.Scene): string {
  const key = 'lobby-wisp';
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = 220;
  c.height = 110;
  const g = c.getContext('2d')!;
  g.lineCap = 'round';
  for (const [w, a] of [[20, 0.07], [13, 0.12], [7, 0.2], [3, 0.26]] as const) {
    g.strokeStyle = `rgba(255, 255, 255, ${a})`;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(14, 74);
    g.bezierCurveTo(60, 100, 120, 92, 168, 62);
    g.bezierCurveTo(206, 38, 190, 12, 164, 18);
    g.bezierCurveTo(142, 24, 148, 48, 168, 44);
    g.stroke();
  }
  scene.textures.addCanvas(key, c);
  return key;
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
