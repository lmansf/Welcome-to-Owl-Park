import { describe, expect, it } from 'vitest';
import { HAZARD_STOP_PX, inPit, walkStopsShort } from './course';
import { livePerches } from './brush';
import { groundAt } from './perches';
import type { RoomDef } from './room';
import { ROOMS } from '../rooms/index';

/**
 * Whether a straight walk from `a` to `b`, setting off `z` over the floor, goes over a pit on the floor
 * or into thorns, looked at every 2 px: the owl walks on at its height and drops off a ledge's end onto
 * what is under it there.
 */
function walksIntoHazard(id: string | RoomDef, a: { x: number; y: number }, b: { x: number; y: number }, z: number): boolean {
  const room = typeof id === 'string' ? ROOMS[id]! : id;
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2));
  let h = groundAt(room.perches, a, z);
  for (let i = 0; i <= n; i++) {
    const p = { x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n };
    h = groundAt(room.perches, p, h);
    if ((h < 1 && inPit(room, p)) || (room.course?.thorns ?? []).some((t) => p.x >= t.x0 && p.x <= t.x1 && h >= t.z0 && h <= t.z1)) return true;
  }
  return false;
}

/** A strip of the ground line from `x0` to `x1`: the floor, or a perch's area seen from the side. */
/** A room as an owl finds it with no ink painted: its brush stones' bridges and treads not there (brush.ts, livePerches). */
const unpainted = (room: RoomDef): RoomDef => ({ ...room, perches: livePerches(room.perches, room.brushStones, new Map(), 0) });

const strip = (x0: number, x1: number) => [
  { x: x0, y: 760 },
  { x: x1, y: 760 },
  { x: x1, y: 780 },
  { x: x0, y: 780 },
];

describe('a walk there in a course stops at a hazard’s edge, never in it (OP-422)', () => {
  it('stops Updraft Canopy’s first walk to the next part at the bramble’s edge, where a jump crosses', () => {
    const from = ROOMS['canopy-1']!.spawns['from-gate']!;
    const stop = walkStopsShort(ROOMS['canopy-1'], from, { x: 4740, y: 770 }, 0)!;
    expect(stop).not.toBeNull();
    // The bramble starts at x 2000: the owl stands just short of it, on the bank.
    expect(stop.x).toBeGreaterThan(2000 - HAZARD_STOP_PX - 5);
    expect(stop.x).toBeLessThan(2000);
    expect(walksIntoHazard('canopy-1', from, stop, 0)).toBe(false);
  });

  it('stops a walk along a bough at the edge of the thorns hanging at its height, and not where they hang higher', () => {
    // A bough 300 high from 2400 to 3100, and thorns hanging from 300 up at 2700, over a bramble floor.
    const room = {
      ...ROOMS['canopy-1']!,
      perches: [{ id: 'bough', top: 300, area: strip(2400, 3100) }],
      course: { id: 'test', pits: [strip(2000, 4000)], thorns: [{ id: 'H', x0: 2700, x1: 2750, z0: 300, z1: 940 }] },
    } as RoomDef;
    const at = { x: 2500, y: 770 };
    const stop = walkStopsShort(room, at, { x: 3000, y: 770 }, 300)!;
    expect(stop.x).toBeGreaterThan(2700 - HAZARD_STOP_PX - 5);
    expect(stop.x).toBeLessThan(2700);
    // With them hanging higher, the bough carries the owl over the bramble: the way is clear.
    const higher = { ...room, course: { ...room.course!, thorns: [{ id: 'H', x0: 2700, x1: 2750, z0: 400, z1: 940 }] } } as RoomDef;
    expect(walkStopsShort(higher, at, { x: 3000, y: 770 }, 300)).toBeNull();
  });

  it('stops a walk off the end of a ledge at its edge, where the floor under that end is a pit (OP-537)', () => {
    // Brushstroke Bridges, the bench on the first island: the way back to the Great Hollow goes west off
    // the island's end (x 1100), and under it is the pond, with no bridge painted.
    const room = unpainted(ROOMS['brush-1']!);
    const bench = room.course!.benches!.find((b) => b.id === 'bench-1')!;
    const door = room.doors.find((d) => d.id === 'to-commons')!;
    const aim = { x: door.rect.x + door.rect.w / 2, y: bench.at.y };
    expect(walksIntoHazard(room, bench.at, aim, bench.top ?? 0)).toBe(true);
    const stop = walkStopsShort(room, bench.at, aim, bench.top ?? 0)!;
    expect(stop).not.toBeNull();
    expect(stop.x).toBeGreaterThan(1100);
    expect(stop.x).toBeLessThan(1100 + HAZARD_STOP_PX + 5);
    expect(walksIntoHazard(room, bench.at, stop, bench.top ?? 0)).toBe(false);
  });

  it('in every course room, from every bench to every doorway, both ways, walks the owl into no pit and no thorns (OP-537)', () => {
    let checked = 0;
    for (const def of Object.values(ROOMS)) {
      // With no ink painted, and with every bridge painted at once.
      for (const [how, room] of [['no ink', unpainted(def)], ['all ink', def]] as const) {
        for (const bench of room.course?.benches ?? []) {
          const z = bench.top ?? 0;
          for (const door of room.doors) {
            const aim = { x: door.rect.x + door.rect.w / 2, y: bench.at.y };
            const end = walkStopsShort(room, bench.at, aim, z) ?? aim;
            expect(walksIntoHazard(room, bench.at, end, z), `${room.id} ${bench.id} to ${door.id}, ${how}`).toBe(false);
            checked += 1;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(20);
  });

  it('leaves a clear way alone, and a room with no hazards', () => {
    expect(walkStopsShort(ROOMS['canopy-1'], { x: 120, y: 770 }, { x: 1500, y: 770 }, 0)).toBeNull();
    expect(walkStopsShort(ROOMS['canopy-roots'], { x: 180, y: 770 }, { x: 50, y: 770 }, 0)).toBeNull();
    expect(walkStopsShort(ROOMS['hub'], { x: 900, y: 760 }, { x: 2400, y: 730 }, 0)).toBeNull();
  });

  it('in every course room, from every way in to every doorway, walks the owl into no pit and no thorns', () => {
    let checked = 0;
    for (const room of Object.values(ROOMS)) {
      if (!room.course) continue;
      for (const [name, from] of Object.entries(room.spawns)) {
        for (const door of room.doors) {
          const aim = { x: door.rect.x + door.rect.w / 2, y: from.y };
          const end = walkStopsShort(room, from, aim, 0) ?? aim;
          // Already in a hazard where it comes in is no walk of its own.
          if (inPit(room, from)) continue;
          expect(walksIntoHazard(room.id, from, end, 0), `${room.id} ${name} to ${door.id}`).toBe(false);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(30);
  });
});
