import { describe, expect, it } from 'vitest';
import { BODY, OwlBody, type BodyPose } from './owlBody';

const DT = 1000 / 60;
/** A walk of `far` room px, then standing `after` ms: every pose drawn. */
function go(far: number, { after = 900, speed = 260, dir = 1 as 1 | -1, body = new OwlBody(() => 0.5) } = {}) {
  const seen: Array<BodyPose & { mode: string; left: number }> = [];
  let now = 1000;
  const frame = (moving: boolean, left: number, gone: number) => seen.push({ ...body.tick({ now: (now += DT), dt: DT, moving, left, gone, dir, across: 1, x: 0 }), mode: body.mode, left });
  const step = (speed * DT) / 1000;
  for (let left = far; left > 0; left -= step) frame(true, left, step);
  const down = seen.length;
  for (let t = 0; t < after; t += DT) frame(false, 0, 0);
  return { body, seen, down };
}
const jump = (seen: BodyPose[], of: (p: BodyPose) => number) => Math.max(...seen.slice(1).map((p, i) => Math.abs(of(p) - of(seen[i]!))));

describe('a painted owl’s body', () => {
  it('walks a few steps on feet that lift and are set down in turn, and never leaves the ground', () => {
    const { seen } = go(140);
    const steps = seen.filter((p) => p.feet && p.mode === 'walk');
    expect(seen.every((p) => p.z === 0 && !p.wings)).toBe(true);
    for (const i of [0, 1] as const) expect(steps.some((p) => p.feet![i].y - p.rise < -BODY.lift * 0.7)).toBe(true);
    // One foot is always down.
    expect(steps.every((p) => Math.max(p.feet![0].y, p.feet![1].y) - p.rise > -0.01)).toBe(true);
    expect(Math.min(...steps.map((p) => p.lean)) < 0 && Math.max(...steps.map((p) => p.lean)) > 0).toBe(true);
  });

  it('crouches, springs, skims on beating wings and is down as it gets there', () => {
    const { seen, down } = go(900);
    const at = (m: string) => seen.findIndex((p) => p.mode === m);
    expect(at('crouch')).toBeLessThan(at('skim'));
    expect(at('skim')).toBeLessThan(at('down'));
    expect(Math.min(...seen.slice(at('crouch'), at('skim') + 2).map((p) => p.sy))).toBeLessThan(0.92);
    expect(Math.max(...seen.map((p) => p.z))).toBeLessThan(BODY.high + BODY.stroke + 1);
    expect(seen.some((p) => p.wings?.beating) && seen.some((p) => p.wings && !p.wings.beating && p.mode === 'skim')).toBe(true);
    expect(seen[down - 1]!.z).toBeLessThan(14);
    expect(seen.at(-1)!.wings).toBeNull();
    // Down, it gives and comes back.
    expect(Math.min(...seen.slice(down - 4, down + 25).map((p) => p.sy))).toBeLessThan(0.95);
    expect(seen.at(-1)!.sy).toBeCloseTo(1, 1);
  });

  it('never jumps from one picture of itself to the next', () => {
    const body = new OwlBody(() => 0.5);
    const seen = [...go(700, { body }).seen, ...go(60, { body, dir: -1 }).seen, ...go(1200, { body }).seen];
    expect(jump(seen, (p) => p.z)).toBeLessThan(9);
    expect(jump(seen, (p) => p.sy)).toBeLessThan(0.075);
    expect(jump(seen, (p) => p.lean)).toBeLessThan(0.05);
    expect(jump(seen, (p) => p.head.rot)).toBeLessThan(0.05);
    expect(jump(seen, (p) => p.wings?.open ?? 0)).toBeLessThan(0.3);
    for (const p of seen) for (const v of [p.z, p.sx, p.sy, p.lean, p.head.x, p.head.y, p.head.rot, p.late.x, p.late.y, p.late.rot]) expect(Number.isFinite(v)).toBe(true);
  });

  it('holds its head level as the body leans, and looks before it comes round', () => {
    const { seen, body } = go(900);
    const lean = seen.filter((p) => p.mode === 'skim').slice(20);
    expect(lean.every((p) => p.lean > 0.05 && p.head.rot < 0)).toBe(true);
    const turn = go(100, { body, dir: -1 }).seen;
    const looks = turn.findIndex((p) => p.way === -1);
    const round = turn.findIndex((p) => p.dir === -1);
    expect(looks).toBeGreaterThanOrEqual(0);
    expect(looks).toBeLessThan(round);
    // It comes round at its narrowest.
    expect(turn[round]!.sx).toBeLessThan(0.85);
  });

  it('jumps when startled, looking that way, and with its wings out when delighted', () => {
    const { body } = go(0);
    body.startle(-1);
    const a = go(0, { body, after: 700 }).seen;
    expect(Math.max(...a.map((p) => p.z))).toBeGreaterThan(18);
    expect(a.some((p) => p.way === -1)).toBe(true);
    body.delight();
    const b = go(0, { body, after: 1200 }).seen;
    expect(b.some((p) => p.wings?.beating && p.shut)).toBe(true);
    expect(b.at(-1)!.z).toBe(0);
    body.glanceAt(500);
    expect(go(0, { body, after: 1500 }).seen.at(-1)!.way).toBe(1);
  });

  it('comes down softly when let go of in the air, and is still after a reset', () => {
    const body = new OwlBody(() => 0.5);
    let now = 0;
    const t = (moving: boolean) => body.tick({ now: (now += DT), dt: DT, moving, left: moving ? 2000 : 0, gone: 4, dir: 1, across: 1, x: 0 });
    for (let i = 0; i < 90; i++) t(true);
    expect(body.mode).toBe('skim');
    const z = Array.from({ length: 30 }, () => t(false).z);
    expect(z[0]).toBeGreaterThan(30);
    expect(z.at(-1)).toBe(0);
    body.reset();
    expect(t(false)).toMatchObject({ z: 0, wings: null, feet: null });
  });
});
