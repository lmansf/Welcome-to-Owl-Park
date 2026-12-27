/**
 * The new lobby as it is painted (`m3-lobby`, lobbyPlan.ts; the New Year's plan, behind the page's
 * `nonests` flag): what is drawn round its ground, which is the room's own nine screens.
 *
 * - The forest far behind the trunks, seen through the gaps the ground's pictures leave clear, going by
 *   at half the room's pace, and dark ferns close to the eye: so a walk across the lobby shows its depth.
 * - The light the tree left on (lobbyLight.ts): the tunnel and the path are dark until the visitor's own
 *   owl lands in the ring, then their light runs down to it.
 * - Every owl in the room drawn in the light of the ground it stands on.
 * - The lamps (lampRow.ts, lobbyLamps.ts): one lit on the tree for every owl in the room, in its colour, its own kind
 *   showing softly through its petals. The rest are shut, a feather tied to each, and glimmer in turn. As the visitor's owl comes
 *   down one is still lit, and only then shuts: somebody has just gone, and a feather comes down after them. The visitor's own comes up out of the grass behind its back (shyLamp.ts), and hangs over the gate once given.
 * - Where the visitor's light hides once it is caught, and one small light more on every day after (hideSpots.ts, hideView.ts).
 * - The views in the windows, each a little way behind its opening, so they slide as an owl walks past.
 * - The pool shows the gate's gold and the lamps' colours broken by its ripples, and, as an owl comes near, that owl
 *   in a crown of flowers.
 * - The tree's breath, slow, out of its gate and up through the rising air.
 * - An acorn that has rolled out of the small heap by the log, nudged toward an owl that comes by.
 * - The log, the leaves and the nest, cut out so an owl can walk behind them (or, the leaves, over them).
 *
 * In calm motion the light only comes up, the lamps only open and shut, and what drifts in the air is left out.
 */
import Phaser from 'phaser';
import { LOBBY3_ACORN, LOBBY3_BLOSSOMS, LOBBY3_COMERS, LOBBY3_COMER_FEET, LOBBY3_DARK, LOBBY3_GROUND, LOBBY3_H, LOBBY3_ID, LOBBY3_LAMPS, LOBBY3_LAMP_FRAMES, LOBBY3_LAMP_SHEET, LOBBY3_LAYERS, LOBBY3_NEST_BUDS, LOBBY3_OWN_LAMP, LOBBY3_PAST, LOBBY3_PIECES, LOBBY3_POOL, LOBBY3_VIEWS, LOBBY3_VIEW_MARGIN, LOBBY3_W, ROOM_H, ROOM_W, lobbyArt, lobbyPiece, rectCenter, speciesOf, type LampFrameName, type LobbyComer, type OwlLook, type SpeciesId, type Vec2 } from '@owl-park/shared';
import { FLAT_PIECE_DEPTH } from './ambience';
import { FAR_RATE, GroundColours, NEAR_RATE, allLit, farSize, fernBack, fernHalf, layerCentre, lightOn, lightTint, litAt } from './lobbyLight';
import { hexOf, onCanvas, tintedTexture } from './canvasTint';
import { LampBell, cropAt, lampImage, petalsTexture, ready as lampsReady } from './lampBell';
import { LobbyMist } from './lobbyMist';
import { LampRow, OFFSETS, glowOf, haloShare, type LampAt } from './lampRow';
import { DaySurprise, bloomKept, dayOf, dayPlace, finds, givesAway, hideFlag, keepFind, type DayPlace } from './hideSpots';
import { HideView } from './hideView';
import { LAMP, ShyLamp, boltAt, lineAt, treeKnows, treeMeets, type LampEvent, type LampFrame } from './shyLamp';
import { symbolTexture } from './symbols';

/** What shows past the lobby's edges while a camera is drawn back past them: the mist its way out goes down into. */
export const LOBBY3_BEYOND = '#1d4653';

/** Depths: behind the ground (the room's tiles, -1), just over it, and over every owl (as a room's overlay). */
const DEPTH = { far: -1.2, view: -1.1, dark: -0.95, blossom: -0.9, pool: -0.88, breath: -0.75, line: -0.7, motes: LOBBY3_H + 80, near: LOBBY3_H + 100 } as const;
/** The dark layer is drawn in this many strips, each fading down its own height, so the light's front runs smoothly over it. */
const STRIPS = 12;
/** The Canvas renderer draws a picture in one strength all over, so there the strips are thinner and each takes its middle's. */
const CANVAS_STRIPS = 60;
/** The colour map's cells: one a hundred room px. */
const CELL = 100;
const GOLD = 0xffce70;
/** The rising air's light here: the tunnel's gold, and fainter than the moon's over a dark floor. */
export const LOBBY3_RISING = { tint: 0xffdf9a, shaft: 0.6 } as const;
/** The tree's breath: how long one is (ms), and out for this share of it. */
const BREATH = { ms: 5600, out: 0.55 } as const;
/** Lamps: how many of the first places are round the gate; how fast one opens and shuts (a share a second); how high a shadow hops. */
const LAMPS = { near: 7, opens: 3.4, hop: 9 } as const;
/** The lamp in the grass: how big it is; its stem's root and tip in the stem's picture (its px), how tall it stands (room px). */
const GRASS_LAMP = { size: 1.2, bell: 0.98, root: { x: 150, y: 404 }, tip: { x: 62, y: 60 }, tall: 232, leans: 20 } as const;
/** The kinds of owl, in the order the day's hiding places go round them. */
const KINDS: readonly SpeciesId[] = ['great-horned', 'snowy', 'barn', 'screech', 'burrowing'];
/** The one still lit as the visitor's owl comes down: which, whose kind of owl and colour it was; when it shuts and how slowly (ms after the landing), and where its feather comes to lie (room px). */
const LAST = { place: 5, species: 'barn', colour: 0xffb45e, shutsAt: 4800, shutMs: 1500, falls: 5600, fallMs: 6200, lies: { x: 2262, y: 1236 } } as const;
/** The leaves close to the eye brush past faster than the ground while the camera moves (its rate), as far as they may out of the screen and into it (room px), and come to rest after (s). */
const BRUSH = { rate: 1.25, out: 170, in: 34, rest: 0.9 } as const;
/** The line of lights in the grass: how many. */
const LINE = 15;
/** Its light as the owl has it: over its shoulder (room px from its feet). */
const HELD = { x: 0, y: -84 } as const;
/** Into how many bands the pool's ripples break what it shows of an owl. */
const RIPPLES = 9;
/** How near the pool or the acorn an owl has to be (room px). */
const NEAR_BY = { pool: 760, acorn: 430 } as const;

/** How far a window's view slides for a room px the camera moves past it. */
const VIEW_SLIDE = 0.024;

/** How deep an owl's shadow is drawn here (Owl.setShadowDepth): under it on the grass, and the plainer for its leaving it. */
export const LOBBY_SHADOW = 1.9;

/** What an owl uses in the room, that no fern may lie over (room px). */
const LOBBY3_USED = ['gate', 'notice-board', 'park-map', 'rising-air', 'arrival', 'mirror', 'leaves', 'benches', 'crate'].map((id) => lobbyPiece(id).rect);

/** On the heap of leaves (its box, less its loose edge). */
function onLeaves(p: Vec2): boolean {
  const { x, y, w, h } = lobbyPiece('leaves').rect;
  return Math.hypot((p.x - x - w / 2) / (w * 0.46), (p.y - y - h * 0.62) / (h * 0.42)) < 1;
}

/** This device's store, or none where the page may not have one. */
function store(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** Past here (room px) the lamp that bolts is over the leaves it dives into. */
const DIVES_FROM = 3400;

export interface LitOwl {
  /** Where it stands (room px). */
  pos: Vec2;
  /** The tint of the light it stands in (Owl.setLight). */
  setLight(tint: number): void;
  /** Whether what it stands on has no grass, whatever its colour: the heap of leaves (Owl.offGrass). */
  offGrass?(off: boolean): void;
}

/** An owl with a lamp in the row. */
export interface LampOwl {
  readonly id: string;
  look: OwlLook;
  pos: Vec2;
  readonly lookingBack?: boolean;
  facing?(): 1 | -1;
  glanceAt?(x: number | null): unknown;
  delight?(): unknown;
  /** Looks up at a place (room px) for a while (ms), glad of it. */
  admire?(x: number, y: number, ms: number): unknown;
  /** The ground it stands on, by its light (Owl.standOn), where it is given no light of its own. */
  standOn?(tint: number): unknown;
}

/** The visitor's own owl; what it does about the lamp is its own (Owl.ts), where it can. */
export interface OwnOwl extends LampOwl {
  facing(): 1 | -1;
  readonly lookingBack: boolean;
  startle?(dir: 1 | -1): unknown;
  setGlow?(tint: number | null, strength: number): unknown;
}

/** One light over the whole painting (LobbyShade): told how far the tree blushes, 0 to 1. */
export interface ShadeLike {
  setBlush(k: number): void;
  setHome?(k: number): void;
}
/** The room's own sounds (LobbySound): the music's mood, and one sound, `pan` from -1 (left) to 1. */
export interface SoundLike {
  setMood(mood: 'waiting' | 'shy' | 'caught' | 'carried' | 'home'): void;
  play(name: 'pop' | 'duck' | 'caught' | 'hung' | 'other' | 'leaves', pan: number, loud?: number): void;
  /** The light that hides cannot help it; `found`, two notes for having been. */
  giggle?(pan: number, loud: number): void;
  found?(pan: number): void;
}

/** Whether the park draws this room by this file. */
export function isPaintedLobby(room: { id: string }): boolean {
  return room.id === LOBBY3_ID;
}


/** The two small lights at the foot of the room (painted in the ground): no fern lies over them either. */
const LANDMARKS = [
  { x: 640, y: 2060, w: 380, h: 420 },
  { x: 3890, y: 2110, w: 400, h: 240 },
] as const;
export class LobbyView {
  private readonly far: Phaser.GameObjects.Image | null;
  private readonly ferns: Array<{ img: Phaser.GameObjects.Image; side: 1 | -1; end: 1 | -1 }> = [];
  private readonly strips: Array<{ img: Phaser.GameObjects.Image; top: number; bottom: number }> = [];
  private readonly lit: GroundColours[];
  private readonly unlit: GroundColours[];
  /** The painted leaf pile, for the room's own pile to throw up and gather again (LeafPile.ts). */
  leaves: Phaser.GameObjects.Image | null = null;
  private readonly views: Array<{ img: Phaser.GameObjects.Image; x: number; y: number }> = [];
  /** The owls on their way here, seen through the windows, with the lights that twinkle there. */
  private readonly comers: Array<{ of: LobbyComer; img: Phaser.GameObjects.Image; carried: Phaser.GameObjects.Image; far: Phaser.GameObjects.Image[] }> = [];
  /** The one light over the painting, and the room's sounds: set here by whoever builds the room (RoomScene), where it has them. */
  shade: ShadeLike | null = null;
  sound: SoundLike | null = null;
  private readonly lamp: ShyLamp;
  /** What is drawn of a hidden light, and the one hidden for today, for an owl the tree knows. */
  private readonly hides: HideView;
  private readonly today: DaySurprise | null = null;
  private others: readonly LampOwl[] = [];
  /** How long the lamps still hop for joy at the day's light being found, 1 fading to 0. */
  private cheer = 0;
  private hopped = false;
  private readonly row = new LampRow(LOBBY3_LAMPS.length, LAMPS.near);
  /** The lamps on the tree: each place's own, and by owl the small ones beside them. */
  private readonly bells: Array<{ bell: LampBell; x: number; y: number; open: number; owl: string | null }> = [];
  private readonly beside = new Map<string, { bell: LampBell; at: LampAt; open: number }>();
  /** How each owl moves, for its shadow to hop with it: where it was, and till when it hops. */
  private readonly moves = new Map<string, { x: number; y: number; till: number }>();
  private own: { bell: LampBell } | null = null;
  private grass: { bell: LampBell; stem: Phaser.GameObjects.Image; tufts: [Phaser.GameObjects.Image, Phaser.GameObjects.Image]; pool: Phaser.GameObjects.Image; poolOf: number } | null = null;
  private readonly line: Array<{ leaf: Phaser.GameObjects.Image; light: Phaser.GameObjects.Image }> = [];
  private readonly blossoms: Phaser.GameObjects.Image[] = [];
  private bloomed = 0;
  private spark: Phaser.GameObjects.Image[] = [];
  /** Where the light an owl carries is just now (room px). */
  private follows: Vec2 | null = null;
  private heldColour = '';
  private wasCarried = false;
  private beckon: Phaser.GameObjects.Image | null = null;
  private ringing = 0;
  private lampsAt = 0;
  /** When a petal last came up to each bud. */
  private readonly fed = new Map<number, number>();
  private me: OwnOwl | null = null;
  /** What stands on the grass and could hide an owl behind it: seen through while the visitor's own is there. */
  private readonly screens: Array<{ img: Phaser.GameObjects.Image; rect: { x: number; y: number; w: number; h: number }; foot: number }> = [];
  private pool: Phaser.GameObjects.Image | null = null;
  private poolIn = 0;
  /** The owl the pool shows, in its crown of flowers, and whose kind it was drawn for. */
  private mirror: { box: Phaser.GameObjects.Container; face: Phaser.GameObjects.Image[]; kind: SpeciesId | null } | null = null;
  private acorn: { img: Phaser.GameObjects.Image; x: number; from: number; to: number; at: number } | null = null;
  private breathGlow: Phaser.GameObjects.Image | null = null;
  private breathOut: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  private seenAt = 0;
  /** Where the visitor's own owl was, for how fast it goes. */
  private last: { at: number; x: number; y: number; vx: number; vy: number } | null = null;
  private lastX = 0;
  private readonly mist: LobbyMist;
  /** The visitor's own lamp has opened, and its owl has looked up at it. */
  private admired = false;
  private lastFeather: Phaser.GameObjects.Image | null = null;
  /** How far the leaves close to the eye have been brushed aside, and where the camera was. */
  private brushedAt = 0;
  /** The wind in the leaves close to the eye, about -1.5 to 1.5. */
  private stir = 0;
  private brushed = { x: 0, y: 0, camX: Number.NaN, camY: Number.NaN };
  /** How long the visitor's own lamp has hung lit over the gate (s). */
  private settled = 0;
  /** How far the gate's own light has gone down for it. */
  private home = 0;
  private fittedFor = '';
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
      /** The visitor's own look: its lamp is in its colour, with its kind of owl in it. */
      look: () => OwlLook;
      /** Whether the light waits for the owl to land (it comes in to the ring), or was on already (it comes back by the gate). */
      waits: boolean;
      /** The tree has just been found out. */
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
    const knows = treeKnows(store());
    const hide = hideFlag();
    this.lamp = new ShyLamp(knows, hide === 'leaves');
    this.hides = new HideView(scene, { over: DEPTH.motes });
    if (knows) {
      const day = dayOf(new Date());
      const asked = hide && hide !== 'leaves' ? (hide as DayPlace) : null;
      this.today = new DaySurprise(asked ?? dayPlace(day, Math.max(0, KINDS.indexOf(speciesOf(opts.look()).id))), !asked && finds(store()).day === day, asked ? 900 : undefined);
      this.today.onFound = () => this.dayFound(day);
      this.today.peek.onGiggle = () => this.giggles(this.today!.spot.at);
    }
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
      // The log is lower than an owl's chest: one behind it is plain to see over it.
      if (p.lay !== 'flat' && p.id !== 'benches') this.screens.push({ img, rect: p.rect, foot: p.rect.y + p.cutOut.foot });
    }
    // Past the painting's foot (the camera shows a little of it over the buttons) the steps go on down into the mist.
    if (has(LOBBY3_LAYERS.past)) add(LOBBY3_PAST.x, LOBBY3_PAST.y, LOBBY3_LAYERS.past, DEPTH.dark + 0.01).setOrigin(0).setDisplaySize(LOBBY3_PAST.w, LOBBY3_PAST.h);
    if (!this.wasOn && has(LOBBY3_LAYERS.dark)) this.layDark();
    const cells = (key: string, rect: { x: number; y: number; w: number; h: number }) => this.colours(key, rect);
    this.lit = LOBBY3_GROUND.flatMap((t) => cells(t.key, { x: t.x, y: t.y, w: ROOM_W, h: ROOM_H }));
    this.unlit = this.wasOn ? [] : cells(LOBBY3_LAYERS.dark, LOBBY3_DARK);
    this.mist = new LobbyMist(scene, DEPTH.near + 1);
    this.drift();
    this.breathe();
    if (has(LOBBY3_LAMP_SHEET.key)) this.hangLamps();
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

  /** The tree is found out, and a few petals and leaves come down off it over the gate. */
  private shakeLeaves(): void {
    if (this.opts.calm()) return;
    const e = this.scene.add
      .particles(0, 0, this.coloured(symbolTexture(this.scene, 'leaf'), 0xffc3d6), {
        emitting: false,
        lifespan: { min: 3200, max: 5600 },
        speedY: { min: 90, max: 230 },
        speedX: { min: -70, max: 70 },
        rotate: { start: 0, end: 420 },
        scale: { min: 0.35, max: 0.75 },
        alpha: { values: [0, 1, 1, 0] },
        tint: [0xffc3d6, 0xffdce8, 0xf79ab8, 0xfac454],
        emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(1700, 120, 1400, 260) } as unknown as Phaser.Types.GameObjects.Particles.EmitZoneData,
      })
      .setDepth(DEPTH.motes);
    e.explode(34);
    this.scene.time.delayedCall(6000, () => e.destroy());
  }

  /** The lamps on the tree and in the grass, the line of lights, and the blossoms: all of it drawn once, and only moved after. */
  private hangLamps(): void {
    const { scene } = this;
    if (!lampsReady(scene)) return;
    const add = (name: Parameters<typeof lampImage>[1], at: Vec2, x: number, y: number, depth: number) => lampImage(scene, name, at).setPosition(x, y).setDepth(depth);
    LOBBY3_BLOSSOMS.forEach(([x, y, size, turn, kind]) => {
      const img = add(`blossom-${kind}` as LampFrameName, { x: 60, y: 60 }, x, y, DEPTH.blossom).setAngle(turn);
      // Its lit side is painted to the right: the gate's, on the left of the tree.
      if (x > LOBBY3_W / 2) img.setFlipX(true).setOrigin(1 - img.originX, img.originY);
      this.blossoms.push(img.setData('size', img.scaleX * size * 1.2).setVisible(false));
    });
    LOBBY3_COMERS.forEach((of, i) => {
      if (!this.views[i]) return;
      const far = of.lamps.map((l) => this.glow(l.x, l.y, 34, 34, 0xffd488, DEPTH.view + 0.01).setVisible(true));
      const img = add(of.frame, LOBBY3_COMER_FEET, of.from.x, of.from.y, DEPTH.view + 0.02);
      // Painted with its lamp on its right: turned to the way it goes.
      if (of.to.x < of.from.x) img.setFlipX(true).setOrigin(1 - img.originX, img.originY);
      this.comers.push({ of, img: img.setData('unit', img.scaleX), carried: this.glow(0, 0, 90, 90, 0xffd488, DEPTH.view + 0.03).setVisible(true), far });
    });
    // Round the gate a lamp hangs in the tunnel's mouth: over an owl further in, and behind one still on the path.
    const deep = (y: number) => (y < 700 ? 900 : y + 280);
    LOBBY3_LAMPS.forEach((p, i) => {
      const make = { flip: p.x < LOBBY3_W / 2, bud: p.bud, feather: ((i * 5 + 1) % 6) as 0 | 1 | 2 | 3 | 4 | 5 };
      this.bells.push({ bell: new LampBell(scene, p.x, p.y, p.size, deep(p.y), make), x: p.x, y: p.y, open: 0, owl: null });
    });
    const o = LOBBY3_OWN_LAMP;
    const beckon = this.glow(o.x, o.y + 34, 240, 240, 0xffd682, deep(o.y) - 0.2);
    this.own = { bell: new LampBell(scene, o.x, o.y, o.size, deep(o.y) + 0.1) };
    this.beckon = beckon;
    // The feather of the one who has just gone: in calm motion it lies there already.
    if (!this.wasOn) this.lastFeather = add('feather-1', { x: 40, y: 56 }, 0, 0, DEPTH.line + 0.02).setVisible(false);
    add('nest', { x: 180, y: 100 }, LOBBY3_NEST_BUDS.x, LOBBY3_NEST_BUDS.y, lobbyPiece('crate').rect.y + (lobbyPiece('crate').cutOut?.foot ?? 0) + 0.1);
    for (let i = 0; i < LINE; i++) {
      // Each its own size, so they read as what grows there and not as marks on the path.
      const light = this.glow(0, 0, 100 + 46 * (i % 3), 46 + 16 * ((i * 2) % 3), 0xbfe8a8, DEPTH.line);
      const leaf = add(i % 2 ? 'clover-1' : 'clover-0', { x: 60, y: 60 }, 0, 0, DEPTH.line).setAngle(i * 47);
      this.line.push({ light, leaf: leaf.setData('size', leaf.scaleX * (0.36 + 0.13 * ((i * 2) % 3))) });
    }
    const pool = scene.add.image(0, 0, petalsTexture(scene, 'light')).setDepth(DEPTH.line + 0.01).setDisplaySize(420, 160).setVisible(false);
    if (this.pool) {
      // It leans over the pool and sees itself, with flowers on its head that it isn't wearing.
      const face = Array.from({ length: RIPPLES }, () => add('mark-great-horned', { x: 60, y: 72 }, 0, 0, 0));
      const crown = ([[-17, -29, 0.3, -30, 0], [0, -36, 0.38, 12, 2], [18, -29, 0.3, 40, 1]] as const).map(([x, y, size, turn, kind]) => {
        const img = add(`blossom-${kind}`, { x: 60, y: 60 }, x, y, 0).setAngle(turn);
        return img.setScale(img.scaleX * size * 1.9);
      });
      this.mirror = { box: scene.add.container(0, 0, [...face, ...crown]).setDepth(DEPTH.pool + 0.005).setVisible(false), face, kind: null };
    }
    const stem = add('stem', GRASS_LAMP.root, 0, 0, 0);
    // Grass at its root, and more of it for its head to go down behind.
    const tuft = (size: number, flip: boolean) => {
      const img = add('blades', { x: 210, y: 140 }, 0, 0, 0).setFlipX(flip);
      return img.setScale(img.scaleX * size);
    };
    stem.setScale(stem.scaleX * GRASS_LAMP.size);
    this.grass = { stem, tufts: [tuft(0.62, true), tuft(1.02, false)], pool, poolOf: -1, bell: new LampBell(scene, 0, 0, GRASS_LAMP.bell, 0) };
    this.spark = [this.glow(0, 0, 210, 210, GOLD, DEPTH.motes), this.glow(0, 0, 70, 70, 0xfffbe6, DEPTH.motes)];
    this.lamp.onEvent = (e, x) => this.heard(e, x);
    if (this.today) this.bloomed = bloomKept(finds(store()).count);
  }

  private glow(x: number, y: number, w: number, h: number, tint: number, depth: number): Phaser.GameObjects.Image {
    const img = this.scene.add.image(x, y, this.coloured('fx-glow', tint)).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth).setDisplaySize(w, h).setVisible(false);
    return this.canvas ? img : img.setTint(tint);
  }

  /** From the left (-1) to the right (1) of the screen. */
  private panOf(x: number): number {
    const cam = this.scene.cameras.main;
    return Math.max(-1, Math.min(1, (x - (cam.scrollX + cam.width / 2)) / (cam.width / cam.zoom / 2)));
  }

  /** A giggle out of its hiding place: an owl finds by ear, so it is louder the nearer the owl is, and as it faces it. */
  private giggles(at: Vec2): void {
    const me = this.me;
    if (!me) return;
    const near = 1 - Math.min(1, Math.hypot(at.x - me.pos.x, at.y - me.pos.y) / 2200);
    this.sound?.giggle?.(this.panOf(at.x), (0.3 + 0.45 * near) * (me.facing() === Math.sign(at.x - me.pos.x) ? 1.3 : 0.8));
  }

  /** The day's light is found: every lamp hops for it, and one more twig comes into flower and stays so. */
  private dayFound(day: number): void {
    const kept = keepFind(store(), day);
    const at = this.today!.spot.at;
    this.sound?.found?.(this.panOf(at.x));
    this.bloomed = Math.max(this.bloomed, bloomKept(kept.count));
    this.me?.delight?.();
    if (!this.opts.calm()) this.hides.burst(at.x, at.y + 60, this.leafTexture());
  }

  private leafTexture(): string {
    return this.coloured(symbolTexture(this.scene, 'leaf'), 0xf2a63e);
  }

  /** What the lamp in the grass has just done: its sound, and what the owl makes of it. */
  private heard(e: LampEvent, x: number): void {
    const pan = this.panOf(x);
    const me = this.me;
    if (e === 'giggle') {
      this.giggles(this.lamp.hidesAt ?? { x, y: 1600 });
      return;
    }
    if (e === 'spotted') this.sound?.play('pop', pan);
    else if (e === 'dive') this.sound?.play('leaves', pan, 0.8);
    else if (e !== 'given') this.sound?.play(e, pan);
    if (e === 'spotted') this.giggles({ x, y: 1600 });
    this.sound?.setMood(e === 'caught' ? 'caught' : e === 'given' ? 'carried' : e === 'hung' ? 'home' : 'shy');
    // It got its light, found or not: the tree knows it from now on.
    if (e === 'hung') treeMeets(store());
    if (e === 'dive') {
      me?.glanceAt?.(x);
      if (!this.opts.calm()) this.hides.burst(x, 1610, this.leafTexture());
      this.scene.time.delayedCall(1600, () => me?.glanceAt?.(null));
    }
    if (e === 'pop') me?.glanceAt?.(x);
    if (e === 'duck') me?.glanceAt?.(null);
    if (e === 'caught') {
      treeMeets(store());
      me?.glanceAt?.(x);
      if (!this.opts.calm()) this.hides.burst(x, 1620, this.leafTexture());
      this.shakeLeaves();
      this.opts.onCaught?.();
    }
    if (e === 'given') me?.delight?.();
  }

  /** One frame of the lamp that is shy of the visitor's own owl. */
  watch(now: number, owl: OwnOwl): void {
    const dt = this.last ? (now - this.last.at) / 1000 : 0;
    const k = Math.min(1, dt * 12);
    const speed = (v: number, d: number) => (this.last && dt > 0 && dt < 0.5 ? v + (d / dt - v) * k : 0);
    this.last = { at: now, x: owl.pos.x, y: owl.pos.y, vx: speed(this.last?.vx ?? 0, owl.pos.x - (this.last?.x ?? 0)), vy: speed(this.last?.vy ?? 0, owl.pos.y - (this.last?.y ?? 0)) };
    this.me = owl;
    const calm = this.opts.calm();
    const since = this.since(now);
    const step = this.seenAt ? Math.min(0.1, (now - this.seenAt) / 1000) : 1;
    this.seenAt = now;
    for (const { img, rect, foot } of this.screens) {
      const behind = owl.pos.y < foot && owl.pos.y > rect.y + 40 && owl.pos.x > rect.x - 20 && owl.pos.x < rect.x + rect.w + 20;
      img.setAlpha(img.alpha + ((behind ? 0.7 : 1) - img.alpha) * Math.min(1, step * 8));
    }
    const seeker = { pos: owl.pos, facing: owl.facing(), lookingBack: owl.lookingBack };
    const at = this.lamp.hidesAt;
    this.lamp.friend(at !== null && this.others.some((o) => givesAway(o, at)));
    const f = this.lamp.tick(now, { pos: owl.pos, facing: owl.facing(), vx: this.last.vx, vy: this.last.vy, lookingBack: owl.lookingBack }, this.hasLanded && litAt(LOBBY3_DARK.y + LOBBY3_DARK.h, since, calm) >= 1, calm);
    this.showGrassLamp(now, f, owl, calm);
    this.showLine(now, f, calm);
    this.showBlush(f, step);
    this.showOwn(now, f, owl);
    this.showDay(now, owl, seeker, calm);
    this.ringing = Math.max(f.ring, this.cheer);
    this.showPool(now, owl.pos, litAt(560, since, calm), step, speciesOf(owl.look).id);
    this.rollAcorn(now, owl.pos);
    if (!calm) this.showBreath(now, litAt(560, since, calm));
  }

  /** Today's hidden light, and the leaf at the screen's edge that says where to look for one. */
  private showDay(now: number, owl: OwnOwl, seeker: { pos: Vec2; facing: 1 | -1; lookingBack: boolean }, calm: boolean): void {
    const d = this.today;
    const colour = this.colourOf(owl.look);
    // Only once it is in there: while it runs, it is itself the thing to look at.
    let to = this.lamp.mood === 'bolting' ? null : this.lamp.hidesAt;
    if (d) {
      const f = d.tick(now, seeker, this.hasLanded && this.since(now) > 0, this.others.some((o) => givesAway(o, d.spot.at)), calm);
      this.hides.day(now, f, colour, speciesOf(owl.look).id, calm);
      this.cheer = f.cheer;
      if (d.mood === 'hiding') to = d.spot.at;
    }
    this.hides.point(now, to, colour, calm);
  }

  /** The visitor's hidden light is near enough to be found where the owl stands. */
  canFind(): boolean {
    const p = this.me?.pos;
    return !!p && (this.lamp.canFind(p) || (this.today?.canFind(p) ?? false));
  }

  /** The owl has found it: by the button, or by landing on it in the leaves. */
  find(now: number): boolean {
    const p = this.me?.pos;
    if (!p) return false;
    if (this.lamp.canFind(p)) return this.lamp.find(now, p);
    return this.today?.canFind(p) ? this.today.find(now) : false;
  }

  private colourOf(look: OwlLook): number {
    return glowOf(look.accent);
  }

  private showGrassLamp(now: number, f: LampFrame, owl: OwnOwl, calm: boolean): void {
    const g = this.grass;
    if (!g) return;
    const { x, y, side, up, open, lean, tremble, waving, light, jump, leaves, hat } = f.ground;
    const shown = up > 0.01;
    const colour = this.colourOf(owl.look);
    // In the leaves: the pile's own in front of it, while there is a pile.
    const pile = this.leaves?.parentContainer ?? this.leaves;
    const heaped = leaves && (pile?.visible ?? false);
    if (leaves && shown) this.hides.pile(now, up, light, tremble, colour, this.leaves, heaped, calm);
    else this.hides.hidePile();
    if (!leaves || !shown) this.hides.bare();
    for (const img of [g.stem, ...g.tufts]) img.setVisible(shown);
    if (!shown) {
      g.bell.box.setVisible(false);
      g.pool.setVisible(false);
      return;
    }
    const { size, tall, root, tip, leans } = GRASS_LAMP;
    const shake = calm ? 0 : tremble * Math.sin(now / 21) * 3.2;
    // Toward the owl: it hangs its head to that side already. A wave is the whole of it, there and back.
    const turn = -side * (lean * leans - (waving && !calm ? 9 * Math.sin(now / 150) : 0)) + (calm ? 0 : 1.6 * Math.sin(now / 760)) + shake;
    const sunk = (1 - up) * tall;
    const rootY = y + sunk - jump;
    g.stem.setPosition(x, rootY).setFlipX(side < 0).setAngle(turn).setDepth(y);
    // Flipped, its root is as far from the other edge of its picture.
    const fr = LOBBY3_LAMP_FRAMES.stem;
    g.stem.setOrigin(side < 0 ? 1 - (root.x - fr.left) / fr.w : (root.x - fr.left) / fr.w, (root.y - fr.top) / fr.h);
    cropAt(g.stem.setVisible(true), leaves ? y - 34 : jump > 0 ? y + 400 : y + 9);
    const r = (turn * Math.PI) / 180;
    const dx = (side * (tip.x - root.x) * size) / 2;
    const dy = ((tip.y - root.y) * size) / 2;
    const bx = x + dx * Math.cos(r) - dy * Math.sin(r);
    const by = rootY + dx * Math.sin(r) + dy * Math.cos(r);
    g.bell.box.setPosition(bx, by).setDepth(y + 0.1);
    // Found out, there is an owl printed on it, and the owl can see whose it is. Ducked, its petals still show a little over the grass.
    const low = up < 0.55 && !leaves;
    g.bell.set({ open: low ? Math.max(open, 0.2) : open, low, colour, species: f.blush > 0 ? speciesOf(owl.look).id : null, light, turn: turn * 0.5 + (calm ? 0 : 3 * Math.sin(now / 430)) + shake, hop: 0, alpha: 1, ground: y + 9 });
    if (leaves) this.hides.wear('leaf', hat, bx, by, GRASS_LAMP.bell, turn * 0.5 + shake, y + 0.15, side === 1 ? -1 : 1);
    // Down in the grass it still shines through: it is no good at hiding.
    if (g.poolOf !== colour) {
      g.poolOf = colour;
      if (this.canvas) g.pool.setTexture(tintedTexture(this.scene, petalsTexture(this.scene, 'light'), hexOf(colour))).setDisplaySize(420, 160);
      else g.pool.setTint(colour);
    }
    g.pool.setVisible(light > 0.02 && !leaves).setPosition(x - side * 34, y + 4).setAlpha(Math.min(0.5, 0.34 * light + (low ? 0.2 : 0)));
    const wiggle = calm ? 0 : (tremble * 5 + (up < 0.5 ? 2.4 : 0)) * Math.sin(now / 48);
    // No grass where it dives: those are leaves.
    const diving = this.lamp.mood === 'bolting' && x > DIVES_FROM;
    g.tufts[0].setVisible(!heaped && !diving).setPosition(x, y + 10).setAngle(wiggle * 0.5).setDepth(y + 0.2);
    const down = Math.max(0, Math.min(1, (0.85 - up) * 6));
    g.tufts[1].setVisible(down > 0 && !heaped && !diving).setPosition(x - side * 46, y + 15).setAngle(-wiggle * 0.4).setAlpha(down).setDepth(y + 0.3);
  }

  /** The line of lights under the grass, from the tree to its lamp: out along it, clover opening as it comes. */
  private showLine(now: number, f: LampFrame, calm: boolean): void {
    const { x, y, line, trail } = f.ground;
    // Found out, the blush runs home along it.
    const back = f.blush > 0 && this.lamp.mood === 'caught' ? f.blush : 0;
    this.line.forEach(({ leaf, light }, i) => {
      const k = (i + 0.6 + 0.34 * Math.sin(i * 3.7)) / LINE;
      // Bolting, it leaves them behind it all the way to where it hides.
      const on = Math.max(0, Math.min(1, (trail ? trail.k : line) * (LINE + 1) - i));
      const p = trail ? boltAt(0.04 + 0.86 * k, trail.from) : lineAt(k, x, y);
      const pulse = calm ? 0 : trail ? 0.9 * Math.max(0, Math.sin(now / 260 - i * 0.55)) ** 3 : 0.18 * Math.sin(now / 230 - i * 0.7);
      const pink = back > 0 && 1 - k < back * 1.2;
      leaf.setVisible(on > 0.02).setPosition(p.x + 24 * Math.sin(i * 2.3), p.y + 10 * Math.sin(i * 1.7)).setScale((leaf.getData('size') as number) * (0.4 + 0.6 * on));
      light.setVisible(on > 0.02).setPosition(p.x + 18 * Math.sin(i * 2.3), p.y + 4).setAlpha(on * (pink ? 0.2 : trail ? 0.16 + 0.5 * pulse : 0.05 + 0.03 * (i % 3) + 0.2 * pulse));
      if (!this.canvas) light.setTint(pink ? 0xff9ec0 : 0xa8ffcf);
    });
  }

  /** The tree's blush, and the blossoms that open in its wake; they stay. */
  private showBlush(f: LampFrame, step: number): void {
    this.shade?.setBlush(f.blush);
    // The gate goes down for the lamp as slowly as a breath let out.
    this.home += (Math.max(0, Math.min(1, f.own)) - this.home) * Math.min(1, step * 1.1);
    this.shade?.setHome?.(this.home < 0.004 ? 0 : this.home > 0.996 ? 1 : this.home);
    this.settled = f.own > 0.98 ? this.settled + step : 0;
    this.bloomed = Math.max(this.bloomed, f.blush);
    if (this.bloomed <= 0) return;
    const n = this.blossoms.length;
    this.blossoms.forEach((img, i) => {
      const to = Math.max(0, Math.min(1, (this.bloomed * 1.15 - i / n) * 6));
      const at = ((img.getData('at') as number | undefined) ?? 0) + (to - ((img.getData('at') as number | undefined) ?? 0)) * Math.min(1, step * 7);
      if (Math.abs(at - ((img.getData('at') as number | undefined) ?? 0)) < 0.0005 && at > 0) return;
      img.setData('at', at).setVisible(at > 0.03).setScale((img.getData('size') as number) * at);
    });
  }

  /** The place kept over the gate, the light on its way to the owl or to it, and the light the owl carries. */
  private showOwn(now: number, f: LampFrame, owl: OwnOwl): void {
    const o = LOBBY3_OWN_LAMP;
    const colour = this.colourOf(owl.look);
    if (this.own) {
      const sway = this.opts.calm() ? 0 : 1.6 * Math.sin(now / 900) + f.ring * 5 * Math.sin(now / 110);
      this.own.bell.set({ open: f.own, colour, species: speciesOf(owl.look).id, light: 1, share: 1.15, turn: sway, hop: this.hopOf(owl, now), alpha: f.own > 0.02 ? 1 : 0 });
    }
    if (f.own > 0.5 && !this.admired) {
      this.admired = true;
      owl.admire?.(o.x, o.y + 110 * o.size, 2600);
    }
    this.beckon?.setVisible(f.beckons > 0.02).setAlpha(0.55 * f.beckons * (0.8 + 0.2 * Math.sin(now / 380)));
    // It bobs along over the owl's shoulder, a little behind it.
    const calm = this.opts.calm();
    const over = { x: owl.pos.x + HELD.x - owl.facing() * 58, y: owl.pos.y + HELD.y - 62 + (calm ? 0 : 9 * Math.sin(now / 310)) };
    const lag = !this.follows || calm ? 1 : 0.14;
    this.follows = { x: (this.follows?.x ?? over.x) + (over.x - (this.follows?.x ?? over.x)) * lag, y: (this.follows?.y ?? over.y) + (over.y - (this.follows?.y ?? over.y)) * lag };
    const held = this.follows;
    const g = f.ground;
    const from = f.hop?.to === 'gate' && !f.hop.lamp ? held : { x: g.x - g.side * 96, y: g.y - 84 };
    const to = f.hop?.to === 'gate' ? { x: o.x, y: o.y + 120 * o.size } : held;
    for (const [i, img] of this.spark.entries()) {
      img.setVisible(f.hop !== null || f.carried);
      if (!f.hop) {
        if (f.carried) img.setPosition(held.x, held.y).setAlpha(i ? 0.95 : 0.8);
        continue;
      }
      const t = f.hop.t * f.hop.t * (3 - 2 * f.hop.t);
      img.setPosition(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * (f.hop.to === 'gate' ? 60 : 110)).setAlpha(i ? 1 : 0.5);
    }
    if (f.carried && !this.wasCarried) {
      this.wasCarried = true;
      // In its own colour, and laid over the gold of the path, where light on light would be lost.
      const ring = this.spark[0];
      if (ring) (this.canvas ? ring.setTexture(this.coloured('fx-glow', colour)) : ring.setTint(colour)).setBlendMode(Phaser.BlendModes.NORMAL).setDisplaySize(190, 190);
      this.heard('given', owl.pos.x);
    }
    const glows = f.carried ? `${colour}` : '';
    if (glows !== this.heldColour) {
      this.heldColour = glows;
      owl.setGlow?.(f.carried ? colour : null, f.carried ? 0.6 : 0);
    }
  }

  /** How high an owl's shadow hops just now: with its owl, as it goes anywhere or turns its head right round. */
  private hopOf(owl: LampOwl, now: number): number {
    if (this.opts.calm()) return 0;
    let m = this.moves.get(owl.id);
    if (!m) this.moves.set(owl.id, (m = { x: owl.pos.x, y: owl.pos.y, till: 0 }));
    if (Math.hypot(owl.pos.x - m.x, owl.pos.y - m.y) > 6 || owl.lookingBack) Object.assign(m, { x: owl.pos.x, y: owl.pos.y, till: now + 320 });
    return now < m.till ? LAMPS.hop * Math.abs(Math.sin(now / 105)) : 0;
  }

  /** One frame of the lamps on the tree: one lit for every other owl in the room (`others`), the rest buds. */
  lamps(now: number, others: readonly LampOwl[]): void {
    this.others = others;
    if (this.bells.length === 0) return;
    const calm = this.opts.calm();
    const since = this.since(now);
    const step = this.lampsAt ? Math.min(0.1, (now - this.lampsAt) / 1000) : 0;
    this.lampsAt = now;
    if (this.canvas) for (const o of others) o.standOn?.(this.lightAt(o.pos, Infinity, calm));
    const by = new Map(others.map((o) => [o.id, o]));
    const at = this.row.owls(by.keys());
    const owner = new Map<number, LampOwl>();
    for (const [id, a] of at) if (a.beside === 0) owner.set(a.place, by.get(id)!);
    const sway = (i: number) => (calm ? 0 : 2.2 * Math.sin(now / 1100 + i * 1.9) + this.ringing * 7 * Math.sin(now / 110 + i * 0.7));
    const toward = (open: number, to: number) => open + Math.max(-step * LAMPS.opens, Math.min(step * LAMPS.opens, to - open));
    // Somebody else has that lamp already: then nobody has just gone from it.
    if (owner.has(LAST.place) && since < LAST.falls) {
      this.lastFeather?.destroy();
      this.lastFeather = null;
    }
    const lastOpen = this.showLast(since, calm);
    const share = haloShare(at.size + 1);
    this.bells.forEach((b, i) => {
      const o = owner.get(i);
      const lit = litAt(b.y + 260, since, calm);
      b.open = toward(b.open, o && lit >= 1 ? 1 : 0);
      if (o && b.owl !== o.id && b.open < 0.05 && this.cheer === 0 && since > 6000 && since < Infinity) {
        this.sound?.play('other', 0);
        this.greet(o, others, { x: b.x, y: b.y + 110 * LOBBY3_LAMPS[i]!.size });
      }
      b.owl = o?.id ?? null;
      const last = !o && b.open < lastOpen && i === LAST.place;
      const tilt = LOBBY3_LAMPS[i]!.tilt;
      b.bell.set({
        open: last ? lastOpen : b.open,
        colour: o ? this.colourOf(o.look) : last ? LAST.colour : GOLD,
        species: o ? speciesOf(o.look).id : last ? LAST.species : null,
        light: 1,
        share,
        turn: tilt + sway(i) * (o ? 1 : 0.7),
        hop: o ? this.hopOf(o, now) : 0,
        alpha: last ? 1 : 0.35 + 0.65 * lit,
        ember: calm ? 0.45 * lit : lit * Math.max(this.fedAt(i, now), 0.22 + 0.5 * Math.max(0, Math.sin(now / 1100 - i * 0.74)) ** 6),
      });
    });
    // The day's light is found: all of them hop for it, one after another.
    if (this.cheer > 0 || this.hopped) for (const [i, b] of this.bells.entries()) b.bell.box.setY(b.y - (calm ? 0 : this.cheer * 26 * Math.abs(Math.sin(now / 130 + i * 0.6))));
    this.hopped = this.cheer > 0;
    for (const [id, a] of at) {
      if (a.beside === 0 || this.beside.has(id)) continue;
      const p = LOBBY3_LAMPS[a.place]!;
      const off = OFFSETS[a.beside]!;
      const depth = this.bells[a.place]!.bell.box.depth + 0.01 * a.beside;
      this.beside.set(id, { at: a, open: 0, bell: new LampBell(this.scene, p.x + off.x * p.size, p.y + off.y * p.size, p.size * off.size, depth, { vine: (off.y + 26) / off.size }) });
    }
    for (const [id, b] of this.beside) {
      const o = by.get(id);
      const a = at.get(id);
      b.open = toward(b.open, o && a === b.at ? 1 : 0);
      if ((!o || a !== b.at) && b.open <= 0) {
        b.bell.destroy();
        this.beside.delete(id);
        continue;
      }
      b.bell.set({ open: b.open, colour: o ? this.colourOf(o.look) : GOLD, species: o ? speciesOf(o.look).id : null, light: 0.8, share, turn: sway(b.at.place + b.at.beside), hop: 0, alpha: Math.min(1, b.open * 4) });
    }
  }

  /** Whether the tree has the owl's eye just now: from finding its lamp out until that lamp has hung a while. Nothing else is said meanwhile. */
  get busy(): boolean {
    return this.lamp.mood !== 'asleep' && this.lamp.mood !== 'shy' && this.lamp.mood !== 'hiding' && this.settled < 5;
  }

  /** The lamp of whoever has just gone: open until the visitor's owl has seen the room, then it shuts and a feather comes down off it. How far open it is. */
  private showLast(since: number, calm: boolean): number {
    if (this.wasOn) return 0;
    const f = this.lastFeather;
    const from = LOBBY3_LAMPS[LAST.place]!;
    const t = calm ? 1 : Math.max(0, Math.min(1, (since - LAST.falls) / LAST.fallMs));
    f?.setVisible(calm ? since > 0 : since >= LAST.falls);
    if (f?.visible) {
      // From side to side as it falls, less and less, and then it lies.
      const swing = Math.sin(t * 17) * (1 - t) ** 0.6;
      f.setPosition(from.x + (LAST.lies.x - from.x) * t ** 1.5 + 90 * swing, from.y + 120 + (LAST.lies.y - from.y - 120) * t).setAngle(-68 + 46 * swing * (1 - t) - 30 * (1 - t)).setDepth(t < 1 ? DEPTH.motes - 1 : DEPTH.line + 0.02);
    }
    if (calm) return 0;
    const shut = Math.max(0, Math.min(1, (since - LAST.shutsAt) / LAST.shutMs));
    return 1 - shut * shut * (3 - 2 * shut);
  }

  /** An owl's own lamp opens as it comes in: it is glad of it, and a few owls close by look over at it. */
  private greet(o: LampOwl, others: readonly LampOwl[], lamp: Vec2): void {
    o.delight?.();
    o.admire?.(lamp.x, lamp.y, 2200);
    let looks = 0;
    for (const p of this.me ? [this.me, ...others] : others) {
      if (p === o || looks >= 4 || Math.hypot(p.pos.x - o.pos.x, p.pos.y - o.pos.y) > 900) continue;
      looks++;
      p.glanceAt?.(o.pos.x);
      this.scene.time.delayedCall(1100 + 260 * looks, () => p.glanceAt?.(null));
    }
  }

  /** How far the tree's light has come on at its gate (0 to 1). */
  litNow(now: number): number {
    return litAt(560, this.since(now), this.opts.calm());
  }

  /** How long ago the visitor's lamp was found out (ms), while it is; null otherwise. */
  caughtFor(now: number): number | null {
    return this.lamp.caughtFor(now);
  }

  /** Owls on their way here: each comes nearer across its window with its lamp, is gone behind the bark, and after a while another does. */
  private showComers(now: number, calm: boolean): void {
    this.comers.forEach(({ of, img, carried, far }, i) => {
      const v = this.views[i]!;
      const dx = v.img.x - v.x;
      const dy = v.img.y - v.y;
      const flies = of.frame === 'way-fly' || of.frame === 'way-glide';
      // Part of the way there already, each its own, as the room opens; calm, it stays there.
      const t = calm ? 0.62 : (now / of.ms + 0.42 + i * 0.13) % 1;
      const size = of.from.size + (of.to.size - of.from.size) * t;
      const bob = calm ? 0 : flies ? 7 * Math.sin(now / 760 + i) : -Math.abs(3 * Math.sin(now / 260 + i));
      const x = of.from.x + (of.to.x - of.from.x) * t + dx;
      const y = of.from.y + (of.to.y - of.from.y) * t + dy + bob * size;
      const seen = Math.min(1, t * 9, (1 - t) * 9);
      img.setPosition(x, y).setScale(img.getData('unit') * size * 2).setAngle(calm ? 0 : flies ? 2.5 * Math.sin(now / 1100 + i) : 2.2 * Math.sin(now / 260 + i)).setAlpha(seen);
      const side = img.flipX ? -1 : 1;
      carried.setPosition(x + side * (flies ? 4 : 27) * size, y - (flies ? 32 : 34) * size).setDisplaySize(120 * size, 120 * size).setAlpha(seen * (0.62 + (calm ? 0 : 0.14 * Math.sin(now / 540 + i * 2))));
      far.forEach((g, j) => g.setPosition(of.lamps[j]!.x + dx, of.lamps[j]!.y + dy).setAlpha(calm ? 0.4 : 0.42 + 0.26 * Math.sin(now / (620 + 130 * j) + i * 2 + j * 1.9)));
    });
  }

  /** What the pool shows: the gate's gold and the lamps in its ripples, plainer as the owl comes near, and then the owl itself. */
  private showPool(now: number, owl: Vec2, lit: number, step: number, kind: SpeciesId): void {
    if (!this.pool) return;
    const near = Math.hypot(owl.x - LOBBY3_POOL.pos.x, owl.y - LOBBY3_POOL.pos.y) < NEAR_BY.pool;
    this.poolIn += ((near ? 1 : 0) - this.poolIn) * Math.min(1, step * 2);
    const calm = this.opts.calm();
    this.pool.setAlpha(lit * (0.5 + 0.5 * this.poolIn));
    if (!calm) this.pool.setPosition(LOBBY3_POOL.pos.x + 4 * Math.sin(now / 900), LOBBY3_POOL.pos.y + 3 * Math.sin(now / 640)).setDisplaySize(LOBBY3_POOL.w * (1 + 0.012 * Math.sin(now / 520)), LOBBY3_POOL.h * (1 + 0.02 * Math.sin(now / 410)));
    const m = this.mirror;
    if (!m) return;
    const seen = lit * Math.max(0, this.poolIn - 0.15) * 0.8;
    m.box.setVisible(seen > 0.01);
    if (seen <= 0.01) return;
    if (m.kind !== kind) {
      m.kind = kind;
      const f = LOBBY3_LAMP_FRAMES[`mark-${kind}`];
      const fresh = lampImage(this.scene, `mark-${kind}`, { x: 60, y: 72 });
      const band = f.h / RIPPLES;
      m.face.forEach((img, i) => img.setFrame(fresh.frame.name).setOrigin((60 - f.left) / f.w, (72 - f.top) / f.h).setCrop(0, i * band, f.w, band + 0.5));
      fresh.destroy();
    }
    // Broken by the ripples: each band of it is pushed its own way, more toward its foot.
    m.face.forEach((img, i) => img.setX((0.8 + 0.22 * i) * Math.sin((calm ? 0 : now / 430) + i * 1.7)));
    // On its own side of the pool, and moved by the water as the rest of it is.
    const w = calm ? 0 : 1;
    const x = LOBBY3_POOL.pos.x + Math.max(-170, Math.min(170, (owl.x - LOBBY3_POOL.pos.x) * 0.4));
    m.box.setAlpha(seen).setPosition(x + w * 5 * Math.sin(now / 700), LOBBY3_POOL.pos.y + 34 + w * 3 * Math.sin(now / 520)).setAngle(w * 2.5 * Math.sin(now / 940)).setScale(1.9 * (1 + w * 0.03 * Math.sin(now / 380)), 1.81 * (1 - w * 0.03 * Math.sin(now / 380)));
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

  /** The tree breathing: a glow and wisps out of its gate and down the path, and up through the rising air. */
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
      .particles(0, 0, wisp, { ...look, lifespan: 2300, frequency: 210, speedY: { min: 150, max: 200 }, speedX: { min: -26, max: 26 }, scale: { start: 0.5, end: 1.15 }, rotate: { min: -14, max: 14 }, alpha: { values: [0, 0.2, 0.15, 0] }, emitZone: area(gate.x - 110, gate.y + 20, 220, 40) })
      .setDepth(DEPTH.breath);
    const up = this.scene.add
      .particles(0, 0, wisp, { ...look, lifespan: 2600, frequency: 260, speedY: { min: -170, max: -120 }, scale: { start: 1, end: 0.55 }, rotate: { min: -10, max: 10 }, alpha: { values: [0, 0.22, 0.16, 0] }, emitZone: area(air.x - 90, air.y - 10, 180, 60) })
      .setDepth(air.y + 40);
    this.breathOut = [down, up];
  }

  /** One frame of the breath: how far out it is; held while the tree is found out. The gate itself never dims. */
  private showBreath(now: number, lit: number): void {
    const held = (this.caughtFor(now) ?? Infinity) < 1500;
    const t = (now % BREATH.ms) / BREATH.ms;
    const out = !held && lit >= 1 && t < BREATH.out;
    const strong = held ? 0 : Math.max(0, Math.sin(Math.min(1, t / BREATH.out) * Math.PI)) * lit;
    this.breathGlow?.setAlpha(0.3 * strong);
    for (const e of this.breathOut) if (e.emitting !== out) e.emitting = out;
  }

  /** The visitor's lamp is up in the grass behind its owl, and the owl may be told. */
  peeking(now: number): boolean {
    return this.lamp.hint(now);
  }

  /** Whether the visitor's lamp stands open in the grass, to be found. */
  lampUp(now: number): boolean {
    return this.lamp.isUp(now);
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

  /** Where the visitor's own owl stands, and its lamp in the grass while it is up: nothing near the eye lies over them. */
  private mine(): Vec2[] {
    const g = this.grass;
    return [...(this.last ? [{ x: this.lastX, y: this.last.y }] : []), ...(g?.bell.box.visible ? [{ x: g.bell.box.x, y: g.bell.box.y + 170 }] : [])];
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
    // Wide of them: the longest leaves reach a good way past the rest.
    const wide = 120 + half.w * 0.22;
    const own = this.mine().map((p) => ({ x: p.x - wide, y: p.y - 210, w: 2 * wide, h: 250 }));
    const clear = [...LOBBY3_USED, ...LANDMARKS, ...own].map((r) => ({ x: r.x - seen.x, y: r.y - seen.y, w: r.w, h: r.h }));
    // Out of the screen as far as they like, and only a little into it.
    const off = (v: number, out: 1 | -1) => (v * out > 0 ? v : Math.sign(v) * Math.min(BRUSH.in, Math.abs(v)));
    for (const { img, side, end } of this.ferns) {
      const back = fernBack(view, half, side, end, clear);
      const x = off(this.brushed.x, side) + side * 7 * this.stir;
      const y = off(this.brushed.y, end) * 0.6 + 5 * this.stir * side;
      img.setAngle(side * end * 0.7 * this.stir).setPosition(layerCentre(NEAR_RATE, mid.x, cam.width) - side * half.outer + x, layerCentre(NEAR_RATE, mid.y, cam.height) + end * back + y).setDisplaySize(half.w, half.h / 2);
    }
  }

  /** The leaves close to the eye brush past as the camera moves, faster than the ground, and come to rest again; and they stir, more than the forest far behind. */
  private brush(now: number, calm: boolean): void {
    const cam = this.scene.cameras.main;
    const b = this.brushed;
    const at = { x: cam.scrollX, y: cam.scrollY };
    const dt = this.brushedAt ? Math.min(0.1, Math.max(0, (now - this.brushedAt) / 1000)) : 0;
    this.brushedAt = now;
    const d = { x: at.x - b.camX, y: at.y - b.camY };
    // Not for a camera put somewhere else at a stroke.
    const moved = !calm && Math.hypot(d.x, d.y) < 300;
    const rest = Math.exp(-dt / BRUSH.rest);
    const go = (v: number, by: number) => Math.max(-BRUSH.out, Math.min(BRUSH.out, v * rest - (moved ? by * BRUSH.rate : 0)));
    this.brushed = { x: calm ? 0 : go(b.x, d.x), y: calm ? 0 : go(b.y, d.y), camX: at.x, camY: at.y };
    const wind = calm ? 0 : Math.sin(now / 1900) + 0.5 * Math.sin(now / 830);
    this.stir = wind;
    if (this.far) this.far.setX(layerCentre(FAR_RATE, LOBBY3_W / 2, cam.width) + (calm ? 0 : 5 * Math.sin(now / 5200)));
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

  /** How lit the room is at height `y` (0 to 1). */
  litTo(y: number, now: number): number {
    return litAt(y, this.since(now), this.opts.calm());
  }

  /** A petal has come up on the warm air to the bud at this place: it glimmers for it. */
  feed(place: number): void {
    this.fed.set(place, Date.now());
  }

  private fedAt(place: number, now: number): number {
    const at = this.fed.get(place);
    return at === undefined ? 0 : 0.95 * Math.max(0, 1 - Math.max(0, now - at) / 1900);
  }

  /** Whether the light has come as far as height `y` of the room. */
  reached(y: number, now: number): boolean {
    return litAt(y, this.since(now), this.opts.calm()) > 0.6;
  }

  frame(now: number, owls: readonly LitOwl[]): void {
    const calm = this.opts.calm();
    const cam = this.scene.cameras.main;
    this.brush(now, calm);
    if (this.fittedFor !== `${cam.width}:${cam.height}:${cam.zoom}`) this.fit();
    const slide = (d: number) => Math.max(-LOBBY3_VIEW_MARGIN + 2, Math.min(LOBBY3_VIEW_MARGIN - 2, d * VIEW_SLIDE));
    const mid = { x: cam.scrollX + cam.width / 2, y: cam.scrollY + cam.height / 2 };
    for (const v of this.views) v.img.setPosition(v.x + slide(mid.x - v.x), v.y + slide(mid.y - v.y) * 0.4);
    this.showComers(now, calm);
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
    this.mist.frame(now, litAt(1300, since, calm), calm, LOBBY3_USED, this.mine());
    for (const o of owls) {
      o.setLight(this.byLamp(o.pos, this.lightAt(o.pos, since, calm)));
      o.offGrass?.(onLeaves(o.pos));
    }
  }

  /** The same light with some of the lamp in the grass in it, for an owl that stands close by it. */
  private byLamp(p: Vec2, tint: number): number {
    const g = this.grass;
    if (!g?.bell.box.visible || !this.me) return tint;
    const near = Math.max(0, 1 - Math.hypot(p.x - g.bell.box.x, p.y - g.bell.box.y - 100) / 330) * 0.5;
    if (near <= 0) return tint;
    const colour = this.colourOf(this.me.look);
    const ch = (s: number) => (Math.round(((tint >> s) & 255) * (1 - near) + ((colour >> s) & 255) * near) & 255) << s;
    return ch(16) | ch(8) | ch(0);
  }

  /** The tint of the light at a place on the ground: its colour lit, or as far as the light has not come, unlit. */
  private lightAt(p: Vec2, since: number, calm: boolean): number {
    const lit = this.lit.find((g) => g.has(p.x, p.y))?.at(p.x, p.y);
    if (!lit) return 0xffffff;
    const on = litAt(p.y, since, calm);
    const dark = on < 1 ? this.unlit.find((g) => g.has(p.x, p.y))?.at(p.x, p.y) : undefined;
    return lightTint(lightOn(dark ? [0, 1, 2].map((k) => dark[k]! + (lit[k]! - dark[k]!) * on) as unknown as readonly [number, number, number] : lit));
  }

  /** For the page's debug state and its tests: whether the light is on, and how it stands with the visitor's lamp. */
  state(): { lit: boolean; lamp: string; today: string; lamps: number } {
    return { lit: this.strips.length === 0, lamp: this.lamp.mood, today: this.today ? `${this.today.place} ${this.today.mood}` : '', lamps: this.bells.filter((b) => b.owl !== null).length + this.beside.size };
  }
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
