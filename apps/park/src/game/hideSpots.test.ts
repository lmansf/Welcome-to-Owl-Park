import { LOBBY3_FLOOR, LOBBY3_HATS, LOBBY3_HAT_FRAMES, LOBBY3_LAMPS, LOBBY3_LEAVES, LOBBY3_SPRIG, LOBBY3_SPRIG_BARK, LOBBY3_SPRIG_FRAMES, pointInPolygon } from '@owl-park/shared';
import { describe, expect, it } from 'vitest';
import { DAY_FOUND, DAY_HIDES_AT, DAY_PLACES, DaySurprise, GOLD_MOST, HIDE, HIDE_SPOTS, PILE, Peek, WAY, bloomKept, dayOf, dayPlace, finds, givesAway, goldPlaces, hideFlag, keepFind, looksAt, wayTo, type DayFrame, type Seeker } from './hideSpots';

const RING = { x: 2400, y: 1690 };
const owl = (o: Partial<Seeker> = {}): Seeker => ({ pos: { ...RING }, facing: 1, lookingBack: false, ...o });

describe('where the tree hides a light', () => {
  it('can be walked to and found, every place of them, and none from the ring an owl lands in', () => {
    for (const p of DAY_PLACES) {
      const s = HIDE_SPOTS[p];
      expect(pointInPolygon(s.from, [...LOBBY3_FLOOR]), p).toBe(true);
      const d = new DaySurprise(p);
      expect(d.near(s.from), p).toBe(true);
      expect(d.near(RING), p).toBe(false);
    }
    expect(pointInPolygon(PILE.from, [...LOBBY3_FLOOR])).toBe(true);
    // An owl that flops into the leaves lands on it.
    expect(Math.hypot(LOBBY3_LEAVES.x - PILE.from.x, LOBBY3_LEAVES.y - PILE.from.y)).toBeLessThan(PILE.reach);
  });

  it('goes round by the days, never the same place two days running, nor for every kind of owl on one', () => {
    const days = [...Array(10)].map((_, i) => dayPlace(20_000 + i));
    for (let i = 1; i < days.length; i++) expect(days[i]).not.toBe(days[i - 1]);
    expect(new Set(days).size).toBe(DAY_PLACES.length);
    expect(new Set([0, 1, 2, 3, 4].map((k) => dayPlace(20_000, k))).size).toBe(5);
  });

  it('counts a day by the owl’s own calendar', () => {
    const late = new Date(2026, 11, 26, 23, 59);
    expect(dayOf(new Date(2026, 11, 26, 0, 1))).toBe(dayOf(late));
    expect(dayOf(new Date(2026, 11, 27, 0, 1)) - dayOf(late)).toBe(1);
  });

  it('has every hat inside the one picture', () => {
    for (const [name, f] of Object.entries(LOBBY3_HAT_FRAMES)) expect([f.x + f.w <= LOBBY3_HATS.w, f.y + f.h <= LOBBY3_HATS.h], name).toEqual([true, true]);
    for (const [name, f] of Object.entries(LOBBY3_SPRIG_FRAMES)) expect([f.x + f.w <= LOBBY3_SPRIG.w, f.y + f.h <= LOBBY3_SPRIG.h], name).toEqual([true, true]);
    expect(LOBBY3_SPRIG_BARK.n * LOBBY3_SPRIG_BARK.step).toBeLessThanOrEqual(LOBBY3_SPRIG_FRAMES['curl-bark'].x);
  });
});

describe('a light that is bad at hiding', () => {
  const at = { x: 3010, y: 1586 };
  const run = (p: Peek, from: number, ms: number, o: Seeker, friend = false, calm = false) => {
    const seen = [];
    for (let t = 0; t < ms; t += 16) seen.push(p.tick(from + t, o, at, friend, calm));
    return seen;
  };

  it('is right up while nobody looks, goes down when it is looked at, and peeps too soon', () => {
    const p = new Peek();
    expect(run(p, 1000, 900, owl({ facing: -1 })).at(-1)!.up).toBe(1);
    const seen = run(p, 2000, 6000, owl());
    expect(Math.min(...seen.map((f) => f.up))).toBeCloseTo(HIDE.shows, 2);
    const down = seen.findIndex((f) => f.up <= HIDE.shows + 0.01);
    const peep = seen.slice(down).findIndex((f) => f.up > HIDE.peep - 0.02);
    expect(peep).toBeGreaterThan(0);
    expect(seen.slice(down + peep).some((f) => f.up <= HIDE.shows + 0.01)).toBe(true);
    // Always something of it to see.
    expect(Math.min(...seen.map((f) => f.up))).toBeGreaterThan(0.3);
  });

  it('gives itself away when another owl is upon it: it jumps, and giggles', () => {
    const p = new Peek();
    let giggles = 0;
    p.onGiggle = () => giggles++;
    run(p, 1000, 200, owl());
    const was = giggles;
    const seen = run(p, 1200, 900, owl(), true);
    expect(Math.max(...seen.map((f) => f.jump))).toBeGreaterThan(40);
    expect(giggles).toBeGreaterThan(was);
    expect(givesAway({ pos: { x: at.x - 100, y: at.y + 60 }, facing: () => 1 }, at)).toBe(true);
    expect(givesAway({ pos: { x: at.x - 100, y: at.y + 60 }, facing: () => -1 }, at)).toBe(false);
    expect(givesAway({ pos: { x: at.x - 350, y: at.y }, lookingBack: true, facing: () => -1 }, at)).toBe(true);
    expect(looksAt(owl({ facing: -1 }), at)).toBe(false);
  });

  it('in calm motion neither jumps nor trembles', () => {
    const seen = run(new Peek(), 1000, 5000, owl(), true, true);
    expect(seen.every((f) => f.jump === 0 && f.shiver === 0)).toBe(true);
  });
});

describe('the light hidden for the day', () => {
  const run = (d: DaySurprise, from: number, ms: number, o: Seeker = owl()): DayFrame[] => {
    const seen: DayFrame[] = [];
    for (let t = 0; t < ms; t += 16) seen.push(d.tick(from + t, o, true, false, false));
    return seen;
  };

  it('waits for the lamp in the grass to have waved, is found by its own button or a look round, and then flies up into a lantern, which stays lit', () => {
    for (const place of DAY_PLACES) {
      const d = new DaySurprise(place);
      let found = 0;
      d.onFound = () => found++;
      expect(d.tick(500, owl(), false, false, false).shown).toBe(0);
      expect(run(d, 1000, DAY_HIDES_AT - 100).at(-1)!.shown).toBe(0);
      expect(d.canFind(d.spot.from)).toBe(false);
      const hid = run(d, 1000 + DAY_HIDES_AT, 900).at(-1)!;
      expect([d.mood, hid.shown, hid.hat]).toEqual(['hiding', 1, 0]);
      expect([d.canFind(RING), d.canFind(d.spot.from)]).toEqual([false, true]);
      d.tick(9000, owl({ pos: d.spot.from, lookingBack: true }), true, false, false);
      expect([d.mood, found]).toEqual(['found', 1]);
      const seen = run(d, 9016, 4000);
      expect(seen[4]!.cheer).toBeGreaterThan(0.9);
      expect(Math.max(...seen.map((f) => f.jump))).toBeCloseTo(DAY_FOUND.leap, 0);
      expect([seen.at(-1)!.hat, seen.at(-1)!.cheer, seen.at(-1)!.up]).toEqual([null, 0, 1]);
      // Its sprig blushes; it is gone from there as it flies; and the lantern opens as it gets there.
      const flies = seen.findIndex((f) => f.hop !== null);
      expect(seen[flies - 1]!.pink).toBe(1);
      expect([seen[flies]!.lit, seen.at(-1)!.shown, seen.at(-1)!.lit, seen.at(-1)!.hop, seen.at(-1)!.act]).toEqual([0, 0, 1, null, 'rests']);
      expect(d.find(20_000)).toBe(false);
    }
  });

  it('found already, is up in its lantern from the start: no hat, no prompt, no cheer', () => {
    const d = new DaySurprise('log', true);
    const f = run(d, 1000, 1200).at(-1)!;
    expect([f.shown, f.hat, f.cheer, f.jump, d.canFind(d.spot.from)]).toEqual([0, null, 0, 0, false]);
    expect([f.lit, f.act]).toEqual([1, 'rests']);
  });

  it('lights a lantern gold for every day’s light found, the nearest first, never one an owl has, and never all of them', () => {
    const by = HIDE_SPOTS.log.at;
    const one = goldPlaces(1, LOBBY3_LAMPS, new Set(), by);
    expect(one).toHaveLength(1);
    const more = goldPlaces(4, LOBBY3_LAMPS, new Set(), by);
    expect([more[0], new Set(more).size]).toEqual([one[0], 4]);
    expect(goldPlaces(4, LOBBY3_LAMPS, new Set(one), by)).not.toContain(one[0]);
    expect(goldPlaces(99, LOBBY3_LAMPS, new Set(), by)).toHaveLength(GOLD_MOST);
    expect(GOLD_MOST).toBeLessThan(LOBBY3_LAMPS.length);
    expect(goldPlaces(3, LOBBY3_LAMPS, new Set(LOBBY3_LAMPS.keys()), by)).toEqual([]);
  });

  it('keeps what a device has found: once a day, and a little more blossom for each', () => {
    const kept = new Map<string, string>();
    const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
    expect(finds(storage)).toEqual({ day: -1, count: 0 });
    keepFind(storage, 20_000);
    expect(keepFind(storage, 20_000)).toEqual({ day: 20_000, count: 1 });
    expect(keepFind(storage, 20_001).count).toBe(2);
    expect(finds(storage)).toEqual({ day: 20_001, count: 2 });
    expect([bloomKept(0), bloomKept(1) > bloomKept(0), bloomKept(99)]).toEqual([0.3, true, 1]);
    kept.set('owlpark.treeFinds', 'nonsense');
    expect(finds(storage).count).toBe(0);
    expect(keepFind(null, 5)).toEqual({ day: 5, count: 1 });
  });

  it('is put where the page asks for looking at', () => {
    expect(['?hide=pool', '?hide=leaves&meet=1', '?hide=moon', ''].map((s) => hideFlag(s))).toEqual(['pool', 'leaves', null, null]);
  });
});

describe('the leaf that points the way', () => {
  const view = { x: 1825, y: 900, w: 1150, h: 1978 };
  it('hangs at the screen’s edge toward what is off it, and is gone once that is on it', () => {
    const w = wayTo(view, 0.435, { x: PILE.x, y: PILE.y })!;
    expect(w.x).toBeCloseTo(view.x + view.w - WAY.edge / 0.435, 3);
    expect(Math.abs(w.turn)).toBeLessThan(5);
    expect(wayTo(view, 0.435, { x: 2400, y: 1600 })).toBeNull();
  });
});
