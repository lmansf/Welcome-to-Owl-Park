import { LOBBY3_BLOSSOMS, LOBBY3_LAMPS, LOBBY3_LAMP_FRAMES, LOBBY3_LAMP_SHEET, LOBBY3_OWN_LAMP, LOBBY3_SPRAYS } from '@owl-park/shared';
import { describe, expect, it } from 'vitest';
import { LampRow, OFFSETS, glowOf } from './lampRow';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `owl-${i * 7919}`);
const key = (a: { place: number; beside: number }) => `${a.place}:${a.beside}`;

describe('a lamp for every owl in the room', () => {
  it('gives each its own, round the gate first, and never moves one while its owl is here', () => {
    const row = new LampRow(17, 12);
    const five = new Map([...row.owls(ids(5))].map(([id, a]) => [id, key(a)]));
    expect(new Set(five.values()).size).toBe(5);
    expect([...row.owls(ids(5)).values()].every((a) => a.place < 12 && a.beside === 0)).toBe(true);
    const all = row.owls([...ids(17)].reverse());
    for (const [id, a] of five) expect(key(all.get(id)!)).toBe(a);
    expect(new Set([...all.values()].map(key)).size).toBe(17);
  });

  it('gives a lamp up as its owl leaves, and the same one back to it if nobody has it', () => {
    const row = new LampRow(17, 12);
    const was = key(row.owls(['ann', 'bo']).get('ann')!);
    expect(row.owls(['bo']).has('ann')).toBe(false);
    expect(key(row.owls(['bo', 'ann']).get('ann')!)).toBe(was);
  });

  it('hangs small ones beside the big ones when there are more owls than places, and leaves nobody out', () => {
    const n = LOBBY3_LAMPS.length;
    const row = new LampRow(n, 12);
    const crowd = row.owls(ids(79));
    expect(crowd.size).toBe(79);
    expect(new Set([...crowd.values()].map(key)).size).toBe(79);
    expect([...crowd.values()].filter((a) => a.beside === 0)).toHaveLength(n);
    const more = row.owls(ids(200));
    expect(more.size).toBe(200);
    expect([...more.values()].every((a) => a.beside < OFFSETS.length && a.place < n)).toBe(true);
  });

  it('lights it in the owl’s own colour, bright whatever that is', () => {
    const ch = (c: number) => [c >> 16, (c >> 8) & 255, c & 255] as const;
    for (const hex of ['#2F3E5C', '#5C4033', '#C9A227', '#111111', '#ffffff', '#FF2AA1']) expect(Math.max(...ch(glowOf(hex))), hex).toBeGreaterThan(210);
    const [r, , b] = ch(glowOf('#2F3E5C'));
    expect(b).toBeGreaterThan(r + 40);
    const [wr, , wb] = ch(glowOf('#808080'));
    expect(wr).toBeGreaterThan(wb + 40);
  });

  it('hangs apart from the rest and from the visitor’s own, and is cut from its picture whole', () => {
    const places = [LOBBY3_OWN_LAMP, ...LOBBY3_LAMPS];
    for (const [i, a] of places.entries()) for (const b of places.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(110);
    for (const [name, f] of Object.entries(LOBBY3_LAMP_FRAMES)) {
      expect(f.x + f.w, name).toBeLessThanOrEqual(LOBBY3_LAMP_SHEET.w);
      expect(f.y + f.h, name).toBeLessThanOrEqual(LOBBY3_LAMP_SHEET.h);
    }
    for (const [, , , , kind] of LOBBY3_BLOSSOMS) expect(`blossom-${kind}` in LOBBY3_LAMP_FRAMES).toBe(true);
  });

  it('every lamp hangs at the end of its own bough, and no blossom floats: each opens on a twig', () => {
    [LOBBY3_OWN_LAMP, ...LOBBY3_LAMPS].forEach((p, i) => {
      const name = (i === 0 ? 'bough-own' : `bough-${i - 1}`) as keyof typeof LOBBY3_LAMP_FRAMES;
      const f = LOBBY3_LAMP_FRAMES[name];
      // Boughs are painted at a px a room px. Its picture reaches the lamp, and goes on well past it to the bark.
      expect(p.x - p.bough.x, name).toBeGreaterThanOrEqual(f.left);
      expect(p.x - p.bough.x, name).toBeLessThanOrEqual(f.left + f.w);
      expect(p.y - p.bough.y, name).toBeGreaterThanOrEqual(f.top);
      expect(p.y - p.bough.y, name).toBeLessThanOrEqual(f.top + f.h + 14);
      expect(Math.max(f.w, f.h), name).toBeGreaterThan(70);
    });
    for (const [x, y] of LOBBY3_BLOSSOMS) expect(Math.min(...LOBBY3_SPRAYS.map(([sx, sy]) => Math.hypot(x - sx, y - sy))), `${x},${y}`).toBeLessThan(180);
    // Few, in little clusters.
    expect(LOBBY3_BLOSSOMS.length).toBeLessThanOrEqual(LOBBY3_SPRAYS.length * 4);
  });

  it('has a print for every kind of owl and a feather for every shut lamp', () => {
    for (const k of ['great-horned', 'snowy', 'barn', 'screech', 'burrowing']) expect(`mark-${k}` in LOBBY3_LAMP_FRAMES, k).toBe(true);
    for (let i = 0; i < 6; i++) expect(`feather-${i}` in LOBBY3_LAMP_FRAMES).toBe(true);
  });
});
