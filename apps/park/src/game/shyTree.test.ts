import { describe, expect, it, vi } from 'vitest';
import { SHY, SHY_SHEET, ShyTree, gazeAt, inSight, treeKnows, treeMeets, type Watched } from './shyTree';

const LEFT = 2068;
const RIGHT = 2728;
const owl = (o: Partial<Watched> = {}): Watched => ({ pos: { x: 2400, y: 1740 }, facing: 1, vy: 0, lookingBack: false, ...o });
const HIDING = 1;
const awake = SHY.wakeMs + SHY.seesYouMs;

/** A tree past its waking, at `t0`. */
function shy(knows = false, o = owl()) {
  const tree = new ShyTree([LEFT, RIGHT], knows);
  tree.frames(0, o, true);
  tree.frames(awake, o, true);
  return tree;
}

describe('the shy tree', () => {
  it('sleeps until the light has come, then wakes, looks at the owl and hides', () => {
    const tree = new ShyTree([LEFT, RIGHT], false);
    expect(tree.frames(0, owl(), false)).toEqual([0, 0]);
    expect(tree.mood).toBe('asleep');
    tree.frames(1000, owl(), true);
    expect(tree.mood).toBe('waking');
    expect(tree.frames(1000 + SHY.wakeMs + 100, owl(), true).every((f) => f >= 14)).toBe(true);
    expect(tree.frames(1000 + awake, owl(), true).every((f) => f <= 2)).toBe(true);
    expect(tree.mood).toBe('shy');
  });

  it('peeks only from behind the owl, and shuts as it turns', () => {
    const tree = shy();
    const later = awake + 5000;
    tree.frames(awake + 1000, owl(), true);
    const [l, r] = tree.frames(later, owl({ facing: 1 }), true);
    expect(l).toBeGreaterThan(3);
    expect(r).toBe(HIDING);
    tree.frames(later + 16, owl({ facing: -1 }), true);
    expect(tree.frames(later + 200, owl({ facing: -1 }), true)[0]).toBe(HIDING);
    expect(tree.frames(later + 3000, owl({ facing: -1 }), true)[1]).toBeGreaterThan(3);
  });

  it('hides from an owl coming up to it and looks after one going away', () => {
    expect(inSight(LEFT, owl({ vy: -300 }))).toBe(true);
    expect(inSight(RIGHT, owl({ vy: -300, facing: -1 }))).toBe(true);
    expect(inSight(RIGHT, owl({ vy: 300, facing: 1 }))).toBe(false);
  });

  it('is caught by a head turned right round, and only while an eye is open', () => {
    const early = shy();
    early.frames(awake + 20, owl({ lookingBack: true }), true);
    expect(early.mood).toBe('shy');
    const tree = shy();
    const caught = vi.fn();
    tree.onCaught = caught;
    tree.frames(awake + 1000, owl(), true);
    tree.frames(awake + 4000, owl(), true);
    expect(tree.peeking(awake + 4000, 2400)).toBe(true);
    // Not by the pool or the leaves, where its eyes are off the screen and there is something else to do.
    expect([890, 3770].map((x) => tree.peeking(awake + 4000, x))).toEqual([false, false]);
    expect(tree.frames(awake + 4100, owl({ lookingBack: true }), true)).toEqual([3, 3]);
    tree.frames(awake + 4200, owl({ lookingBack: true }), true);
    expect(caught).toHaveBeenCalledTimes(1);
    const after = awake + 4100 + SHY.caughtMs + SHY.laughMs;
    tree.frames(after, owl(), true);
    expect(tree.mood).toBe('friend');
    // It hides from it no more, whichever way it faces.
    const seen = Array.from({ length: 40 }, (_, i) => tree.frames(after + 400 + i * 100, owl({ facing: i % 2 ? 1 : -1 }), true)).flat();
    expect(seen.filter((f) => f >= 19).length).toBeGreaterThan(50);
    // And when its eyes do shut it is a smile, and soon over: never for as long as it hid.
    expect(SHY.smileMs).toBeLessThan(SHY.smileEveryMs / 4);
  });

  it('says it is peeking for a while, then leaves the owl to find out', () => {
    const tree = shy();
    let said = 0;
    for (let t = 1000; t < 60_000; t += 50) {
      tree.frames(awake + t, owl(), true);
      if (tree.peeking(awake + t, 2400)) said += 50;
    }
    expect(said).toBeGreaterThan(10_000);
    expect(said).toBeLessThanOrEqual(SHY.hintForMs + 100);
  });

  it('greets an owl it knows and never hides from it', () => {
    const tree = shy(true);
    expect(tree.mood).toBe('friend');
  });

  it('looks toward the owl, and every frame is one of the picture’s', () => {
    expect([gazeAt(LEFT, 500), gazeAt(LEFT, LEFT), gazeAt(LEFT, 4200)]).toEqual([0, 2, 4]);
    const tree = shy();
    for (let t = 0; t < 20_000; t += 90) {
      for (const f of tree.frames(awake + t, owl({ facing: t % 4000 < 2000 ? 1 : -1, pos: { x: (t * 7) % 4800, y: 1500 } }), true)) {
        expect(Number.isInteger(f) && f >= 0 && f < SHY_SHEET.cols * SHY_SHEET.rows).toBe(true);
      }
    }
  });

  it('is remembered on this device, and a page that may not store says so quietly', () => {
    const kept = new Map<string, string>();
    const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
    expect(treeKnows(store)).toBe(false);
    treeMeets(store);
    expect(treeKnows(store)).toBe(true);
    expect(treeKnows(null)).toBe(false);
    // Asked to meet it again, it is shy once more.
    expect(treeKnows(store, '?nonests=1&meet=1')).toBe(false);
    expect(() => treeMeets({ setItem: () => { throw new Error('no'); } })).not.toThrow();
  });
});
