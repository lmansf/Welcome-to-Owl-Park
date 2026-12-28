import { describe, expect, it, vi } from 'vitest';
import { powerOfTwo } from './mips';

vi.mock('phaser', () => ({ default: {} }));

describe('pictures drawn small (mips.ts)', () => {
  it('are given sides that are powers of two, never smaller than they were painted', () => {
    expect([1, 200, 240, 256, 400, 480].map(powerOfTwo)).toEqual([1, 256, 256, 256, 512, 512]);
  });
});
