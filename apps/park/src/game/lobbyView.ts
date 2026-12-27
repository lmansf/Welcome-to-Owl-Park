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
 *   down one is still lit, and only then shuts: somebody has just gone, and a feather comes down after them. The visitor's own is held out behind its back by a sprig of the tree's own root (shyLamp.ts, sprig.ts, sprigView.ts), and hangs over the gate once given.
 * - Where the visitor's light hides once it is caught, and the small gold one of every day after (hideSpots.ts, hideView.ts), which flies up into a shut lantern once it is found and stays lit there.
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
import { LOBBY3_ACORN, LOBBY3_BLOSSOMS, LOBBY3_COMER_FEET, LOBBY3_COMERS, LOBBY3_DARK, LOBBY3_GROUND, LOBBY3_H, LOBBY3_ID, LOBBY3_LAMP_FRAMES, LOBBY3_LAMP_SHEET, LOBBY3_LAMPS, LOBBY3_LAYERS, LOBBY3_NEST_BUDS, LOBBY3_OWN_LAMP, LOBBY3_PAST, LOBBY3_PIECES, LOBBY3_POOL, LOBBY3_SPRIG, LOBBY3_SPRIG_FRAMES, LOBBY3_VIEW_MARGIN, LOBBY3_VIEWS, LOBBY3_W, lobbyArt, lobbyPiece, rectCenter, ROOM_H, ROOM_W, speciesOf, type LampFrameName, type LobbyComer, type OwlLook, type SpeciesId, type Vec2 } from '@owl-park/shared';
import { artFacing } from '../collect/pixels';
import { FLAT_PIECE_DEPTH } from './ambience';
import { FAR_RATE, GroundColours, NEAR_RATE, allLit, farSize, fernBack, fernHalf, layerCentre, lightOn, lightTint, litAt } from './lobbyLight';
import { OWL_H, OWL_W } from './art';
import { OWL_LAYERS, SPECIES_LAYERS } from './artFiles';
import { hexOf, onCanvas, tintedTexture } from './canvasTint';
import { owlAnchors } from './items';
import { OWL_SCALE } from './Owl';
import { LampBell, cropAt, lampImage, petalsTexture, ready as lampsReady } from './lampBell';
import { LobbyMist } from './lobbyMist';
import { LampRow, OFFSETS, glowOf, haloShare, type LampAt } from './lampRow';
import { DaySurprise, bloomKept, dayOf, dayPlace, finds, givesAway, goldPlaces, hideFlag, keepFind, type DayFrame, type DayPlace } from './hideSpots';
import { DAY_GOLD, HideView } from './hideView';
import { PILE_ROOT, ROOT_ENDS, SPRIG_FEET, eased, rootWay } from './sprig';
import { RootView, SprigView, clump, sprigImage } from './sprigView';
import { HANG, LAMP, ShyLamp, boltAt, treeKnows, treeMeets, type LampEvent, type LampFrame, type LampMood } from './shyLamp';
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
/** The lamp in the grass: how big its bell is; its hook held out toward the owl, from the lamp's place (room px), and how far it leans; and behind the sprig, once it is looked at; and the sprig's foot. */
const GRASS_LAMP = { bell: 0.98, out: { x: 53, y: 206 }, leans: 20, behind: { x: 158, y: 84 }, foot: { x: 72, y: 14 }, tall: 232 } as const;
/** The lamp hangs in the curl of the sprig, so much under and before its tip (room px). */
const IN_CURL = { x: 15, y: 13 } as const;
/** The kinds of owl, in the order the day's hiding places go round them. */
const KINDS: readonly SpeciesId[] = ['great-horned', 'snowy', 'barn', 'screech', 'burrowing'];
/** The one still lit as the visitor's owl comes down: which, whose kind of owl and colour it was; when it shuts and how slowly (ms after the landing), and where its feather comes to lie (room px). */
const LAST = { place: 5, species: 'barn', colour: 0xffb45e, shutsAt: 4800, shutMs: 1500, falls: 5600, fallMs: 6200, lies: { x: 2262, y: 1236 } } as const;
/** The leaves close to the eye brush past faster than the ground while the camera moves (its rate), as far as they may out of the screen and into it (room px), and come to rest after (s). */
const BRUSH = { rate: 1.25, out: 170, in: 34, rest: 0.9 } as const;
/** Its light as the owl has it: over its shoulder (room px from its feet). */
const HELD = { x: 0, y: -84 } as const;
/** Into how many bands the pool's ripples break what it shows of an owl; how tall that is (room px), foreshortened as water is; how far from the pool's middle it may lie, and between which heights its feet are; and how often, and for how long, its eyes are happily shut when the owl's own are not (ms). */
const RIPPLES = 9;
const MIRROR = { size: 1.35, squash: 0.86, x: 215, feet: { from: 1428, to: 1474 }, shutEvery: 6200, shutFor: 1300 } as const;
/** Where the twig over the gate takes the light from the owl (room px). */
const TAKEN = { x: 2446, y: 590 } as const;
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
  // And what each window looks out on.
  ...LOBBY3_VIEWS.map((v) => v.rect),
];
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
  /** How far today's gold lantern has opened. */
  private goldLit = 0;
  private hopped = false;
  private readonly row = new LampRow(LOBBY3_LAMPS.length, LAMPS.near);
  /** The lamps on the tree: each place's own, and by owl the small ones beside them. */
  private readonly bells: Array<{ bell: LampBell; x: number; y: number; open: number; owl: string | null }> = [];
  private readonly beside = new Map<string, { bell: LampBell; at: LampAt; open: number }>();
  /** How each owl moves, for its shadow to hop with it: where it was, and till when it hops. */
  private readonly moves = new Map<string, { x: number; y: number; till: number }>();
  private own: { bell: LampBell } | null = null;
  private grass: { bell: LampBell; tufts: Phaser.GameObjects.Image[]; pool: Phaser.GameObjects.Image; poolOf: number } | null = null;
  /** The sprig that holds it and the root it comes from (`rootOf`: which painted end, and since when it has been in the leaves); and the twig over the gate. */
  private hand: SprigView | null = null;
  private root: RootView | null = null;
  private rootOf: { end: keyof typeof ROOT_ENDS; grown: number; at: number } = { end: 'left', grown: 0, at: 0 };
  private bough: SprigView | null = null;
  /** The places lit gold for owls still to come: today's first. */
  private golds: number[] = [];
  private readonly taken = new Set<number>();
  private foundBefore = 0;
  private readonly blossoms: Phaser.GameObjects.Image[] = [];
  private bloomed = 0;
  private spark: Phaser.GameObjects.Image[] = [];
  private daySpark: Phaser.GameObjects.Image[] = [];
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
  /** The visitor's own owl in the water, upside down, in a crown of flowers it isn't wearing; and which look it was drawn for. */
  private mirror: { box: Phaser.GameObjects.Container; face: Phaser.GameObjects.Image[]; of: string; facing: 1 | -1; open: string; shut: string } | null = null;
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
    this.hides = new HideView(scene, { over: DEPTH.motes, line: DEPTH.line }, () => this.glow(0, 0, 90, 44, 0xbfe8a8, DEPTH.line));
    if (knows) {
      const day = dayOf(new Date());
      const asked = hide && hide !== 'leaves' ? (hide as DayPlace) : null;
      const kept = finds(store());
      const already = !asked && kept.day === day;
      // Those of the days before; today's comes on top.
      this.foundBefore = Math.max(0, kept.count - (already ? 1 : 0));
      this.today = new DaySurprise(asked ?? dayPlace(day, Math.max(0, KINDS.indexOf(speciesOf(opts.look()).id))), already, asked ? 900 : undefined);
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
    // No brushed edge to it: on the grass by itself it would lie there as a stain.
    const pool = this.glow(0, 0, 360, 130, GOLD, DEPTH.line + 0.01).setBlendMode(Phaser.BlendModes.NORMAL);
    this.hand = new SprigView(scene);
    this.bough = new SprigView(scene);
    this.root = new RootView(scene, 22, DEPTH.line, () => this.glow(0, 0, 90, 44, 0xbfe8a8, DEPTH.line));
    if (this.pool) {
      // It looks into the pool and sees itself, with flowers on its head that it isn't wearing.
      const face = Array.from({ length: RIPPLES }, () => scene.add.image(0, 0, 'owl-body').setOrigin(0.5, 1).setDisplaySize(OWL_W, OWL_H));
      const crown = ([[-34, -2, 0.76, -30, 0], [0, -14, 0.94, 12, 2], [35, -3, 0.76, 40, 1]] as const).map(([x, y, size, turn, kind]) => {
        const img = add(`blossom-${kind}`, { x: 60, y: 60 }, x, y, 0).setAngle(turn).setData('at', { x, y });
        return img.setScale(img.scaleX * size * 1.5);
      });
      // Under the ripples' own light, which goes over it.
      this.mirror = { box: scene.add.container(0, 0, [...face, ...crown]).setDepth(DEPTH.pool - 0.005).setVisible(false), face, of: '', facing: 1, open: '', shut: '' };
    }
    // Grass for its head to go down behind: the room's own clumps, so none of it ends in an edge.
    const tufts = [clump(scene, 'broad', false), clump(scene, 'low', false)].filter((t) => t !== null);
    this.grass = { tufts, pool, poolOf: -1, bell: new LampBell(scene, 0, 0, GRASS_LAMP.bell, 0) };
    // The light by itself, as it is carried: a small flower of petals round it, in its owl's colour, and its glow laid over what is behind.
    this.spark = this.makeSpark();
    this.daySpark = this.makeSpark();
    this.lamp.onEvent = (e, x) => this.heard(e, x);
    if (this.today) this.bloomed = bloomKept(finds(store()).count);
  }

  private glow(x: number, y: number, w: number, h: number, tint: number, depth: number): Phaser.GameObjects.Image {
    const img = this.scene.add.image(x, y, this.coloured('fx-glow', tint)).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth).setDisplaySize(w, h).setVisible(false);
    return this.canvas ? img : img.setTint(tint);
  }

  /** A light on its own: its glow, its petals, and the flame in them. */
  private makeSpark(): Phaser.GameObjects.Image[] {
    const halo = this.glow(0, 0, 190, 190, GOLD, DEPTH.motes).setBlendMode(Phaser.BlendModes.NORMAL);
    const petals = sprigImage(this.scene, 'spark');
    const heart = sprigImage(this.scene, 'heart');
    if (!petals || !heart) return [halo];
    return [halo, petals.setOrigin(0.5, 0.6).setDepth(DEPTH.motes + 0.01), heart.setOrigin(0.5, 0.6).setDepth(DEPTH.motes + 0.02)];
  }

  /** Puts a light somewhere, in a colour; `size` 1, as an owl carries it. */
  private setSpark(spark: Phaser.GameObjects.Image[], at: Vec2 | null, colour: number, size: number, turn: number): void {
    const [halo, petals, heart] = spark;
    for (const img of spark) img.setVisible(at !== null);
    if (!at || !halo) return;
    if (halo.getData('colour') !== colour) {
      halo.setData('colour', colour);
      if (this.canvas) halo.setTexture(this.coloured('fx-glow', colour));
      else halo.setTint(colour);
      if (petals) {
        const key = this.petalSpark();
        if (this.canvas) petals.setTexture(tintedTexture(this.scene, key, hexOf(colour)));
        else petals.setTexture(key).setTint(colour);
      }
    }
    halo.setPosition(at.x, at.y).setDisplaySize(180 * size, 180 * size).setAlpha(0.72);
    petals?.setPosition(at.x, at.y).setAngle(turn).setScale(0.52 * size);
    heart?.setPosition(at.x, at.y).setAngle(turn).setScale(0.5 * size).setAlpha(0.95);
  }

  /** The petals of a carried light as a picture of their own, so a copy can be made in a colour. */
  private petalSpark(): string {
    const key = 'lobby-spark-petals';
    if (this.scene.textures.exists(key)) return key;
    const f = LOBBY3_SPRIG_FRAMES.spark;
    const src = this.scene.textures.get(LOBBY3_SPRIG.key).getSourceImage() as HTMLImageElement;
    const k = src.width / LOBBY3_SPRIG.w;
    const c = this.scene.textures.createCanvas(key, f.w, f.h);
    if (!c) return LOBBY3_SPRIG.key;
    c.context.imageSmoothingQuality = 'high';
    c.context.drawImage(src, f.x * k, f.y * k, f.w * k, f.h * k, 0, 0, f.w, f.h);
    c.refresh();
    return key;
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
    this.showRoot(now, f, step, calm);
    this.showBlush(f, step);
    this.showOwn(now, f, owl);
    this.showDay(now, owl, seeker, calm);
    this.ringing = Math.max(f.ring, this.cheer);
    this.showPool(now, litAt(560, since, calm), step, owl);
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
      this.hides.day(now, f, owl.pos, calm);
      this.cheer = f.cheer;
      if (d.mood === 'hiding') to = d.spot.at;
      this.showGold(now, f, d.spot.at);
    }
    this.hides.point(now, to, to && d?.mood === 'hiding' ? DAY_GOLD : colour, calm);
  }

  /** The gold light of the day on its way up into its lantern, and the lanterns that stay lit gold. */
  private showGold(now: number, f: DayFrame, from: Vec2): void {
    // Today's place is kept while its light is on its way there.
    if (f.hop === null || this.golds.length === 0) this.golds = goldPlaces(this.foundBefore + 1, LOBBY3_LAMPS, this.taken, from);
    this.goldLit = f.lit;
    const place = LOBBY3_LAMPS[this.golds[0] ?? -1];
    if (f.hop === null || !place) return this.setSpark(this.daySpark, null, DAY_GOLD, 1, 0);
    const t = f.hop * f.hop * (3 - 2 * f.hop);
    const to = { x: place.x, y: place.y + 116 * place.size };
    // Once round, for joy, and up.
    const loop = Math.sin(Math.min(1, f.hop * 1.6) * Math.PI);
    const at = { x: from.x + (to.x - from.x) * t + 70 * loop * Math.sin(f.hop * 11), y: from.y + 60 + (to.y - from.y - 60) * t - 120 * Math.sin(t * Math.PI) };
    this.setSpark(this.daySpark, at, DAY_GOLD, 1.1 - 0.25 * t, 12 * Math.sin(now / 130));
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
    if (!g || !this.hand) return;
    const { x, y, side, up, open, lean, tremble, light, jump, leaves, hat } = f.ground;
    const { act, pink } = f.hand;
    const mood: LampMood = this.lamp.mood;
    const shown = up > 0.01;
    const colour = this.colourOf(owl.look);
    // In the leaves: the pile's own in front of it, while there is a pile.
    const pile = this.leaves?.parentContainer ?? this.leaves;
    const heaped = leaves && (pile?.visible ?? false);
    if (leaves && shown) this.hides.pile(now, up, light, tremble, colour, this.leaves, heaped, calm);
    else this.hides.hidePile();
    if (!leaves || !shown) this.hides.bare();
    const { out, leans, behind, foot, tall } = GRASS_LAMP;
    const shake = calm ? 0 : tremble * Math.sin(now / 21) * 3.2;
    // Toward the owl: it hangs its head to that side already.
    const turn = -side * lean * leans + (calm ? 0 : 1.6 * Math.sin(now / 760)) + shake;
    const r = (turn * Math.PI) / 180;
    // Where its hook is, held right out.
    const hook = { x: x - side * out.x * Math.cos(r) + out.y * Math.sin(r), y: y - side * out.x * Math.sin(r) - out.y * Math.cos(r) - jump };
    const root = leaves ? SPRIG_FEET.pile : { x: x + side * foot.x, y: y - foot.y };
    const pulled = act === 'pulls';
    if (leaves) hook.y += (1 - up) * tall;
    else if (pulled) {
      // Dragged after the sprig, bobbing up over the blades and down again.
      hook.x = x + side * 8;
      hook.y = y - 96 - 190 * Math.max(0, up - LAMP.tip) - jump;
    } else if (up < 1) {
      // Looked at, it goes round behind the sprig and down; and it comes up from there.
      const u = Math.max(0, (up - LAMP.tip) / (1 - LAMP.tip));
      const k = u * u * (3 - 2 * u);
      hook.x += (x + side * behind.x - hook.x) * (1 - k);
      hook.y += (y - behind.y - hook.y) * (1 - k) - 34 * Math.sin(k * Math.PI) + (1 - Math.min(1, up / LAMP.tip)) * 150;
    } else hook.y -= (up - 1) * tall;
    const held = act === 'holds' || act === 'hides' || act === 'pulls' || act === 'gives';
    // Frightened, the sprig starts up straight and the lamp goes with it.
    const scared = act === 'startles' && mood === 'bolting';
    const from: 1 | -1 = root.x > hook.x ? -1 : 1;
    const tip = held ? { x: hook.x - from * IN_CURL.x, y: hook.y - IN_CURL.y } : hook;
    const depth = leaves ? 1640.3 : y + 0.15;
    const pose = this.hand.set(now, { act: held && !leaves && up < 0.1 ? 'gone' : act, at: { root, lamp: tip, owl: owl.pos.x < root.x ? -1 : 1, size: leaves ? 0.98 : 1 }, depth, pink, tremble, grip: held && !(act === 'gives' && this.reaching(now, act)), bare: leaves }, calm);
    if (act !== 'gives') this.gaveAt = 0;
    if (scared && pose) {
      hook.x = pose.tip.x + from * IN_CURL.x;
      hook.y = pose.tip.y + IN_CURL.y - jump * 0.4;
    }
    if (!shown) {
      g.bell.box.setVisible(false);
      g.pool.setVisible(false);
      for (const t of g.tufts) t.setVisible(false);
      return;
    }
    g.bell.box.setPosition(hook.x, hook.y).setDepth(y + 0.1);
    // Found out, there is an owl printed on it, and the owl can see whose it is. Ducked, its petals still show a little over the grass.
    const low = up < 0.55 && !leaves;
    const ground = mood === 'bolting' && !pulled ? undefined : y + 9;
    g.bell.set({ open: low ? Math.max(open, 0.2) : open, low, colour, species: f.blush > 0 ? speciesOf(owl.look).id : null, light: low ? light * 0.7 : light, turn: turn * 0.5 + (calm ? 0 : 3 * Math.sin(now / 430)) + shake + (pulled ? side * 16 : 0), hop: 0, alpha: 1, ...(ground === undefined ? {} : { ground }) });
    if (leaves) this.hides.wear('leaf', hat, hook.x, hook.y, GRASS_LAMP.bell, turn * 0.5 + shake, y + 0.15, side === 1 ? -1 : 1);
    if (g.poolOf !== colour) {
      g.poolOf = colour;
      if (this.canvas) g.pool.setTexture(this.coloured('fx-glow', colour)).setDisplaySize(360, 130);
      else g.pool.setTint(colour);
    }
    g.pool.setVisible(light > 0.02 && !leaves).setPosition(hook.x, y + 2).setAlpha(Math.min(0.42, 0.36 * light));
    // Down in the grass, there is grass in front of it. None where it dives: those are leaves.
    const wiggle = calm ? 0 : (tremble * 4 + 2) * Math.sin(now / 48);
    const diving = mood === 'bolting' && x > DIVES_FROM;
    const down = Math.max(0, Math.min(1, (0.85 - up) * 6));
    g.tufts.forEach((t, i) => {
      const size = (t.getData('size') as number) * (i ? 0.8 : 1.02);
      t.setVisible(down > 0 && !heaped && !diving).setPosition(hook.x + (i ? 38 : -10), y + 14 + i * 7).setAngle(wiggle * (i ? 0.5 : -0.4)).setScale(size, size * down).setDepth(y + 0.3 + i * 0.01);
    });
  }

  /** The sprig is still on its way over to the lamp it is to give. */
  private gaveAt = 0;
  private reaching(now: number, act: string): boolean {
    if (act !== 'gives') return false;
    if (!this.gaveAt) this.gaveAt = now;
    return now - this.gaveAt < 340;
  }

  /** The root that runs under the grass from one of the tree's painted ones to its sprig, wherever that goes. */
  private showRoot(now: number, f: LampFrame, step: number, calm: boolean): void {
    const root = this.root;
    if (!root) return;
    const { x, y, up, line, leaves, side } = f.ground;
    const mood: LampMood = this.lamp.mood;
    const own = this.rootOf;
    // To where its foot is just now: it swings after the lamp.
    const foot = this.hand?.pose?.root ?? { x: x + side * GRASS_LAMP.foot.x, y: y - GRASS_LAMP.foot.y };
    const bolts = mood === 'bolting' && f.ground.trail;
    const end = leaves ? 'pile' : bolts ? own.end : x < LOBBY3_W / 2 ? 'left' : 'right';
    // From another root now: that one goes under first.
    if (end !== own.end) {
      own.grown -= step * 5;
      if (own.grown <= 0) Object.assign(own, { end, grown: 0 });
    } else {
      const to = f.hand.act === 'gone' ? (mood === 'shy' ? line : 0) : up > 0.05 || leaves || bolts || f.hand.act === 'waves' ? 1 : 0;
      own.grown += Math.max(-step * 1.6, Math.min(step * 2.4, to - own.grown));
    }
    own.grown = Math.max(0, own.grown);
    if (own.grown <= 0.01) return root.hide();
    const home = ROOT_ENDS[own.end];
    let way = this.way;
    if (end === own.end || way.length === 0) {
      if (bolts && own.end === 'left') {
        // Pulled off to the far side, the root goes the whole way after it.
        const { from, k } = f.ground.trail!;
        const run = [...Array(13)].map((_, i) => boltAt((k * i) / 12, from)).filter((p, i) => i > 0 && p.x < foot.x - 30);
        way = run.length ? eased([...rootWay(home, { x: from.x - 60, y: from.y - 40 }, 8), ...run, foot]) : rootWay(home, foot);
      } else way = own.end === 'pile' ? eased(PILE_ROOT) : rootWay(home, foot);
      this.way = way;
    }
    root.set(now, way, own.grown, own.end === 'pile' ? f.hand.runs : 0, mood === 'shy' || bolts ? 0.8 : 0.3, calm);
  }
  private way: Vec2[] = [];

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
    // From the lamp the sprig holds out, and to the owl; from the owl to the twig over the gate, and up with that.
    const from = f.hop?.to === 'gate' && !f.hop.lamp ? held : { x: g.x - g.side * 96, y: g.y - 84 };
    const hung = { x: o.x, y: o.y + 116 * o.size };
    const ease = (v: number) => v * v * (3 - 2 * v);
    let at: Vec2 | null = f.carried ? held : null;
    if (f.hop?.to === 'owl') {
      const t = ease(f.hop.t);
      at = { x: from.x + (held.x - from.x) * t, y: from.y + (held.y - from.y) * t - Math.sin(t * Math.PI) * 110 };
    } else if (f.hop) {
      const a = ease(Math.min(1, f.hop.t / HANG.takesAt));
      const b = ease(Math.max(0, (f.hop.t - HANG.takesAt) / (1 - HANG.takesAt)));
      at = { x: from.x + (TAKEN.x - from.x) * a + (hung.x - TAKEN.x) * b, y: from.y + (TAKEN.y - from.y) * a - Math.sin(a * Math.PI) * 50 + (hung.y - TAKEN.y) * b };
    }
    this.setSpark(this.spark, at, colour, 1, calm ? 0 : 9 * Math.sin(now / 240));
    this.showBough(now, f, at, calm);
    if (f.carried && !this.wasCarried) {
      this.wasCarried = true;
      this.heard('given', owl.pos.x);
    }
    const glows = f.carried ? `${colour}` : '';
    if (glows !== this.heldColour) {
      this.heldColour = glows;
      owl.setGlow?.(f.carried ? colour : null, f.carried ? 0.6 : 0);
    }
  }

  /** The twig of the bough over the gate: it beckons an owl that comes with its light, takes the light in its tip, and hangs it up. */
  private showBough(now: number, f: LampFrame, light: Vec2 | null, calm: boolean): void {
    const root = SPRIG_FEET.bough;
    const o = LOBBY3_OWN_LAMP;
    const has = f.bough === 'takes' && (!f.hop || f.hop.t >= HANG.takesAt);
    const at = !has ? TAKEN : (light ?? { x: o.x, y: o.y + 40 });
    this.bough?.set(now, { act: f.bough, at: { root, lamp: { x: at.x + 14, y: at.y - (light ? 34 : 6) }, owl: -1, size: 1 }, depth: 900.3, pink: f.bough === 'gone' ? 0 : 0.35 * Math.min(1, f.blush * 3), grip: has && light !== null, bare: true }, calm);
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
    this.taken.clear();
    for (const place of owner.keys()) this.taken.add(place);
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
      // Nobody's yet, and lit gold: today's opens as its light flies in.
      const gold = this.golds.indexOf(i);
      b.open = toward(b.open, lit < 1 ? 0 : o ? 1 : gold === 0 ? this.goldLit : gold > 0 ? 1 : 0);
      if (o && b.owl !== o.id && b.open < 0.05 && this.cheer === 0 && since > 6000 && since < Infinity) {
        this.sound?.play('other', 0);
        this.greet(o, others, { x: b.x, y: b.y + 110 * LOBBY3_LAMPS[i]!.size });
      }
      b.owl = o?.id ?? null;
      const last = !o && b.open < lastOpen && i === LAST.place;
      const tilt = LOBBY3_LAMPS[i]!.tilt;
      b.bell.set({
        open: last ? lastOpen : b.open,
        colour: o ? this.colourOf(o.look) : last ? LAST.colour : DAY_GOLD,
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
  private showPool(now: number, lit: number, step: number, owl: OwnOwl): void {
    if (!this.pool) return;
    const { x: ox, y: oy } = owl.pos;
    const near = Math.hypot(ox - LOBBY3_POOL.pos.x, oy - LOBBY3_POOL.pos.y) < NEAR_BY.pool;
    this.poolIn += ((near ? 1 : 0) - this.poolIn) * Math.min(1, step * 2);
    const calm = this.opts.calm();
    this.pool.setAlpha(lit * (0.5 + 0.5 * this.poolIn));
    if (!calm) this.pool.setPosition(LOBBY3_POOL.pos.x + 4 * Math.sin(now / 900), LOBBY3_POOL.pos.y + 3 * Math.sin(now / 640)).setDisplaySize(LOBBY3_POOL.w * (1 + 0.012 * Math.sin(now / 520)), LOBBY3_POOL.h * (1 + 0.02 * Math.sin(now / 410)));
    const m = this.mirror;
    if (!m) return;
    const seen = lit * Math.max(0, this.poolIn - 0.15);
    m.box.setVisible(seen > 0.01);
    if (seen <= 0.01) return;
    this.dressMirror(owl.look);
    // Its own eyes are open: now and then the one in the water has them happily shut.
    const key = !calm && now % MIRROR.shutEvery < MIRROR.shutFor ? m.shut : m.open;
    // Broken by the ripples: each band of it is pushed its own way, and the more the further from its feet.
    m.face.forEach((img, i) => {
      if (img.texture.key !== key) {
        img.setTexture(key).setDisplaySize(OWL_W, OWL_H);
        const { width, height } = img.frame;
        img.setCrop(0, (i * height) / RIPPLES, width, height / RIPPLES + 0.5);
      }
      img.setX((1.2 + 0.5 * (RIPPLES - i)) * Math.sin((calm ? 0 : now / 430) + i * 1.7)).setAlpha(i % 2 ? 0.86 : 1);
    });
    // Upside down from its feet, the way it faces, as near to where it stands as there is water.
    const w = calm ? 0 : 1;
    const { x, y } = LOBBY3_POOL.pos;
    const size = OWL_SCALE * MIRROR.size * speciesOf(owl.look).size;
    const { from, to } = MIRROR.feet;
    m.box
      .setAlpha(Math.min(0.88, seen))
      .setPosition(x + Math.max(-MIRROR.x, Math.min(MIRROR.x, ox - x)) + w * 4 * Math.sin(now / 700), Math.max(from, Math.min(to, oy)) + w * 2 * Math.sin(now / 520))
      .setAngle(w * 1.6 * Math.sin(now / 940))
      .setScale(size * m.facing * owl.facing() * (1 + w * 0.02 * Math.sin(now / 380)), -size * MIRROR.squash * (1 - w * 0.03 * Math.sin(now / 380)));
  }

  /** The water's picture of an owl in its own colours, eyes open and eyes shut: drawn again only for another look. */
  private dressMirror(look: OwlLook): void {
    const m = this.mirror!;
    const { textures } = this.scene;
    const own = SPECIES_LAYERS[speciesOf(look).id];
    const layers = own.every((k) => textures.exists(k)) ? own : OWL_LAYERS;
    const of = [layers[0], look.body, look.belly, look.accent].join(':');
    if (m.of === of) return;
    m.of = of;
    const anchors = owlAnchors(this.scene, layers);
    m.facing = artFacing(anchors);
    const draw = (eyes: string, name: string): string => {
      const key = `lobby-mirror-${name}`;
      if (textures.exists(key)) textures.remove(key);
      const c = textures.createCanvas(key, OWL_W, OWL_H);
      if (!c) return layers[0]!;
      const { context } = c;
      context.imageSmoothingQuality = 'high';
      const lay = (k: string) => context.drawImage(textures.get(k).getSourceImage() as CanvasImageSource, 0, 0, OWL_W, OWL_H);
      [look.body, look.belly, look.accent].forEach((colour, i) => lay(tintedTexture(this.scene, layers[i]!, colour)));
      lay(layers[3]!);
      if (eyes !== layers[3]) lay(eyes);
      // As the water has it: a little of its own blue in every colour.
      context.globalCompositeOperation = 'source-atop';
      context.fillStyle = 'rgba(46, 170, 210, 0.26)';
      context.fillRect(0, 0, OWL_W, OWL_H);
      context.globalCompositeOperation = 'source-over';
      c.refresh();
      return key;
    };
    // Off the old pictures before they go.
    for (const img of m.face) img.setTexture(layers[0]!);
    m.open = draw(layers[3]!, `open-${of}`);
    m.shut = draw(layers[4]!, `shut-${of}`);
    // The flowers lie on this kind's head.
    const { x, y } = anchors.head;
    m.box.list.slice(RIPPLES).forEach((o) => {
      const img = o as Phaser.GameObjects.Image;
      const at = img.getData('at') as Vec2;
      img.setPosition(x - OWL_W / 2 + at.x, y - OWL_H + at.y);
    });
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
