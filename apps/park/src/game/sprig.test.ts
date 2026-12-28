import { describe, expect, it } from 'vitest';
import { HOLDS, Limb, ROOT_ENDS, SPRIG_FEET, along, bones, hangs, poseOf, rootWay, roundRing, type SprigAct, type SprigPlace } from './sprig';

const at: SprigPlace = { root: { x: 2260, y: 1630 }, lamp: { x: 2385, y: 1450 }, owl: 1, size: 1 };
const ACTS: SprigAct[] = ['offers', 'hugs', 'flees', 'cowers', 'droops', 'gives', 'waves', 'rests', 'beckons', 'takes'];

describe('the sprig that is the tree’s own hand', () => {
  it('runs from its foot to its tip in one piece, however it stands', () => {
    for (const act of ACTS) {
      const p = poseOf(act, at, 1000, false);
      const b = bones(p, 12);
      expect(b, act).toHaveLength(12);
      for (let i = 1; i < b.length; i++) expect(Math.hypot(b[i]!.x - b[i - 1]!.x, b[i]!.y - b[i - 1]!.y), act).toBeLessThan((b[i]!.long + b[i - 1]!.long) / 2 + 1);
      // A sprig, not an arm: never longer than two owls are tall.
      expect(b.reduce((a, x) => a + x.long, 0), act).toBeLessThan(400);
    }
  });

  it('has whatever it holds hanging from its curl, however it stands, and nothing where its hand is empty', () => {
    for (const act of ACTS) {
      const p = poseOf(act, at, 0, true);
      const lamp = hangs(p.tip, p.into, Math.cos((p.into * Math.PI) / 180) >= 0 ? 1 : -1, at.size);
      if (HOLDS.has(act)) expect([lamp.x, lamp.y].map(Math.round), act).toEqual([at.lamp.x, at.lamp.y]);
      else expect(Math.hypot(lamp.x - at.lamp.x, lamp.y - at.lamp.y), act).toBeGreaterThan(20);
    }
  });

  it('says it with its two broad leaves: open under what it offers, closed over what it hugs', () => {
    const fold = (act: SprigAct) => poseOf(act, at, 0, true).fold;
    expect(Math.max(fold('offers'), fold('gives'))).toBeLessThanOrEqual(0);
    expect([fold('hugs'), fold('flees'), fold('cowers')]).toEqual([1, 1, 1]);
    // Found, it hangs its head and its leaves.
    expect(poseOf('droops', at, 0, true).perk).toBeLessThan(0.2);
  });

  it('moves springily from one to the next and comes to rest there; in calm motion it never goes past', () => {
    for (const calm of [false, true]) {
      const limb = new Limb();
      const up = poseOf('waves', at, 0, true);
      for (let t = 16; t < 2000; t += 16) limb.tick(t, up, false, calm);
      const to = poseOf('rests', at, 0, true);
      let low = 0;
      for (let t = 2000; t < 5000; t += 16) low = Math.max(low, limb.tick(t, to, false, calm).tip.y);
      expect(limb.pose!.tip.x).toBeCloseTo(to.tip.x, 0);
      expect(limb.pose!.tip.y).toBeCloseTo(to.tip.y, 0);
      if (calm) expect(low).toBeLessThan(to.tip.y + 2);
      else expect(low).toBeGreaterThan(to.tip.y + 3);
    }
  });

  it('goes under the grass and is not left standing where it was when it comes up again somewhere else', () => {
    const limb = new Limb();
    for (let t = 16; t < 1500; t += 16) limb.tick(t, poseOf('offers', at, 0, true), true, false);
    for (let t = 1500; t < 2500; t += 16) limb.tick(t, poseOf('gone', at, 0, true), false, false);
    expect(limb.pose!.shown).toBe(0);
    const far = { ...at, root: { x: 2700, y: 1640 }, lamp: { x: 2600, y: 1450 } };
    expect(limb.tick(2516, poseOf('offers', far, 0, true), true, false).root).toEqual(far.root);
  });

  it('comes of the tree: its root runs from a painted one to its foot, spread evenly and never upside down', () => {
    for (const home of Object.values(ROOT_ENDS)) {
      const way = rootWay(home, SPRIG_FEET.pile);
      expect([way[0], way.at(-1)]).toEqual([home, SPRIG_FEET.pile]);
      const { at: humps, apart } = along(way, 9);
      for (let i = 1; i < humps.length; i++) expect(Math.hypot(humps[i]!.x - humps[i - 1]!.x, humps[i]!.y - humps[i - 1]!.y)).toBeCloseTo(apart, -1);
      for (const h of humps) expect(Math.abs(h.turn)).toBeLessThanOrEqual(90);
    }
  });

  it('goes round behind the ring an owl lands in, and under its rim to a sprig inside it', () => {
    const over = roundRing(rootWay(ROOT_ENDS.left, { x: 3200, y: 1640 }, 24));
    expect([over[0], over.at(-1)]).toEqual([ROOT_ENDS.left, { x: 3200, y: 1640 }]);
    for (const p of over) if (Math.abs(p.x - 2405) < 300) expect(p.y).toBeLessThan(1520);
    const inside = roundRing(rootWay(ROOT_ENDS.left, { x: 2330, y: 1650 }, 24));
    expect(inside.at(-1)!.x).toBeLessThan(2130);
    expect(inside.length).toBeGreaterThan(1);
    const clear = rootWay(ROOT_ENDS.right, { x: 3300, y: 1500 });
    expect(roundRing(clear).at(-1)).toEqual(clear.at(-1));
  });
});
