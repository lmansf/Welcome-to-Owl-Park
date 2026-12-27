import { describe, expect, it } from 'vitest';
import { HIDE, PILE } from './hideSpots';
import { BOLT, CAUGHT_MS, FOUND, GATE_MOUTH, HANG, HELD_OUT, KNOWN, LAMP, LAMP_GROUND, NERVE, RUNS_AT, STUFFS, ShyLamp, boltAt, treeKnows, treeMeets, type LampEvent, type LampFrame, type Watched } from './shyLamp';

const RING = { x: 2400, y: 1690 };
const owl = (o: Partial<Watched> = {}): Watched => ({ pos: { ...RING }, facing: 1, vx: 0, vy: 0, lookingBack: false, ...o });

/** A lamp and its clock, run a frame at a time. */
class Run {
  now = 1000;
  events: LampEvent[] = [];
  f!: LampFrame;
  constructor(readonly lamp = new ShyLamp(false)) {
    lamp.onEvent = (e) => this.events.push(e);
  }
  /** Caught at the owl's back, and on into the leaves. */
  intoLeaves(calm = false): LampFrame[] {
    this.for(UP, {}, calm);
    this.for(16, { lookingBack: true }, calm);
    return this.for(BOLTS, {}, calm);
  }
  for(ms: number, o: Partial<Watched> = {}, calm = false): LampFrame[] {
    const seen: LampFrame[] = [];
    for (let t = 0; t < ms; t += 16) {
      this.now += 16;
      seen.push((this.f = this.lamp.tick(this.now, owl(o), true, calm)));
    }
    return seen;
  }
}
const UP = LAMP.firstMs + LAMP.upMs * 2;
const BOLTS = RUNS_AT + BOLT.runMs + 40;
/** By the leaves, looking away from the lamp in them. */
const BY_PILE = { pos: { x: PILE.from.x + 60, y: PILE.from.y }, facing: 1 as const };

describe('the lamp the tree is too shy to hand over', () => {
  it('waits for the light, then comes up behind the owl’s back, whichever way it faces', () => {
    const lamp = new ShyLamp(false);
    expect(lamp.tick(500, owl(), false).ground.up).toBe(0);
    for (const facing of [1, -1] as const) {
      const r = new Run();
      r.for(UP, { facing });
      expect(Math.sign(r.f.ground.x - RING.x)).toBe(-facing);
      expect([r.f.ground.up, r.f.ground.open]).toEqual([1, 1]);
      // Held out toward the owl, its foot behind it.
      expect(r.f.ground.hook.x).toBeCloseTo(r.f.ground.x, 0);
      expect(Math.abs(r.f.ground.foot.x - RING.x)).toBeGreaterThan(Math.abs(r.f.ground.hook.x - RING.x));
      expect(r.f.ground.line).toBeGreaterThan(0.9);
      expect(r.events).toEqual(['pop']);
    }
  });

  it('is found by a look round while its words are not showing: as it comes up, and while they rest', () => {
    for (const wait of [LAMP.upMs, LAMP.upMs + LAMP.hintMs + LAMP.hintForMs + 200]) {
      const r = new Run();
      r.for(LAMP.firstMs);
      while (!r.lamp.isUp(r.now)) r.for(16);
      if (wait > LAMP.upMs) {
        r.for(LAMP.hintMs);
        r.lamp.hint(r.now);
        r.for(LAMP.hintForMs + 200);
      }
      expect(r.lamp.hint(r.now)).toBe(false);
      expect(r.lamp.isUp(r.now)).toBe(true);
      r.for(32, { lookingBack: true });
      expect(r.lamp.mood).toBe('bolting');
    }
  });

  it('dares nearer while the owl keeps still, a step at a time, and no nearer than it dares', () => {
    const r = new Run();
    r.for(UP);
    const first = RING.x - r.f.ground.x;
    expect(first).toBeCloseTo(LAMP.far, 0);
    r.for(800);
    expect(RING.x - r.f.ground.x).toBeCloseTo(first - LAMP.step, -1);
    r.for(12_000);
    expect(RING.x - r.f.ground.x).toBeGreaterThanOrEqual(LAMP.near - 1);
    expect(RING.x - r.f.ground.x).toBeLessThan(LAMP.near + 2);
  });

  it('looked at, stops still, blushes, hugs the lamp to itself long enough to be seen, and tries again on the other side', () => {
    const r = new Run();
    r.for(UP);
    r.for(NERVE.freezeMs - 40, { facing: -1 });
    expect([r.f.hand.act, r.f.ground.up]).toEqual(['offers', 1]);
    const seen = r.for(NERVE.ms - NERVE.freezeMs - 20, { facing: -1 });
    const hugs = seen.filter((f) => f.hand.act === 'hugs' && f.ground.up === 1);
    expect(hugs.length * 16).toBeGreaterThanOrEqual(1100);
    expect(hugs.at(-1)!.hand.pink).toBe(1);
    // Close to itself: over its own foot, not out by the owl; and never a shut bud, as those on the tree.
    expect(Math.abs(r.f.ground.hook.x - r.f.ground.foot.x)).toBeLessThanOrEqual(HELD_OUT.hug.x);
    expect(r.f.ground.open).toBeGreaterThan(0.3);
    r.for(LAMP.duckMs + 100, { facing: -1 });
    expect([r.f.hand.act, r.f.ground.up]).toEqual(['gone', 0]);
    r.for(LAMP.hidesMs + LAMP.upMs, { facing: -1 });
    expect(r.f.ground.x).toBeGreaterThan(RING.x);
    expect(r.events).toEqual(['pop', 'duck', 'pop']);
  });

  it('is scared by an owl coming at it backwards, not by one walking off, which it follows', () => {
    const near = new Run();
    near.for(12_000);
    near.for(40, { vx: -LAMP.charge * 2 });
    expect(near.events.at(-1)).toBe('duck');
    const off = new Run();
    off.for(UP);
    off.for(200, { pos: { x: RING.x + 150, y: RING.y }, vx: 200 });
    expect(off.events).toEqual(['pop']);
    off.for(2500, { pos: { x: 3200, y: 2000 } });
    expect(off.f.ground.x).toBeCloseTo(3200 - LAMP.far, -1);
  });

  it('keeps to the grass: against the roots it comes up on the only side there is', () => {
    const r = new Run();
    r.for(UP, { pos: { x: LAMP_GROUND.left + 40, y: 1700 }, facing: 1 });
    expect(r.f.ground.x).toBeGreaterThan(LAMP_GROUND.left + 40);
    // Pulled off from the far side, it goes round behind an owl in the ring, not through it.
    for (let k = 0; k <= 1; k += 0.05) expect(Math.hypot(boltAt(k, { x: 2185, y: 1644 }).x - RING.x, boltAt(k, { x: 2185, y: 1644 }).y - RING.y), `${k}`).toBeGreaterThan(150);
  });

  it('is found out only by a head turned right round while it is up', () => {
    const early = new Run();
    early.for(200, { lookingBack: true });
    expect(early.lamp.mood).toBe('shy');
    const turned = new Run();
    turned.for(UP);
    turned.for(300, { facing: -1 });
    turned.for(300, { facing: -1, lookingBack: true });
    expect(turned.lamp.mood).toBe('shy');
    const r = new Run();
    r.for(UP);
    r.for(32, { lookingBack: true });
    expect(r.lamp.mood).toBe('bolting');
    expect(r.events).toEqual(['pop', 'spotted']);
  });

  it('caught, is all of a fluster, tries after all, half as far, and runs for the leaves with it hugged close', () => {
    const r = new Run();
    r.for(UP);
    const from = { ...r.f.ground.foot };
    r.for(16, { lookingBack: true });
    const seen = r.for(BOLTS);
    const acts = seen.map((f) => f.hand.act);
    expect(acts.filter((a, i) => a !== acts[i - 1])).toEqual(['offers', 'hugs', 'offers', 'hugs', 'flees', 'cowers']);
    const out = (f: LampFrame) => Math.abs(f.ground.hook.x - f.ground.foot.x);
    const again = seen[Math.floor((BOLT.freezeMs + BOLT.hugsMs + 200) / 16)]!;
    expect(out(again)).toBeLessThan(out(seen[4]!) * 0.8);
    expect(out(again)).toBeGreaterThan(HELD_OUT.hug.x * 2);
    const run = seen.filter((f) => f.ground.trail && f.ground.trail.k > 0 && f.ground.trail.k < 1);
    expect(run[0]!.ground.foot.x).toBeCloseTo(from.x, -1);
    for (let i = 1; i < run.length; i++) expect(run[i]!.ground.foot.x).toBeGreaterThanOrEqual(run[i - 1]!.ground.foot.x);
    // In its arms all the way, not dragged after it.
    for (const f of run) expect(out(f)).toBeLessThanOrEqual(HELD_OUT.hug.x + 0.01);
    expect([r.lamp.mood, r.f.ground.leaves, r.f.ground.hat]).toEqual(['hiding', true, null]);
    r.for(STUFFS.hatAt);
    expect(r.f.ground.hat).toBe(0);
    expect(r.f.blush).toBe(0);
    expect(r.events.filter((e) => e !== 'giggle')).toEqual(['pop', 'spotted', 'dive']);
  });

  it('in calm motion is at the leaves at once, with no run, and never jumps', () => {
    const r = new Run();
    r.for(UP, {}, true);
    const seen = r.for(1200, { lookingBack: true }, true);
    expect(r.lamp.mood).toBe('hiding');
    expect(seen.every((f) => f.ground.x === PILE.x || f === seen[0])).toBe(true);
  });

  it('is found in the leaves by the button, by a look round, or by walking right into it, and not from the ring', () => {
    const far = new Run();
    far.intoLeaves();
    expect(far.lamp.canFind(RING)).toBe(false);
    expect(far.lamp.find(far.now, BY_PILE.pos)).toBe(true);
    expect(far.lamp.find(far.now, BY_PILE.pos)).toBe(false);
    const look = new Run();
    look.intoLeaves();
    look.for(32, { lookingBack: true });
    expect(look.lamp.mood).toBe('hiding');
    look.for(32, { ...BY_PILE, lookingBack: true });
    expect(look.lamp.mood).toBe('caught');
    const walk = new Run();
    walk.intoLeaves();
    walk.for(32, { pos: { x: PILE.bell + 40, y: PILE.y } });
    expect(walk.lamp.mood).toBe('caught');
  });

  it('gives an owl that goes to the gate without looking its light all the same; the rising air is not the gate', () => {
    const r = new Run();
    r.intoLeaves();
    r.for(4000, { pos: { x: 2400, y: 1020 } });
    expect(r.lamp.mood).toBe('hiding');
    const pos = { x: 2400, y: 800 };
    const fly = r.for(400, { pos });
    expect(fly.some((f) => f.hop?.to === 'gate' && f.hop.lamp)).toBe(true);
    r.for(HANG.flyMs + HANG.openMs, { pos });
    expect([r.lamp.mood, r.f.own]).toEqual(['hung', 1]);
  });

  it('may start in the leaves, for looking at it', () => {
    const r = new Run(new ShyLamp(false, true));
    r.for(900);
    expect([r.lamp.mood, r.f.ground.x, r.f.ground.hat]).toEqual(['hiding', PILE.x, 0]);
  });

  it('found out, freezes, blushes, leans down and gives the owl its light, which stays with it', () => {
    const r = new Run();
    r.intoLeaves();
    r.lamp.find(r.now, BY_PILE.pos);
    const seen = r.for(CAUGHT_MS, BY_PILE);
    // Its hat flies off.
    expect(seen[Math.floor(700 / 16)]!.ground.hat).toBeGreaterThan(0.3);
    expect(seen[Math.floor(1700 / 16)]!.ground.hat).toBeNull();
    const at = (ms: number) => seen[Math.floor(ms / 16)]!;
    expect([at(300).blush, at(300).ground.open]).toEqual([0, 1]);
    expect(at(120).ground.light).toBeGreaterThan(1.5);
    expect(at(FOUND.treeAt + FOUND.climbMs + 50).blush).toBe(1);
    // Held out to the owl, clear of the leaves; and the flower goes with its light: nothing of it is left there.
    expect(at(FOUND.hopsAt - 40).ground.hook.x).toBeLessThan(at(FOUND.givesAt - 40).ground.hook.x - 20);
    expect(at(FOUND.hopsAt - 40).ground.flower).toBe(1);
    for (const f of seen.slice(Math.ceil((FOUND.hopsAt + FOUND.foldMs) / 16) + 1)) expect([f.ground.flower, f.ground.light]).toEqual([0, 0]);
    expect(at(FOUND.hopsAt + 200).hop?.to).toBe('owl');
    expect(at(FOUND.hopsAt + FOUND.hopMs + 50).carried).toBe(true);
    r.for(20_000);
    expect([r.f.carried, r.f.beckons, r.f.hand.act]).toEqual([true, 1, 'gone']);
    expect(r.f.blush).toBeCloseTo(FOUND.blushRest, 5);
  });

  it('wants to give it: the sprig holds it out, hugs it when looked at, tries after all, runs, and holds it out again unseen', () => {
    const r = new Run();
    r.for(UP);
    expect(r.f.hand.act).toBe('offers');
    r.for(NERVE.freezeMs + 100, { facing: -1 });
    expect(r.f.hand.act).toBe('hugs');
    r.for(NERVE.ms + LAMP.hidesMs + LAMP.upMs * 2, { facing: -1 });
    r.for(16, { facing: -1, lookingBack: true });
    r.for(BOLTS + STUFFS.ms - 80);
    expect(r.f.hand.act).toBe('cowers');
    // Watched, it bends over it and blushes; nobody looking, it is up and holding it out.
    const pos = { x: 3000, y: 1700 };
    r.for(HIDE.noticeMs + 200, { pos, facing: 1 });
    expect([r.f.hand.act, r.f.hand.pink]).toEqual(['cowers', 0.8]);
    const low = r.f.ground.hook;
    r.for(2600, { pos, facing: -1 });
    expect(r.f.hand.act).toBe('offers');
    expect(r.f.ground.hook.y).toBeLessThan(low.y - 40);
    expect(r.f.ground.hook.x).toBeLessThan(low.x - 30);
  });

  it('is the tree that blushes: from the sprig’s tip, home along the root, and only then up the tree; then it gives', () => {
    const r = new Run();
    r.intoLeaves();
    r.for(STUFFS.ms);
    r.lamp.find(r.now, BY_PILE.pos);
    const seen = r.for(CAUGHT_MS, BY_PILE);
    const full = (of: (f: LampFrame) => number) => seen.findIndex((f) => of(f) > 0.95);
    expect(full((f) => f.hand.pink)).toBeGreaterThan(0);
    expect(full((f) => f.hand.runs)).toBeGreaterThan(full((f) => f.hand.pink));
    expect(full((f) => f.blush)).toBeGreaterThan(full((f) => f.hand.runs));
    expect(seen.findIndex((f) => f.blush > 0)).toBeGreaterThan(full((f) => f.hand.pink));
    const acts = seen.map((f) => f.hand.act);
    expect(acts.filter((a, i) => a !== acts[i - 1])).toEqual(['offers', 'droops', 'gives', 'waves', 'gone'].slice(0, new Set(acts).size));
    // It has the lamp in hand by the time its light goes over.
    expect(acts[Math.floor(FOUND.hopsAt / 16)]).toBe('gives');
    // The bough over the gate beckons an owl that comes up the path with it, and takes it in.
    r.for(1500, BY_PILE);
    expect([r.f.hand.act, r.f.bough]).toEqual(['gone', 'gone']);
    r.for(32, { pos: { x: 2400, y: 1400 } });
    expect(r.f.bough).toBe('beckons');
    r.for(HANG.flyMs, { pos: { x: 2400, y: 1100 } });
    expect(r.f.bough).toBe('takes');
    r.for(HANG.letsGoMs + 200, { pos: { x: 2400, y: 1100 } });
    expect(r.f.bough).toBe('gone');
  });

  it('flies to its place over the gate as the owl comes up the path, opens there, and the others ring once', () => {
    const r = new Run();
    r.intoLeaves();
    r.lamp.find(r.now, BY_PILE.pos);
    r.for(CAUGHT_MS + 200, BY_PILE);
    expect(r.f.own).toBe(0);
    const pos = { x: 2400, y: GATE_MOUTH.y - 20 };
    const fly = r.for(HANG.flyMs, { pos });
    expect(fly.some((f) => f.hop?.to === 'gate')).toBe(true);
    r.for(HANG.openMs + 100, { pos });
    expect([r.lamp.mood, r.f.own, r.f.carried]).toEqual(['hung', 1, false]);
    expect(r.f.ring).toBeGreaterThan(0.5);
    r.for(HANG.ringMs, { pos });
    expect(r.f.ring).toBe(0);
    expect(r.events.at(-1)).toBe('hung');
  });

  it('knows an owl it has met: its lamp is lit already, opens wide, and the sprig waves with nothing in its hand', () => {
    const r = new Run(new ShyLamp(true));
    r.for(16);
    expect(r.f.own).toBeGreaterThan(0.2);
    r.for(KNOWN.wavesAt + 1200);
    expect([r.f.own, r.f.hand.act, r.f.ground.up]).toEqual([1, 'waves', 0]);
    r.for(KNOWN.waveMs);
    expect(r.f.hand.act).toBe('gone');
    r.for(3000, { lookingBack: true });
    expect(r.lamp.mood).toBe('hung');
    expect(r.events).toEqual([]);
  });

  it('in calm motion only opens and shuts: never past its height', () => {
    const r = new Run();
    const seen = r.for(UP + 400, {}, true);
    expect(Math.max(...seen.map((f) => f.ground.up))).toBe(1);
  });

  it('may be told of a while after it is up, and not all the time', () => {
    const r = new Run();
    r.for(LAMP.firstMs + 100);
    expect(r.lamp.hint(r.now)).toBe(false);
    r.for(LAMP.upMs + LAMP.hintMs);
    expect(r.lamp.hint(r.now)).toBe(true);
    r.for(LAMP.hintForMs + 100);
    expect(r.lamp.hint(r.now)).toBe(false);
    r.for(LAMP.hintRestMs);
    expect(r.lamp.hint(r.now)).toBe(true);
  });

  it('is remembered on this device, and ?meet=1 meets it for the first time again', () => {
    const kept = new Map<string, string>();
    const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
    expect(treeKnows(storage, '')).toBe(false);
    treeMeets(storage);
    expect(treeKnows(storage, '')).toBe(true);
    expect(treeKnows(storage, '?meet=1')).toBe(false);
    // Hidden somewhere for looking at: as on a later day; in the leaves, as on the first.
    expect([treeKnows(null, '?hide=pool'), treeKnows(storage, '?hide=leaves'), treeKnows(null, '?hide=nowhere')]).toEqual([true, false, false]);
    expect(treeKnows(null, '')).toBe(false);
    expect(() => treeMeets(null)).not.toThrow();
  });
});
