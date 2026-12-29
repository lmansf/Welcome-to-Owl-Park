import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import config from '../playwright.config';

/**
 * Every browser test file runs in CI (Dec 28): a spec that no project's testMatch names is never run,
 * and fifteen were left out that way, their fixes reported as tested. The fresh visitor's spec has its
 * own config (playwright.fresh-visitor.config.ts) and runs against the live park.
 */
const E2E = join(dirname(fileURLToPath(import.meta.url)), '../e2e');
const OWN_CONFIG = new Set(['freshVisitor.spec.ts']);

describe('the browser test projects', () => {
  it('pick up every spec in e2e/', () => {
    const patterns = (config.projects ?? []).map((p) => p.testMatch).filter((m): m is RegExp => m instanceof RegExp);
    expect(patterns.length).toBeGreaterThan(2);
    const specs = readdirSync(E2E).filter((f) => f.endsWith('.spec.ts') && !OWN_CONFIG.has(f));
    expect(specs.length).toBeGreaterThan(50);
    expect(specs.filter((f) => !patterns.some((m) => m.test(`e2e/${f}`)))).toEqual([]);
  });
});
