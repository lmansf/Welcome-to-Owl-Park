import { describe, expect, it } from 'vitest';
import { KIT_DEMOS, KIT_PREVIEWS } from '../rooms/kit';
import { ROOMS } from '../rooms/index';
import { KIT_FLOOD_OVER, KIT_MID_STRETCH, KIT_SCENE_SPAN, KIT_STAND_SINK, kitArtKeys, kitCells, kitCost, kitDrawPlan, kitPerches, kitProblems, kitRoom, kitSceneProblems, kitSceneSpans, kitTiles, midFill, rowOfPiece, rowTop, walkedAt, withRow, type KitDraw } from './kit';
import { KIT_ART, KIT_KEY, KIT_PALETTE, drawOps, kitGroup, kitMotifs, kitPlaceholder, periodShifts, shiftOp, type KitOp } from './kitArt';
import { KIT_CATALOG } from './kitCatalog';
import { raster } from './raster';
import { ROOM_W, type RoomDef, type RoomKit } from './room';

/** Every room built from the kit: the registry's own (none yet), the demos that stand in for painted rooms and the rooms laid out ahead (the plaza). */
const KIT_ROOMS: readonly RoomDef[] = [...Object.values(ROOMS).filter((r) => r.kit), ...Object.values(KIT_DEMOS), ...Object.values(KIT_PREVIEWS)];

const GROUND = 770;

/** A small kit room for the rule's own cases: a floor from 100 to 1500, drawn as `kit` says. */
function room(kit: Partial<RoomKit>, extra: Partial<RoomDef> = {}): RoomDef {
  const k: RoomKit = { ground: GROUND, paths: [{ id: 'floor', x0: 100, x1: 1500, top: 0, cap: 'kit-plank-mid' }], ...kit };
  return kitRoom({
    id: 'kit-case',
    size: { w: ROOM_W, h: 900 },
    mood: 'hub',
    walkable: [
      [
        { x: 100, y: GROUND - 4 },
        { x: 1500, y: GROUND - 4 },
        { x: 1500, y: GROUND + 4 },
        { x: 100, y: GROUND + 4 },
      ],
    ],
    perches: kitPerches(k),
    spawns: { default: { x: 800, y: GROUND } },
    doors: [],
    ...extra,
    kit: k,
  });
}

describe('the barrier rule (OP-234)', () => {
  it('runs over every kit room: a drawn ledge or path an owl cannot reach, or that leads nowhere, has a barrier at its foot', () => {
    expect(KIT_ROOMS.length).toBeGreaterThan(0);
    for (const r of KIT_ROOMS) expect(kitProblems(r), r.id).toEqual([]);
  });

  it('passes a room whose floor is drawn as far as owls walk and whose ledges are all reached', () => {
    expect(kitProblems(room({ ledges: [{ id: 'low', x0: 700, x1: 800, top: 60, cap: 'kit-plank-mid' }] }))).toEqual([]);
  });

  it('asks for a barrier under a ledge no owl reaches', () => {
    const high = room({ ledges: [{ id: 'high', x0: 700, x1: 800, top: 500, cap: 'kit-plank-mid' }] });
    expect(kitProblems(high)).toEqual(['ledge high is drawn where no owl reaches it, with no barrier at its foot']);
    const barred = room({ ledges: [{ id: 'high', x0: 700, x1: 800, top: 500, cap: 'kit-plank-mid' }], barriers: [{ id: 'roots', x0: 690, x1: 810, top: 0, piece: 'kit-under-barrier-roots' }] });
    expect(kitProblems(barred)).toEqual([]);
  });

  it('asks for a barrier at the foot of a ledge drawn but not stood on', () => {
    const shelf = { id: 'shelf', x0: 300, x1: 420, top: 80, cap: 'kit-plank-single', perch: false as const };
    expect(kitProblems(room({ ledges: [shelf] }))).toEqual(['ledge shelf is drawn where no owl reaches it, with no barrier at its foot']);
    expect(kitProblems(room({ ledges: [shelf], barriers: [{ id: 'rope', x0: 300, x1: 420, top: 80, piece: 'kit-barrier-rope' }] }))).toEqual([]);
    // A barrier beside the ledge is not at its foot.
    expect(kitProblems(room({ ledges: [shelf], barriers: [{ id: 'rope', x0: 500, x1: 600, top: 0, piece: 'kit-barrier-rope' }] }))).toHaveLength(1);
  });

  it('asks for a barrier where a path is drawn past the end of the walk, unless a doorway stands there', () => {
    const long = { paths: [{ id: 'floor', x0: 0, x1: ROOM_W, top: 0, cap: 'kit-plank-mid' }] };
    expect(kitProblems(room(long))).toEqual([
      'path floor leads nowhere west of x 100: no barrier or doorway at the end of the walk',
      'path floor leads nowhere east of x 1500: no barrier or doorway at the end of the walk',
    ]);
    const railed = { ...long, barriers: [{ id: 'w', x0: 20, x1: 120, top: 0, piece: 'kit-fence-section' }] };
    expect(kitProblems(room(railed))).toEqual(['path floor leads nowhere east of x 1500: no barrier or doorway at the end of the walk']);
    const door = { id: 'out', rect: { x: 1460, y: 750, w: 60, h: 40 }, to: { room: 'hub', spawn: 'default' }, top: 0 };
    expect(kitProblems(room(railed, { doors: [door] }))).toEqual([]);
  });

  it('asks for a barrier across a path no owl walks', () => {
    const upper = { id: 'gallery', x0: 200, x1: 600, top: 300, cap: 'kit-plank-mid' };
    const paths = [{ id: 'floor', x0: 100, x1: 1500, top: 0, cap: 'kit-plank-mid' }, upper];
    expect(kitProblems(room({ paths }))).toEqual(['path gallery is drawn where no owl walks, with no barrier at its foot']);
    expect(kitProblems(room({ paths, barriers: [{ id: 'bar', x0: 380, x1: 500, top: 300, piece: 'kit-fence-section' }] }))).toEqual([]);
  });

  it('asks that the floor owls walk is drawn, and that every key, tread and doorway is the kit\'s and the room\'s', () => {
    expect(kitProblems(room({ paths: [{ id: 'floor', x0: 100, x1: 700, top: 0, cap: 'kit-plank-mid' }] }))[0]).toMatch(/^the floor at x 7\d\d is walked but not drawn$/);
    expect(kitProblems(room({ surfaces: [{ id: 's', texture: 'kit-tex-chrome', rect: { x: 0, y: 0, w: 10, h: 10 } }] }))).toEqual(["kit-tex-chrome is not in the kit's catalogue (KIT_ART)"]);
    expect(kitProblems(room({ surfaces: [{ id: 's', texture: 'tree-l4-0-back', rect: { x: 0, y: 0, w: 10, h: 10 } }] }))).toEqual(['tree-l4-0-back is not a kit key (kit-<group>-<name>)']);
    expect(kitProblems(room({ stairs: [{ id: 'st', treads: ['nope'] }] }))).toEqual(["stair st's tread nope is no ledge"]);
    expect(kitProblems(room({ doors: [{ door: 'nope', piece: 'kit-doorway-stone' }] }))).toEqual(['door piece kit-doorway-stone stands at nope, which is no doorway of the room']);
  });

  it('finds the stretches an owl walks along a height', () => {
    const r = room({});
    expect(walkedAt(r, GROUND, 0, 0, ROOM_W)).toEqual([[100, 1500]]);
    expect(walkedAt(r, GROUND, 50, 0, ROOM_W)).toEqual([]);
  });
});

describe('the story rule (the owner, 2026-11-03; docs/TREE_STYLE.md section 8)', () => {
  const bench = { id: 'bench', piece: 'kit-high-cloud-bench', x: 400, top: 0 };
  const pole = { id: 'pole', piece: 'kit-high-lantern-pole', x: 520, top: 0 };
  const sign = { id: 'sign', piece: 'kit-high-sign-board', x: 1300, top: 0 };

  it('runs over every kit room: every prop is in one scene with a one-line story, each group close and apart', () => {
    for (const r of KIT_ROOMS) {
      expect(kitSceneProblems(r), r.id).toEqual([]);
      const grouped = (r.kit?.scenes ?? []).flatMap((sc) => sc.props).sort();
      expect(grouped, r.id).toEqual((r.kit?.props ?? []).map((p) => p.id).sort());
      for (const sc of r.kit?.scenes ?? []) expect(sc.story.length, `${r.id} ${sc.id}`).toBeGreaterThan(20);
    }
  });

  it('asks what story a prop tells when it belongs to no scene', () => {
    expect(kitSceneProblems(room({ props: [bench] }))).toEqual(['prop bench belongs to no scene: what story does it tell?']);
  });

  it('refuses a scene spread along the walk like a catalogue row', () => {
    const row = room({ props: [bench, pole, sign], scenes: [{ id: 'row', story: 'A bench, a lantern and a sign along the walk.', props: ['bench', 'pole', 'sign'] }] });
    const [span] = kitSceneSpans(row);
    expect(span!.x1 - span!.x0).toBeGreaterThan(KIT_SCENE_SPAN);
    expect(kitSceneProblems(row)).toEqual([expect.stringMatching(/^scene row runs \d+ px, more than 720: a row, not a scene$/)]);
  });

  it('passes small groups with room around them, and refuses two that run into each other', () => {
    const apart = room({
      props: [bench, pole, sign],
      scenes: [
        { id: 'rest', story: 'A bench under a lantern, looking out over the crowns.', props: ['bench', 'pole'] },
        { id: 'notice', story: 'A sign where the walk ends, saying it ends.', props: ['sign'] },
      ],
    });
    expect(kitSceneProblems(apart)).toEqual([]);
    const close = room({
      props: [bench, { ...sign, x: 600 }],
      scenes: [
        { id: 'rest', story: 'A bench under a lantern, looking out over the crowns.', props: ['bench'] },
        { id: 'notice', story: 'A sign where the walk ends, saying it ends.', props: ['sign'] },
      ],
    });
    expect(kitSceneProblems(close)).toEqual([expect.stringMatching(/^scenes rest and notice run into each other/)]);
  });

  it('keeps a story to one line, and a prop to one scene', () => {
    const r = room({
      props: [bench],
      scenes: [
        { id: 'a', story: 'A bench.\nAnd more.', props: ['bench'] },
        { id: 'b', story: 'The same bench again, in a second scene.', props: ['bench', 'stool'], about: ['gate'] },
      ],
    });
    expect(kitSceneProblems(r)).toEqual([
      "scene a's story is not one line of at most 140 characters",
      'prop bench is in two scenes, a and b',
      'scene b groups stool, which is no prop of the room',
      'scene b is about gate, which is no doorway, barrier or ledge of the room',
      expect.stringMatching(/^scenes a and b run into each other/),
    ]);
  });
});

describe.each(Object.keys(KIT_DEMOS))('the %s demo drawn from the kit (OP-234)', (id) => {
  const kit = KIT_DEMOS[id]!;
  const painted = ROOMS[id]!;

  it("keeps the painted level's doorways, spawns and ledges", () => {
    expect(kit.doors).toEqual(painted.doors);
    expect(kit.spawns).toEqual(painted.spawns);
    expect(kit.perches).toEqual(painted.perches);
  });

  it("keeps the painted level's size, floor and everything the room server checks", () => {
    for (const field of ['id', 'map', 'gated', 'owlScale', 'size', 'walkable', 'mood'] as const) expect(kit[field], field).toEqual(painted[field]);
    expect(kit.spots).toEqual(painted.spots);
    expect(kit.places).toEqual(painted.places);
  });

  it('draws a piece at every doorway and every ledge', () => {
    const plan = kitDrawPlan(kit);
    for (const d of kit.doors) expect(plan.some((p) => p.role === 'door' && p.id === d.id), d.id).toBe(true);
    const stairOf = new Map((kit.kit?.stairs ?? []).flatMap((s) => s.treads.map((t) => [t, s.id] as const)));
    for (const p of kit.perches ?? []) expect(plan.some((d) => ((d.role === 'ledge' || d.role === 'hill') && d.id === p.id) || (d.role === 'stair' && d.id === stairOf.get(p.id))), p.id).toBe(true);
  });

  it("signs every way not open yet over a barrier the kit draws there", () => {
    const drawn = kitDrawPlan(kit).filter((d) => d.role === 'barrier');
    for (const b of kit.barriers ?? []) expect(drawn.some((d) => d.x < b.x + b.w && b.x < d.x + d.w), b.id).toBe(true);
  });

  it('draws no foreground overlay of painted art', () => {
    expect(kit.foregrounds).toBeUndefined();
  });

  it('fades a backdrop over its neighbour where one painting meets another, so no screen edge shows as a cut', () => {
    // A slower tile is drawn bigger than its screen (tilePlacement), so neighbours overlap and the one drawn later lies on top.
    const tiles = kit.backgrounds ?? [];
    tiles.forEach((later, j) => {
      tiles.slice(0, j).forEach((earlier) => {
        if ((earlier.rate ?? 1) !== (later.rate ?? 1) || earlier.key === later.key || Math.abs(earlier.x - later.x) !== ROOM_W) return;
        const side = later.x > earlier.x ? 'left' : 'right';
        expect(later.fade?.[side] ?? 0, `${later.key} at ${later.x} over ${earlier.key}`).toBeGreaterThan(0);
      });
    });
  });
});

describe('the l4 demo drawn from the kit (OP-234)', () => {
  const kit = KIT_DEMOS['l4']!;

  it('draws its backdrops as the room tiles, with parallax rates and fades like the painted layers (sky, far, and a middle layer on screen 1 only, as the target has)', () => {
    expect(kit.backgrounds?.map((t) => t.rate)).toEqual([0.5, 0.5, 0.6, 0.6, 0.75]);
    expect(kit.foregrounds).toBeUndefined();
    expect(kit.background).toBe('kit-high-sky-b');
  });
});

describe('the kit draw plan (OP-234)', () => {
  const draw = (d: Partial<KitDraw>): KitDraw => ({ key: 'kit-tex-bark', x: 0, y: 0, w: 256, h: 256, tile: 'xy', layer: 'back', role: 'surface', id: 's', ...d });

  it('repeats a texture from the room origin, so two surfaces of it side by side line up', () => {
    const cells = kitCells(draw({ x: 400, y: 50, w: 300, h: 100 }));
    expect(cells.map((c) => [c.x, c.y])).toEqual([
      [0, 0],
      [512, 0],
    ]);
    expect(cells[0]!.crop).toEqual({ x: 400, y: 50, w: 112, h: 100 });
    expect(cells[1]!.crop).toEqual({ x: 0, y: 50, w: 188, h: 100 });
    // Covering the box exactly, no more.
    const area = cells.reduce((n, c) => n + c.crop.w * c.crop.h, 0);
    expect(area).toBe(300 * 100);
  });

  it("lays a run's middle piece art to art, a whole number of whole copies fitted to the run", () => {
    // kit-plank-mid is 320 wide, its art from x 14 to 306 (292 wide): a run of 900 takes three copies, each stretched to 300.
    const cells = kitCells(draw({ key: 'kit-plank-mid', tile: 'x', x: 100, y: 700, w: 900, h: 120 }));
    const k = 900 / (3 * 292);
    expect(cells.map((c) => c.x)).toEqual([100 - 14 * k, 100 + (292 - 14) * k, 100 + (584 - 14) * k]);
    expect(cells.every((c) => c.y === 700 && c.h === 120 && c.w === 320 * k)).toBe(true);
    expect(cells.every((c) => c.crop.w === 320 && c.crop.h === 120)).toBe(true);
    // The art of the first starts at the run's start and that of the last ends at its end.
    expect(cells[0]!.x + 14 * k).toBe(100);
    expect(cells[2]!.x + 306 * k).toBeCloseTo(1000, 9);
  });

  it('draws a piece that does not repeat to its box', () => {
    expect(kitCells(draw({ key: 'kit-doorway-stone', tile: 'none', x: 5, y: 6, w: 240, h: 320 }))).toEqual([{ x: 5, y: 6, w: 240, h: 320, crop: { x: 0, y: 0, w: 240, h: 320 } }]);
  });

  it("puts a run's walking line a step into its art's measured top, and spans a single platform's art across its run", () => {
    const r = room({ ledges: [{ id: 'low', x0: 700, x1: 940, top: 60, cap: 'kit-high-mist-platform' }] });
    const d = kitDrawPlan(r).find((p) => p.id === 'low')!;
    const s = KIT_ART['kit-high-mist-platform']!;
    const k = 240 / (s.right! - s.left!);
    expect(d.tile).toBe('none');
    expect(d.x + s.left! * k).toBeCloseTo(700, 0);
    expect(d.x + s.right! * k).toBeCloseTo(940, 0);
    expect(d.y + (s.top! + KIT_STAND_SINK) * k).toBeCloseTo(GROUND - 60, 0);
  });

  it('stands a prop, a doorway piece and a barrier on the foot of its art', () => {
    const r = room({ props: [{ id: 'bench', piece: 'kit-high-cloud-bench', x: 400, top: 0 }], barriers: [{ id: 'rope', x0: 60, x1: 322, top: 0, piece: 'kit-high-rope-barrier' }] });
    const plan = kitDrawPlan(r);
    const bench = plan.find((p) => p.id === 'bench')!;
    expect(bench.y + KIT_ART['kit-high-cloud-bench']!.foot!).toBe(GROUND);
    const rope = plan.find((p) => p.id === 'rope')!;
    expect(rope.x + KIT_ART['kit-high-rope-barrier']!.left!).toBe(60);
    expect(rope.y + KIT_ART['kit-high-rope-barrier']!.foot!).toBe(GROUND);
  });

  it('stands a doorway piece on its doorway, at its height', () => {
    const l4 = KIT_DEMOS['l4']!;
    const up = kitDrawPlan(l4).find((d) => d.role === 'door' && d.id === 'stair-l5-l4')!;
    expect(up.x + up.w / 2).toBe(930);
    expect(up.y + KIT_ART[up.key]!.foot!).toBe(GROUND);
  });

  it('is empty for a painted room', () => {
    expect(kitDrawPlan(ROOMS['l4']!)).toEqual([]);
    expect(kitArtKeys(ROOMS['l4']!)).toEqual([]);
  });

  it('keeps each kit room light enough for a phone: few images, few textures', () => {
    for (const r of KIT_ROOMS) {
      const cost = kitCost(r, 1);
      expect(cost.images, r.id).toBeLessThanOrEqual(400);
      expect(cost.textures, r.id).toBeLessThanOrEqual(48);
    }
  });

  it('makes one tile per screen of each backdrop', () => {
    expect(kitTiles({ ground: 0, backdrops: [{ key: 'kit-canopy-sky-a', rate: 0.5, screens: [1, 3] }] }).backgrounds.map((t) => t.x)).toEqual([ROOM_W, 2 * ROOM_W, 3 * ROOM_W]);
  });
});

/** Every colour an op draws in. */
const coloursOf = (ops: readonly KitOp[]) => new Set(ops.map((o) => o.c));
const PALETTE = new Set<number>(Object.values(KIT_PALETTE));

describe("a course's pit, drawn as a drop or a flooded walk (OP-343)", () => {
  const pit = [
    { x: 600, y: GROUND - 4 },
    { x: 1000, y: GROUND - 4 },
    { x: 1000, y: GROUND + 4 },
    { x: 600, y: GROUND + 4 },
  ];
  const course = { id: 'c', act: 1, pits: [pit] };
  const walk = (id: string, x0: number, x1: number) => ({ id, x0, x1, top: 0, cap: 'kit-plank-mid', mid: 'kit-tex-earth' });
  const drop = (id: string, x0: number, x1: number) => ({ id, x0, x1, top: 0, mid: 'kit-tex-earth', sunk: 30, shade: 0x556655 });
  const flood = { depth: 60, color: 0x6f93ad };

  it("draws a drop's texture below the walking line, in its shade, in the hazard layer, and nothing over it", () => {
    const r = room({ paths: [walk('west', 100, 600), drop('dip', 600, 1000), walk('east', 1000, 1500)] }, { course });
    const drawn = kitDrawPlan(r).filter((d) => d.id === 'dip');
    expect(drawn).toEqual([{ key: 'kit-tex-earth', x: 600, y: GROUND + 30, w: 400, h: 900 - GROUND - 30, tile: 'xy', layer: 'hazard', role: 'path', id: 'dip', tint: 0x556655 }]);
    // The walks either side begin at the line, with what an owl stands on, as ever.
    expect(kitDrawPlan(r).find((d) => d.id === 'west' && d.key === 'kit-tex-earth')).toMatchObject({ y: GROUND, layer: 'play' });
    expect(kitProblems(r)).toEqual([]);
  });

  it('draws the danger that fills a drop in the hazard layer too, and any other decal with the pieces', () => {
    const r = room(
      {
        paths: [walk('west', 100, 600), drop('dip', 600, 1000), walk('east', 1000, 1500)],
        decals: [
          { piece: 'kit-barrier-rope', x: 800, y: GROUND, hazard: true },
          { piece: 'kit-barrier-rope', x: 300, y: GROUND },
          { piece: 'kit-barrier-rope', x: 1200, y: GROUND, front: true },
        ],
      },
      { course },
    );
    expect(kitDrawPlan(r).filter((d) => d.role === 'decal').map((d) => d.layer)).toEqual(['hazard', 'piece', 'front']);
  });

  it('a flooded walk keeps its run as it is drawn (the game paints the water over it), and is no problem over a pit', () => {
    const r = room({ paths: [walk('west', 100, 600), { ...walk('pond', 600, 1000), flood }, walk('east', 1000, 1500)] }, { course });
    const dry = room({ paths: [walk('west', 100, 600), walk('pond', 600, 1000), walk('east', 1000, 1500)] }, { course });
    expect(kitDrawPlan(r)).toEqual(kitDrawPlan(dry));
    expect(kitDrawPlan(r).filter((d) => d.id === 'pond').every((d) => d.layer === 'play')).toBe(true);
    expect(kitProblems(r)).toEqual([]);
    expect(KIT_FLOOD_OVER).toBeGreaterThan(0);
  });

  it("loads a flooded walk's painted water with the room (OP-485), and every course's water is painted from a kit texture", () => {
    const painted = room({ paths: [walk('west', 100, 600), { ...walk('pond', 600, 1000), flood: { ...flood, art: 'kit-tex-ink-river' } }, walk('east', 1000, 1500)] }, { course });
    expect(kitArtKeys(painted)).toContain('kit-tex-ink-river');
    expect(kitArtKeys(room({ paths: [walk('west', 100, 600), { ...walk('pond', 600, 1000), flood }, walk('east', 1000, 1500)] }, { course }))).not.toContain('kit-tex-ink-river');
    const floods = KIT_ROOMS.flatMap((k) => (k.kit!.paths ?? []).flatMap((p) => (p.flood ? [p.flood] : [])));
    expect(floods.length).toBeGreaterThan(0);
    for (const f of floods) expect(KIT_ART[f.art ?? ''], 'a kit key').toBeDefined();
  });

  it('refuses a pit drawn as a walk, a drop or a flooded walk where an owl may stand, a drop with a top piece, and a pit drawn both ways', () => {
    expect(kitProblems(room({}, { course }))).toEqual(['the pit at x 608 is drawn as a walk: the path over it should be a drop or a flooded walk']);
    const wide = room({ paths: [walk('west', 100, 500), drop('dip', 500, 1000), walk('east', 1000, 1500)] }, { course });
    expect(kitProblems(wide)).toEqual(['drop dip is drawn where an owl may stand: no pit of the course spans it']);
    const wet = room({ paths: [walk('west', 100, 500), { ...walk('pond', 500, 1000), flood }, walk('east', 1000, 1500)] }, { course });
    expect(kitProblems(wet)).toEqual(['flooded walk pond is drawn where an owl may stand: no pit of the course spans it']);
    const capped = room({ paths: [walk('west', 100, 600), { ...drop('dip', 600, 1000), cap: 'kit-plank-mid' }, walk('east', 1000, 1500)] }, { course });
    expect(kitProblems(capped)).toEqual(['drop dip has a top piece: it would look stood on']);
    const both = room({ paths: [walk('west', 100, 600), { ...drop('dip', 600, 1000), flood }, walk('east', 1000, 1500)] }, { course });
    expect(kitProblems(both)).toEqual(['drop dip is flooded too: a pit is drawn one way']);
    // A room with no course has no pit: a drop in it is where an owl may stand.
    expect(kitProblems(room({ paths: [walk('west', 100, 600), drop('dip', 600, 1000), walk('east', 1000, 1500)] }))).toEqual(['drop dip is drawn where an owl may stand: no pit of the course spans it']);
  });

  it('holds in every course: every pit is drawn as a drop or as a flooded walk, and both ways are in use', () => {
    const withPits = KIT_ROOMS.filter((r) => r.course?.pits?.length);
    expect(withPits.length).toBeGreaterThanOrEqual(11);
    for (const r of withPits) {
      const pits = (r.kit!.paths ?? []).filter((p) => (p.sunk ?? 0) > 0 || p.flood);
      expect(pits.length, r.id).toBeGreaterThanOrEqual(r.course!.pits!.length);
    }
    // The canopy's and the neon course's drops, the ink course's flooded walks.
    expect(withPits.some((r) => (r.kit!.paths ?? []).some((p) => p.flood))).toBe(true);
    expect(withPits.some((r) => (r.kit!.paths ?? []).some((p) => (p.sunk ?? 0) > 0))).toBe(true);
  });

  it('keeps every hazard of the live courses out of what an owl stands on: its drops and what fills them are in the hazard layer', () => {
    for (const r of KIT_ROOMS.filter((k) => k.course?.pits?.length)) {
      const plan = kitDrawPlan(r);
      const drops = (r.kit!.paths ?? []).filter((p) => (p.sunk ?? 0) > 0);
      for (const d of drops) for (const draw of plan.filter((x) => x.id === d.id)) expect(draw.layer, `${r.id} ${d.id}`).toBe('hazard');
      for (const d of r.kit!.decals ?? []) if (d.hazard) expect(drops.some((p) => p.x0 <= d.x && d.x <= p.x1), `${r.id}: a hazard at x ${d.x} outside every drop`).toBe(true);
    }
  });
});

describe('runs and columns of the recut kit (OP-251)', () => {
  const ROW = 'kit-cut-plank';
  const mids = [320, 480, 640].map((l) => `${ROW}-mid-${l}`);
  const plan = (kit: Partial<RoomKit>) => kitDrawPlan({ kit: { ground: 770, ...kit }, doors: [], size: { w: 2 * ROOM_W, h: 900 } });

  it('spells a row out as its caps and its middles of every length', () => {
    expect(withRow({ id: 'r', x0: 0, x1: 100, top: 0, row: ROW })).toMatchObject({ left: `${ROW}-cap-left`, right: `${ROW}-cap-right`, mids });
    expect(withRow({ id: 'r', x0: 0, x1: 100, top: 0, row: ROW, mids: [mids[0]!] }).mids).toEqual([mids[0]]);
  });

  it('fills a stretch art to art with middles, the same way every time, never one piece twice running where another fits', () => {
    for (const len of [700, 1280, 2300, 3200 - 320]) {
      const fill = midFill(mids, 160, 160 + len, `walk-${len}`);
      expect(fill).toEqual(midFill(mids, 160, 160 + len, `walk-${len}`));
      expect(fill[0]!.x0).toBe(160);
      expect(fill[fill.length - 1]!.x1).toBeCloseTo(160 + len, 6);
      fill.forEach((m, i) => {
        if (i) expect(m.x0).toBeCloseTo(fill[i - 1]!.x1, 6);
        if (i) expect(m.key).not.toBe(fill[i - 1]!.key);
        const k = (m.x1 - m.x0) / KIT_ART[m.key]!.w;
        expect(k).toBeGreaterThanOrEqual(KIT_MID_STRETCH.min);
        expect(k).toBeLessThanOrEqual(KIT_MID_STRETCH.max);
      });
    }
  });

  it('draws a row run as its left cap, its middles and its right cap, all on the row’s one line at the walking line', () => {
    const draws = plan({ paths: [{ id: 'walk', x0: 0, x1: 2 * ROOM_W, top: 0, row: ROW }] }).filter((d) => d.id === 'walk');
    const keys = draws.map((d) => d.key);
    expect(keys).toContain(`${ROW}-cap-left`);
    expect(keys).toContain(`${ROW}-cap-right`);
    expect(keys.filter((k) => k.includes('-mid-')).length).toBeGreaterThan(3);
    for (const d of draws) expect(d.y + rowTop(ROW)! + KIT_STAND_SINK).toBe(770);
  });

  it('lays the pieces of one painted row in boxes that line up, top and foot, whatever stands tallest in each (OP-348)', () => {
    // The earth path: grass stands 23 px higher in one middle than in another, and the caps lie between.
    const EARTH = 'kit-cut-earth-path';
    const parts = ['cap-left', 'cap-right', 'mid-320', 'mid-480', 'mid-640'].map((part) => `${EARTH}-${part}`);
    const tops = parts.map((k) => KIT_ART[k]!.top!);
    expect(Math.max(...tops) - Math.min(...tops)).toBeGreaterThan(15);
    expect(rowTop(EARTH)).toBe([...tops].sort((a, b) => a - b)[2]);
    const draws = plan({ paths: [{ id: 'walk', x0: 0, x1: 2 * ROOM_W, top: 0, row: EARTH }] }).filter((d) => d.id === 'walk');
    expect(new Set(draws.map((d) => d.key)).size).toBeGreaterThan(3);
    expect(new Set(draws.map((d) => d.y)).size).toBe(1);
    expect(new Set(draws.map((d) => d.y + d.h)).size).toBe(1);
    // The walking line stays where the row's own line puts it, a step into the art.
    expect(draws[0]!.y + rowTop(EARTH)! + KIT_STAND_SINK).toBe(770);
  });

  it('knows the row a piece was cut from, a realm slot’s stand-in included, and lays any other piece by its own top', () => {
    expect(rowOfPiece('kit-cut-earth-path-mid-320')).toBe('kit-cut-earth-path');
    expect(rowOfPiece('kit-cut-plank-thin-cap-right')).toBe('kit-cut-plank-thin');
    // A realm's perch slots stand in with the earth path's pieces until their own art comes.
    expect(KIT_ART['kit-clearing-perch-mid']?.standIn).toBe('kit-cut-earth-path-mid-320');
    expect(rowOfPiece('kit-clearing-perch-mid')).toBe('kit-cut-earth-path');
    expect(rowOfPiece('kit-clearing-perch-end')).toBe('kit-cut-earth-path');
    // The ink realm's perches stand in with its own painted row (OP-348).
    expect(rowOfPiece('kit-ink-perch-end')).toBe('kit-cut-ink-bank');
    expect(rowOfPiece('kit-plank-mid')).toBeNull();
    expect(rowOfPiece('kit-cut-plank-to-stone')).toBeNull();
    expect(rowOfPiece('kit-tex-earth')).toBeNull();
    expect(rowTop('kit-cut-no-such-row')).toBeNull();
    // A single platform is no row's piece: its own top is at the walking line, as ever.
    const r = plan({ ledges: [{ id: 'low', x0: 700, x1: 940, top: 60, cap: 'kit-high-mist-platform' }] });
    const d = r.find((x) => x.id === 'low')!;
    const art = KIT_ART[d.key]!;
    expect(d.y + (art.top! + KIT_STAND_SINK) * (d.h / art.h)).toBeCloseTo(770 - 60, 0);
  });

  it('draws a run’s top pieces in its tint and its texture in its shade, each its own (OP-348)', () => {
    const draws = plan({ paths: [{ id: 'deck', x0: 0, x1: 2000, top: 0, row: ROW, tint: 0x96c0ff, mid: 'kit-tex-earth' }, { id: 'wall', x0: 2000, x1: 3000, top: 0, row: ROW, mid: 'kit-tex-earth', shade: 0x808080 }] });
    const deck = draws.filter((d) => d.id === 'deck');
    expect(deck.filter((d) => d.tile === 'none').every((d) => d.tint === 0x96c0ff)).toBe(true);
    expect(deck.filter((d) => d.tile === 'none').length).toBeGreaterThan(3);
    expect(deck.find((d) => d.key === 'kit-tex-earth')!.tint).toBeUndefined();
    const wall = draws.filter((d) => d.id === 'wall');
    expect(wall.filter((d) => d.tile === 'none').every((d) => d.tint === undefined)).toBe(true);
    expect(wall.find((d) => d.key === 'kit-tex-earth')!.tint).toBe(0x808080);
  });

  it('shows only the outer part of each end on a run shorter than an end, the two meeting between (OP-348)', () => {
    const STONE = 'kit-cut-stone';
    const [left, right] = [`${STONE}-cap-left`, `${STONE}-cap-right`];
    const lw = KIT_ART[left]!.right! - KIT_ART[left]!.left!;
    const rw = KIT_ART[right]!.right! - KIT_ART[right]!.left!;
    // A step 120 across, each end 160: laid whole they lay one over the other, 40 out past the step each side.
    const short = plan({ ledges: [{ id: 'step', x0: 300, x1: 420, top: 60, row: STONE }] }).filter((d) => d.id === 'step' && d.tile === 'none');
    expect(short.map((d) => d.key)).toEqual([left, right]);
    const shown = short.map((d) => ({ from: d.x + d.crop!.x, to: d.x + d.crop!.x + d.crop!.w }));
    expect(shown[0]!.from).toBeCloseTo(300 - (KIT_ART[left]!.left ?? 0), 6);
    expect(shown[0]!.to).toBeCloseTo(300 + (120 * lw) / (lw + rw), 0);
    expect(shown[1]!.from).toBeCloseTo(shown[0]!.to, 0);
    expect(shown[1]!.to).toBeGreaterThanOrEqual(420);
    expect(shown[1]!.to).toBeLessThanOrEqual(420 + (KIT_ART[right]!.w - KIT_ART[right]!.right!) + 1);
    // Each image shows that part and no more.
    for (const d of short) expect(kitCells(d)).toEqual([{ x: d.x, y: d.y, w: d.w, h: d.h, crop: { x: d.crop!.x, y: 0, w: d.crop!.w, h: KIT_ART[d.key]!.h } }]);
    // A run with room for both ends and more is laid as ever: whole ends, middles between.
    const long = plan({ ledges: [{ id: 'walk', x0: 300, x1: 1300, top: 60, row: STONE }] }).filter((d) => d.id === 'walk' && d.tile === 'none');
    expect(long.every((d) => d.crop === undefined)).toBe(true);
    expect(long.length).toBeGreaterThan(2);
    // So is one at least an end long: its ends stay inside it, whole.
    const one = plan({ ledges: [{ id: 'shelf', x0: 300, x1: 300 + Math.max(lw, rw), top: 60, row: STONE }] }).filter((d) => d.id === 'shelf' && d.tile === 'none');
    expect(one.map((d) => d.crop)).toEqual([undefined, undefined]);
    expect(Math.min(...one.map((d) => d.x + (KIT_ART[d.key]!.left ?? 0)))).toBeGreaterThanOrEqual(300);
    expect(Math.max(...one.map((d) => d.x + (KIT_ART[d.key]!.right ?? d.w)))).toBeLessThanOrEqual(300 + Math.max(lw, rw));
  });

  it('draws no course ledge’s ends out past the ledge an owl stands on (OP-348)', () => {
    let ends = 0;
    for (const r of KIT_ROOMS.filter((x) => x.course)) {
      const runs = new Map([...(r.kit!.paths ?? []), ...(r.kit!.ledges ?? [])].map((run) => [run.id, run]));
      for (const d of kitDrawPlan(r)) {
        const run = runs.get(d.id);
        if (!run || d.tile !== 'none' || d.flip || !/-cap-(left|right)$/.test(KIT_ART[d.key]?.standIn ?? d.key)) continue;
        ends++;
        const art = KIT_ART[d.key]!;
        const from = d.x + Math.max(d.crop?.x ?? 0, art.left ?? 0);
        const to = d.x + Math.min((d.crop?.x ?? 0) + (d.crop?.w ?? art.w), art.right ?? art.w);
        expect(from, `${r.id} ${d.id} ${d.key}`).toBeGreaterThanOrEqual(run.x0 - 2);
        expect(to, `${r.id} ${d.id} ${d.key}`).toBeLessThanOrEqual(run.x1 + 2);
      }
    }
    expect(ends).toBeGreaterThan(40);
  });

  it('lays every course’s ground, drawn with a realm’s stand-in pieces, with no step between neighbours (OP-348)', () => {
    let joins = 0;
    for (const r of KIT_ROOMS.filter((x) => x.course)) {
      const byRun = new Map<string, KitDraw[]>();
      for (const d of kitDrawPlan(r)) if (rowOfPiece(d.key)) byRun.set(d.id, [...(byRun.get(d.id) ?? []), d]);
      for (const [id, pieces] of byRun) {
        const rows = new Set(pieces.map((d) => rowOfPiece(d.key)));
        if (rows.size !== 1) continue;
        joins += pieces.length - 1;
        expect(new Set(pieces.map((d) => d.y)).size, `${r.id} ${id}`).toBe(1);
      }
    }
    expect(joins).toBeGreaterThan(20);
  });

  it('sets a join into a run with its art from its x, the middles filling around it', () => {
    const draws = plan({ paths: [{ id: 'walk', x0: 0, x1: 2000, top: 0, row: ROW, joins: [{ x: 900, piece: 'kit-cut-plank-to-stone' }] }] });
    const join = draws.find((d) => d.key === 'kit-cut-plank-to-stone')!;
    const art = KIT_ART['kit-cut-plank-to-stone']!;
    expect(join.x + (art.left ?? 0)).toBe(900);
    const before = draws.filter((d) => d.key.includes('-mid-') && d.x < 900);
    expect(Math.max(...before.map((d) => d.x + d.w))).toBeLessThanOrEqual(901);
  });

  it('draws a column as its middle scaled to its width and laid down it whole, with no copy squashed', () => {
    const [mid] = plan({ columns: [{ id: 'trunk', x0: 470, x1: 1130, y0: -40, y1: 900, mid: 'kit-cut-trunk-mid' }] });
    expect(mid).toMatchObject({ key: 'kit-cut-trunk-mid', tile: 'y', y: -40, h: 940 });
    const s = KIT_ART['kit-cut-trunk-mid']!;
    const u = mid!.w / s.w;
    expect(mid!.x + (s.left ?? 0) * u).toBeCloseTo(470, 0);
    const cells = kitCells(mid!);
    expect(cells).toHaveLength(1);
    expect(cells[0]!.w).toBe(mid!.w);
  });

  it('draws a column with bark edges as edge, middle, edge, art to art across its width, in the same courses down (OP-259)', () => {
    const keys = ['kit-cut-trunk-edge-left', 'kit-cut-trunk-mid', 'kit-cut-trunk-edge-right'] as const;
    const draws = plan({ columns: [{ id: 'trunk', x0: 470, x1: 1130, y0: -40, y1: 900, left: keys[0], mid: keys[1], right: keys[2] }] });
    expect(draws.map((d) => d.key)).toEqual([...keys]);
    const art = (d: KitDraw) => {
      const s = KIT_ART[d.key]!;
      const u = d.w / s.w;
      return [d.x + (s.left ?? 0) * u, d.x + (s.right ?? s.w) * u] as const;
    };
    const spans = draws.map(art);
    // Within the pixel each box is rounded to.
    const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(1.5);
    near(spans[0]![0], 470);
    near(spans[2]![1], 1130);
    near(spans[1]![0], spans[0]![1]);
    near(spans[2]![0], spans[1]![1]);
    const courses = draws.map((d) => kitCells(d).map((c) => [Math.round(c.y), Math.round(c.h)]));
    expect(courses[0]!.length).toBeGreaterThan(1);
    expect(courses[1]).toEqual(courses[0]);
    expect(courses[2]).toEqual(courses[0]);
  });
});

describe('the kit catalogue and its placeholders (OP-234)', () => {
  it('names every piece kit-<group>-<name>', () => {
    for (const key of Object.keys(KIT_ART)) {
      expect(key, key).toMatch(KIT_KEY);
      expect(kitGroup(key), key).not.toBeNull();
    }
  });

  it('has a placeholder for every piece, drawn in the tree palette only', () => {
    for (const key of Object.keys(KIT_ART)) {
      const ops = kitPlaceholder(key);
      expect(ops?.length, key).toBeGreaterThan(0);
      expect([...coloursOf(ops!)].filter((c) => !PALETTE.has(c)), key).toEqual([]);
    }
    expect(kitPlaceholder('kit-tex-nothing')).toBeNull();
  });

  it('holds the published kit, piece for piece: its keys and logical sizes, and where each piece’s art stands', () => {
    expect(Object.keys(KIT_ART).length).toBe(Object.keys(KIT_CATALOG).length);
    expect(KIT_ART['kit-plank-mid']).toMatchObject({ w: 320, h: 120, kind: 'piece', tile: 'x' });
    expect(KIT_ART['kit-tex-bark']).toMatchObject({ w: 512, h: 512, kind: 'texture', tile: 'xy' });
    expect(KIT_ART['kit-high-sky-a']).toMatchObject({ w: 1600, h: 900, kind: 'layer', tile: 'none' });
    expect(KIT_ART['kit-plank-cap-left']?.tile).toBe('none');
    expect(KIT_ART['kit-trim-rope']?.tile).toBe('x');
    for (const [key, s] of Object.entries(KIT_ART).filter(([, s]) => s.kind === 'piece')) {
      expect(s.top, key).toBeDefined();
      expect(0 <= s.top! && s.top! < s.foot! && s.foot! <= s.h, key).toBe(true);
      expect(0 <= s.left! && s.left! < s.right! && s.right! <= s.w, key).toBe(true);
    }
  });

  // A repeating piece is one period of an endless pattern: drawn alone it is exactly the middle of the
  // pattern drawn over three periods each way, so copies side by side meet with no seam.
  for (const [key, spec] of Object.entries(KIT_ART).filter(([, s]) => s.tile !== 'none')) {
    it(`tiles ${key} with no seam`, () => {
      const m = kitMotifs(key)!;
      const one = raster(spec.w, spec.h);
      drawOps(one, kitPlaceholder(key)!);
      const across = spec.tile === 'x' || spec.tile === 'xy' ? 3 : 1;
      const down = spec.tile === 'y' || spec.tile === 'xy' ? 3 : 1;
      const plane = raster(spec.w * across, spec.h * down);
      const ox = across === 3 ? spec.w : 0;
      const oy = down === 3 ? spec.h : 0;
      // The plane: every period's base, then each motif at every period, in the piece's own order.
      const periods: Array<[number, number]> = [];
      for (let i = 0; i < across; i++) for (let j = 0; j < down; j++) periods.push([i * spec.w, j * spec.h]);
      for (const [px, py] of periods) drawOps(plane, m.base.map((o) => shiftOp(o, px, py)));
      for (const o of m.motifs) for (const [px, py] of periods) for (const [dx, dy] of periodShifts(spec.w, spec.h, spec.tile)) drawOps(plane, [shiftOp(o, px + dx, py + dy)]);
      let differ = 0;
      for (let y = 0; y < spec.h; y++)
        for (let x = 0; x < spec.w; x++)
          for (let c = 0; c < 4; c++) if (one.data[(y * spec.w + x) * 4 + c] !== plane.data[((y + oy) * plane.w + x + ox) * 4 + c]) differ++;
      expect(differ).toBe(0);
    });
  }
});
