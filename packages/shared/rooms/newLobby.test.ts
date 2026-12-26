import { describe, expect, it } from 'vitest';
import { doorTarget, inExit } from '../src/doorways';
import { isWalkable, pointInRect, rectCenter, type Rect } from '../src/geometry';
import { OWL_ROOM_PX2 } from '../src/hollowOval';
import { INTERACTABLES } from '../src/interactables';
import { LOBBY3_BACK, LOBBY3_DARK, LOBBY3_FLOOR, LOBBY3_GROUND, LOBBY3_LEAVES, LOBBY3_PIECES, lobbyArt, lobbyPiece } from '../src/lobbyPlan';
import { NEW_MAP_LOBBY, isNewMapRoom } from '../src/newMap';
import type { Vec2 } from '../src/protocol';
import { ROOM_H, ROOM_W, viewOf, type DoorDef } from '../src/room';
import { inThermal, thermalProblems } from '../src/thermal';
import { LEFT_PARK_SPAWN, isFreeRoom } from '../src/wayout';
import { FIRST_LOOK_SPAWN, HALL_ROOM, LOBBY3_BOARD_SPOT, LOBBY3_FROM_HALL, LOBBY3_GATE, LOBBY3_ID, LOBBY3_MAP_SPOT, LOBBY3_MIRROR_SPOT, LOBBY3_ROOM, LOBBY3_THERMAL, ROOMS, roomFor } from './index';

/** An owl's box on the floor plan (OP: an owl is 36 by 44). */
const OWL = { w: 36, h: 44 };

/** A doorway that takes an owl somewhere, not a spot to stand at. */
const leadsOut = (d: DoorDef) => d.to !== undefined;

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The floor's area (room px²), by the shoelace. */
function area(poly: readonly Vec2[]): number {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

/** Every point of a rect every `step` px, its edges included. */
function grid(r: Rect, step = 20): Vec2[] {
  const out: Vec2[] = [];
  for (let x = r.x; x <= r.x + r.w; x += step) for (let y = r.y; y <= r.y + r.h; y += step) out.push({ x, y });
  return out;
}

describe('the new lobby (m3-lobby, the New Year’s plan)', () => {
  const room = LOBBY3_ROOM;

  it('is a room of the registry, seen from above, three screens by three, on the new map and free to every pass', () => {
    expect(LOBBY3_ID).toBe('m3-lobby');
    expect(NEW_MAP_LOBBY).toBe(LOBBY3_ID);
    expect(ROOMS[LOBBY3_ID]).toBe(room);
    expect(roomFor(LOBBY3_ID)).toBe(room);
    expect(viewOf(room)).toBe('top');
    expect(room.size).toEqual({ w: 3 * ROOM_W, h: 3 * ROOM_H });
    expect(room.size).toEqual({ w: 4800, h: 2700 });
    expect(isNewMapRoom(LOBBY3_ID)).toBe(true);
    // Where every owl starts: no owl is turned away there, whatever the gate takes.
    expect(isFreeRoom(LOBBY3_ID)).toBe(true);
  });

  it('has floor for a crowd of 80 more than twice over, inside the painted roots', () => {
    expect(room.walkable).toHaveLength(1);
    expect(area(room.walkable[0]!)).toBeGreaterThan(2.5 * 80 * OWL_ROOM_PX2);
    // By the strict count too: each owl (100 x 120) with an owl's width of floor to itself.
    expect(area(room.walkable[0]!)).toBeGreaterThan(80 * 200 * 240);
    expect(area(LOBBY3_FLOOR)).toBe(area(room.walkable[0]!));
  });

  it('lands every owl in the arrival, on the floor, out of every doorway, with an owl’s room round it', () => {
    const arrival = lobbyPiece('arrival').rect;
    expect(Object.keys(room.spawns).sort()).toEqual(['default', FIRST_LOOK_SPAWN, LOBBY3_FROM_HALL, LEFT_PARK_SPAWN].sort());
    for (const s of ['default', FIRST_LOOK_SPAWN]) expect(pointInRect(room.spawns[s]!, arrival), s).toBe(true);
    for (const [name, p] of Object.entries(room.spawns)) {
      // The owl's whole box stands on the floor.
      for (const c of [-1, 1]) for (const d of [-1, 0]) expect(isWalkable({ x: p.x + (c * OWL.w) / 2, y: p.y + d * OWL.h }, room.walkable), name).toBe(true);
      expect(inExit(room, p), name).toBe(false);
    }
    // The owl that came to look lands beside the rising air, not in it.
    expect(inThermal(LOBBY3_THERMAL, room.spawns[FIRST_LOOK_SPAWN]!)).toBe(false);
    expect(inThermal(LOBBY3_THERMAL, room.spawns['default']!)).toBe(false);
  });

  it('is painted: its ground in nine screens, edge to edge, and only what an owl walks behind or hops into cut out over it', () => {
    expect(room.kit).toBeUndefined();
    expect(room.pieces ?? []).toEqual([]);
    expect(room.backgrounds).toEqual(LOBBY3_GROUND);
    expect(LOBBY3_GROUND.map((t) => [t.x, t.y])).toEqual([0, 900, 1800].flatMap((y) => [0, 1600, 3200].map((x) => [x, y])));
    expect(new Set(LOBBY3_GROUND.map((t) => t.key)).size).toBe(9);
    expect(LOBBY3_PIECES.filter((p) => p.cutOut).map((p) => p.id).sort()).toEqual(['benches', 'crate', 'leaves']);
    for (const p of LOBBY3_PIECES) {
      // Inside the room, each under an id of its own; a cut-out's foot inside its box.
      expect(p.rect.x, p.id).toBeGreaterThanOrEqual(0);
      expect(p.rect.y, p.id).toBeGreaterThanOrEqual(0);
      expect(p.rect.x + p.rect.w, p.id).toBeLessThanOrEqual(room.size.w);
      expect(p.rect.y + p.rect.h, p.id).toBeLessThanOrEqual(room.size.h);
      if (p.cutOut) expect(p.cutOut.foot, p.id).toBeLessThanOrEqual(p.rect.h);
    }
    expect(new Set(LOBBY3_PIECES.map((p) => lobbyArt(p.id))).size).toBe(LOBBY3_PIECES.length);
    for (const id of ['arrival', 'rising-air', 'leaves', 'way-out']) expect(lobbyPiece(id).lay, id).toBe('flat');
    // The part of it drawn dark until the tree's light comes on holds the tunnel, the path and the arrival.
    for (const id of ['gate', 'rising-air']) {
      const r = lobbyPiece(id).rect;
      for (const c of [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y + r.h }]) expect(pointInRect(c, LOBBY3_DARK), id).toBe(true);
    }
    expect(pointInRect(rectCenter(lobbyPiece('arrival').rect), LOBBY3_DARK)).toBe(true);
    // No gift shop door and no ticket booth.
    expect(LOBBY3_PIECES.some((p) => /shop|booth|ticket/.test(p.id))).toBe(false);
    expect(room.doors.some((d) => /shop|booth|ticket|idol/.test(d.id))).toBe(false);
  });

  it('keeps the arrival clear: no other piece, doorway or spot stands on it', () => {
    const arrival = lobbyPiece('arrival').rect;
    for (const p of LOBBY3_PIECES) if (p.id !== 'arrival') expect(overlaps(p.rect, arrival), p.id).toBe(false);
    for (const d of room.doors) expect(overlaps(d.rect, arrival), d.id).toBe(false);
    // Its whole ring is floor.
    for (const p of grid(arrival)) expect(isWalkable(p, room.walkable), `${p.x},${p.y}`).toBe(true);
  });

  it('keeps the pieces apart, with a path between any two on the floor wide enough for two owls side by side', () => {
    // The leaves are blown up against the log on purpose, and hopped into, not walked round.
    const onFloor = LOBBY3_PIECES.filter((p) => p.rect.y >= 820 && p.id !== 'leaves' && p.id !== 'eye-4');
    for (let i = 0; i < onFloor.length; i++) {
      for (let j = i + 1; j < onFloor.length; j++) {
        const a = onFloor[i]!.rect;
        const b = onFloor[j]!.rect;
        const grown = { x: a.x - 2 * OWL.w, y: a.y - 2 * OWL.w, w: a.w + 4 * OWL.w, h: a.h + 4 * OWL.w };
        expect(overlaps(grown, b), `${onFloor[i]!.id} and ${onFloor[j]!.id}`).toBe(false);
      }
    }
  });

  it('grows the gate and the windows into the roots: the tunnel top centre, no window floor or doorway', () => {
    const gate = lobbyPiece('gate').rect;
    expect(gate.x + gate.w / 2).toBe(room.size.w / 2);
    expect(gate.y + gate.h).toBeGreaterThan(LOBBY3_BACK);
    for (const id of ['eye-1', 'eye-2', 'eye-3', 'eye-4', 'notice-board', 'park-map']) {
      const r = lobbyPiece(id).rect;
      expect(overlaps(r, gate), id).toBe(false);
      for (const p of grid(r, 40)) expect(isWalkable(p, room.walkable), `${id} ${p.x},${p.y}`).toBe(false);
      for (const d of room.doors) expect(overlaps(d.rect, r), `${id} ${d.id}`).toBe(false);
    }
    // Behind the tunnel's end nothing is floor, all the way across.
    for (let x = 0; x <= room.size.w; x += 100) expect(isWalkable({ x, y: LOBBY3_BACK - 10 }, room.walkable), `${x}`).toBe(false);
  });

  it('keeps an owl off the painted roots, the pool and the great roots that close the clearing', () => {
    const off: Array<[string, Vec2]> = [
      ['the pool', { x: 900, y: 1500 }],
      ['the stones by the pool', { x: 1330, y: 1600 }],
      ['the west trunk’s foot', { x: 1600, y: 1400 }],
      ['the root by the path, west', { x: 2060, y: 1150 }],
      ['the root by the path, east', { x: 2780, y: 1130 }],
      ['the notice board’s trunk', { x: 3080, y: 1250 }],
      ['the great root, west', { x: 760, y: 2050 }],
      ['the great root, east', { x: 4300, y: 2050 }],
      ['the front roots', { x: 1300, y: 2500 }],
    ];
    for (const [what, p] of off) expect(isWalkable(p, room.walkable), what).toBe(false);
    for (const p of [{ x: 2400, y: 1000 }, { x: 3000, y: 2100 }, { x: 1500, y: 2100 }, { x: 4100, y: 1700 }]) expect(isWalkable(p, room.walkable), `${p.x},${p.y}`).toBe(true);
  });

  it('leads through the gate into the Great Hollow where its knothole up lands, and has no other way out', () => {
    const ways = room.doors.filter(leadsOut);
    expect(ways.map((d) => d.id)).toEqual([LOBBY3_GATE]);
    const gate = ways[0]!;
    expect(doorTarget(gate, 3)).toEqual({ room: HALL_ROOM.id, spawn: 'from-lobby' });
    expect(HALL_ROOM.spawns['from-lobby']).toBeDefined();
    // Its doorway is the tunnel's far end, on the floor's back edge.
    expect(overlaps(gate.rect, lobbyPiece('gate').rect)).toBe(true);
    expect(gate.rect.y).toBeLessThan(LOBBY3_BACK);
    expect(gate.rect.y + gate.rect.h).toBeGreaterThan(LOBBY3_BACK);
    expect(gate.label).toBe('Into the Great Hollow');
    // An owl back out of the hollow stands in front of the gate, a step clear of its doorway.
    const back = room.spawns[LOBBY3_FROM_HALL]!;
    expect(Math.abs(back.x - rectCenter(gate.rect).x)).toBeLessThan(gate.rect.w / 2);
    expect(back.y).toBeGreaterThan(gate.rect.y + gate.rect.h + OWL.h);
    // The way out is a piece with no doorway yet.
    const out = lobbyPiece('way-out').rect;
    for (const d of room.doors) expect(overlaps(d.rect, out), d.id).toBe(false);
  });

  it('has a spot to stand at beside the pool, the notice board and the map: all floor, none a way out, none on another', () => {
    const spots = [
      [LOBBY3_MIRROR_SPOT, 'mirror'],
      [LOBBY3_BOARD_SPOT, 'notice-board'],
      [LOBBY3_MAP_SPOT, 'park-map'],
    ] as const;
    for (const [id, piece] of spots) {
      const spot = room.doors.find((d) => d.id === id)!;
      expect(leadsOut(spot), id).toBe(false);
      for (const p of grid(spot.rect, 10)) expect(isWalkable(p, room.walkable), `${id} ${p.x},${p.y}`).toBe(true);
      // Within a screen's depth of what it is about.
      const r = lobbyPiece(piece).rect;
      const s = rectCenter(spot.rect);
      expect(Math.max(r.x - s.x, s.x - (r.x + r.w), 0), id).toBeLessThan(400);
      expect(Math.max(r.y - s.y, s.y - (r.y + r.h), 0), id).toBeLessThan(620);
      for (const d of room.doors) if (d.id !== id) expect(overlaps(d.rect, spot.rect), `${id} ${d.id}`).toBe(false);
    }
    // The pool is west of the arrival.
    expect(lobbyPiece('mirror').rect.x + lobbyPiece('mirror').rect.w).toBeLessThan(lobbyPiece('arrival').rect.x);
  });

  it('lifts a gliding owl in the rising air, 400 across, between the arrival and the gate, high enough to glide to any piece', () => {
    const air = lobbyPiece('rising-air').rect;
    expect(room.thermals).toEqual([LOBBY3_THERMAL]);
    expect(thermalProblems(LOBBY3_THERMAL)).toEqual([]);
    expect(LOBBY3_THERMAL.r * 2).toBe(400);
    expect(LOBBY3_THERMAL.pos).toEqual(rectCenter(air));
    expect(air.y + air.h).toBeLessThan(lobbyPiece('arrival').rect.y);
    expect(air.y).toBeGreaterThan(LOBBY3_BACK);
    // Its column is floor all over, so a lifted owl comes down on the floor.
    for (const p of grid({ x: air.x, y: air.y, w: air.w, h: air.h }, 40)) if (inThermal(LOBBY3_THERMAL, p)) expect(isWalkable(p, room.walkable), `${p.x},${p.y}`).toBe(true);
  });

  it('has a leaf pile to hop into in the middle of the leaves, by the benches, and the benches by the arrival', () => {
    const piles = INTERACTABLES.filter((t) => t.room === LOBBY3_ID);
    expect(piles.map((t) => [t.id, t.kind])).toEqual([['m3-lobby-leaves', 'leaf-pile']]);
    expect(piles[0]!.pos).toEqual(LOBBY3_LEAVES);
    expect(pointInRect(LOBBY3_LEAVES, lobbyPiece('leaves').rect)).toBe(true);
    expect(isWalkable(LOBBY3_LEAVES, room.walkable)).toBe(true);
    const near = (a: Rect, b: Rect, px: number) => overlaps({ x: a.x - px, y: a.y - px, w: a.w + 2 * px, h: a.h + 2 * px }, b);
    expect(near(lobbyPiece('leaves').rect, lobbyPiece('benches').rect, 200)).toBe(true);
    expect(near(lobbyPiece('benches').rect, lobbyPiece('arrival').rect, 200)).toBe(true);
    expect(near(lobbyPiece('crate').rect, lobbyPiece('way-out').rect, 200)).toBe(true);
  });

  it('is led into by no other room’s doorway: the page turns the Great Hollow’s knothole round to it', () => {
    for (const r of Object.values(ROOMS)) for (const d of r.doors) for (const to of [d.to, d.toTree, d.toNew]) expect(to?.room === LOBBY3_ID, `${r.id}:${d.id}`).toBe(false);
  });
});
