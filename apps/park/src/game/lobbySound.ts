import answersUrl from './audio/lobby-answers.mp3?url';
import bedUrl from './audio/lobby-bed.mp3?url';
import nightUrl from './audio/lobby-night.mp3?url';
import poolUrl from './audio/lobby-pool.mp3?url';
import tuneUrl from './audio/lobby-tune.mp3?url';

/**
 * The new lobby's music and sounds (`m3-lobby`): a piece of forty-eight seconds in two parts that go
 * round together, the night round the clearing, the pool, and the answers of the tree and of the places
 * to use. The recordings are the park's own, worked out note by note in numbers, with no recording of anyone else's in them.
 *
 * The room's story is in the music too. While the tree is still shy, what is heard (`bed`) dares only the
 * first two or three notes of the tune and stops. Once the owl has caught the tree, the other part
 * (`tune`) comes in over it and says the tune to its end.
 *
 * Everything keeps to the page's Sounds switch (Settings), starts only after the visitor has pressed or
 * tapped something, as a browser asks, and is fetched only once `start` is called: the scene calls it
 * when the picture is up. A device with no audio plays nothing and nothing else changes.
 */
export type LobbyMood = 'waiting' | 'shy' | 'caught' | 'friend';
export type LobbyTrack = 'bed' | 'tune' | 'night' | 'pool';

/** How long each part goes round for (s). Its file holds a quarter of a second of itself again at each end, so the loop is cut inside the sound and no file format's own silence is ever heard. */
export const LOBBY_LOOPS: Record<LobbyTrack, { url: string; secs: number }> = {
  bed: { url: bedUrl, secs: 48 },
  tune: { url: tuneUrl, secs: 48 },
  night: { url: nightUrl, secs: 24 },
  pool: { url: poolUrl, secs: 12 },
};
/** Where the loop starts in every file (s): in the middle of what it repeats at its front. */
export const LOOP_FROM = 0.125;

/** The answers, one after another in one file: where each starts and how long it is (s), and how loud it is played beside the music. */
export const LOBBY_ANSWERS = {
  /** A lamp comes up out of the grass. */
  pop: [0.2, 1.7, 0.6],
  /** It shuts, and ducks. */
  duck: [2.1, 1.2, 0.5],
  /** The tree is caught: the tune runs up as the blush climbs. */
  caught: [3.5, 4.2, 0.55],
  /** The owl's own lamp is hung over the gate. */
  hung: [7.9, 3.8, 0.6],
  /** Another owl has come, and its lamp opens. */
  other: [11.9, 2.1, 0.5],
  /** The places to use. */
  pool: [14.2, 2.2, 0.6],
  leaves: [16.6, 1.8, 0.55],
  board: [18.6, 1.2, 0.65],
  map: [20.0, 1.8, 0.6],
  rise: [22.0, 2.7, 0.55],
} as const satisfies Record<string, readonly [number, number, number]>;
export type LobbyAnswer = keyof typeof LOBBY_ANSWERS;

/** How soon the same answer may sound again (ms). */
const AGAIN_MS = 180;
/** How long a part takes to come to its new loudness (s, most of the way). */
const EASE = { bed: 1.2, tune: 1.6, night: 1.2, pool: 0.5 } as const;

export interface Near {
  /** 0 (far off) to 1 (at it). */
  pool: number;
  gate: number;
}
export type Mix = Record<LobbyTrack, number>;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** How loud each part is, of its own recording: by how it stands between the owl and the tree, and by what the owl is near. */
export function lobbyMix(mood: LobbyMood, near: Near): Mix {
  const pool = clamp01(near.pool);
  const gate = clamp01(near.gate);
  // By the water the music stands back a little; at the gate it comes forward.
  const music = (1 - 0.35 * pool) * (0.85 + 0.3 * gate);
  const bed = { waiting: 0.45, shy: 0.8, caught: 0.55, friend: 0.75 }[mood];
  const tune = { waiting: 0, shy: 0, caught: 0.5, friend: 0.8 }[mood];
  return { bed: bed * music, tune: tune * music, night: 0.9 * (1 - 0.45 * gate), pool: 0.12 + 0.88 * pool ** 1.5 };
}

type AudioCtor = typeof AudioContext;
function audioCtor(): AudioCtor | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
}

export interface LobbySoundOptions {
  /** Whether the park's sounds are on (Settings), read each time. */
  on(): boolean;
  now?(): number;
  /** What makes the page's audio, and what fetches a recording: a test gives its own. */
  audio?(): AudioContext | null;
  fetch?(url: string): Promise<ArrayBuffer>;
}

export class LobbySound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private readonly parts = new Map<LobbyTrack, { src: AudioBufferSourceNode; gain: GainNode }>();
  private answers: AudioBuffer | null = null;
  private readonly last = new Map<LobbyAnswer, number>();
  private readonly heardNames: LobbyAnswer[] = [];
  private readonly sung: string[] = [];
  private mood: LobbyMood = 'waiting';
  private near: Near = { pool: 0, gate: 0 };
  private started = false;
  private stopped = false;
  /** The page has been pressed or tapped: until then a browser plays nothing, and nothing is made. */
  private woken = false;
  private loading = false;

  constructor(private readonly opts: LobbySoundOptions) {}

  private readonly wake = (): void => {
    this.woken = true;
    this.begin();
  };
  /** A page put away goes quiet, and comes back as it was. */
  private readonly seen = (): void => {
    if (!this.ctx || typeof document === 'undefined') return;
    void (document.hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => undefined);
  };

  /** The room is up: its sounds may be fetched, and start with the visitor's next press (or at once, if there has been one). */
  start(): void {
    if (this.started || this.stopped) return;
    this.started = true;
    if (typeof window === 'undefined') return;
    window.addEventListener('pointerdown', this.wake, { capture: true, passive: true });
    window.addEventListener('keydown', this.wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', this.seen);
    const nav = navigator as Navigator & { userActivation?: { hasBeenActive: boolean } };
    if (nav.userActivation?.hasBeenActive) this.wake();
  }

  /** The room is left: everything fades in half a second and is let go. Not to be started again. */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.wake, { capture: true });
      window.removeEventListener('keydown', this.wake, { capture: true });
      document.removeEventListener('visibilitychange', this.seen);
    }
    const { ctx, out } = this;
    if (!ctx) return;
    out?.gain.setTargetAtTime(0, ctx.currentTime, 0.14);
    setTimeout(() => void ctx.close().catch(() => undefined), 700);
    this.parts.clear();
  }

  setMood(mood: LobbyMood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    this.mix();
  }

  /** How near the owl is to the pool and to the gate, 0 to 1 each: cheap to call every frame. */
  setNear(near: Near): void {
    if (Math.abs(near.pool - this.near.pool) < 0.03 && Math.abs(near.gate - this.near.gate) < 0.03) return;
    this.near = { pool: clamp01(near.pool), gate: clamp01(near.gate) };
    this.mix();
  }

  /** The Sounds switch has been turned (or call it now and then: it is cheap). */
  refresh(): void {
    if (this.opts.on()) this.begin();
    this.mix();
  }

  /** One answer, from the left (-1) to the right (1) of the screen, `loud` 0 to 1. False when nothing is played. */
  play(name: LobbyAnswer, pan = 0, loud = 1): boolean {
    if (this.stopped || !this.opts.on()) return false;
    const t = (this.opts.now ?? Date.now)();
    if (t - (this.last.get(name) ?? Number.NEGATIVE_INFINITY) < AGAIN_MS) return false;
    const { ctx, out, answers } = this;
    if (!ctx || !out || !answers) return false;
    this.last.set(name, t);
    this.heardNames.push(name);
    if (this.heardNames.length > 40) this.heardNames.shift();
    try {
      const [at, dur, size] = LOBBY_ANSWERS[name];
      const src = ctx.createBufferSource();
      src.buffer = answers;
      const gain = ctx.createGain();
      gain.gain.value = size * clamp01(loud);
      src.connect(gain);
      if (typeof ctx.createStereoPanner === 'function') {
        const side = ctx.createStereoPanner();
        side.pan.value = Math.max(-1, Math.min(1, pan)) * 0.7;
        gain.connect(side);
        side.connect(out);
      } else gain.connect(out);
      src.start(0, at, dur);
      return true;
    } catch {
      return false;
    }
  }

  /** The hidden light giggles: three or four quick notes that trip over each other upward, small and round, from its side. */
  giggle(pan = 0, loud = 0.6): boolean {
    const notes = [0, 1, 2, 3].map((i) => ({ at: 0.085 * i + 0.02 * (i % 2), hz: 1046 * 2 ** ([0, 4, 2, 7][i]! / 12), secs: 0.1, size: [1, 0.85, 0.95, 0.7][i]! }));
    return this.sing('giggle', notes, pan, 0.075 * clamp01(loud));
  }

  /** The day's hidden light is found: two notes, a step and a leap. */
  found(pan = 0): boolean {
    return this.sing('found', [{ at: 0, hz: 784, secs: 0.22, size: 0.8 }, { at: 0.16, hz: 1175, secs: 0.6, size: 1 }, { at: 0.16, hz: 1568, secs: 0.5, size: 0.35 }], pan, 0.13);
  }

  /** A few round notes made as they are played: too small to be worth a recording. */
  private sing(name: 'giggle' | 'found', notes: ReadonlyArray<{ at: number; hz: number; secs: number; size: number }>, pan: number, loud: number): boolean {
    if (this.stopped || !this.opts.on() || loud <= 0) return false;
    const { ctx, out } = this;
    if (!ctx || !out || typeof ctx.createOscillator !== 'function') return false;
    try {
      const side = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : ctx.createGain();
      if ('pan' in side) side.pan.value = Math.max(-1, Math.min(1, pan)) * 0.85;
      side.connect(out);
      for (const n of notes) {
        const t = ctx.currentTime + 0.01 + n.at;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        // Each slides up into its note, as a laugh does.
        o.frequency.setValueAtTime(n.hz * (name === 'giggle' ? 0.86 : 0.98), t);
        o.frequency.exponentialRampToValueAtTime(n.hz, t + 0.04);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(loud * n.size, t + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, t + n.secs);
        o.connect(g);
        g.connect(side);
        o.start(t);
        o.stop(t + n.secs + 0.03);
      }
      this.sung.push(name);
      if (this.sung.length > 40) this.sung.shift();
      return true;
    } catch {
      return false;
    }
  }

  /** What the hidden light has sung, the newest last: what a test reads. */
  laughs(): readonly string[] {
    return this.sung;
  }

  /** The answers played, the newest last (forty kept): what a test, or the debug state, reads. */
  heard(): readonly LobbyAnswer[] {
    return this.heardNames;
  }

  private begin(): void {
    if (!this.started || this.stopped || !this.woken || !this.opts.on()) return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
      return;
    }
    try {
      const AC = audioCtor();
      const ctx = this.opts.audio ? this.opts.audio() : AC ? new AC() : null;
      if (!ctx) return;
      this.ctx = ctx;
      this.out = ctx.createGain();
      this.out.gain.value = 1;
      this.out.connect(ctx.destination);
      if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    } catch {
      this.ctx = null;
      return;
    }
    if (!this.loading) void this.load();
  }

  /** The answers first, since an owl is already moving; then the music's two parts together, so they keep step; then the rest. */
  private async load(): Promise<void> {
    this.loading = true;
    const get = this.opts.fetch ?? (async (url: string) => (await fetch(url)).arrayBuffer());
    const read = async (url: string) => {
      const data = await get(url);
      return this.ctx && !this.stopped ? this.ctx.decodeAudioData(data) : null;
    };
    try {
      this.answers = await read(answersUrl);
      const [bed, tune] = await Promise.all([read(bedUrl), read(tuneUrl)]);
      this.round({ bed, tune });
      const [night, pool] = await Promise.all([read(nightUrl), read(poolUrl)]);
      this.round({ night, pool });
    } catch {
      /* no sound on this device, or no line: the park plays on all the same */
    }
  }

  /** Sets parts going round, all from the same moment, silent until the mix brings them up. */
  private round(bufs: Partial<Record<LobbyTrack, AudioBuffer | null>>): void {
    const { ctx, out } = this;
    if (!ctx || !out || this.stopped) return;
    const t0 = ctx.currentTime + 0.05;
    for (const [name, buffer] of Object.entries(bufs) as Array<[LobbyTrack, AudioBuffer | null]>) {
      if (!buffer) continue;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.loopStart = LOOP_FROM;
      src.loopEnd = LOOP_FROM + LOBBY_LOOPS[name].secs;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(gain);
      gain.connect(out);
      src.start(t0, LOOP_FROM);
      this.parts.set(name, { src, gain });
    }
    this.mix();
  }

  private mix(): void {
    const { ctx } = this;
    if (!ctx || this.stopped) return;
    const to = lobbyMix(this.mood, this.near);
    const on = this.opts.on();
    for (const [name, { gain }] of this.parts) gain.gain.setTargetAtTime(on ? to[name] : 0, ctx.currentTime, on ? EASE[name] : 0.08);
  }
}
