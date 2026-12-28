/**
 * Keeps the live park's script bundles in the next deploy (the park's load recovery, Dec 28).
 *
 * A deploy replaces the site's files with the new build's, and every bundle's name changes with its
 * content, so the bundles the live page names are gone the moment the new Worker takes over. A page
 * opened before then (or a page whose next part loads later, like the arcade's) then asked for a
 * bundle that no longer existed, and while the new Worker spread, a new page could be answered by an
 * old one: for about three minutes after the deploy of Dec 28, 16:48 UTC, every load showed "The
 * park didn't load this time." Copying the live bundles into the new build before it deploys keeps
 * both sets on the site for one deploy, so either page finds its own.
 *
 * Usage: node tools/deploy/keep-live-assets.mjs <dist> <live origin>
 * It never fails a deploy: a live site that can't be read leaves the build as it is.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** A bundle's file name: letters, digits, dashes and underscores, then .js or .css. */
const NAME = /^[A-Za-z0-9_-]+\.(?:js|css)$/;
/** How many files one deploy keeps at most, so a page that names far more than a build makes keeps none of them. */
export const MOST_KEPT = 200;

/** The bundle file names a page or a bundle names: /assets/x.js, assets/x.js, or ./x.js beside it. */
export function assetRefs(text) {
  const out = new Set();
  for (const m of text.matchAll(/(?:\/assets\/|\bassets\/|(?<!\.)\.\/)([A-Za-z0-9_-]+\.(?:js|css))/g)) if (NAME.test(m[1])) out.add(m[1]);
  return [...out];
}

/**
 * Copies into `dist/assets` every bundle the live page at `origin` needs that the build lacks: the
 * ones its page names and, in turn, the ones those name. `get(url)` answers a fetch's text, or null.
 * Answers the names it copied.
 */
export async function keepLiveAssets(dist, origin, get) {
  const page = await get(new URL('/', origin).href);
  if (page === null) return [];
  const seen = new Set();
  const queue = assetRefs(page);
  const kept = [];
  while (queue.length > 0 && seen.size < MOST_KEPT) {
    const name = queue.shift();
    if (seen.has(name)) continue;
    seen.add(name);
    const text = await get(new URL(`/assets/${name}`, origin).href);
    if (text === null) continue;
    for (const next of assetRefs(text)) if (!seen.has(next)) queue.push(next);
    const file = join(dist, 'assets', name);
    if (existsSync(file)) continue;
    mkdirSync(join(dist, 'assets'), { recursive: true });
    writeFileSync(file, text);
    kept.push(name);
  }
  return kept;
}

/** A fetch's text, or null for any failure: the live site is read, never trusted to be there. */
async function fetchText(url) {
  try {
    const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20_000) });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [dist, origin] = process.argv.slice(2);
  if (!dist || !origin || !/^https:\/\/[a-z0-9.-]+\/?$/.test(origin)) {
    console.warn('keep-live-assets: give the build folder and the live https origin; nothing kept.');
  } else {
    const kept = await keepLiveAssets(dist, origin, fetchText);
    console.log(
      kept.length
        ? `keep-live-assets: kept ${kept.length} live bundle(s): ${kept.join(', ')}`
        : 'keep-live-assets: no live bundle to keep.',
    );
  }
}
