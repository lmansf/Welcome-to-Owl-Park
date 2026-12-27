/**
 * Waits on the real clock (OP-067, the turnstiles' pause). Phaser's clock, which `scene.time` and a
 * camera's fade run on, counts each of a page's first 120 frames, any frame over a fifth of a second,
 * and every frame while the game thinks its page is out of focus, as a sixtieth of a second at most. On
 * a device drawing a few frames a second the turnstiles' 1.4 s pause and the room's fade after it then
 * ran many times longer than they say. A pause that has to last what it says waits here instead.
 */

/** The timers to wait with; the page's own unless a test gives others. */
export interface Timers {
  setTimeout(run: () => void, ms: number): unknown;
  clearTimeout(id: unknown): void;
}

const PAGE_TIMERS: Timers = {
  setTimeout: (run, ms) => globalThis.setTimeout(run, ms),
  clearTimeout: (id) => globalThis.clearTimeout(id as ReturnType<typeof setTimeout>),
};

/** How much longer than its length a fade may take on the real clock before the leave goes on without it (ms). */
export const FADE_SLACK_MS = 120;

/**
 * Runs `run` once `ms` have passed on the real clock, if `alive` still says so then (the room has not
 * been left meanwhile). Returns the way to cancel it.
 */
export function afterRealMs(ms: number, run: () => void, alive: () => boolean, timers: Timers = PAGE_TIMERS): () => void {
  const id = timers.setTimeout(
    () => {
      if (alive()) run();
    },
    Math.max(0, ms),
  );
  return () => timers.clearTimeout(id);
}

/**
 * Resolves when a fade of `ms` has finished: when `onDone` reports it, or once `ms` and FADE_SLACK_MS have
 * passed on the real clock, whichever comes first. The fade is still drawn as before; a slow page only
 * stops waiting on it past its length.
 */
export function fadeFinished(ms: number, onDone: (done: () => void) => void, timers: Timers = PAGE_TIMERS): Promise<void> {
  return new Promise<void>((resolve) => {
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      timers.clearTimeout(id);
      resolve();
    };
    const id = timers.setTimeout(end, Math.max(0, ms) + FADE_SLACK_MS);
    onDone(end);
  });
}
