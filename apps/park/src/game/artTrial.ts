/**
 * An art trial (`?art=hollow`): a generated painting the owner walks before it becomes the room's look.
 * Its picture ships with the build in public/art like every other piece, so it loads from the park itself
 * and the page policy is the same on every page; every page that does not ask for it draws the room as it is.
 *
 * `hollow` (Nov 9): the Great Hollow (`m3-hall`) painted whole by Higgsfield from a picture of the room's
 * own oval, floor edge, doorways and idol spots, laid over the room's drawn floor and wall: under its
 * doorways, idols, roots, floor edge and owls, so where an owl can walk and every way out read as before.
 * The owner asked for it to be copied into the game on Nov 9, and on Nov 10 made it the room's look for
 * everyone: every page draws it in the Great Hollow, and `?art=old` draws the room as it was.
 *
 * Repainted on Nov 15 (OP-418), from a guide of the room's ways, idol pedestals and vote stones, so each
 * corner reads as the realm its doors lead to and every doorway is painted where the way out is. The
 * doorways the room stuck on over the old painting (`paints`) are put away once the new one is drawn.
 */
import type Phaser from 'phaser';
import { LOBBY3_FLOOR_ART, LOBBY3_ID, type RoomDef } from '@owl-park/shared';
import { publishedArtUrl } from './art';
import { OLD_ART } from './artLooks';
import { BOWL_DEPTH } from './bowlView';
import { tintImage } from './canvasTint';
import { BOX_LOOK } from './sizeBoxes';
import { EDGE_DEPTH } from './edgeView';

export interface ArtTrial {
  /** The room it paints. */
  room: string;
  /** Its art key: one picture of the whole room in public/art (`<key>.webp`), stretched to the room's size. */
  key: string;
  /** The colour the picture has along its edges: what a camera drawn back past the room shows round it (townView.ts). */
  beyond: string;
  /** A light the picture is drawn in (multiplied by it), where it is painted brighter than what stands on it reads against. */
  tint?: number;
  /**
   * The room's pieces (RoomPiece.id) the picture paints itself, in their places: put away once it is
   * drawn, so a doorway is not drawn twice, once painted and once stuck on over it. Where the picture
   * does not arrive they stand as before, and every way out still has its doorway.
   */
  paints?: readonly string[];
  /**
   * Its picture is still to be painted (the new lobby's floor): until `<key>.webp` ships, the room is drawn
   * as it is with the picture's box over it, its name and size on it (sizeBoxes.ts), and once the file
   * ships it is drawn like any other, with no code change.
   */
  untilArt?: true;
}

/**
 * The light the Great Hollow's painting is drawn in (OP-370). The picture is painted bright, its floor
 * lit to near white along the rings, and the owner's audit of Nov 12 read that as glare that flattens
 * the room. Drawn about an eighth darker, a little more from the blue than the red so it stays warm,
 * the owls, the feather trail, the leaf piles and the signs stand off it. One number: `0xffffff` is
 * the picture as it was painted, and `?arttint=<rrggbb>` tries another on any page.
 *
 * TODO-DOCS (OP-370): docs/ART-PIPELINE.md's note on the Great Hollow's painting gains the light it is
 * drawn in and the `?arttint` address for trying another.
 */
export const HOLLOW_LIGHT = 0xddd2c6;

/**
 * What the Great Hollow's painting (OP-418, Nov 15) paints in its wall: every way's doorway in its own
 * realm's look (the knothole up, the trunk's door, the hatch, each Commons' realm door and course gate),
 * and the course gate grown over with roots. The root runs across the floor are perches, drawn over it.
 * The trunk's door grew over on Nov 21 (D5) and has no piece to put away any more; the painting still
 * shows it at the front until it is painted again.
 */
export const HOLLOW_PAINTS: readonly string[] = [
  'knothole',
  'to-grove-door',
  'course-grove-door',
  'to-market-door',
  'course-market-door',
  'root-hatch',
  'course-ink-door',
  'to-ink-door',
  'course-glass-grown',
  'to-glass-door',
];

export const ART_TRIALS: Record<string, ArtTrial> = {
  hollow: { room: 'm3-hall', key: 'hollow-painted', beyond: '#0e0a06', tint: HOLLOW_LIGHT, paints: HOLLOW_PAINTS },
  // The new lobby (lobbyPlan.ts, the New Year's plan): its floor painted whole, the warm paper ground of the brief round its edges.
  lobby: { room: LOBBY3_ID, key: LOBBY3_FLOOR_ART, beyond: '#f5eddf', untilArt: true },
};

/** Drawn over the room's own floor and wall, under everything drawn on them. */
export const TRIAL_DEPTH = (BOWL_DEPTH.lines + EDGE_DEPTH.litter) / 2;

/** The trials the owner kept: drawn in their room on every page unless it asks for `?art=old`. */
export const DEFAULT_ART_TRIALS: readonly string[] = ['hollow', 'lobby'];

/** The painting this page draws in `room`, if any: the trial `?art=<trial>` names, else a kept one, none on `?art=old`. */
export function artTrialFor(search: string, room: string): ArtTrial | null {
  const asked = new URLSearchParams(search).get('art') ?? '';
  if (asked === OLD_ART) return null;
  const named = Object.hasOwn(ART_TRIALS, asked) ? ART_TRIALS[asked] : undefined;
  if (named?.room === room) return named;
  const kept = DEFAULT_ART_TRIALS.map((t) => ART_TRIALS[t]).find((t) => t?.room === room);
  return kept ?? null;
}

/** What shows past the room's edges with this page's painting (ArtTrial.beyond): none for a room without one, or one still waiting for its file. */
export function trialBeyond(search: string, room: string, shipped: (key: string) => boolean = (key) => publishedArtUrl(key) !== null): string | null {
  const trial = artTrialFor(search, room);
  return trial && shipped(trial.key) ? trial.beyond : null;
}

function loadPicture(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** The trial drawn in a room puts away the pieces its picture paints: each named by its piece (ambience.ts) and in `paints`. */
export function hidePaintedPieces(trial: ArtTrial, pieces: readonly Phaser.GameObjects.Image[]): number {
  const painted = new Set(trial.paints ?? []);
  let n = 0;
  for (const img of pieces) {
    if (img.name && painted.has(img.name)) {
      img.setVisible(false);
      n++;
    }
  }
  return n;
}

/** Draws this page's art trial over `room` once its picture arrives; whether it was drawn. */
export async function drawArtTrial(scene: Phaser.Scene, room: RoomDef, search: string = globalThis.location?.search ?? ''): Promise<boolean> {
  const trial = artTrialFor(search, room.id);
  const url = trial ? publishedArtUrl(trial.key) : null;
  if (trial && !url && trial.untilArt) drawTrialBox(scene, trial, room);
  if (!trial || !url) return false;
  const key = `art-trial-${trial.key}`;
  if (!scene.textures.exists(key)) {
    const img = await loadPicture(url);
    if (!img || !scene.sys.isActive()) return false;
    if (!scene.textures.exists(key)) scene.textures.addImage(key, img);
  }
  const picture = scene.add.image(0, 0, key).setOrigin(0).setDisplaySize(room.size.w, room.size.h).setDepth(TRIAL_DEPTH);
  const tint = trialTint(trial, search);
  if (tint !== undefined) tintImage(scene, picture, key, tint);
  return true;
}

/** The words on a picture's box while it waits for its file: its name and the size it is drawn at. */
export function trialBoxLabel(trial: Pick<ArtTrial, 'key'>, room: Pick<RoomDef, 'size'>): string {
  return `${trial.key}  ${room.size.w}×${room.size.h}`;
}

/** A picture still to be painted (ArtTrial.untilArt): its box round the whole room, as a screen's size box is outlined, and its words in the top left corner. */
function drawTrialBox(scene: Phaser.Scene, trial: ArtTrial, room: RoomDef): void {
  const look = BOX_LOOK.screen;
  scene.add
    .rectangle(0, 0, room.size.w, room.size.h)
    .setOrigin(0)
    .setStrokeStyle(6, Number.parseInt(look.edge.slice(1), 16), 1)
    .setDepth(TRIAL_DEPTH);
  scene.add
    .text(24, 24, trialBoxLabel(trial, room), { fontFamily: 'system-ui, sans-serif', fontSize: '40px', fontStyle: 'bold', color: '#c9d6ee', backgroundColor: 'rgba(7, 18, 42, 0.78)', padding: { x: 10, y: 6 } })
    .setDepth(TRIAL_DEPTH);
}

/** The light a trial's picture is drawn in on this page: its own, or one tried from the address (`?arttint=<rrggbb>`, for a look before it is kept). */
export function trialTint(trial: ArtTrial, search: string): number | undefined {
  const asked = new URLSearchParams(search).get('arttint');
  if (asked && /^[0-9a-f]{6}$/i.test(asked)) return Number.parseInt(asked, 16);
  return trial.tint;
}
