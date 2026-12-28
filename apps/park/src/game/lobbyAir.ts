/**
 * The new lobby's warm air (`m3-lobby`, its `rising-air`): the tree breathes out of a crack in the path, and its
 * breath carries what has fallen, petals and a feather or two, round and up to the shut buds, each of which glimmers
 * as one comes to it. So an owl sees where the air rises, and what it is for, before it stands in it; one that rides
 * it goes up among them.
 *
 * In calm motion the crack and its light are there, and nothing flies.
 */
import Phaser from 'phaser';
import { LOBBY3_LAMPS, LOBBY3_LAYERS, lobbyPiece, rectCenter, type LampFrameName, type Vec2 } from '@owl-park/shared';
import { onCanvas, hexOf, tintedTexture } from './canvasTint';
import { lampImage, ready as lampsReady } from './lampBell';
import { cutTuft } from './lobbyGrass';

const AIR = rectCenter(lobbyPiece('rising-air').rect);
/** The crack it comes out of (room px). */
export const LOBBY3_VENT: Vec2 = { x: AIR.x, y: AIR.y + 60 };
/** One thing's way up: how long it takes (ms), how many turns, how wide the spiral is at its foot and its top (room px), how high it is before it leaves for its bud, and from what share of the way. */
export const RIDE = { ms: 9000, turns: 2.6, foot: 34, top: 128, high: 560, leaves: 0.66 } as const;
/** The buds the air reaches: places of LOBBY3_LAMPS. */
export const FED: readonly number[] = [0, 5, 1, 4, 2, 6];
const RIDERS: readonly LampFrameName[] = ['blossom-2', 'feather-1', 'blossom-3', 'blossom-0', 'blossom-2', 'feather-4', 'blossom-1', 'blossom-3'];
const GOLD = 0xffdf9a;
/** The column of light, wide at its top (room px). */
const COLUMN = { w: 300, h: 760 } as const;

/** Where a rider is a share `t` of the way up (0 to 1), its spiral begun at `turn` (radians), on its way to the bud at `to`: and whether it is on the far side of the column. */
export function rideAt(t: number, turn: number, to: Vec2): { x: number; y: number; far: boolean } {
  const up = Math.min(1, t / RIDE.leaves);
  const a = turn + t * RIDE.turns * Math.PI * 2;
  const r = RIDE.foot + (RIDE.top - RIDE.foot) * up;
  const on = { x: LOBBY3_VENT.x + r * Math.cos(a), y: LOBBY3_VENT.y - RIDE.high * up + r * 0.26 * Math.sin(a) };
  const off = Math.max(0, (t - RIDE.leaves) / (1 - RIDE.leaves));
  const k = off * off * (3 - 2 * off);
  return { x: on.x + (to.x - on.x) * k, y: on.y + (to.y - on.y) * k, far: Math.sin(a) < 0 };
}

export class LobbyAir {
  private readonly riders: Array<{ img: Phaser.GameObjects.Image; size: number; turn: number; from: number; round: number }> = [];
  private readonly glow: Phaser.GameObjects.Image[] = [];
  private vent: Phaser.GameObjects.Image | null = null;

  constructor(
    scene: Phaser.Scene,
    private readonly opts: { calm: () => boolean; /** One has come to the bud at this place. */ reached: (place: number) => void },
  ) {
    const light = (key: string) => (onCanvas(scene) ? tintedTexture(scene, key, hexOf(GOLD)) : key);
    const add = (x: number, y: number, w: number, h: number, key: string, depth: number) => {
      const img = scene.add.image(x, y, light(key)).setDisplaySize(w, h).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth).setAlpha(0);
      if (!onCanvas(scene)) img.setTint(GOLD);
      this.glow.push(img);
      return img;
    };
    if (scene.textures.exists(LOBBY3_LAYERS.tufts)) this.vent = cutTuft(scene, 'vent').setPosition(LOBBY3_VENT.x, LOBBY3_VENT.y).setDepth(-0.74);
    // The far half of the column behind an owl in it, the near half in front.
    const column = columnTexture(scene);
    add(LOBBY3_VENT.x, LOBBY3_VENT.y, COLUMN.w, COLUMN.h, column, LOBBY3_VENT.y - 70).setOrigin(0.5, 1);
    add(LOBBY3_VENT.x, LOBBY3_VENT.y, COLUMN.w * 0.6, COLUMN.h, column, LOBBY3_VENT.y + 70).setOrigin(0.5, 1);
    add(LOBBY3_VENT.x, LOBBY3_VENT.y, 300, 110, 'fx-glow', -0.73);
    if (!lampsReady(scene)) return;
    RIDERS.forEach((name, i) => {
      const img = lampImage(scene, name, { x: 60, y: 60 }).setOrigin(0.5).setVisible(false);
      this.riders.push({ img, size: img.scaleX * (name.startsWith('feather') ? 0.86 : 0.62 + 0.1 * (i % 3)), turn: i * 2.4, from: i / RIDERS.length, round: -1 });
    });
  }

  /** One frame; `lit` is how lit the room is there (0 to 1). */
  tick(now: number, lit: number): void {
    const calm = this.opts.calm();
    const breath = calm ? 0.7 : 0.72 + 0.28 * Math.sin(now / 900);
    const [far, near, pool] = this.glow;
    far?.setAlpha(0.5 * breath * lit);
    near?.setAlpha(0.26 * breath * lit);
    pool?.setAlpha(0.5 * breath * lit);
    this.vent?.setAlpha(lit);
    for (const [i, r] of this.riders.entries()) {
      const at = now / RIDE.ms + r.from;
      const round = Math.floor(at);
      const t = at - round;
      const place = FED[(round * 3 + i) % FED.length]!;
      const shown = !calm && lit > 0.02;
      if (r.round >= 0 && round !== r.round && shown) this.opts.reached(FED[(r.round * 3 + i) % FED.length]!);
      r.round = round;
      r.img.setVisible(shown);
      if (!shown) continue;
      const lamp = LOBBY3_LAMPS[place]!;
      const p = rideAt(t, r.turn, { x: lamp.x, y: lamp.y + 120 * lamp.size });
      const fade = Math.min(1, t * 9, (1 - t) * 7);
      r.img
        .setPosition(p.x, p.y)
        .setAlpha(fade * lit)
        .setAngle((now / 14 + i * 77) % 360)
        .setScale(r.size * (p.far ? 0.86 : 1.06), r.size * (0.62 + 0.38 * Math.abs(Math.sin(now / 420 + i))))
        .setDepth(t > RIDE.leaves ? 1300 : LOBBY3_VENT.y + (p.far ? -60 : 80));
    }
  }
}

/** How much of the column's height its foot fades in over. */
const FOOT = 0.16;

/** A column of light: strongest low down, soft at its sides, wider and gone at its top, with a few finer streams in it. */
function columnTexture(scene: Phaser.Scene): string {
  const key = 'lobby-column';
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 240;
  const g = c.getContext('2d')!;
  for (let y = 0; y < c.height; y++) {
    const up = 1 - y / c.height;
    // Its foot goes out into the pool of light on the ground, round and soft, never along a line.
    const foot = Math.min(1, up / FOOT);
    const half = (12 + 34 * up ** 0.7) * Math.sqrt(foot * (2 - foot));
    const a = foot * foot * (3 - 2 * foot) * (1 - up) ** 0.9;
    if (half < 0.5) continue;
    const f = g.createLinearGradient(48 - half, 0, 48 + half, 0);
    for (const [t, k] of [[0, 0], [0.18, 0.5], [0.3, 0.32], [0.5, 0.6], [0.68, 0.3], [0.84, 0.46], [1, 0]] as const) f.addColorStop(t, `rgba(255, 255, 255, ${(k * a).toFixed(3)})`);
    g.fillStyle = f;
    g.fillRect(48 - half, y, 2 * half, 1);
  }
  scene.textures.addCanvas(key, c);
  return key;
}
