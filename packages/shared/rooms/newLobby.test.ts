import { describe, expect, it } from 'vitest';
import { doorTarget, inExit } from '../src/doorways';
import { isWalkable, pointInRect, rectCenter, type Rect } from '../src/geometry';
import { OWL_ROOM_PX2 } from '../src/hollowOval';
import { INTERACTABLES } from '../src/interactables';
import { kitProblems } from '../src/kit';
import { LOBBY3_BAND, LOBBY3_FLOOR, LOBBY3_LEAVES, LOBBY3_PIECES, lobbyArt, lobbyPiece } from '../src/lobbyPlan';
import { NEW_MAP_LOBBY, isNewMapRoom } from '../src/newMap';
import type { Vec2 } from '../src/protocol';
import { ROOM_H, ROOM_W, viewOf, type DoorDef } from '../src/room';
import { inThermal, thermalProblems } from '../src/thermal';
import { LEFT_PARK_SPAWN, isFreeRoom } from '../src/wayout';
import { FIRST_LOOK_SPAWN, HALL_ROOM, LOBBY3_FROM_HALL, LOBBY3_GATE, LOBBY3_ID, LOBBY3_MIRROR_SPOT, LOBBY3_ROOM, LOBBY3_THERMAL, ROOMS, roomFor } from './index';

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
    expect(kitProblems(room)).toEqual([]);
  });

  it('has floor for a crowd of 80 several times over', () => {
    expect(room.walkable).toHaveLength(1);
    expect(area(room.walkable[0]!)).toBeGreaterThan(4 * 80 * OWL_ROOM_PX2);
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

  it('has every piece of the plan at its size, under its own art key', () => {
    const sizes: Record<string, [number, number]> = {
      gate: [640, 360],
      arrival: [700, 420],
      'rising-air': [400, 400],
      mirror: [240, 360],
      'notice-board': [320, 240],
      'park-map': [320, 240],
      crate: [260, 200],
      benches: [520, 180],
      leaves: [420, 260],
      'way-out': [400, 120],
      'eye-1': [360, 200],
      'eye-2': [360, 200],
      'eye-3': [360, 200],
    };
    expect(LOBBY3_PIECES.map((p) => p.id).sort()).toEqual(Object.keys(sizes).sort());
    for (const p of LOBBY3_PIECES) {
      expect([p.rect.w, p.rect.h], p.id).toEqual(sizes[p.id]);
      // Inside the room.
      expect(p.rect.x, p.id).toBeGreaterThanOrEqual(0);
      expect(p.rect.y, p.id).toBeGreaterThanOrEqual(0);
      expect(p.rect.x + p.rect.w, p.id).toBeLessThanOrEqual(room.size.w);
      expect(p.rect.y + p.rect.h, p.id).toBeLessThanOrEqual(room.size.h);
    }
    // Each stands in the room under its key, its foot at its box's bottom middle; the flat ones lie under the owls.
    expect(room.pieces?.map((p) => p.key).sort()).toEqual(LOBBY3_PIECES.map((p) => lobbyArt(p.id)).sort());
    for (const p of LOBBY3_PIECES) {
      const placed = room.pieces!.find((q) => q.id === p.id)!;
      expect({ x: placed.x, y: placed.y }, p.id).toEqual({ x: p.rect.x + p.rect.w / 2, y: p.rect.y + p.rect.h });
      expect(placed.flat === true, p.id).toBe(p.lay === 'flat');
    }
    for (const id of ['arrival', 'rising-air', 'leaves', 'way-out']) expect(lobbyPiece(id).lay, id).toBe('flat');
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
    const onFloor = LOBBY3_PIECES.filter((p) => p.rect.y + p.rect.h > LOBBY3_BAND);
    for (let i = 0; i < onFloor.length; i++) {
      for (let j = i + 1; j < onFloor.length; j++) {
        const a = onFloor[i]!.rect;
        const b = onFloor[j]!.rect;
        const grown = { x: a.x - 2 * OWL.w, y: a.y - 2 * OWL.w, w: a.w + 4 * OWL.w, h: a.h + 4 * OWL.w };
        expect(overlaps(grown, b), `${onFloor[i]!.id} and ${onFloor[j]!.id}`).toBe(false);
      }
    }
  });

  it('weaves the trunks along the top: the gate at top centre, the eyes in the band, none of it floor and none of the eyes a doorway', () => {
    const gate = lobbyPiece('gate').rect;
    expect(gate.x + gate.w / 2).toBe(room.size.w / 2);
    expect(gate.y + gate.h).toBe(LOBBY3_BAND);
    for (const id of ['eye-1', 'eye-2', 'eye-3']) {
      const eye = lobbyPiece(id).rect;
      expect(eye.y + eye.h, id).toBeLessThanOrEqual(LOBBY3_BAND);
      expect(overlaps(eye, gate), id).toBe(false);
      for (const p of grid(eye, 40)) if (p.y < LOBBY3_BAND) expect(isWalkable(p, room.walkable), `${id} ${p.x},${p.y}`).toBe(false);
      for (const d of room.doors) expect(overlaps(d.rect, eye), `${id} ${d.id}`).toBe(false);
    }
    // Above the band's foot nothing is floor, all the way across.
    for (let x = 0; x <= room.size.w; x += 100) expect(isWalkable({ x, y: LOBBY3_BAND - 20 }, room.walkable), `${x}`).toBe(false);
    // The notice board and the park map lean on the trunks by the gate.
    for (const id of ['notice-board', 'park-map']) expect(lobbyPiece(id).rect.y + lobbyPiece(id).rect.h, id).toBe(LOBBY3_BAND);
    expect(lobbyPiece('notice-board').rect.x - (gate.x + gate.w)).toBeLessThan(200);
  });

  it('leads through the gate into the Great Hollow where its knothole up lands, and has no other way out', () => {
    const ways = room.doors.filter(leadsOut);
    expect(ways.map((d) => d.id)).toEqual([LOBBY3_GATE]);
    const gate = ways[0]!;
    expect(doorTarget(gate, 3)).toEqual({ room: HALL_ROOM.id, spawn: 'from-lobby' });
    expect(HALL_ROOM.spawns['from-lobby']).toBeDefined();
    // Its doorway is the gate's mouth on the floor's back edge, its middle there.
    expect(overlaps(gate.rect, lobbyPiece('gate').rect)).toBe(true);
    expect(rectCenter(gate.rect).y).toBe(LOBBY3_BAND);
    expect(gate.label).toBe('Into the Great Hollow');
    // An owl back out of the hollow stands in front of the gate, a step clear of its doorway.
    const back = room.spawns[LOBBY3_FROM_HALL]!;
    expect(Math.abs(back.x - rectCenter(gate.rect).x)).toBeLessThan(gate.rect.w / 2);
    expect(back.y).toBeGreaterThan(gate.rect.y + gate.rect.h + OWL.h);
    // The way out is a piece with no doorway yet.
    const out = lobbyPiece('way-out').rect;
    for (const d of room.doors) expect(overlaps(d.rect, out), d.id).toBe(false);
  });

  it('opens Your owl at the mirror on the west side: a spot to stand at in front of its foot, not a way out', () => {
    const mirror = lobbyPiece('mirror').rect;
    expect(mirror.x + mirror.w).toBeLessThan(lobbyPiece('arrival').rect.x);
    expect(mirror.x + mirror.w / 2).toBeLessThan(room.size.w / 2);
    const spot = room.doors.find((d) => d.id === LOBBY3_MIRROR_SPOT)!;
    expect(spot.to).toBeUndefined();
    expect(leadsOut(spot)).toBe(false);
    expect(spot.rect.y).toBeGreaterThanOrEqual(mirror.y + mirror.h);
    expect(spot.rect.x).toBeGreaterThanOrEqual(mirror.x);
    expect(spot.rect.x + spot.rect.w).toBeLessThanOrEqual(mirror.x + mirror.w);
    for (const p of grid(spot.rect, 10)) expect(isWalkable(p, room.walkable), `${p.x},${p.y}`).toBe(true);
  });

  it('lifts a gliding owl in the rising air, 400 across, between the arrival and the gate, high enough to glide to any piece', () => {
    const air = lobbyPiece('rising-air').rect;
    expect(room.thermals).toEqual([LOBBY3_THERMAL]);
    expect(thermalProblems(LOBBY3_THERMAL)).toEqual([]);
    expect(LOBBY3_THERMAL.r * 2).toBe(400);
    expect(LOBBY3_THERMAL.pos).toEqual(rectCenter(air));
    expect(air.y + air.h).toBeLessThan(lobbyPiece('arrival').rect.y);
    expect(air.y).toBeGreaterThan(lobbyPiece('gate').rect.y + lobbyPiece('gate').rect.h);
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
