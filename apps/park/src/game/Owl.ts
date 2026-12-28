import Phaser from 'phaser';
import { AIRBORNE, DEFAULT_SPECIES, GLIDING, GROUNDED, LIFTED, ON_GROUND, facing, hexToInt, parseVariant, positionAlongWalk, speciesOf, type Air, type OwlLook, type SpeciesId, type Vec2, type Walk, type Wear } from '@owl-park/shared';
import { hexOf, tintedTexture } from './canvasTint';
import { DEFAULT_ANCHORS, artFacing, type OwlAnchors } from '../collect/pixels';
import { OWL_H, OWL_LAYERS, OWL_W, SPECIES_FLIGHT_LAYERS, SPECIES_LAYERS, WING_H, WING_W, ensurePlaceholder, loadArt, loadFlightArt, loadSpeciesArt, loadStepArt, loadTurnArt, paintedMoves } from './art';
import { rasterNames } from './artNames';
import { HEAD_KEYS, LOOK_AROUND, LOOK_EMOTE, LOOK_MS, headBox, headFaceKey, headKey, headPose, type HeadFrame } from './headTurn';
import { GRASS, drawGrass, grassAt, grassOn } from './owlGrass';
import { FEET_ART, HEAD_CUT, HEAD_LAP, footAt, stepArt, turnLayers, turnWay, turnedGlasses, turnedHat } from './paintedMoves';
import { PUBLISHED_ART } from './publishedArt';
import { playEmote, playFlop, type EmoteHost } from './emotes';
import { canvasLight, timesTint } from './lobbyLight';
import { AirTrack, LANDING, WING_TURN, landingHardness, landingSquash, shadowFade, wingTurn, type WingBeat } from './airTrack';
import { createFx, type AnchorName, type FxHandle, type FxHost } from './fx';
import { EYE_SPREAD, FEET, solidTop, wornAt } from './fit';
import type { OwlFit } from './fitOverlay';
import { ensureVariantTexture, owlAnchors, owlRowSpan } from './items';
import { Pet } from './Pet';
import { symbolTexture } from './symbols';
import { BACK_MS, LOOK_PASS_MS, OwlBody, lookRound, type BodyPose, type HeadWay } from './owlBody';
import { LIT, accentOver, fromEast, gateReach, litPicture, shadowAngle, sideOf, type LightSide, LIGHT_SIDES, againstGate, byPool } from './owlLight';
import { walkPose } from './walkPose';

export { OWL_H, OWL_W };
/** The 200 x 240 layer canvas is drawn at this scale in 1600-wide rooms. */
export const OWL_SCALE = 0.5;

const LAYERS = OWL_LAYERS;

/** How far a gliding owl leans into its glide (radians, OP-084). */
const GLIDE_LEAN = 0.07;

/**
 * The wings (OP-084): one painted right wing, `owl-wing-body` in the owl's body colour and
 * `owl-wing-accent` in its accent colour, drawn twice behind the body (the left one mirrored), each
 * turned about its root at a shoulder (airTrack.ts wingTurn). `root` is the root on the wing's canvas
 * (the art tools' wing_layers.ROOT); `scale` how big the wing is drawn against the owl; the shoulders
 * sit `shoulder` of the chest's width either side of its middle and `drop` below its top (owl canvas
 * units); a held wing eases to where it is held at `ease` a second.
 */
const WING = { root: { x: 12, y: 72 }, scale: 0.85, shoulder: 0.24, out: 0.45, drop: 10, ease: 10 } as const;

/** How long an owl waits before asking again for flight layers that failed to load (ms, OP-136). */
const FLIGHT_ASK_MS = 2000;

/**
 * An owl held aloft by a game (Moon Flap, OP-135) rather than by its own flight: its wings beat from
 * `flapAt` (this page's ms) as `beat` says, then spread as in a glide; tumbling, they are raised as in
 * a fall. It is drawn where the game puts it, with no height of its own.
 */
export interface Held {
  flapAt: number;
  beat?: WingBeat;
  tumbling?: boolean;
}
/** How much of a slope's angle a standing owl leans with (OP-238). */
const SLOPE_LEAN = 1 / 3;
const HELD_GLIDING: Air = { z: 0, vz: 0, s: GLIDING, f: 0 };
const HELD_FALLING: Air = { z: 0, vz: 0, s: AIRBORNE, f: 0 };

/** Asleep (OP-126): a breath this long, a 'z' this often, and the blink a waking owl gives. */
const SLEEP = { breathMs: 1500, zEveryMs: 2600, zRiseMs: 700, zFadeMs: 1100, wakeBlinkMs: 150 };
const Z_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/**
 * The layer textures for a look's species: its own (`owl-<species>-body` and so on) once that art
 * is approved and loaded, otherwise the great horned owl's.
 */
function layersFor(scene: Phaser.Scene, look: OwlLook): readonly string[] {
  const sp = speciesOf(look);
  if (!sp.art || sp.id === DEFAULT_SPECIES) return LAYERS;
  const own = SPECIES_LAYERS[sp.id];
  return own.every((k) => scene.textures.exists(k)) ? own : LAYERS;
}

/** A copy of a white layer multiplied by a colour, for renderers without tint support (canvasTint.ts). */
const tintedLayer = tintedTexture;

type WearImageSlot = 'head' | 'face' | 'neck';

/** Head frames drawn as plain stand-ins (no file shipped): placed by the owl's measured head, not the canvas. */
const headStandIns = new Set<string>();
let headLoad: Promise<unknown> | null = null;

/** Whether the build ships a file for a key (an artist's head, OP-289). */
function shipped(key: string): boolean {
  return PUBLISHED_ART.has(`${key}.svg`) || rasterNames(key, 1, PUBLISHED_ART).length > 0;
}

/**
 * The look around's head frames (OP-289): an artist's shipped files load the first time an owl looks
 * around (until they are in, those frames are skipped); the rest are drawn as stand-ins at once.
 */
function ensureHeadFrames(scene: Phaser.Scene): void {
  const toLoad = HEAD_KEYS.filter((k) => !scene.textures.exists(k) && shipped(k));
  if (toLoad.length && !headLoad) {
    headLoad = loadArt(scene, toLoad, globalThis.devicePixelRatio || 1, 2).then((r) => {
      for (const k of r.missing) headStandIns.add(k);
    });
  }
  for (const k of HEAD_KEYS) {
    if (scene.textures.exists(k) || shipped(k)) continue;
    ensurePlaceholder(scene, k);
    headStandIns.add(k);
  }
}

/** A light from the canvas's left and from its right, and the owl's own, laid over a part of it. */
type OwlLights = Record<LightSide, Phaser.GameObjects.Image>;

/** What an owl with a body of its own is drawn in besides its layers (Owl.part). */
interface OwlParts {
  /** Its head, behind what it wears round its neck and in front of it. */
  behind: Phaser.GameObjects.Container;
  front: Phaser.GameObjects.Container;
  under: Phaser.GameObjects.Container;
  body: readonly [Phaser.GameObjects.Image, Phaser.GameObjects.Image, Phaser.GameObjects.Image];
  face: Phaser.GameObjects.Image;
  blink: Phaser.GameObjects.Image;
  low: OwlLights;
  head: OwlLights;
  /** On the grass: its shadows and the light it throws. */
  ground: Phaser.GameObjects.Container;
  shade: Phaser.GameObjects.Image;
  pool: Phaser.GameObjects.Image;
  cast: Phaser.GameObjects.Image;
  contact: Phaser.GameObjects.Image;
  /** The blades in front of its feet, in two sides that part. */
  grass: Phaser.GameObjects.Container;
  left: Phaser.GameObjects.Image;
  right: Phaser.GameObjects.Image;
}

/** The row its head is drawn down to: from behind it hangs lower over the shoulders than the face does. */
function headEnd(kind: SpeciesId, body: string): number {
  return HEAD_CUT[kind] + (body.includes('turn-back') ? NAPE : 0);
}
const NAPE = 20;

/** A grown owl's own size against its kind's (0.96 to 1.04), the same on every visit: so a crowd is no row of copies. */
export function buildOf(id: string): number {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 9973;
  return 0.96 + 0.08 * (h / 9972);
}

const AT_REST: BodyPose = { z: 0, sx: 1, sy: 1, lean: 0, dir: 1, way: 0, head: { x: 0, y: 0, rot: 0 }, late: { x: 0, y: 0, rot: 0 }, wings: null, rise: 0, feet: null, shut: false };

/** Turn a layer (its canvas's corner at the feet's) about a point of the owl, `k` of what `by` says. */
function hang(img: Phaser.GameObjects.Image, at: { x: number; y: number }, by: { x: number; y: number; rot: number }, mirror: number, k: number): void {
  const r = by.rot * mirror * k;
  const px = -FEET.x - at.x;
  const py = -FEET.y - at.y;
  img.setPosition(at.x + by.x * mirror * k + px * Math.cos(r) - py * Math.sin(r), at.y + by.y * k + px * Math.sin(r) + py * Math.cos(r)).setRotation(r);
}

/** Most of a tint: what an owl takes of the light the ground throws. */
const TAKES_LIGHT = 0.66;
const mostLight = (tint: number): number => [16, 8, 0].reduce((c, s) => c | (Math.round(((tint >> s) & 255) * TAKES_LIGHT + 255 * (1 - TAKES_LIGHT)) << s), 0);

const LIT_KEY = 'owl-lit:';
/** When a light's picture was last made: one a frame, so a room filling with owls does not stop for them. */
let litMadeAt = 0;

/** The picture of a light on the outline of a body layer (owlLight.ts), made the first time; null while it is not. */
function litTexture(scene: Phaser.Scene, body: string, side: LightSide): string | null {
  const key = `${LIT_KEY}${body}:${side}`;
  if (scene.textures.exists(key)) return key;
  if (!scene.textures.exists(body) || scene.game.loop.frame === litMadeAt) return null;
  litMadeAt = scene.game.loop.frame;
  const tex = scene.textures.createCanvas(key, LIT.w, LIT.h);
  if (!tex) return null;
  const ctx = tex.getContext();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(scene.textures.get(body).getSourceImage() as CanvasImageSource, 0, 0, LIT.w, LIT.h);
  try {
    const px = ctx.getImageData(0, 0, LIT.w, LIT.h);
    const alpha = new Uint8Array(LIT.w * LIT.h);
    for (let i = 0; i < alpha.length; i++) alpha[i] = px.data[i * 4 + 3]!;
    px.data.set(litPicture(alpha, side));
    ctx.putImageData(px, 0, 0);
  } catch {
    // A picture the page may not read: no light on this owl.
    ctx.clearRect(0, 0, LIT.w, LIT.h);
  }
  tex.refresh();
  return key;
}

const SHADOWS = { contact: [170, 56], cast: [420, 130], shade: [460, 380] } as const;

/** An owl's shadows on the painted grass, in the night's own blue: right under its feet, the long one, and the shade the visitor's own stands out of. Owl canvas px. */
function shadowTexture(scene: Phaser.Scene, kind: 'contact' | 'cast' | 'shade'): string {
  const key = `owl-shadow-${kind}`;
  if (scene.textures.exists(key)) return key;
  const [w, h] = SHADOWS[kind];
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return '__DEFAULT';
  const g = tex.getContext();
  const blob = (x: number, y: number, rx: number, ry: number, a: number) => {
    g.save();
    g.translate(x, y);
    g.scale(rx, ry);
    const f = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    f.addColorStop(0, `rgba(5, 22, 40, ${a})`);
    f.addColorStop(0.5, `rgba(5, 22, 40, ${a * 0.66})`);
    f.addColorStop(1, 'rgba(5, 22, 40, 0)');
    g.fillStyle = f;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  };
  if (kind === 'contact') {
    blob(w / 2, h / 2, w / 2, h / 2, 0.55);
    blob(w / 2, h / 2, w * 0.33, h * 0.3, 0.6);
  } else if (kind === 'shade') blob(w / 2, h / 2, w / 2, h / 2, 0.8);
  else {
    // Its feet, its body and its head, each a little fainter and softer.
    blob(95, h / 2, 95, h * 0.44, 0.5);
    blob(180, h / 2, 130, h * 0.5, 0.46);
    blob(290, h / 2, 125, h * 0.4, 0.34);
  }
  tex.refresh();
  return key;
}

/** The grass in front of an owl's feet (owlGrass.ts), one side of where it parts. */
function grassTexture(scene: Phaser.Scene, side: 0 | 1): string {
  const key = `owl-grass-${side}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, GRASS.w * GRASS.scale, GRASS.h * GRASS.scale);
  if (!tex) return '__DEFAULT';
  drawGrass(tex.getContext(), side);
  tex.refresh();
  return key;
}

/**
 * A visitor's owl: tintable layered sprites in a container whose origin is at the feet.
 * Walking is driven from wall-clock time via positionAlongWalk, so local and remote
 * owls use exactly the same code path.
 *
 * Inside: `art` turns (facing) and bobs (walking, breathing); `pose` inside it is what emotes
 * animate; the layers, the worn items and the effect rigs (`back`, `front`) live in `pose`.
 * A pet trots alongside in the room itself.
 */
/** The shadow at an owl's feet: its size and how dark it is. */
const SHADOW_W = 54;
const SHADOW_H = 18;
const SHADOW_ALPHA = 0.28;

export class Owl extends Phaser.GameObjects.Container implements FxHost, EmoteHost {
  readonly id: string;
  look: OwlLook;
  walk: Walk | null = null;
  /** Another owl's walk on from where its walk under way ends (its next leg round a bend, OP-148): under way as that one ends. */
  nextWalk: Walk | null = null;
  pos: Vec2;
  readonly pose: Phaser.GameObjects.Container;
  readonly back: Phaser.GameObjects.Container;
  readonly front: Phaser.GameObjects.Container;
  private readonly bodyImg: Phaser.GameObjects.Image;
  private readonly bellyImg: Phaser.GameObjects.Image;
  private readonly accentImg: Phaser.GameObjects.Image;
  private readonly faceImg: Phaser.GameObjects.Image;
  private readonly blinkImg: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly pledgeMark: Phaser.GameObjects.Image;
  private readonly art: Phaser.GameObjects.Container;
  private readonly wearImgs: Record<WearImageSlot, Phaser.GameObjects.Image>;
  /**
   * The head layer (OP-289): its frame's head, the face wear and the hat, turned together about the
   * head while the body stays still. At rest it is drawn as it always was (no frame, nothing moved).
   */
  private readonly head: Phaser.GameObjects.Container;
  private readonly headBase: Phaser.GameObjects.Image;
  private readonly headFace: Phaser.GameObjects.Image;
  private readonly faceWearBox: Phaser.GameObjects.Container;
  private readonly hatBox: Phaser.GameObjects.Container;
  /** The look around under way: its frame changes and its end. */
  private lookTimers: Phaser.Time.TimerEvent[] = [];
  /** The head frame drawn right now ('front' at rest), for tests and the fit overlay. */
  headFrame: HeadFrame = 'front';
  /** A painted owl's layers with its head turned as `headFrame` says (paintedMoves.ts); null, its own. */
  private turned: readonly string[] | null = null;
  /** A painted owl's two feet, the canvas's left and right, while it steps; null until it first walks. */
  private feet: { box: Phaser.GameObjects.Container; imgs: readonly [Phaser.GameObjects.Image, Phaser.GameObjects.Image]; of: SpeciesId } | null = null;
  /** What it wears to step: its body without feet over its own belly and accent; null standing. */
  private stepping: readonly string[] | null = null;
  private stepAskAt = 0;
  /** How much of its way goes across the room (0 up or down it, 1 straight across), as last walked. */
  private across = 1;
  /** How far down its frame the worn hat's own top edge is (0..1), for the crown. */
  private hatTop = 0;
  /** Where worn items sit, measured from the layers in use (each species' painting differs). */
  private anchors: OwlAnchors;
  /** Which way the painting itself is turned (1 right, -1 left): the art is mirrored when that differs from `dir`. */
  private drawnFacing: 1 | -1;
  private dir: -1 | 1 = 1;
  /** Drawn size relative to the great horned owl (the species' size). */
  private size = 1;
  /** How much bigger than in today's park the room draws its owls (the tree's: 1.25, RoomDef.owlScale). */
  private roomScale = 1;
  private layers: readonly string[] = LAYERS;
  private nextBlinkAt = 0;
  private eyesClosedUntil = 0;
  /** Asleep since (ms), its visitor idle (OP-126); 0 awake. */
  private asleepSince = 0;
  /** Calm motion: asleep, it neither heaves nor sends its 'z' drifting. */
  private calmSleep = false;
  private nextZAt = 0;
  private readonly zs: Phaser.GameObjects.Text[] = [];
  private jitter = 0;
  /** Its flight (OP-084): the air states it is told, carried on as frames go by. Flight lifts the drawn owl, never its place in the room. */
  private readonly flight = new AirTrack();
  /** Its air as last drawn: how high above the floor (room px), and on the ground, in the air or gliding. */
  private air: Air = ON_GROUND;
  /** Held aloft by a game (OP-135); null, its own flight draws it. */
  private held: Held | null = null;
  /** How high the owl is drawn above its feet right now (owl canvas units). */
  private lift = 0;
  /** What the owl comes down on where it is (OP-084, perches.ts groundAt): the scene's, the floor until it says. */
  groundUnder: (pos: Vec2, z: number) => number = () => 0;
  /** The sloped ground under the owl (OP-238, perches.ts slopeUnder): null where it is flat. */
  slopeUnder: (pos: Vec2, z: number) => { top: number; grade: number } | null = () => null;
  /** Its height as drawn on a slope, carried from frame to frame from the air it was last told. */
  private slopeZ: { from: Air; z: number } | null = null;
  /** Whether the visitor asked for calm motion: the scene's (no landing dust then). */
  calm: () => boolean = () => false;
  /** Its last landing (OP-084): when (ms), and how hard (landingHardness); and how fast it was last falling in the air. */
  private landedAt = Number.NEGATIVE_INFINITY;
  private landedHard = 0;
  private falling = 0;
  private wasFlying = false;
  /** How far its walking waddle has come in (OP-199, walkPose.ts): 0 at rest. */
  private waddleIn = 0;
  /** How its body goes about in the painted lobby (owlBody.ts); null, the whole drawing walks as one. */
  private gait: OwlBody | null = null;
  /** The light it was last given, whole: what ground it stands on (owlGrass.ts). */
  private groundTint = 0xffffff;
  /** What it stands on has no grass (the lobby's heap of leaves). */
  private bare = false;
  private grassy = 0;
  /** What that needs drawn apart: its head, the light on it, and its shadow on the grass (`part`). */
  private parts: OwlParts | null = null;
  /** What its parts wear now, so they are changed only when it does. */
  private dressed = '';
  /** Which way its body is drawn: a turn's old way until it comes round. */
  private drawnDir: 1 | -1 = 1;
  private bodyWay: HeadWay = 0;
  /** The light it carries (setGlow): its colour and how strong, and how strong it is drawn just now. */
  private glow: { tint: number; strength: number } | null = null;
  private glowAt = 0;
  /** How high what the owl last stood on is (room px; 0 the floor): kept through a jump until it lands. */
  private footing = 0;
  /**
   * How far back an owl standing on a ledge is drawn (depth), the room's (the tree's, OP-173; 0 elsewhere):
   * an owl on a ledge is behind the path, so behind an owl on the floor, and behind what the room draws
   * over ledge-standers only (a stair's banister, which the floor passes in front of).
   */
  private raisedBand = 0;
  /** The wings (OP-084): behind the body, a side for each shoulder; folded away on the ground. */
  private readonly wings: Phaser.GameObjects.Container;
  private readonly wingSides: ReadonlyArray<{ side: Phaser.GameObjects.Container; body: Phaser.GameObjects.Image; accent: Phaser.GameObjects.Image; dir: 1 | -1 }>;
  /** The wings' turn as last drawn (radians), and when the owl was last drawn (ms). */
  private wingAt: number = WING_TURN.fall;
  /**
   * The body, belly and accent drawn right now: its layers, or with its wings out their flight copies,
   * the folded wings taken away (OP-136). Until those have loaded the wings stay folded.
   */
  private worn: readonly string[] = LAYERS;
  /** The light the owl stands in, as a tint its colours are multiplied by (setLight): white, its own colours. */
  private light = 0xffffff;
  /** When the owl may next ask for its flight layers (ms). */
  private flightAskAt = 0;
  private drawnAt = 0;
  private fx: FxHandle | null = null;
  private fxVariant: string | undefined;
  private pet: Pet | null = null;
  private petVariant: string | undefined;
  /** Scratch matrices for drawnAnchor (it runs for every effect every frame). */
  private readonly drawnTm = new Phaser.GameObjects.Components.TransformMatrix();
  private readonly drawnParentTm = new Phaser.GameObjects.Components.TransformMatrix();
  private destroyed = false;

  constructor(
    scene: Phaser.Scene,
    id: string,
    look: OwlLook,
    pos: Vec2,
    private readonly textureScale = 1,
  ) {
    super(scene, pos.x, pos.y);
    this.id = id;
    this.look = look;
    this.pos = { ...pos };
    this.anchors = owlAnchors(scene);
    this.drawnFacing = artFacing(this.anchors);

    this.shadow = scene.add.ellipse(0, 0, SHADOW_W, SHADOW_H, 0x000000, SHADOW_ALPHA);
    // The pledge mark: a small gold glow at the feet, shown for the day after a Realm Vote.
    this.pledgeMark = scene.add.image(0, 2, 'fx-glow').setTint(0xffd36a).setScale(0.5, 0.2).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    // Textures may be rasterized at any resolution; every layer is drawn at the logical canvas size.
    const mk = (key: string) => scene.add.image(-FEET.x, -FEET.y, key).setOrigin(0, 0).setDisplaySize(OWL_W, OWL_H);
    const worn = (originY: number) => scene.add.image(0, 0, '__DEFAULT').setOrigin(0.5, originY).setVisible(false);
    this.bodyImg = mk(LAYERS[0]);
    this.bellyImg = mk(LAYERS[1]);
    this.accentImg = mk(LAYERS[2]);
    this.faceImg = mk(LAYERS[3]);
    this.blinkImg = mk(LAYERS[4]).setVisible(false);
    this.wearImgs = { neck: worn(0.12), face: worn(0.5), head: worn(1) };
    this.back = scene.add.container(0, 0);
    this.front = scene.add.container(0, 0);
    const wing = (dir: 1 | -1) => {
      const layer = (key: string) => scene.add.image(0, 0, key).setOrigin(WING.root.x / WING_W, WING.root.y / WING_H).setDisplaySize(WING_W * WING.scale, WING_H * WING.scale);
      const body = layer('owl-wing-body');
      const accent = layer('owl-wing-accent');
      return { side: scene.add.container(0, 0, [body, accent]).setScale(dir, 1), body, accent, dir };
    };
    this.wingSides = [wing(1), wing(-1)];
    this.wings = scene.add.container(0, 0, this.wingSides.map((w) => w.side)).setVisible(false);
    const headLayer = () => scene.add.image(-FEET.x, -FEET.y, '__DEFAULT').setOrigin(0, 0).setVisible(false);
    this.headBase = headLayer();
    this.headFace = headLayer();
    this.faceWearBox = scene.add.container(0, 0, [this.wearImgs.face]);
    this.hatBox = scene.add.container(0, 0, [this.wearImgs.head]);
    this.head = scene.add.container(0, 0, [this.headBase, this.headFace, this.faceWearBox, this.hatBox]);
    this.pose = scene.add.container(0, 0, [this.back, this.wings, this.bodyImg, this.bellyImg, this.accentImg, this.wearImgs.neck, this.faceImg, this.blinkImg, this.head, this.front]);
    this.art = scene.add.container(0, 0, [this.pose]);
    this.add([this.pledgeMark, this.shadow, this.art]);
    this.applyLook(look);
    this.nextBlinkAt = Date.now() + 1500 + Math.random() * 4000;
    scene.add.existing(this);
  }

  /** Draw the owl `k` times as big as in today's park (a room of the tree, OP-156): its pet, its lift and its shadow follow. */
  setRoomScale(k: number): this {
    if (k !== this.roomScale) {
      this.roomScale = k;
      this.applyLook(this.look);
    }
    return this;
  }

  /**
   * How dark and wide its shadow is drawn (1: as everywhere). A room seen from almost straight above
   * (RoomDef.bowl) draws it deeper, so an owl stands on the floor and not on a painting of it.
   */
  setShadowDepth(k: number): this {
    this.shadow.setFillStyle(0x000000, Math.min(0.9, SHADOW_ALPHA * k)).setSize(SHADOW_W * Math.sqrt(k), SHADOW_H * Math.sqrt(k));
    this.shadow.setOrigin(0.5);
    return this;
  }

  /** Whether it gets about as owls do, with a body and a head of its own (owlBody.ts), in the light it stands in: in the painted lobby. */
  setHops(on: boolean): this {
    if (on === !!this.gait) return this;
    this.gait = on ? new OwlBody() : null;
    if (on) this.part();
    else this.unpart();
    return this;
  }

  /** Something popped up on that side of it: a small jump, and its head round to look. */
  startle(toward: 1 | -1): void {
    if (!this.calm()) this.gait?.startle(toward);
  }

  /** Its head turned toward a place in the room while it stands (room px); null, wherever it likes. */
  glanceAt(x: number | null): void {
    this.gait?.glanceAt(x);
  }

  /** Look up at a place in the room above it (room px) for `ms`, up on its toes: its own lamp, say. Then its eyes shut a moment, content. It waits until it stands. */
  admire(x: number, y: number, ms: number): void {
    if (!this.calm() && y < this.pos.y) this.gait?.admire(x, ms);
  }

  /** A happy jump, wings out, and a shake of its feathers. */
  delight(): void {
    if (!this.calm()) this.gait?.delight();
  }

  /** The visitor's own owl: the grass round it falls a little darker and the light on it a little brighter, so it is found at a glance whatever its colours. */
  setStandsOut(on: boolean): this {
    this.standsOut = on;
    return this;
  }
  private standsOut = false;

  /** A soft light it carries, on its face, its chest and the grass round it, coming up and going down by itself; null, none. */
  setGlow(tint: number | null, strength = 1): this {
    this.glow = tint === null ? null : { tint, strength };
    return this;
  }

  /** Draw the owl `band` further back while it stands on a ledge, or is in the air off one (OP-173; 0: never). */
  setRaisedBand(band: number): this {
    this.raisedBand = band;
    return this;
  }

  /** Whether it is drawn in the ledges' band now (OP-173): it stands on a ledge, or jumped off one and has not landed. */
  get raised(): boolean {
    return this.raisedBand > 0 && this.footing >= 1;
  }

  applyLook(look: OwlLook): void {
    this.look = look;
    this.pledgeMark.setAlpha(look.pledge ? 0.75 : 0);
    this.size = speciesOf(look).size * this.roomScale;
    this.setScale(OWL_SCALE * this.size);
    this.pet?.setOwlSize(this.size);
    const layers = layersFor(this.scene, look);
    if (layers !== this.layers) {
      this.layers = layers;
      this.anchors = owlAnchors(this.scene, layers);
      this.drawnFacing = artFacing(this.anchors);
      this.turned = null;
      this.standOnFeet();
      this.faceImg.setTexture(layers[3]!).setDisplaySize(OWL_W, OWL_H);
      this.blinkImg.setTexture(layers[4]!).setDisplaySize(OWL_W, OWL_H);
    }
    // The wings sit at this kind's shoulders, measured from its chest.
    const chest = this.anchors.neck;
    for (const w of this.wingSides) w.side.setPosition(chest.x - FEET.x + w.dir * chest.w * WING.shoulder, chest.y - FEET.y + WING.drop);
    const sp = speciesOf(look);
    if (sp.art && layers === LAYERS && sp.id !== DEFAULT_SPECIES) {
      // Its own layers load on first sight; until then (or if they are missing) it wears the great horned owl's.
      void loadSpeciesArt(this.scene, sp.id).then((ok) => {
        if (ok && !this.destroyed && speciesOf(this.look).id === sp.id) this.applyLook(this.look);
      });
    }
    // On the ground layers; a flying owl puts its flight body back on at its next frame.
    this.wearBody(this.groundSet());
    if (this.scene.renderer.type === Phaser.CANVAS) {
      // Tint is WebGL-only; on the Canvas renderer bake the colour into a texture instead.
      for (const w of this.wingSides) {
        w.body.setTexture(this.litLayer('owl-wing-body', look.body)).setDisplaySize(WING_W * WING.scale, WING_H * WING.scale);
        w.accent.setTexture(this.litLayer('owl-wing-accent', look.accent)).setDisplaySize(WING_W * WING.scale, WING_H * WING.scale);
      }
    } else {
      for (const w of this.wingSides) {
        w.body.setTint(this.inLight(look.body));
        w.accent.setTint(this.inLight(look.accent));
      }
    }
    this.applyWear(look.wear);
    this.dressed = '';
  }

  /**
   * Draw the owl in a light (a tint; white, as it is): the painted lobby's, off the ground it stands on
   * (lobbyView.ts). Its colours, face, wings and what it wears are all in it. On the Canvas renderer the
   * light is baked into copies of its layers, in coarser steps (canvasLight), so only the visitor's own
   * owl is given one there.
   */
  setLight(tint: number): this {
    // With the light laid over it (owlLight.ts), its own colours keep truer: they take most of the ground's, not all.
    this.groundTint = tint;
    if (this.parts) tint = mostLight(tint);
    if (this.scene.renderer.type === Phaser.CANVAS) return this.bakeLight(canvasLight(tint));
    if (tint === this.light) return this;
    this.light = tint;
    const { body, belly, accent } = this.look;
    this.bodyImg.setTint(this.inLight(body));
    this.bellyImg.setTint(this.inLight(belly));
    this.accentImg.setTint(this.inLight(accent));
    for (const w of this.wingSides) {
      w.body.setTint(this.inLight(body));
      w.accent.setTint(this.inLight(accent));
    }
    for (const img of [this.faceImg, this.blinkImg, this.wearImgs.head, this.wearImgs.face, this.wearImgs.neck]) img.setTint(tint);
    this.lightFeet();
    this.dressed = '';
    return this;
  }

  /** The ground it stands on, by the light it throws (whole, lightOn's tint), for an owl that is given no light of its own: on the Canvas renderer, every owl but the visitor's. */
  standOn(tint: number): this {
    this.groundTint = tint;
    return this;
  }

  /** setLight on the Canvas renderer: what is not in this light yet (a hat just put on, too) shows a copy that is. */
  private bakeLight(tint: number): this {
    if (tint !== this.light) {
      this.light = tint;
      this.dressed = '';
      const { body, accent } = this.look;
      this.wearBody(this.worn);
      for (const w of this.wingSides) {
        w.body.setTexture(this.litLayer('owl-wing-body', body));
        w.accent.setTexture(this.litLayer('owl-wing-accent', accent));
      }
    }
    for (const img of [this.faceImg, this.blinkImg, this.wearImgs.head, this.wearImgs.face, this.wearImgs.neck]) {
      const base = img.texture.key.replace(/:#[0-9a-f]{6}$/, '');
      const want = tint === 0xffffff ? base : tintedLayer(this.scene, base, hexOf(tint));
      if (img.visible && img.texture.key !== want && base !== '__MISSING') img.setTexture(want);
    }
    this.lightFeet();
    return this;
  }

  /** A layer in one of the owl's colours and the light it stands in, baked for the Canvas renderer. */
  private litLayer(key: string, hex: string): string {
    return tintedLayer(this.scene, key, this.light === 0xffffff ? hex : hexOf(this.inLight(hex)));
  }

  /** Up off the ground, or off what it stands on. */
  get aloft(): boolean {
    return this.flightHeight() > 14;
  }

  /** It stands on something with no grass to come up round its feet. */
  offGrass(off: boolean): void {
    this.bare = off;
  }

  /** One of the owl's own colours in the light it stands in. Its accent is painted over its feathers there, so some of them comes through it. */
  private inLight(hex: string): number {
    if (this.light === 0xffffff) return hexToInt(hex);
    return timesTint(hex === this.look.accent ? accentOver(hexToInt(hex), hexToInt(this.look.body)) : hexToInt(hex), this.light);
  }

  /** Draw the body, belly and accent of `set` (its layers or their flight copies) in the look's colours. */
  private wearBody(set: readonly string[]): void {
    const look = this.look;
    const parts = [
      [this.bodyImg, set[0]!, look.body],
      [this.bellyImg, set[1]!, look.belly],
      [this.accentImg, set[2]!, look.accent],
    ] as const;
    for (const [img, key, hex] of parts) {
      // Tint is WebGL-only; on the Canvas renderer the colour is baked into a texture instead.
      if (this.scene.renderer.type === Phaser.CANVAS) img.setTexture(this.litLayer(key, hex));
      else img.setTexture(key).setTint(this.inLight(hex));
      img.setDisplaySize(OWL_W, OWL_H);
    }
    this.worn = set;
  }

  /** The kind whose layers it wears: the great horned owl's while its own are still on their way. */
  private kindWorn(): SpeciesId {
    return this.layers === LAYERS ? DEFAULT_SPECIES : speciesOf(this.look).id;
  }

  /** The body, belly and accent it wears with its wings folded: with its head turned, stepping, or its own. */
  private groundSet(): readonly string[] {
    if (this.parts) return this.stepping ?? this.layers;
    return this.turned ?? this.stepping ?? this.layers;
  }

  /** The face drawn: a turned head's, or its own, in the light it stands in. */
  private wearFace(key: string): void {
    const canvas = this.scene.renderer.type === Phaser.CANVAS;
    const want = canvas && this.light !== 0xffffff ? tintedLayer(this.scene, key, hexOf(this.light)) : key;
    if (this.faceImg.texture.key !== want) this.faceImg.setTexture(want).setDisplaySize(OWL_W, OWL_H);
  }

  /**
   * A painted owl's feet, stepping with its walk (paintedMoves.ts): it wears its body without feet, its
   * face is cut above them, and each foot is moved by itself. False while it has none to step with: its
   * art is not painted so, or is still loading (asked for here).
   */
  private step(now: number, phase: number, rise: number, at2: BodyPose['feet'] = null): boolean {
    if (!paintedMoves()) return false;
    const kind = this.kindWorn();
    const { body, feet } = stepArt(kind);
    const { textures } = this.scene;
    if (!textures.exists(body) || !textures.exists(feet)) {
      if (now >= this.stepAskAt) {
        this.stepAskAt = now + FLIGHT_ASK_MS;
        void loadStepArt(this.scene, kind);
      }
      return false;
    }
    const at = FEET_ART[kind];
    if (this.feet?.of !== kind) {
      this.feet?.box.destroy();
      const mk = () => this.scene.add.image(0, 0, feet).setOrigin(0, 0).setDisplaySize(OWL_W, OWL_H);
      const imgs = [mk(), mk()] as const;
      const box = this.scene.add.container(0, 0, [...imgs]);
      // Toes are in front of the body they stand under; legs go up behind it.
      this.pose.addAt(box, this.pose.getIndex(at.legs ? this.bodyImg : this.wearImgs.neck));
      this.feet = { box, imgs, of: kind };
      this.stepping = null;
    }
    if (!this.stepping) {
      this.stepping = [body, this.layers[1]!, this.layers[2]!];
      for (const img of [this.faceImg, this.blinkImg]) img.setCrop(0, 0, img.frame.width, (at.top / OWL_H) * img.frame.height);
      this.lightFeet();
      const [l, r] = this.feet.imgs;
      const { width: w, height: h } = l.frame;
      const split = (at.split / OWL_W) * w;
      l.setCrop(0, 0, split, h);
      r.setCrop(split, 0, w - split, h);
      this.feet.box.setVisible(true);
    }
    const mirror = this.drawnDir * this.drawnFacing;
    this.feet.imgs.forEach((img, i) => {
      // Walking as one drawing, the foot it leans away from is the one that lifts; with a body of its own, each goes where that says.
      const own = at2?.[i as 0 | 1];
      const d = own ? { x: own.x * this.dir * mirror, y: own.y } : footAt(phase, (this.dir === this.drawnFacing ? i : 1 - i) as 0 | 1, this.drawnFacing * this.across, rise, this.waddleIn);
      img.setPosition(d.x - FEET.x, d.y - FEET.y);
    });
    return true;
  }

  /** Done stepping: its feet are where its own layers paint them. */
  private standOnFeet(): void {
    if (!this.stepping) return;
    this.stepping = null;
    this.feet?.box.setVisible(false);
    for (const img of [this.faceImg, this.blinkImg]) img.setCrop();
  }

  /** The stepping feet in the light it stands in; feathered feet are in its body's colour. */
  private lightFeet(): void {
    if (!this.feet || !this.stepping) return;
    const { imgs, of } = this.feet;
    const key = stepArt(of).feet;
    const hex = FEET_ART[of].feathered ? this.look.body : null;
    const lit = this.light !== 0xffffff;
    for (const img of imgs) {
      if (this.scene.renderer.type === Phaser.CANVAS) {
        const want = hex ? this.litLayer(key, hex) : lit ? tintedLayer(this.scene, key, hexOf(this.light)) : key;
        if (img.texture.key !== want) img.setTexture(want);
      } else if (hex) img.setTint(this.inLight(hex));
      else img.setTint(this.light);
    }
  }

  /**
   * The flight layers that go with the layers worn, once they have loaded (OP-136): the great horned
   * owl's while a kind's own layers are still on their way, else its own. Asks for them meanwhile.
   */
  private flightSet(now: number): readonly string[] | null {
    const species = this.kindWorn();
    const set = SPECIES_FLIGHT_LAYERS[species];
    if (set.every((k) => this.scene.textures.exists(k))) return set;
    if (now >= this.flightAskAt) {
      this.flightAskAt = now + FLIGHT_ASK_MS;
      void loadFlightArt(this.scene, species);
    }
    return null;
  }

  /**
   * The wings' shoulders on the flight body `bodyKey`: either side of that body's own middle at the
   * shoulder row, `WING.out` of its half-width out, so both roots sit the same way inside its outline.
   * The chest (the belly's top) is off the middle of a three-quarter owl, so shoulders measured from it
   * hid one wing's inner half behind the body and left the other's root at its edge.
   */
  private placeWings(bodyKey: string): void {
    const chest = this.anchors.neck;
    const y = chest.y + WING.drop;
    const span = owlRowSpan(this.scene, bodyKey, y);
    if (!span) return;
    const mid = (span.l + span.r) / 2;
    const half = ((span.r - span.l) / 2) * WING.out;
    for (const w of this.wingSides) w.side.setPosition(mid - FEET.x + w.dir * half, y - FEET.y);
  }

  /** Load its kind's flight layers ahead of a first take-off (OP-136): the room asks once its own art is in. */
  readyForFlight(): void {
    const sp = speciesOf(this.look);
    const kind = sp.art ? sp.id : DEFAULT_SPECIES;
    void loadFlightArt(this.scene, kind);
    // The visitor's own turned heads and stepping feet too, so its first look around shows them.
    if (!paintedMoves()) return;
    void loadStepArt(this.scene, kind);
    void loadTurnArt(this.scene, kind);
  }

  // ---------- collectibles ----------

  private applyWear(wear: Wear | undefined): void {
    const a = this.anchors;
    // A texture that finishes loading is applied only if its slot still wants that variant, so
    // quick changes in any order settle on the latest look.
    const wanted = (slot: keyof Wear, variant: string) => !this.destroyed && this.look.wear?.[slot] === variant;
    const mips = paintedMoves();
    for (const slot of ['head', 'face', 'neck'] as const) {
      const img = this.wearImgs[slot];
      const variant = wear?.[slot];
      if (!variant) {
        img.setVisible(false);
        continue;
      }
      void ensureVariantTexture(this.scene, variant, this.textureScale, mips).then((key) => {
        if (!wanted(slot, variant)) return;
        // Placed by what the item draws, not by its frame (OP-127).
        const art = parseVariant(variant)?.item.art;
        const p = wornAt(slot, a, art);
        if (slot === 'head') this.hatTop = solidTop(art);
        img.setTexture(key).setOrigin(p.origin.x, p.origin.y).setPosition(p.x, p.y).setDisplaySize(p.w, p.h).setVisible(true);
      });
    }

    if (wear?.fx !== this.fxVariant) {
      this.fx?.destroy();
      this.fx = wear?.fx ? createFx(this, wear.fx) : null;
      this.fxVariant = wear?.fx;
    }

    if (wear?.pet !== this.petVariant) {
      this.petVariant = wear?.pet;
      const variant = wear?.pet;
      if (!variant) {
        this.pet?.destroy();
        this.pet = null;
      } else {
        void ensureVariantTexture(this.scene, variant, this.textureScale).then((key) => {
          if (!wanted('pet', variant)) return;
          const art = parseVariant(variant)?.item.art;
          if (this.pet) this.pet.setTexture(key, art);
          else this.pet = new Pet(this.scene, key, this.pos, art, this.size, this.textureScale);
        });
      }
    }
  }

  /** Whether a room point is on this owl's painted egg (OP-261), so a tap on it says when it hatches. */
  eggAt(p: { x: number; y: number }): boolean {
    return !!this.pet?.isEgg && this.pet.contains(p);
  }

  /** Whether a room point is on this owl's pet as drawn, whatever pet it is (OP-263, Swap pet). */
  petAt(p: { x: number; y: number }): boolean {
    return !!this.pet && this.pet.contains(p);
  }

  /** Where this owl's pet is drawn (the middle of it), or null without one. */
  petPos(): { x: number; y: number } | null {
    return this.pet ? this.pet.middle() : null;
  }

  /** How big this owl's pet is drawn and how wide its own canvas is in the room, or null without a pet (OP-433). */
  petSize(): { w: number; h: number; owlW: number } | null {
    return this.pet ? { ...this.pet.drawnSize(), owlW: OWL_W * this.scaleX } : null;
  }

  /** Where this owl's painted egg is drawn (the middle of it), or null without one. */
  eggPos(): { x: number; y: number } | null {
    return this.pet?.isEgg ? this.pet.middle() : null;
  }

  /** Play an emote on this owl (everyone in the room plays it on their copy). */
  playEmote(emote: string): boolean {
    if (emote !== LOOK_EMOTE) this.endLook();
    return playEmote(this, emote);
  }

  /**
   * Look around (OP-289): the head turns through three-quarter, side and back and round by the other
   * side to the front, about 1.2 s, the hat and face wear turning with it and the body still. It
   * starts toward the way the owl faces.
   */
  lookAround(): boolean {
    if (!this.scene || this.destroyed) return false;
    if (paintedMoves()) void loadTurnArt(this.scene, this.kindWorn());
    else ensureHeadFrames(this.scene);
    this.endLook();
    let at = 0;
    // With a body of its own it finds what it looked round for, and stays on it.
    const { gait } = this;
    const facing = gait ? this.drawnDir : this.dir;
    const found = gait?.foundSide(facing, this.pos.x) ?? null;
    if (gait) this.lookTimers.push(this.scene.time.delayedCall(LOOK_PASS_MS, () => (this.backUntil = Date.now() + BACK_MS)));
    for (const step of found === null ? LOOK_AROUND : lookRound(found)) {
      this.lookTimers.push(this.scene.time.delayedCall(at, () => this.showHead(step.frame, step.side)));
      at += step.ms;
    }
    const toward = found === 1 ? facing : (-facing as 1 | -1);
    this.lookTimers.push(
      this.scene.time.delayedCall(LOOK_MS, () => {
        this.endLook();
        if (gait && this.gait === gait) gait.found(toward);
      }),
    );
    return true;
  }

  /** Draw the head on a frame of the look around, looking to `side` of the way the owl faces. */
  private showHead(frame: HeadFrame, side: 1 | -1): void {
    if (this.destroyed || !this.scene) return;
    this.headFrame = frame;
    const a = this.anchors;
    const box = headBox(a);
    const pose = headPose(frame);
    const mirror = side * this.drawnFacing;
    if (paintedMoves()) return this.showPaintedHead(frame, mirror);
    const px = box.x - FEET.x;
    const neckY = a.neck.y - FEET.y;
    this.head.setScale(mirror, pose.squashY).setPosition(px * (1 - mirror), neckY * (1 - pose.squashY));
    this.drawHeadLayer(this.headBase, headKey(frame), this.look.body);
    this.drawHeadLayer(this.headFace, headFaceKey(frame), null);
    const ex = a.eyes.x - FEET.x;
    const fw = pose.faceWear;
    this.faceWearBox.setVisible(fw.visible).setScale(fw.sx, 1).setPosition(ex * (1 - fw.sx) + fw.dx * box.rx * 2, 0);
    const hx = a.head.x - FEET.x;
    this.hatBox.setScale(pose.hat.sx, 1).setPosition(hx * (1 - pose.hat.sx), 0);
  }

  /**
   * A painted owl's head on a frame, looking to the canvas's right (1) or left (-1): the whole owl painted
   * with its head turned, its glasses where that face is and its hat narrowed. While those layers are
   * still loading its head stays as it is.
   */
  private showPaintedHead(frame: HeadFrame, toward: number): void {
    const way = turnWay(frame, toward);
    const kind = this.kindWorn();
    const set = way && turnLayers(kind, way);
    this.turned = set && set.every((k) => this.scene.textures.exists(k)) ? set : null;
    const glasses = way && this.turned ? turnedGlasses(kind, way) : null;
    const sx = glasses?.sx ?? 1;
    this.faceWearBox.setVisible(!this.turned || !!glasses).setScale(sx, 1).setPosition(glasses ? glasses.x - FEET.x - (this.anchors.eyes.x - FEET.x) * sx : 0, 0);
    const hat = this.turned ? headPose(frame).hat.sx : 1;
    const crown = this.anchors.head.x - FEET.x;
    this.hatBox.setScale(hat, 1).setPosition((this.turned ? turnedHat(kind) - FEET.x : crown) - crown * hat, 0);
  }

  /** One of the head's two layers on a frame: `tint` the body colour for the base, null for the detail layer's own colours. */
  private drawHeadLayer(img: Phaser.GameObjects.Image, key: string, tint: string | null): void {
    const scene = this.scene;
    if (!scene.textures.exists(key)) {
      img.setVisible(false);
      return;
    }
    if (tint && scene.renderer.type === Phaser.CANVAS) img.setTexture(this.litLayer(key, tint));
    else {
      img.setTexture(key);
      if (tint) img.setTint(this.inLight(tint));
      else if (this.light === 0xffffff) img.clearTint();
      else img.setTint(this.light);
    }
    // A stand-in is drawn round the great horned owl's head on the canvas: moved and sized to this owl's.
    if (headStandIns.has(key)) {
      const c = headBox(DEFAULT_ANCHORS);
      const t = headBox(this.anchors);
      const sx = t.rx / c.rx;
      const sy = t.ry / c.ry;
      img.setPosition(t.x - c.x * sx - FEET.x, t.y - c.y * sy - FEET.y).setDisplaySize(OWL_W * sx, OWL_H * sy);
    } else img.setPosition(-FEET.x, -FEET.y).setDisplaySize(OWL_W, OWL_H);
    img.setVisible(true);
  }

  /** Whether the pose emotes move is at rest: the look around turns the head and leaves the body so. */
  poseAtRest(): boolean {
    const p = this.pose;
    return p.x === 0 && p.y === 0 && p.rotation === 0 && p.scaleX === 1 && p.scaleY === 1;
  }

  /** Stop a look around and put the head back to rest: front on, nothing moved. */
  endLook(): void {
    for (const t of this.lookTimers.splice(0)) t.remove(false);
    this.headFrame = 'front';
    this.backUntil = 0;
    this.turned = null;
    this.head.setScale(1, 1).setPosition(0, 0);
    this.headBase.setVisible(false);
    this.headFace.setVisible(false);
    this.faceWearBox.setVisible(true).setScale(1, 1).setPosition(0, 0);
    this.hatBox.setScale(1, 1).setPosition(0, 0);
  }

  /**
   * Tell the owl an air state from `at` on (OP-084; this page's clock): it carries it on as every
   * page does, so all draw the same arc. Only the drawing goes up, so the owl's place, its walk and
   * what it stands at stay as they are. Its own state beside emotes, so one can play during the other.
   */
  fly(air: Air, at: number): void {
    this.flight.tell(air, at);
  }

  /**
   * Held aloft by a game (Moon Flap, OP-135): drawn with its wings out over its flight body, as its own
   * flight draws it, wherever the game places it. Null hands it back to its own flight.
   */
  holdAloft(held: Held | null): void {
    this.held = held;
  }

  /**
   * Where the owl is at `at` (this page's clock): along the walk it is on, or the leg that follows on
   * once that one is done, as every page reckons a walk; where it stands without one. `pos` is where
   * the last frame drew it, a frame's walk behind by the time the next frame asks (OP-353).
   */
  placeAt(at: number): Vec2 {
    if (!this.walk) return this.pos;
    const here = positionAlongWalk(this.walk, at);
    return here.done && this.nextWalk ? positionAlongWalk(this.nextWalk, at).pos : here.pos;
  }

  /** How high the owl is drawn above the floor right now, in room pixels (0 on the ground). */
  flightHeight(): number {
    return this.air.z;
  }

  /** On the ground, in the air or gliding, as last drawn. */
  get airMode(): Air['s'] {
    return this.air.s;
  }

  /** Its take-offs as this page carried them on (AirTrack's `flown`): how many, the last one's top, whether it glided, how long it was up. */
  get flown(): { n: number; peak: number; glided: boolean; ms: number } {
    return { ...this.flight.flown };
  }

  /** Flop into a leaf pile. */
  flop(): void {
    playFlop(this);
  }

  /** Turn to face a way without walking (NPC owls greeting a visitor). */
  face(dir: 1 | -1): void {
    this.dir = dir;
  }

  /** Close the eyes for a while (sleep, wink). */
  closeEyes(ms: number): void {
    this.eyesClosedUntil = Date.now() + ms;
  }

  /**
   * Asleep where it stands (OP-126): eyes shut, slow deep breaths, a small 'z' off its head every few
   * seconds, no sound. Woken, it blinks once and is itself again.
   */
  setAsleep(on: boolean, calm = false): void {
    if (on === this.asleep) return;
    const now = Date.now();
    if (on) {
      this.asleepSince = now;
      this.calmSleep = calm;
      this.nextZAt = now + SLEEP.zRiseMs;
      return;
    }
    this.asleepSince = 0;
    this.eyesClosedUntil = now + SLEEP.wakeBlinkMs;
    for (const z of this.zs.splice(0)) {
      this.scene.tweens.killTweensOf(z);
      z.destroy();
    }
  }

  get asleep(): boolean {
    return this.asleepSince > 0;
  }

  /** One small 'z' off the head, rising and fading (in calm motion it fades where it is). */
  private puffZ(): void {
    const head = this.localAnchor('head');
    // The z sits on this container, which the owl's turn does not mirror (only its art is), so it
    // turns with the art by hand and rises from the same side of the head either way.
    const side = this.dir * this.drawnFacing;
    const z = this.scene.add
      .text((head.x + 34) * side, head.y - 4, 'z', { fontFamily: Z_FONT, fontSize: '40px', fontStyle: '800', color: '#F6F1E3', stroke: '#0C1E36', strokeThickness: 8 })
      .setOrigin(0.5, 1)
      .setAlpha(0);
    this.add(z);
    this.zs.push(z);
    const drift = this.calmSleep ? 0 : 1;
    this.scene.tweens.chain({
      targets: z,
      tweens: [
        { alpha: 0.95, x: z.x + 10 * drift * side, y: z.y - 30 * drift, duration: SLEEP.zRiseMs, ease: 'Sine.easeOut' },
        { alpha: 0, x: z.x + 26 * drift * side, y: z.y - 80 * drift, duration: SLEEP.zFadeMs, ease: 'Sine.easeIn' },
      ],
      onComplete: () => {
        this.zs.splice(this.zs.indexOf(z), 1);
        z.destroy();
      },
    });
  }

  /** Its head is turned right round to its back (the look around, OP-289). */
  get lookingBack(): boolean {
    return this.headFrame === 'back' || Date.now() < this.backUntil;
  }
  /** In the painted lobby its head only passes its back, but it has looked round for as long as it ever did (ms). */
  private backUntil = 0;

  facing(): 1 | -1 {
    return this.dir;
  }

  /** Which way the owl faces inside `pose`, where emotes work: the painting's own turn. */
  forward(): 1 | -1 {
    return this.drawnFacing;
  }

  /** The body layer in use: `owl-body`, or a species' own such as `owl-barn-body`. */
  get artKey(): string {
    return this.layers[0]!;
  }

  /** The body layer drawn right now: `artKey`, or its flight copy (`owl-flight-body`) while the wings are out (OP-136). */
  get wornKey(): string {
    return this.worn[0]!;
  }

  /** Whether its wings are open (OP-084). */
  get wingsOut(): boolean {
    return this.wings.visible;
  }

  isWalking(): boolean {
    return this.walk !== null;
  }

  bodyTexture(): string {
    return this.bodyImg.texture.key;
  }

  setJitter(dx: number): void {
    this.jitter = dx;
  }

  /** The shadow at its feet (off for an owl in the air, as in the arcade's flight). */
  showShadow(on: boolean): void {
    this.shadow.setVisible(on);
    this.parts?.ground.setVisible(on);
  }

  /** An anchor in owl canvas units inside the owl's containers (origin at the feet, as painted). */
  localAnchor(name: AnchorName): { x: number; y: number } {
    const a = this.anchors;
    switch (name) {
      case 'head':
        return { x: a.head.x - FEET.x, y: a.head.y - FEET.y };
      case 'eyes':
        return { x: a.eyes.x - FEET.x, y: a.eyes.y - FEET.y };
      case 'eyeL':
        return { x: a.eyes.x - a.eyes.w * EYE_SPREAD - FEET.x, y: a.eyes.y - FEET.y };
      case 'eyeR':
        return { x: a.eyes.x + a.eyes.w * EYE_SPREAD - FEET.x, y: a.eyes.y - FEET.y };
      case 'beak':
        return { x: a.eyes.x - FEET.x, y: a.eyes.y + a.eyes.w * 0.24 - FEET.y };
      case 'chest':
        return { x: a.neck.x - FEET.x, y: a.neck.y + 40 - FEET.y };
      case 'feet':
        return { x: 0, y: -4 };
    }
  }

  /** The same anchor as a world offset from the feet, turned with the owl. */
  anchor(name: AnchorName): { x: number; y: number } {
    const p = this.localAnchor(name);
    const k = OWL_SCALE * this.size;
    return { x: p.x * k * this.dir * this.drawnFacing, y: p.y * k };
  }

  /**
   * The same anchor where it is drawn right now, as a world offset from the feet: lifted in flight,
   * bobbing with the walk, turned by an emote (OP-127). Effects follow this one, so a halo stays on
   * the head in the air; bubbles and marks keep the steady `anchor`, so they can be read.
   */
  drawnAnchor(name: AnchorName): { x: number; y: number } {
    const p = this.localAnchor(name);
    const m = this.pose.getWorldTransformMatrix(this.drawnTm, this.drawnParentTm);
    return { x: m.getX(p.x, p.y) - this.x, y: m.getY(p.x, p.y) - this.y };
  }

  /** Its anchors and worn items in room pixels, for the fit overlay (OP-127). */
  fitMarks(): OwlFit {
    const k = OWL_SCALE * this.size;
    const at = (p: { x: number; y: number }) => ({ x: this.x + p.x, y: this.y + p.y });
    const neck = this.anchors.neck;
    const worn = (['head', 'face', 'neck'] as const)
      .map((slot) => this.wearImgs[slot])
      .filter((img) => img.visible)
      .map((img) => {
        const b = img.getBounds();
        return { x: b.x, y: b.y, w: b.width, h: b.height };
      });
    return {
      feet: { x: this.x, y: this.y },
      head: at(this.anchor('head')),
      eyes: at(this.anchor('eyes')),
      neck: at({ x: (neck.x - FEET.x) * k * this.dir * this.drawnFacing, y: (neck.y - FEET.y) * k }),
      crown: this.crown(),
      worn,
    };
  }

  /**
   * How far above its feet the owl reaches: the top of its head, or of the hat it wears (a world
   * offset, negative). The hat's own top, not its frame's: a crown's frame is a third empty above it.
   */
  crown(): number {
    const hat = this.wearImgs.head;
    const head = this.localAnchor('head').y;
    const hatTop = hat.y - hat.displayHeight * (hat.originY - this.hatTop);
    return (hat.visible ? Math.min(head, hatTop) : head) * OWL_SCALE * this.size;
  }

  // ---------- movement ----------

  /** Begin (or replace) a walk. Facing flips immediately. */
  startWalk(walk: Walk): void {
    this.walk = walk;
    this.nextWalk = null;
    const f = facing(walk);
    if (f !== 0) this.dir = f;
  }

  /** Teleport without animation (room entry, snapshot of a standing owl). */
  place(pos: Vec2): void {
    this.walk = null;
    this.nextWalk = null;
    this.pos = { ...pos };
    this.setPosition(pos.x, pos.y);
    this.pet?.snap(pos.x, pos.y, this.dir);
  }

  get walking(): boolean {
    return this.walk !== null;
  }

  /** Advance to wall-clock time `now` (ms). Returns true when a walk just finished. */
  tick(now: number): boolean {
    let finished = false;
    const from = this.pos;
    if (this.walk) {
      const { pos, done } = positionAlongWalk(this.walk, now);
      this.pos = pos;
      if (done) {
        this.walk = null;
        finished = true;
        const next = this.nextWalk;
        if (next) {
          this.startWalk(next);
          this.pos = positionAlongWalk(next, now).pos;
          finished = false;
        }
      }
    }
    this.setPosition(this.pos.x, this.pos.y);
    const gone = Math.hypot(this.pos.x - from.x, this.pos.y - from.y);
    if (gone > 0.01) this.across = Math.abs(this.pos.x - from.x) / gone;

    // Facing: the art is painted in a slight 3/4 turn to one side; mirroring it reads as turning around.
    let sx = 1;
    let sy = 1;
    let y = 0;
    let shadow = 1;
    this.art.x = this.jitter;

    // In the air (OP-084): carried on from the last state told, as every page does; or held there by a game (OP-135).
    const held = this.held;
    const told = held ? (held.tumbling ? HELD_FALLING : HELD_GLIDING) : this.flight.at(now);
    // Standing on a slope (OP-238), the owl is drawn at the slope's height where it walks: its page
    // tells the room nothing while it walks, so the height it was told is carried along the slope.
    const slope = told.s === GROUNDED ? this.slopeUnder(this.pos, this.slopeZ?.from === told ? this.slopeZ.z : told.z) : null;
    this.slopeZ = slope ? { from: told, z: slope.top } : null;
    const air = slope ? { ...told, z: slope.top } : told;
    this.air = air;
    const flying = air.s !== GROUNDED;
    // Its place among the room's things: by where it stands, a ledge's band further back (OP-173).
    if (!flying) this.footing = air.z;
    this.setDepth(this.pos.y - (this.raised ? this.raisedBand : 0));
    // A landing (OP-084): how hard the owl came down decides its squash, and a hard one its dust.
    if (flying) this.falling = Math.max(0, -air.vz);
    else if (this.wasFlying) this.land(now, air.z);
    this.wasFlying = flying;

    const dt = this.drawnAt ? Math.min(0.1, Math.max(0, now - this.drawnAt) / 1000) : 0;
    this.drawnAt = now;
    if (this.gait && this.parts) {
      this.tickBody(now, dt, gone, air, flying, slope);
      this.fx?.tick(now);
      this.pet?.tick(now, this.pos.x, this.pos.y, this.dir, this.alpha, air);
      return finished;
    }

    // Walk cycle: a gentle bob and squash while moving (on the ground: in the air the feet are off it).
    if (this.walk && !flying) {
      const phase = (now / 140) % (Math.PI * 2);
      const bob = Math.abs(Math.sin(phase));
      y = -bob * 10;
      sy = 1 - bob * 0.04;
      shadow = 1 - bob * 0.08;
    } else if (this.asleep && !this.calmSleep) {
      // Asleep: slow, deep breaths.
      const breath = Math.sin((now / SLEEP.breathMs) * Math.PI);
      sy = 1 + breath * 0.03;
      sx = 1 - breath * 0.01;
    } else {
      // Idle breathing.
      sy = 1 + Math.sin(now / 900) * 0.012;
    }

    // Flight: the drawing rises and falls; the wings open behind the body, beating for a jump or a
    // flap, spread in a glide (the owl leaning into it) and raised a little in a fall, and fold away
    // on landing; the shadow stays on what is under the owl (the floor, or a perch), smaller and fainter.
    this.lift = air.z / (OWL_SCALE * this.size);
    const wingPose = held ? wingTurn(air, now - held.flapAt, held.beat) : wingTurn(air, now - this.flight.flapAt);
    // Wings out, the owl wears its flight body, its folded wings taken away (OP-136); until that has
    // loaded, its wings stay folded, so it never shows four.
    const flightSet = wingPose ? this.flightSet(now) : null;
    if (!wingPose || !flightSet) {
      // Its feet step while the waddle is in: not with its head turned, whose layers are painted standing.
      const steps = this.waddleIn > 0 && !flying && !this.turned && this.step(now, now / 140, -y);
      if (!steps) this.standOnFeet();
      const set = this.groundSet();
      if (this.worn !== set) this.wearBody(set);
      this.wearFace(this.turned?.[3] ?? this.layers[3]!);
      this.wings.setVisible(false);
      this.wingAt = WING_TURN.fall;
    } else {
      this.standOnFeet();
      this.wearFace(this.layers[3]!);
      if (this.worn !== flightSet) {
        this.wearBody(flightSet);
        this.placeWings(flightSet[0]!);
      }
      this.wings.setVisible(true);
      this.wingAt = wingPose.beating ? wingPose.turn : this.wingAt + (wingPose.turn - this.wingAt) * Math.min(1, dt * WING.ease);
      for (const w of this.wingSides) w.side.rotation = this.wingAt * w.dir;
    }
    const squash = landingSquash(now - this.landedAt, this.landedHard);
    this.art.setScale(this.dir * this.drawnFacing * sx * squash.sx, sy * squash.sy);
    this.art.y = y - this.lift;
    // The walking waddle (OP-199): on the ground only, easing in and out with the walk; none in calm motion.
    const walkingHere = this.walk !== null && !flying;
    const moving = walkingHere || this.waddleIn > 0;
    const waddle = moving ? walkPose({ amount: this.waddleIn, walking: walkingHere, grounded: !flying, dt, now, calm: this.calm() }) : null;
    this.waddleIn = waddle?.amount ?? 0;
    // On a slope it leans a little with the ground (OP-238): cosmetic, a third of the slope's angle.
    const lean = slope ? -Math.atan(slope.grade) * SLOPE_LEAN : 0;
    // Lifted by an updraft, it holds its wings spread as in a glide.
    this.art.rotation = air.s === GLIDING || air.s === LIFTED ? GLIDE_LEAN * this.dir : (waddle?.tilt ?? 0) + lean;
    const ground = this.groundUnder(this.pos, air.z);
    this.shadow.y = -ground / (OWL_SCALE * this.size);
    const up = shadowFade(air.z - ground);
    this.shadow.setScale(shadow * (1 - up * 0.45), shadow * (1 - up * 0.45));
    this.shadow.setAlpha(1 - up * 0.5);

    this.tickEyes(now, !!this.turned && !this.wings.visible);

    this.fx?.tick(now);
    this.pet?.tick(now, this.pos.x, this.pos.y, this.dir, this.alpha, air);
    return finished;
  }

  /** Its eyes, its pledge's glow, and what drifts off it asleep. */
  private tickEyes(now: number, turned: boolean): void {
    if (this.look.pledge) this.pledgeMark.setAlpha(0.6 + Math.sin(now / 500) * 0.15);

    if (this.asleep && now >= this.nextZAt) {
      this.puffZ();
      this.nextZAt = now + SLEEP.zEveryMs;
    }

    // Blink now and then (and keep the eyes shut while an emote wants them closed, or the owl sleeps).
    // With its head turned it does not blink: the lids are painted on the face it wears at rest.
    if (turned) {
      this.blinkImg.setVisible(false);
      this.faceImg.setVisible(true);
      this.nextBlinkAt = Math.max(this.nextBlinkAt, now + 300);
    }
    const closed = !turned && (this.asleep || now < this.eyesClosedUntil);
    if (closed) {
      this.blinkImg.setVisible(true);
      this.faceImg.setVisible(false);
    } else if (now >= this.nextBlinkAt) {
      this.blinkImg.setVisible(true);
      this.faceImg.setVisible(false);
      if (now >= this.nextBlinkAt + 120) {
        this.blinkImg.setVisible(false);
        this.faceImg.setVisible(true);
        this.nextBlinkAt = now + 2500 + Math.random() * 5000;
      }
    } else if (!this.faceImg.visible) {
      this.blinkImg.setVisible(false);
      this.faceImg.setVisible(true);
    }
  }

  // ---------- the painted lobby's owl: a body, a head of its own, and the light it stands in ----------

  /** Draw its head, its light and its shadow apart from its body. */
  private part(): void {
    if (this.parts) return;
    const { scene } = this;
    const mk = () => scene.add.image(-FEET.x, -FEET.y, '__DEFAULT').setOrigin(0, 0).setVisible(false);
    const lights = (): OwlLights => ({ l: mk(), r: mk(), back: mk(), pool: mk(), own: mk().setBlendMode(Phaser.BlendModes.ADD) });
    const body = [mk(), mk(), mk()] as const;
    const face = mk();
    const blink = mk();
    const low = lights();
    const head = lights();
    const behind = scene.add.container(0, 0, [...body]);
    const front = scene.add.container(0, 0, [face, blink, head.l, head.r, head.back, head.pool, head.own]);
    const under = scene.add.container(0, 0, [low.l, low.r, low.back, low.pool, low.own]);
    this.pose.addAt(under, this.pose.getIndex(this.accentImg) + 1);
    this.pose.addAt(behind, this.pose.getIndex(under) + 1);
    this.pose.addAt(front, this.pose.getIndex(this.head));
    const pool = scene.add.image(0, -6, 'fx-glow').setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    const cast = scene.add.image(0, 0, shadowTexture(scene, 'cast')).setOrigin(0.11, 0.5);
    const flat = scene.add.container(0, 0, [cast]).setScale(1, 0.5);
    const contact = scene.add.image(0, 0, shadowTexture(scene, 'contact'));
    const shade = scene.add.image(0, -62, shadowTexture(scene, 'shade')).setVisible(false);
    const ground = scene.add.container(0, 0, [shade, pool, flat, contact]);
    this.addAt(ground, this.getIndex(this.shadow));
    ground.setVisible(this.shadow.visible);
    const [left, right] = ([0, 1] as const).map((side) =>
      scene.add.image(GRASS.part, 14, grassTexture(scene, side)).setOrigin((GRASS.x + GRASS.part) / GRASS.w, (GRASS.y + 14) / GRASS.h).setScale(1 / GRASS.scale),
    ) as [Phaser.GameObjects.Image, Phaser.GameObjects.Image];
    const grass = scene.add.container(0, 0, [left, right]).setVisible(false);
    this.addAt(grass, this.getIndex(this.art) + 1);
    this.shadow.setAlpha(0);
    this.parts = { grass, left, right, behind, front, under, body, face, blink, low, head, ground, shade, pool, cast, contact };
    this.drawnDir = this.dir;
    this.dressed = '';
  }

  /** Back to one drawing. */
  private unpart(): void {
    const p = this.parts;
    if (!p) return;
    this.parts = null;
    for (const c of [p.behind, p.front, p.under, p.ground, p.grass]) c.destroy();
    this.head.setPosition(0, 0).setRotation(0);
    for (const img of [this.bodyImg, this.bellyImg, this.accentImg, this.faceImg, this.blinkImg]) img.setCrop().setPosition(-FEET.x, -FEET.y).setRotation(0);
    this.stepping = null;
    this.feet?.box.setVisible(false);
    this.wearBody(this.groundSet());
    this.wings.setAlpha(1);
    for (const w of this.wingSides) w.side.setScale(w.dir, 1);
  }

  /** What its body and its head wear, each cut to its own part; changed only as they do. */
  private dress(low: readonly string[], head: readonly string[]): void {
    const p = this.parts!;
    const { look } = this;
    const at = FEET_ART[this.kindWorn()];
    const now = `${low[0]}|${head[0]}|${this.stepping ? 's' : ''}|${this.light}|${look.body}${look.belly}${look.accent}`;
    if (now === this.dressed) return;
    this.dressed = now;
    const canvas = this.scene.renderer.type === Phaser.CANVAS;
    const cut = HEAD_CUT[this.kindWorn()];
    const wear = (img: Phaser.GameObjects.Image, key: string, hex: string | null, top: number, end: number) => {
      if (canvas) img.setTexture(hex ? this.litLayer(key, hex) : this.light === 0xffffff ? key : tintedLayer(this.scene, key, hexOf(this.light)));
      else img.setTexture(key).setTint(hex ? this.inLight(hex) : this.light);
      const { realWidth: w, realHeight: h } = img.frame;
      img.setDisplaySize(OWL_W, OWL_H).setCrop(0, (top / OWL_H) * h, w, ((end - top) / OWL_H) * h);
    };
    const { layers } = this;
    const under = cut - HEAD_LAP;
    const nape = headEnd(this.kindWorn(), head[0]!);
    const foot = this.stepping ? at.top : OWL_H;
    [this.bodyImg, this.bellyImg, this.accentImg].forEach((img, i) => wear(img, low[i]!, [look.body, look.belly, look.accent][i]!, under, OWL_H));
    wear(this.faceImg, layers[3]!, null, nape, foot);
    wear(this.blinkImg, layers[4]!, null, nape, foot);
    p.body.forEach((img, i) => wear(img.setVisible(true), head[i]!, [look.body, look.belly, look.accent][i]!, 0, nape));
    wear(p.face, head[3]!, null, 0, nape);
    wear(p.blink, layers[4]!, null, 0, cut);
    this.worn = low;
  }

  /** The light laid over its body and its head: pictures of their outlines, made the first time each is worn (one a frame, over all owls). */
  private layLight(low: string, head: string, east: number, reach: number, own: number, ownTint: number): void {
    const p = this.parts!;
    const cut = HEAD_CUT[this.kindWorn()];
    const mirrored = this.drawnDir !== this.drawnFacing;
    // With the gate behind it, that is the light on it, and little comes from its sides.
    const behind = againstGate(this.pos.x, this.pos.y) * reach;
    const beside = reach * (1 - 0.65 * behind);
    const strength = { l: sideOf(mirrored ? east : 1 - east) * beside, r: sideOf(mirrored ? 1 - east : east) * beside, back: behind * (1 - 0.5 * Math.min(1, own)), pool: byPool(this.pos.x, this.pos.y), own };
    const lay = (lights: OwlLights, body: string, top: number, end: number) => {
      for (const side of LIGHT_SIDES) {
        const img = lights[side];
        const k = strength[side];
        if (k < 0.02) {
          img.setVisible(false);
          continue;
        }
        const key = litTexture(this.scene, body, side);
        if (key && img.texture.key !== key) img.setTexture(key).setDisplaySize(OWL_W, OWL_H).setCrop(0, (top / OWL_H) * img.frame.realHeight, img.frame.realWidth, ((end - top) / OWL_H) * img.frame.realHeight);
        img.setVisible(img.texture.key.startsWith(LIT_KEY)).setAlpha(k);
        if (side === 'own' && this.scene.renderer.type !== Phaser.CANVAS) img.setTint(ownTint);
      }
    };
    lay(p.low, low, cut - HEAD_LAP, OWL_H);
    lay(p.head, head, 0, headEnd(this.kindWorn(), head));
  }

  /** One frame of a painted owl with a body of its own (owlBody.ts). */
  private tickBody(now: number, dt: number, gone: number, air: Air, flying: boolean, slope: { grade: number } | null): void {
    const p = this.parts!;
    const body = this.gait!;
    const { held } = this;
    const unit = OWL_SCALE * this.size;
    const calm = this.calm();
    let pose: BodyPose;
    if (flying || held) {
      const w = held ? wingTurn(air, now - held.flapAt, held.beat) : wingTurn(air, now - this.flight.flapAt);
      const turn = w ? (w.beating ? w.turn : this.wingAt + (w.turn - this.wingAt) * Math.min(1, dt * WING.ease)) : this.wingAt;
      body.aloft(turn);
      pose = { ...AT_REST, dir: this.dir, wings: { turn, open: 1, beating: !!w?.beating }, lean: air.s === GLIDING || air.s === LIFTED ? GLIDE_LEAN * this.dir : 0 };
    } else if (calm || this.asleep) {
      body.reset();
      const breath = this.asleep && !this.calmSleep ? Math.sin((now / SLEEP.breathMs) * Math.PI) * 0.03 : Math.sin(now / 900) * 0.012;
      pose = { ...AT_REST, ...(calm && !this.asleep && !this.walk ? body.still : {}), dir: this.dir, sy: 1 + breath, rise: this.walk ? Math.abs(Math.sin(now / 140)) * 6 : 0 };
    } else {
      const left = this.walk ? Math.hypot(this.walk.to.x - this.pos.x, this.walk.to.y - this.pos.y) + (this.nextWalk ? 1000 : 0) : 0;
      pose = body.tick({ now, dt: dt * 1000, moving: this.walk !== null, left, gone, dir: this.dir, across: this.across, x: this.pos.x, roams: !this.standsOut });
    }
    this.drawnDir = pose.dir;
    const mirror = pose.dir * this.drawnFacing;

    // Its head, painted three quarters to a side: never while the look around has it.
    if (!this.lookTimers.length && (pose.way !== this.bodyWay || (pose.way !== 0 && !this.turned))) {
      if (pose.way === 0) this.endLook();
      else if (now >= this.turnAskAt || this.scene.textures.exists(turnLayers(this.kindWorn(), '3q')[0]!)) {
        this.turnAskAt = now + FLIGHT_ASK_MS;
        void loadTurnArt(this.scene, this.kindWorn());
        this.showPaintedHead('3q', pose.way * mirror);
      }
      this.bodyWay = pose.way;
    }

    // Wings out it wears its flight body; its feet are its own while it steps.
    // Nearly folded, they are the wings its own body is painted with.
    const flightSet = pose.wings && (pose.wings.open > 0.3 || pose.wings.beating) ? this.flightSet(now) : null;
    const steps = !flightSet && pose.feet !== null && this.step(now, 0, 0, pose.feet);
    if (!steps) this.standOnFeet();
    const low = flightSet ?? this.groundSet();
    const head = this.turned ?? this.layers;
    if (flightSet && this.worn !== flightSet) this.placeWings(flightSet[0]!);
    this.dress(low, head);
    this.wings.setVisible(!!flightSet);
    if (pose.wings && flightSet) {
      this.wingAt = pose.wings.turn;
      const { open } = pose.wings;
      for (const w of this.wingSides) w.side.setRotation(this.wingAt * w.dir).setScale(w.dir * (0.34 + 0.66 * open), 0.6 + 0.4 * open);
    }

    // The body about its feet; a real landing's own squash with it.
    this.lift = (air.z + pose.z) / unit;
    const build = this.standsOut ? 1 : buildOf(this.id);
    this.art.setScale(mirror * pose.sx * build, pose.sy * build);
    this.art.y = -this.lift - pose.rise;
    this.art.rotation = pose.lean + (slope ? -Math.atan(slope.grade) * SLOPE_LEAN : 0);

    // Its head about its neck, and what hangs loose about the middle of what it hangs from.
    const neck = { x: this.anchors.neck.x - FEET.x, y: HEAD_CUT[this.kindWorn()] - FEET.y };
    const about = (c: Phaser.GameObjects.Container, by: { x: number; y: number; rot: number }) => {
      const r = by.rot * mirror;
      c.setPosition(neck.x + by.x * mirror - neck.x * Math.cos(r) + neck.y * Math.sin(r), neck.y + by.y - neck.x * Math.sin(r) - neck.y * Math.cos(r)).setRotation(r);
    };
    for (const c of [p.behind, p.front, this.head]) about(c, pose.head);
    hang(this.accentImg, { x: neck.x, y: 190 - FEET.y }, pose.late, mirror, 0.55);
    hang(p.body[2], { x: neck.x, y: 62 - FEET.y }, pose.late, mirror, 0.4);

    // The light it stands in, and the light it carries.
    const tone = (((this.light >> 16) & 255) * 0.3 + ((this.light >> 8) & 255) * 0.59 + (this.light & 255) * 0.11) / 255;
    const reach = gateReach(this.pos.x, this.pos.y) * Math.max(0.4, Math.min(1, (tone - 0.82) / 0.1));
    const want = this.glow?.strength ?? 0;
    this.glowAt += (want - this.glowAt) * Math.min(1, dt * 4);
    const own = this.glowAt * (calm ? 1 : 1 + 0.05 * Math.sin(now / 430));
    // In the gate itself there is light enough: any more and its own colours would go.
    const ease = 1 - 0.7 * Math.max(0, Math.min(1, (1250 - this.pos.y) / 450));
    this.layLight(low[0]!, head[0]!, fromEast(this.pos.x), reach, ((this.standsOut ? 0.34 : 0.07) * reach + 0.3 * own) * ease, this.glow?.tint ?? 0xffe2a0);

    // Its shadow: dark and small right under it, and a long soft one away from the gate; both leave it as it goes up.
    const ground = this.groundUnder(this.pos, air.z);
    const high = air.z - ground + pose.z + pose.rise * unit;
    const up = Math.min(1, high / 90);
    const angle = shadowAngle(this.pos.x, this.pos.y);
    p.ground.setPosition(0, -ground / unit);
    // On the gold path a dark patch would be a stain: what is under it there is small and light.
    const g = this.grassy;
    p.contact.setScale((1 - 0.35 * up) * (0.78 + 0.22 * g) * pose.sx, (1 - 0.35 * up) * (0.78 + 0.22 * g) * pose.sx).setAlpha((1 - 0.7 * up) * (0.62 + 0.38 * g));
    p.cast.setRotation(Math.atan2(Math.sin(angle) * 2, Math.cos(angle)))
      .setPosition((Math.cos(angle) * high * 0.5) / unit, (Math.sin(angle) * high * 0.6) / unit)
      .setAlpha((1 - 0.5 * up) * (0.62 + 0.38 * g) * (0.35 + 0.65 * reach) * (1 - 0.6 * Math.min(1, own)));
    // The grass it stands in, parting as it steps.
    this.grassy += ((this.bare ? 0 : grassOn(this.groundTint)) - this.grassy) * Math.min(1, dt * 9);
    const blades = grassAt(now, this.pos.x, pose.feet ? 1 : 0, Math.max(0, high - 6), calm);
    const shown = this.grassy * blades.shown * (ground > 0 ? 0 : 1);
    p.grass.setVisible(shown > 0.02 && this.shadow.visible).setScale(mirror, 1).setAlpha(shown);
    p.left.setRotation(blades.left);
    p.right.setRotation(blades.right);
    p.shade.setVisible(this.standsOut && g > 0.02).setAlpha(0.68 * g * (1 - 0.5 * up));
    p.pool.setVisible(own > 0.02);
    if (own > 0.02) p.pool.setTint(this.glow?.tint ?? 0xffe2a0).setDisplaySize(420, 190).setAlpha(0.42 * own * (1 - 0.4 * up));

    this.tickEyes(now, !!this.turned);
    if (pose.shut && !this.turned) {
      this.blinkImg.setVisible(true);
      this.faceImg.setVisible(false);
    }
    p.face.setVisible(this.faceImg.visible);
    p.blink.setVisible(this.blinkImg.visible);
  }
  private turnAskAt = 0;

  /** Down on the floor or a perch `z` above it: the squash starts, and a hard landing kicks up dust round its feet. */
  private land(now: number, z: number): void {
    this.landedAt = now;
    this.landedHard = landingHardness(this.falling);
    this.gait?.landed(this.landedHard);
    this.falling = 0;
    if (this.landedHard < LANDING.dust || this.calm() || !this.scene) return;
    const dust = this.scene.add
      .particles(this.x, this.y - z, symbolTexture(this.scene, 'puff'), {
        emitting: false,
        speed: { min: 30, max: 90 * this.landedHard },
        angle: { min: 160, max: 380 },
        scale: { start: 0.35, end: 1.1 },
        alpha: { start: 0.55, end: 0 },
        lifespan: { min: 350, max: 600 },
        tint: [0xe9e4da, 0xd8d2c8],
        emitZone: { type: 'random', source: new Phaser.Geom.Ellipse(0, 0, 70, 10) } as Phaser.Types.GameObjects.Particles.EmitZoneData,
      })
      .setDepth(this.depth + 1);
    dust.explode(Math.round(4 + 6 * this.landedHard));
    this.scene.time.delayedCall(800, () => dust.destroy());
  }

  override destroy(fromScene?: boolean): void {
    for (const t of this.lookTimers.splice(0)) t.remove(false);
    this.destroyed = true;
    for (const z of this.zs.splice(0)) this.scene?.tweens.killTweensOf(z);
    this.scene?.tweens.killTweensOf(this.pose);
    this.fx?.destroy();
    this.fx = null;
    this.pet?.destroy();
    this.pet = null;
    super.destroy(fromScene);
  }
}
