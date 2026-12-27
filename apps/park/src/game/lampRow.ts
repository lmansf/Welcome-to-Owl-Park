/**
 * Whose lamp is whose in the new lobby (lobbyLamps.ts; lobbyView.ts draws them): one lamp flower is open and
 * lit for every owl in the room, in that owl's own colour, with its shadow in it; the rest are buds.
 *
 * - An owl keeps its lamp for as long as it is in the room, whoever else comes and goes; and the same owl gets
 *   the same one again next time, if it is free (places are handed out from its id).
 * - The places round the gate fill first, so a few owls make a lit gate and not a scattered few.
 * - More owls than places: each place takes a small lamp hung beside its big one, then another, so no owl goes
 *   without. Past that (OFFSETS) the last ones share a light.
 *
 * Kept apart from Phaser so it is tested on its own.
 */

/** Where an owl's lamp is: which place, and how many hang there before it (0: the place's own, big one). */
export interface LampAt {
  place: number;
  beside: number;
}

/** The small lamps beside a place's own, each let down from the same bough on a vine: how far from its hook (in lamps' sizes, room px at size 1), and how big against it. */
export const OFFSETS: ReadonlyArray<{ x: number; y: number; size: number }> = [
  { x: 0, y: 0, size: 1 },
  { x: 74, y: 26, size: 0.56 },
  { x: -72, y: 40, size: 0.52 },
  { x: 52, y: 116, size: 0.46 },
  { x: -50, y: 126, size: 0.44 },
  { x: 108, y: 84, size: 0.42 },
  { x: -106, y: 100, size: 0.42 },
];

/** How strong each lamp's light round it is when `lit` of them are lit: a few throw their whole light, a tree full of them together no more than a few would, so it never runs into fog. */
export function haloShare(lit: number): number {
  return Math.max(0.3, Math.min(1, 4 / Math.max(1, lit)) ** 0.7);
}

/** A name's steady number. */
function numberOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  return h;
}

export class LampRow {
  private readonly has = new Map<string, LampAt>();

  /** `places` lamps, the first `near` of them round the gate. */
  constructor(
    private readonly places: number,
    private readonly near: number,
  ) {}

  /** The owls in the room now: who has come is given a lamp, who has gone gives it up. */
  owls(ids: Iterable<string>): ReadonlyMap<string, LampAt> {
    const here = new Set(ids);
    for (const id of this.has.keys()) if (!here.has(id)) this.has.delete(id);
    const come = [...here].filter((id) => !this.has.has(id));
    if (come.length === 0) return this.has;
    const taken = new Set([...this.has.values()].map((a) => a.beside * this.places + a.place));
    for (const id of come) {
      const at = this.free(numberOf(id), taken);
      taken.add(at.beside * this.places + at.place);
      this.has.set(id, at);
    }
    return this.has;
  }

  private free(n: number, taken: ReadonlySet<number>): LampAt {
    for (let beside = 0; beside < OFFSETS.length; beside++) {
      for (const [from, many] of [[0, this.near], [this.near, this.places - this.near]] as const) {
        for (let i = 0; i < many; i++) {
          const place = from + ((n + i) % many);
          if (!taken.has(beside * this.places + place)) return { place, beside };
        }
      }
    }
    return { place: n % this.places, beside: OFFSETS.length - 1 };
  }
}

/** An owl's accent colour as a light: its hue, bright and clear whatever it is (a dark blue is a blue light, a grey a warm one). */
export function glowOf(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const hi = Math.max(...c);
  const lo = Math.min(...c);
  const l = (hi + lo) / 2;
  const d = hi - lo;
  let s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d > 0) h = hi === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : hi === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4;
  if (!(s >= 0.12)) {
    h = 0.66;
    s = 0.5;
  }
  const S = Math.min(0.95, Math.max(0.62, s * 1.1));
  const L = 0.71;
  const C = (1 - Math.abs(2 * L - 1)) * S;
  const X = C * (1 - Math.abs((h % 2) - 1));
  const m = L - C / 2;
  const [r, g, b] = h < 1 ? [C, X, 0] : h < 2 ? [X, C, 0] : h < 3 ? [0, C, X] : h < 4 ? [0, X, C] : h < 5 ? [X, 0, C] : [C, 0, X];
  const ch = (v: number) => Math.round((v + m) * 255);
  return (ch(r) << 16) | (ch(g) << 8) | ch(b);
}
