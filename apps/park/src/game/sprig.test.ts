import { describe, expect, it } from 'vitest';
import { Limb, ROOT_ENDS, SPRIG_FEET, along, bones, poseOf, rootWay, type SprigAct, type SprigPlace } from './sprig';

const at: SprigPlace = { root: { x: 2260, y: 1630 }, lamp: { x: 2385, y: 1450 }, owl: 1, size: 1 };
const ACTS: SprigAct[] = ['holds', 'hides', 'startles', 'pulls', 'stuffs', 'pats', 'twig', 'points', 'peeks', 'droops', 'gives', 'waves', 'rests', 'beckons', 'takes'];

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

  it('has its tip on the lamp while it holds it, and stands as straight as a stick while it is a twig', () => {
    for (const act of ['holds', 'hides', 'pulls', 'gives', 'takes'] as const) expect(poseOf(act, at, 0, true).tip, act).toEqual(at.lamp);
    const turns = bones(poseOf('twig', at, 0, false), 12).map((b) => b.turn);
    expect(Math.max(...turns) - Math.min(...turns)).toBeLessThan(6);
    expect(poseOf('twig', at, 0, false)).toEqual(poseOf('twig', at, 5000, false));
  });

  it('looks round toward the owl, and points away from what it hid', () => {
    for (const owl of [1, -1] as const) expect(Math.sign(poseOf('peeks', { ...at, owl }, 0, true).tip.x - at.root.x)).toBe(owl);
    expect(poseOf('points', at, 0, true).tip.x).toBeLessThan(at.root.x);
    // Found, it hangs its head and its leaves.
    const droops = poseOf('droops', at, 0, true);
    expect(droops.tip.y).toBeGreaterThan(poseOf('peeks', at, 0, true).tip.y);
    expect(droops.perk).toBeLessThan(0.2);
  });

  it('moves springily from one to the next and comes to rest there; in calm motion it never goes past', () => {
    for (const calm of [false, true]) {
      const limb = new Limb();
      const up = poseOf('twig', at, 0, true);
      for (let t = 16; t < 2000; t += 16) limb.tick(t, up, false, calm);
      const to = poseOf('droops', at, 0, true);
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
    for (let t = 16; t < 1500; t += 16) limb.tick(t, poseOf('holds', at, 0, true), true, false);
    for (let t = 1500; t < 2500; t += 16) limb.tick(t, poseOf('gone', at, 0, true), false, false);
    expect(limb.pose!.shown).toBe(0);
    const far = { ...at, root: { x: 2700, y: 1640 }, lamp: { x: 2600, y: 1450 } };
    expect(limb.tick(2516, poseOf('holds', far, 0, true), true, false).root).toEqual(far.root);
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
});
