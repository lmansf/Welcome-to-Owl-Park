import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { MOST_KEPT, assetRefs, keepLiveAssets } from './keep-live-assets.mjs';

const LIVE = 'https://park.example';

/** A built site with the new bundles, and a live site that answers from `files` (path to text). */
function sites(files) {
  const dist = mkdtempSync(join(tmpdir(), 'keep-'));
  mkdirSync(join(dist, 'assets'));
  writeFileSync(join(dist, 'assets', 'index-NEW.js'), 'new');
  writeFileSync(join(dist, 'assets', 'rooms-SAME.js'), 'same, built');
  const asked = [];
  const get = async (url) => {
    asked.push(url);
    const path = new URL(url).pathname;
    return path in files ? files[path] : null;
  };
  return { dist, get, asked };
}

test('names the bundles a page or a bundle points to, in every form a build writes them', () => {
  const page =
    '<script type="module" crossorigin src="/assets/index-OLD.js"></script><link rel="modulepreload" href="/assets/rooms-SAME.js">';
  assert.deepEqual(assetRefs(page), ['index-OLD.js', 'rooms-SAME.js']);
  const bundle = 'm.f=["assets/ArcadeScene-OLD.js","assets/style-OLD.css"];import{x}from"./Owl-OLD.js";';
  assert.deepEqual(assetRefs(bundle), ['ArcadeScene-OLD.js', 'style-OLD.css', 'Owl-OLD.js']);
  assert.deepEqual(assetRefs('fetch("/assets/../secret.js") ./a.b.js /assets/x.png'), []);
});

test("copies the live bundles the build lacks, and those they load in turn, leaving the build's own alone", async () => {
  const { dist, get } = sites({
    '/': '<script src="/assets/index-OLD.js"></script>',
    '/assets/index-OLD.js': 'import"./rooms-SAME.js";m.f=["assets/ArcadeScene-OLD.js"]',
    '/assets/rooms-SAME.js': 'same, live',
    '/assets/ArcadeScene-OLD.js': 'arcade',
  });
  const kept = await keepLiveAssets(dist, LIVE, get);
  assert.deepEqual(kept.sort(), ['ArcadeScene-OLD.js', 'index-OLD.js']);
  assert.equal(readFileSync(join(dist, 'assets', 'index-OLD.js'), 'utf8'), 'import"./rooms-SAME.js";m.f=["assets/ArcadeScene-OLD.js"]');
  assert.equal(readFileSync(join(dist, 'assets', 'rooms-SAME.js'), 'utf8'), 'same, built');
  assert.equal(readFileSync(join(dist, 'assets', 'index-NEW.js'), 'utf8'), 'new');
});

test('a live site that cannot be read keeps nothing and asks only for its page', async () => {
  const { dist, get, asked } = sites({});
  assert.deepEqual(await keepLiveAssets(dist, LIVE, get), []);
  assert.deepEqual(asked, [`${LIVE}/`]);
  assert.equal(existsSync(join(dist, 'assets', 'index-OLD.js')), false);
});

test("a bundle the live site does not answer for is skipped, and asks for the live site's own files only", async () => {
  const { dist, get, asked } = sites({
    '/': '<script src="/assets/gone-OLD.js"></script><script src="/assets/index-OLD.js"></script>',
    '/assets/index-OLD.js': 'x',
  });
  assert.deepEqual(await keepLiveAssets(dist, LIVE, get), ['index-OLD.js']);
  for (const url of asked) assert.equal(new URL(url).origin, LIVE);
});

test(`keeps at most ${MOST_KEPT} files however many a page names`, async () => {
  const many = Array.from({ length: MOST_KEPT + 50 }, (_, i) => `/assets/b${i}-OLD.js`);
  const files = Object.fromEntries([['/', many.map((p) => `<script src="${p}"></script>`).join('')], ...many.map((p) => [p, 'x'])]);
  const { dist, get } = sites(files);
  assert.equal((await keepLiveAssets(dist, LIVE, get)).length, MOST_KEPT);
});
