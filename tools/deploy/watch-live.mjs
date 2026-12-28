/**
 * Watches the live park through a deploy and logs what it answers (E-001, the park's loading gap, Dec 28).
 *
 * After one deploy of Dec 28 every page load failed for a while, and after the next four none did. Two
 * ideas fit: the site's files might lag the new Worker, so a new page names a main script that answers
 * 404, or the secret uploads after the deploy might each switch the Worker's version again. Neither can
 * be told apart from a browser. This reads the live page and the main script it names, every few
 * seconds from before the deploy until three minutes after the page first names the new build's main
 * script, and logs each answer's status and caching headers, so every deploy leaves the evidence.
 *
 * It only reads public pages: no key, cookie or secret is sent or printed. It never fails a deploy: a
 * problem is logged and it ends with exit code 0.
 *
 * Usage: node tools/deploy/watch-live.mjs <dist> <live origin> [--most <seconds>] [--after <seconds>]
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The answer headers logged: what says where an answer came from and how long it may be kept. */
export const HEADERS = ['content-type', 'content-length', 'cache-control', 'age', 'cf-cache-status', 'etag', 'last-modified', 'cf-ray'];
/** How often it looks, how long it keeps looking once the new build is up, and its whole limit, in ms. */
export const EVERY = 5_000;
export const AFTER = 180_000;
export const MOST = 420_000;

/** The main script a page loads: the module script under /assets/, or null. */
export function entryOf(page) {
  const m = /<script\b[^>]*\btype="module"[^>]*\bsrc="\/assets\/([A-Za-z0-9_-]+\.js)"/.exec(page ?? '');
  return m ? m[1] : null;
}

/** One answer as a log line's fields: the status, then each header present, never a cookie. */
export function describe(res) {
  if (res.error) return `error ${res.error}`;
  const parts = [String(res.status)];
  for (const h of HEADERS) {
    const v = res.headers.get(h);
    if (v !== null && v !== '') parts.push(`${h}=${v.replace(/\s+/g, ' ').slice(0, 120)}`);
  }
  return parts.join(' ');
}

/** Seconds since `start`, as +12.3s. */
const since = (start, now) => `+${((now - start) / 1000).toFixed(1)}s`;

/**
 * Looks at the live page and its main script every `every` ms. Stops `after` ms after the page first
 * names `fresh` (the new build's main script), or at `most` ms. `get(url)` answers
 * {status, headers, text} or {error}; `log(line)` writes a line; `clock()` and `wait(ms)` are the time.
 * Answers a summary: when the new page first showed, and how many page and script answers failed.
 */
export async function watchLive({ origin, fresh, get, log, clock = Date.now, wait, every = EVERY, after = AFTER, most = MOST }) {
  const start = clock();
  let seenAt = null;
  let badPages = 0;
  let badScripts = 0;
  log(`watch-live: watching ${origin} for the new main script ${fresh ?? '(unknown)'}`);
  for (;;) {
    const now = clock();
    const page = await get(new URL('/', origin).href);
    const entry = page.error ? null : entryOf(page.text);
    if (page.error || page.status !== 200) badPages++;
    const isNew = fresh !== null && entry === fresh;
    if (isNew && seenAt === null) {
      seenAt = clock();
      log(`watch-live: ${since(start, seenAt)} the page names the new main script`);
    }
    log(`${since(start, now)} page ${describe(page)} main=${entry ?? '-'}${entry === null ? '' : isNew ? ' (new)' : ' (old)'}`);
    if (entry !== null) {
      const script = await get(new URL(`/assets/${entry}`, origin).href);
      if (script.error || script.status !== 200) badScripts++;
      log(`${since(start, clock())} script ${entry} ${describe(script)}`);
    }
    if (fresh !== null && entry !== fresh) {
      const ahead = await get(new URL(`/assets/${fresh}`, origin).href);
      log(`${since(start, clock())} new script ${fresh} ${describe(ahead)}`);
    }
    const t = clock();
    if ((seenAt !== null && t - seenAt >= after) || t - start >= most) break;
    await wait(Math.max(0, every - (clock() - now)));
  }
  const summary = { newPageAfter: seenAt === null ? null : (seenAt - start) / 1000, badPages, badScripts };
  log(
    `watch-live: done. ${seenAt === null ? 'The page never named the new main script.' : `New page from ${summary.newPageAfter.toFixed(1)}s.`} ` +
      `Pages not answered 200: ${badPages}. Main scripts not answered 200: ${badScripts}.`,
  );
  return summary;
}

/** One fetch, read but never trusted: any failure becomes {error}, and only the start of a body is kept. */
async function fetchAnswer(url) {
  try {
    const res = await fetch(url, {
      redirect: 'manual',
      cache: 'no-store',
      headers: { 'user-agent': 'owl-park-deploy-watch' },
      signal: AbortSignal.timeout(10_000),
    });
    const text = url.endsWith('.js') ? '' : (await res.text()).slice(0, 20_000);
    if (url.endsWith('.js')) await res.body?.cancel();
    return { status: res.status, headers: res.headers, text };
  } catch (err) {
    return { error: err?.name === 'TimeoutError' ? 'timeout' : String(err?.cause?.code ?? err?.name ?? 'failed') };
  }
}

/** A number of seconds from `--name <n>`, or the fallback. */
function seconds(args, name, fallback) {
  const i = args.indexOf(name);
  const n = i >= 0 ? Number(args[i + 1]) : Number.NaN;
  return Number.isFinite(n) && n > 0 ? n * 1000 : fallback;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const [dist, origin] = args;
  if (!dist || !origin || !/^https:\/\/[a-z0-9.-]+\/?$/.test(origin)) {
    console.warn('watch-live: give the build folder and the live https origin; not watching.');
  } else {
    let fresh = null;
    try {
      fresh = entryOf(readFileSync(join(dist, 'index.html'), 'utf8'));
    } catch {
      console.warn('watch-live: the build has no page to read; watching the live page only.');
    }
    const queued = process.env.QUEUED_SINCE ? Date.parse(process.env.QUEUED_SINCE) : Number.NaN;
    if (Number.isFinite(queued))
      console.log(`watch-live: started ${((Date.now() - queued) / 1000).toFixed(0)}s after the commit that started this deploy`);
    try {
      await watchLive({
        origin,
        fresh,
        get: fetchAnswer,
        log: (line) => console.log(line),
        wait: (ms) => new Promise((r) => setTimeout(r, ms)),
        after: seconds(args, '--after', AFTER),
        most: seconds(args, '--most', MOST),
      });
    } catch (err) {
      console.warn(`watch-live: stopped early (${err?.message ?? err}).`);
    }
  }
}
