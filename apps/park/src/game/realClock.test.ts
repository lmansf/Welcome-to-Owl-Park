import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FADE_SLACK_MS, afterRealMs, fadeFinished } from './realClock';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('afterRealMs: the turnstiles pause on the real clock (OP-067)', () => {
  it('runs once its time has passed, and not before', () => {
    const run = vi.fn();
    afterRealMs(1400, run, () => true);
    vi.advanceTimersByTime(1399);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('does nothing once the room has been left, or when cancelled', () => {
    const left = vi.fn();
    let here = true;
    afterRealMs(700, left, () => here);
    here = false;
    vi.advanceTimersByTime(700);
    expect(left).not.toHaveBeenCalled();
    const cancelled = vi.fn();
    const cancel = afterRealMs(700, cancelled, () => true);
    cancel();
    vi.advanceTimersByTime(700);
    expect(cancelled).not.toHaveBeenCalled();
  });
});

describe('fadeFinished: a fade ends when it says, however slowly the page draws (OP-067)', () => {
  it('resolves when the fade reports it is done', async () => {
    let report: () => void = () => {};
    let over = false;
    void fadeFinished(220, (done) => {
      report = done;
    }).then(() => {
      over = true;
    });
    report();
    await vi.advanceTimersByTimeAsync(0);
    expect(over).toBe(true);
  });

  it('resolves past its length on the real clock when the fade never reports (a page at a few frames a second)', async () => {
    let over = false;
    void fadeFinished(220, () => {}).then(() => {
      over = true;
    });
    await vi.advanceTimersByTimeAsync(220 + FADE_SLACK_MS - 1);
    expect(over).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(over).toBe(true);
  });

  it('resolves once, whichever comes first', async () => {
    const seen = vi.fn();
    let report: () => void = () => {};
    void fadeFinished(220, (done) => {
      report = done;
    }).then(seen);
    report();
    await vi.advanceTimersByTimeAsync(1000);
    report();
    await vi.advanceTimersByTimeAsync(0);
    expect(seen).toHaveBeenCalledTimes(1);
  });
});
