import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextParkDayAt } from '@owl-park/shared';
import type { Env } from '../src/env';
import { forgetGate } from '../src/gateSwitch';
import { GIFTS_PER_ADDRESS, GiftAddressBook } from '../src/giftAddresses';
import { API_LIMITS, forgetLimits, isActionCall } from '../src/limits';
import { captureLogs } from '../src/logs';
import { mintPass } from '../src/pass';
import { forgetGiftLogs } from '../src/routes/collection';
import { logged } from './logged';
import { sqlStorage } from './sqlite';

// ---- Scripts against the park's API (OP-514, OP-515): fresh owls, daily gifts, the shop and the line ----

vi.mock('cloudflare:workers', () => ({
  DurableObject: class {
    ctx: unknown;
    env: unknown;
    constructor(ctx: unknown, env: unknown) {
      this.ctx = ctx;
      this.env = env;
    }
  },
}));
const worker = (await import('../src/index')).default;
const { Collections } = await import('../src/Collections');

const KEY = 'test-signing-key-0123456789abcdef';
const CTX = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext;

function park(more: Record<string, unknown> = {}): Env {
  const stub = (answer: (req: Request) => Response) => ({
    idFromName: (name: string) => name,
    get: () => ({
      fetch: async (input: Request | string, init?: RequestInit) => answer(typeof input === 'string' ? new Request(input, init) : input),
    }),
  });
  const ctx = { storage: { sql: sqlStorage(), getAlarm: async () => null, setAlarm: async () => {} }, waitUntil: () => {} };
  const objects = new Collections(ctx as unknown as DurableObjectState, {} as Env);
  return {
    VOTES: stub((req) => (new URL(req.url).pathname === '/gate' ? Response.json({ gate: null }) : Response.json({ ok: true }))),
    OVERFLOW: stub(() => Response.json({ line: {}, active: false, realms: {} })),
    COLLECTIONS: { getByName: () => objects },
    ASSETS: { fetch: async () => new Response('<!doctype html>') },
    GATE: 'open',
    PASS_SIGNING_KEY: KEY,
    ...more,
  } as unknown as Env;
}

const call = (e: Env, path: string, init: RequestInit = {}) => worker.fetch(new Request(`https://park.example${path}`, init), e, CTX);
const from = (ip: string, more: Record<string, string> = {}) => ({ 'CF-Connecting-IP': ip, ...more });
let n = 0;
const passFor = (cid: string) =>
  mintPass(KEY, { id: `v_abuse${String(++n).padStart(5, '0')}`, exp: Math.floor(Date.now() / 1000) + 600, adm: true, cid });
/** A fresh owl, as a script gets one: a pass asked for with no collector token. */
const freshPass = async (e: Env, ip: string) => call(e, '/api/pass', { headers: from(ip) });
const gift = (e: Env, path: '/api/nest/gift' | '/api/shop/gift', pass: string, ip: string) =>
  call(e, path, { method: 'POST', headers: from(ip, { Authorization: `Bearer ${pass}` }) });

let cap: ReturnType<typeof captureLogs>;
beforeEach(() => {
  forgetGate();
  forgetLimits();
  forgetGiftLogs();
  cap = captureLogs();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T15:00:00Z'));
});
afterEach(() => {
  cap.restore();
  vi.useRealTimers();
});

describe('the pen test’s script (OP-515): 50 fresh passes from one address, each claiming the daily gift', () => {
  it('gets at most 40 new owls in ten minutes and at most 10 gifts a day, while each owl still takes its own gift once', async () => {
    const e = park();
    const statuses: number[] = [];
    let ok = 0;
    let refusedGifts = 0;
    for (let i = 0; i < 50; i++) {
      const r = await freshPass(e, '198.51.100.7');
      statuses.push(r.status);
      if (r.status !== 200) continue;
      const { pass } = (await r.json()) as { pass: string };
      const g = await gift(e, '/api/nest/gift', pass, '198.51.100.7');
      if (g.status === 429) refusedGifts++;
      else if (((await g.json()) as { ok: boolean }).ok) ok++;
    }
    expect(statuses.filter((s) => s === 200)).toHaveLength(API_LIMITS.newOwl.limit);
    expect(statuses.slice(API_LIMITS.newOwl.limit)).toEqual(Array(50 - API_LIMITS.newOwl.limit).fill(429));
    expect(ok).toBe(GIFTS_PER_ADDRESS);
    expect(refusedGifts).toBe(API_LIMITS.newOwl.limit - GIFTS_PER_ADDRESS);
    logged(cap.lines, 'rate_limited', { component: 'worker.guard', level: 'warn', route: '/api/pass', limit: 'newOwl' });
    logged(cap.lines, 'rate_limited', { route: '/api/nest/gift', limit: 'gift-address' });
    // One line each, not one per refusal.
    expect(cap.lines.filter((l) => l.event === 'rate_limited' && l['limit'] === 'gift-address')).toHaveLength(1);
  });
});

describe('new owls by address (OP-514)', () => {
  it('lets a class of 30 start their owls together, counts a returning owl’s pass not at all, and gives another address its own count', async () => {
    const e = park();
    let collector = '';
    for (let i = 0; i < 30; i++) {
      const r = await freshPass(e, '192.0.2.10');
      expect(r.status).toBe(200);
      collector = ((await r.json()) as { collector: string }).collector;
    }
    // A browser that kept its token asks again and again (reloads, a new pass every 12 hours): never a new owl.
    for (let i = 0; i < 60; i++)
      expect((await call(e, '/api/pass', { headers: from('192.0.2.10', { 'X-Collector': collector }) })).status).toBe(200);
    for (let i = 0; i < 10; i++) expect((await freshPass(e, '192.0.2.10')).status).toBe(200);
    const over = await freshPass(e, '192.0.2.10');
    expect(over.status).toBe(429);
    expect(Number(over.headers.get('Retry-After'))).toBeGreaterThan(60);
    expect((await freshPass(e, '192.0.2.11')).status).toBe(200);
    // On this machine (local development, the browser tests) new owls aren't counted.
    for (let i = 0; i < 50; i++) expect((await worker.fetch(new Request('http://localhost:8787/api/pass', { headers: from('127.0.0.1') }), e, CTX)).status).toBe(200);
    // The window passes, and the address may start owls again.
    vi.setSystemTime(Date.now() + API_LIMITS.newOwl.windowMs);
    expect((await freshPass(e, '192.0.2.10')).status).toBe(200);
  });
});

describe('the daily gifts per address (OP-515)', () => {
  it('gives each of a household’s owls their nest gift and shop gift, a ‘taken’ retry counting nothing; the 11th owl on the address waits for the next day', async () => {
    const e = park();
    const passes = await Promise.all(
      Array.from({ length: GIFTS_PER_ADDRESS + 1 }, (_, i) => passFor(`c_house${String(i).padStart(5, '0')}`)),
    );
    for (const path of ['/api/nest/gift', '/api/shop/gift'] as const) {
      for (const p of passes.slice(0, GIFTS_PER_ADDRESS)) {
        const r = await gift(e, path, p, '203.0.113.5');
        expect(r.status).toBe(200);
        expect(((await r.json()) as { ok: boolean }).ok).toBe(true);
        // A kid tapping again: told it's taken, as before, and the address's count doesn't move.
        const again = await gift(e, path, p, '203.0.113.5');
        const body = (await again.json()) as { reason: string };
        expect(body.reason).toBe('taken');
      }
      // However full the address, an owl that took its gift is still told so.
      expect(((await (await gift(e, path, passes[0]!, '203.0.113.5')).json()) as { reason: string }).reason).toBe('taken');
      const full = await gift(e, path, passes.at(-1)!, '203.0.113.5');
      expect(full.status).toBe(429);
      // Until the park day turns: midnight in the park's time zone.
      expect(Number(full.headers.get('Retry-After'))).toBe((nextParkDayAt(Date.now()) - Date.now()) / 1000);
      // The same owl from another address (a phone off the home Wi-Fi) is its own count.
      expect(((await (await gift(e, path, passes.at(-1)!, '203.0.113.6')).json()) as { ok: boolean }).ok).toBe(true);
    }
    // The next day the home address has its share again.
    vi.setSystemTime(nextParkDayAt(Date.now()) + 1000);
    forgetLimits();
    const tomorrow = await passFor('c_house00000');
    expect(((await (await gift(e, '/api/nest/gift', tomorrow, '203.0.113.5')).json()) as { ok: boolean }).ok).toBe(true);
  });

  it('counts nothing with RATE_LIMITS off (a load test’s throwaway copy) or with no address known', async () => {
    for (const [e, ip] of [
      [park({ RATE_LIMITS: 'off' }), '203.0.113.8'],
      [park(), null],
    ] as const) {
      for (let i = 0; i < GIFTS_PER_ADDRESS + 2; i++) {
        const p = await passFor(`c_free${String(i).padStart(6, '0')}`);
        const r = await call(e, '/api/nest/gift', {
          method: 'POST',
          headers: { Authorization: `Bearer ${p}`, ...(ip ? { 'CF-Connecting-IP': ip } : {}) },
        });
        expect(r.status).toBe(200);
      }
    }
  });

  it('keeps a count per address, kind and park day, and sweeps the other days', () => {
    const sql = sqlStorage();
    const book = new GiftAddressBook(sql, 2);
    const t = nextParkDayAt(Date.parse('2026-12-01T15:00:00Z')) - 60_000;
    expect(book.full('a', 'nest', t)).toBeNull();
    book.given('a', 'nest', t);
    book.given('a', 'nest', t);
    expect(book.full('a', 'nest', t)).toEqual({ full: true, wait: 60 });
    expect(book.full('a', 'shop', t)).toBeNull();
    expect(book.full('b', 'nest', t)).toBeNull();
    expect(book.full('a', 'nest', t + 60_000)).toBeNull();
    book.given('b', 'shop', t + 60_000);
    expect(sql.exec('SELECT COUNT(*) AS n FROM gift_addresses').toArray()).toEqual([{ n: 1 }]);
  });
});

describe('the calls that give or spend, and the line (OP-514)', () => {
  it('allows an owl 30 shop and gift calls a minute, then 429, its other calls going on', async () => {
    const e = park();
    const pass = await passFor('c_shopper001');
    const statuses: number[] = [];
    for (let i = 0; i < API_LIMITS.action.limit + 1; i++)
      statuses.push(
        (
          await call(e, '/api/shop/buy', {
            method: 'POST',
            headers: from('198.51.100.20', { Authorization: `Bearer ${pass}`, 'Content-Type': 'application/json' }),
            body: JSON.stringify({ variant: 'x' }),
          })
        ).status,
      );
    expect(statuses.slice(0, API_LIMITS.action.limit).every((s) => s !== 429)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
    logged(cap.lines, 'rate_limited', { route: '/api/shop/buy', limit: 'action' });
    expect((await call(e, '/api/collection', { headers: from('198.51.100.20', { Authorization: `Bearer ${pass}` }) })).status).toBe(200);
    expect(['/api/shop/buy', '/api/shop/gift', '/api/nest/gift', '/api/feedback'].every(isActionCall)).toBe(true);
    expect(['/api/shop', '/api/collection', '/api/nest', '/api/feedback/reward', '/api/vote'].some(isActionCall)).toBe(false);
  });

  it('allows an owl 30 line calls a minute: a page polling every 5 s never meets it', async () => {
    const e = park();
    const pass = await passFor('c_waiter0001');
    const line = () => call(e, '/api/line?n=1', { headers: from('198.51.100.30', { Authorization: `Bearer ${pass}` }) });
    // Twelve polls a minute, for five minutes.
    for (let m = 0; m < 5; m++) {
      for (let i = 0; i < 12; i++) expect((await line()).status).not.toBe(429);
      vi.setSystemTime(Date.now() + 60_000);
    }
    for (let i = 0; i < API_LIMITS.line.limit; i++) expect((await line()).status).not.toBe(429);
    expect((await line()).status).toBe(429);
    logged(cap.lines, 'rate_limited', { route: '/api/line', limit: 'line' });
  });
});
