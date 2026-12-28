import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describe, entryOf, watchLive } from './watch-live.mjs';

const LIVE = 'https://park.example';
const page = (name) => `<head><script type="module" crossorigin src="/assets/${name}"></script></head>`;

/** An answer with the given status and headers. */
function answer(status, headers = {}, text = '') {
  return { status, headers: new Headers(headers), text };
}

/** A pretend clock that `wait` moves on, and a live site whose answers change with the time. */
function run(answers, opts = {}) {
  let now = 0;
  const lines = [];
  const asked = [];
  const get = async (url) => {
    asked.push(`${now / 1000}s ${new URL(url).pathname}`);
    now += 100;
    return answers(new URL(url).pathname, now);
  };
  const done = watchLive({
    origin: LIVE,
    fresh: 'index-NEW.js',
    get,
    log: (l) => lines.push(l),
    clock: () => now,
    wait: async (ms) => {
      now += ms;
    },
    every: 5_000,
    after: 20_000,
    most: 60_000,
    ...opts,
  });
  return { done, lines, asked };
}

test('finds the main script a page loads, and nothing on a page without one', () => {
  assert.equal(entryOf(page('index-CywWyDqb.js')), 'index-CywWyDqb.js');
  assert.equal(entryOf('<script src="/assets/legacy.js"></script>'), null);
  assert.equal(entryOf('<p>The park didn\u2019t load this time.</p>'), null);
  assert.equal(entryOf(null), null);
});

test('logs the status and the caching headers, and never a cookie', () => {
  const line = describe(answer(404, { 'cache-control': 'public, max-age=0', 'cf-cache-status': 'MISS', 'set-cookie': 'session=abc' }));
  assert.equal(line, '404 cache-control=public, max-age=0 cf-cache-status=MISS');
  assert.equal(describe({ error: 'timeout' }), 'error timeout');
});

test('watches until three minutes (here 20 s) after the page names the new script, then sums up', async () => {
  const { done, lines } = run((path, now) => {
    const up = now >= 12_000;
    if (path === '/') return answer(200, { 'cache-control': 'no-store' }, page(up ? 'index-NEW.js' : 'index-OLD.js'));
    if (path === '/assets/index-NEW.js') return answer(now >= 17_000 ? 200 : 404);
    return answer(200);
  });
  const summary = await done;
  assert.ok(summary.newPageAfter >= 12 && summary.newPageAfter < 17, `new page at ${summary.newPageAfter}`);
  assert.equal(summary.badPages, 0);
  assert.equal(summary.badScripts, 1, 'the new page named a script that was not there yet');
  assert.ok(lines.some((l) => /page 200 cache-control=no-store main=index-OLD\.js \(old\)/.test(l)));
  assert.ok(
    lines.some((l) => /new script index-NEW\.js 404/.test(l)),
    'looks ahead for the new script before the page names it',
  );
  assert.ok(lines.some((l) => /script index-NEW\.js 404/.test(l) && !/new script/.test(l)));
  const last = lines.at(-1);
  assert.match(last, /done\. New page from 1\d\.\ds\. Pages not answered 200: 0\. Main scripts not answered 200: 1\./);
});

test('stops at its whole limit when the new page never shows, and counts failed answers', async () => {
  const { done, lines, asked } = run((path) => {
    if (path === '/') return { error: 'timeout' };
    return answer(200);
  });
  const summary = await done;
  assert.equal(summary.newPageAfter, null);
  assert.equal(summary.badPages, asked.filter((a) => a.endsWith(' /')).length);
  assert.ok(asked.length > 5 && asked.length < 40, `${asked.length} requests`);
  assert.match(lines.at(-1), /The page never named the new main script\./);
});

test('looks every few seconds, not faster', async () => {
  const { done, asked } = run((path) => (path === '/' ? answer(200, {}, page('index-OLD.js')) : answer(200)), { most: 30_000 });
  await done;
  const pages = asked.filter((a) => a.endsWith(' /')).map((a) => Number.parseFloat(a));
  for (let i = 1; i < pages.length; i++) assert.ok(pages[i] - pages[i - 1] >= 4.9, `looked again after ${pages[i] - pages[i - 1]} s`);
});
