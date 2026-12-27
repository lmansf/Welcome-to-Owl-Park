import { describe, expect, it, vi } from 'vitest';
import { CAUGHT_MS, HANDS, SHY, SHY_SHEET, ShyTree, gazeAt, treeKnows, treeMeets, type Watched } from './shyTree';

const GATE = 2400;
const owl = (o: Partial<Watched> = {}): Watched => ({ pos: { x: 2400, y: 1740 }, facing: 1, vy: 0, lookingBack: false, faceShown: true, ...o });
const SMILE = 1;
const OPEN = 3;
/** When a tree lit at 0 first peeps. */
const FIRST = SHY.noticesMs + SHY.firstMs;

/** A tree played up to `until` with the same owl standing there. */
function shy(until: number, knows = false) {
  const tree = new ShyTree(GATE, knows);
  for (let t = 0; t < until; t += 16) tree.face(t, owl(), true);
  return tree;
}

describe('the shy tree', () => {
  it('shows nothing of its eyes until the light has come, then hides them, then peeps over its leaves', () => {
    const tree = new ShyTree(GATE, false);
    expect(tree.face(0, owl(), false)).toEqual({ smile: 'none', eyes: 0, hands: [HANDS.rest, HANDS.rest] });
    expect(tree.mood).toBe('asleep');
    expect(tree.face(100, owl(), true).eyes).toBe(0);
    const hid = tree.face(100 + SHY.noticesMs, owl(), true);
    expect(hid).toEqual({ smile: 'smiling', eyes: SMILE, hands: [HANDS.hide, HANDS.hide] });
    const out = tree.face(100 + FIRST + SHY.daresMs, owl(), true);
    expect(out.eyes).toBeGreaterThanOrEqual(OPEN);
    expect(Math.min(out.hands[0].y, out.hands[1].y)).toBeGreaterThan(HANDS.hide.y + 40);
  });

  it('hides as the owl turns or starts toward it, and cannot help looking again', () => {
    const tree = shy(FIRST + 500);
    const t = FIRST + 500;
    expect(tree.peeps(t)).toBe(true);
    expect(tree.face(t, owl({ facing: -1 }), true).eyes).toBe(SMILE);
    expect(tree.peeps(t + SHY.hidesMs - 20)).toBe(false);
    expect(tree.peeps(t + SHY.hidesMs)).toBe(true);
    const later = t + 3000;
    tree.face(later, owl({ facing: -1, vy: -200 }), true);
    expect(tree.peeps(later)).toBe(false);
    // Still coming nearer: it peeps all the same.
    tree.face(later + SHY.hidesMs, owl({ facing: -1, vy: -200 }), true);
    expect(tree.peeps(later + SHY.hidesMs)).toBe(true);
  });

  it('keeps its face hidden from an owl that can see only part of it, though its light still goes to look', () => {
    const tree = shy(FIRST + 500);
    const off = Array.from({ length: 200 }, (_, i) => tree.face(FIRST + 500 + i * 30, owl({ faceShown: false }), true));
    expect(off.every((f) => f.eyes === SMILE)).toBe(true);
    expect(tree.curious(FIRST + 6470)).toBe(true);
    expect(tree.peeking(FIRST + 6470, 2400)).toBe(false);
  });

  it('is caught by a head turned right round, and only while it peeps', () => {
    const early = shy(SHY.noticesMs + 200);
    early.face(SHY.noticesMs + 200, owl({ lookingBack: true }), true);
    expect(early.mood).toBe('shy');
    const tree = shy(FIRST + 4000);
    const caught = vi.fn();
    tree.onCaught = caught;
    const t = FIRST + 4000;
    expect(tree.peeking(t, 2400)).toBe(true);
    // Not by the pool or the leaves, where its face is off the screen and there is something else to do.
    expect([890, 3770].map((x) => tree.peeking(t, x))).toEqual([false, false]);
    expect(tree.face(t, owl({ lookingBack: true }), true)).toEqual({ smile: 'smiling', eyes: 8, hands: [HANDS.up, HANDS.up] });
    tree.face(t + 50, owl({ lookingBack: true }), true);
    expect(caught).toHaveBeenCalledTimes(1);
    expect(tree.caughtFor(t + 50)).toBe(50);
    // Long enough to be seen: over two seconds of it laughing.
    expect(CAUGHT_MS).toBeGreaterThan(3000);
    const laugh = tree.face(t + SHY.foundMs + SHY.hideAgainMs + 10, owl(), true);
    expect([laugh.eyes, laugh.smile]).toEqual([SMILE, 'laughing']);
    tree.face(t + CAUGHT_MS, owl(), true);
    expect(tree.mood).toBe('friend');
    // It hides from it no more, whichever way it faces.
    const seen = Array.from({ length: 60 }, (_, i) => tree.face(t + CAUGHT_MS + i * 100, owl({ facing: i % 2 ? 1 : -1 }), true));
    expect(seen.filter((f) => f.eyes >= OPEN).length).toBeGreaterThan(40);
    expect(seen.every((f) => f.hands[0].x > 60)).toBe(true);
  });

  it('says it is peeping for a while at a time, and again later to an owl that has not found out', () => {
    const tree = shy(0);
    const said: boolean[] = [];
    for (let t = 0; t < 60_000; t += 50) {
      tree.face(t, owl(), true);
      said.push(tree.peeking(t, 2400));
    }
    const starts = said.filter((v, i) => v && !said[i - 1]).length;
    expect(starts).toBeGreaterThanOrEqual(3);
    expect(said.filter(Boolean).length / said.length).toBeLessThan(0.75);
  });

  it('waves to an owl it knows and never hides from it', () => {
    const tree = new ShyTree(GATE, true);
    const faces = Array.from({ length: 400 }, (_, i) => tree.face(i * 50, owl({ facing: i % 9 < 4 ? 1 : -1 }), true));
    expect(tree.mood).toBe('friend');
    expect(faces.some((f) => f.hands[1].y < 0 && f.hands[0].y > 0)).toBe(true);
    expect(faces.every((f) => f.hands[0].y > 20)).toBe(true);
  });

  it('looks toward the owl with both eyes, and every frame is one of the picture’s', () => {
    expect([gazeAt(GATE, 500), gazeAt(GATE, GATE), gazeAt(GATE, 4200)]).toEqual([0, 2, 4]);
    const tree = shy(FIRST);
    for (let t = 0; t < 30_000; t += 90) {
      const { eyes } = tree.face(FIRST + t, owl({ facing: t % 4000 < 2000 ? 1 : -1, pos: { x: (t * 7) % 4800, y: 1500 }, lookingBack: t > 20_000 }), true);
      expect(Number.isInteger(eyes) && eyes >= 0 && eyes < SHY_SHEET.cols * SHY_SHEET.rows).toBe(true);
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
