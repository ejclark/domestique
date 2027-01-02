#!/usr/bin/env node
/**
 * Post-deploy smoke check: is the live site the build we just shipped, and
 * does the core demo path work there?
 *
 *   node tools/smoke/check.mts --url https://ejclark.github.io/domestique/ --sha <full sha> [--src <built from>] [--no-browser]
 *
 * 1. Polls version.json (cache-busted) until it names the sha.
 * 2. Fetches index.html, ride.html and apps.html; every stamped sheet, script and module import
 *    (?v=<sha7>) must carry this build's stamp and return 200 (retried for
 *    ~90 s, while Pages' edges catch up). A build with files.json (ADR 0131): every page, script and style on that list is there with exactly
 *    the listed bytes, so a release that is only half there is seen.
 * 3. Opens ?smoke=1 in headless Chrome (src/smoke.ts rides the demo to the
 *    summary) and reads <html data-smoke> from --dump-dom.
 * 4. Opens every other page the build ships (pages.mts): each must draw itself with no error.
 *
 * Prints one JSON line ({ok, sha, assets, smoke, pages, ms, why}) and exits 1 on
 * failure. Dependency-free; Chrome comes with GitHub's ubuntu runners.
 */
import { execFile } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { otherPages, openPages } from './pages.mts';
import { hashOf } from '../weight/list.mts';

/**
 * Local stamped asset paths an HTML page links (href/src with ?v=).
 * */
export function stampedRefs(html: string): {path: string, v: string}[] {
  return [...html.matchAll(/(?:href|src)="([^"?#:]+)\?v=([0-9a-f]+)"/g)].map((m) => ({ path: m[1], v: m[2] }));
}

/**
 * Stamped relative module imports in a script ("from './x.js?v=abc'").
 * */
export function stampedImports(js: string): {path: string, v: string}[] {
  return [...js.matchAll(/from '\.\/([a-z0-9-]+\.[jt]s)\?v=([0-9a-f]+)'/g)].map((m) => ({ path: m[1], v: m[2] }));
}

/**
 * The smoke verdict from a dumped DOM: 'pass', 'fail: …', or null if absent.
 * */
export function smokeVerdict(dom: string): string|null {
  const m = /<html[^>]*\sdata-smoke="([^"]*)"/.exec(dom);
  return m ? m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"') : null;
}

/** Parse --key value / --flag arguments. */
export function parseArgs(argv) {
  const out: Loose = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue;
    const key = argv[i].slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) out[key] = true;
    else out[key] = argv[++i];
  }
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bust = () => `t=${Date.now()}`;

/** Fetch text, throwing on a non-200. */
async function get(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (res.status !== 200) throw new Error(`${res.status} ${url}`);
  return res.text();
}

/** Poll version.json until it starts with sha7. */
async function waitForVersion(base, sha7, ms) {
  const t0 = Date.now();
  let seen = '';
  while (Date.now() - t0 < ms) {
    try {
      seen = JSON.parse(await get(`${base}version.json?${bust()}`)).version ?? '';
      if (seen.startsWith(sha7)) return seen;
    } catch (err) {
      seen = String(err.message);
    }
    await sleep(1000);
  }
  throw new Error(`version.json still says "${seen}", not ${sha7}`);
}

/** Every page, script and style of the list, byte for byte. */
async function checkList(base, sha7, { version, files }) {
  if (version !== sha7) throw new Error(`files.json is ${version}'s, not ${sha7}'s`);
  const todo = Object.entries(files).filter(([f]) => /\.(html|[jt]s|css)$/.test(f)), all = todo.length;
  await Promise.all(Array.from({ length: 24 }, async () => {
    while (todo.length) {
      const [f, is] = todo.pop(), res = await fetch(`${base}${f}?${bust()}`, { cache: 'no-store' });
      if (res.status !== 200) throw new Error(`${res.status} ${f}`);
      if (hashOf(Buffer.from(await res.arrayBuffer())) !== is) throw new Error(`${f} is not this build's`);
    }
  }));
  return all;
}

/** Every stamped asset, and every module those scripts import, must be this build's and 200. */
async function checkAssets(base, sha7) {
  const list = await fetch(`${base}files.json?${bust()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null));
  if (list) return checkList(base, sha7, list);
  const seen = new Set();
  let queue = [];
  for (const page of ['', 'ride.html', 'apps.html']) { // the list of apps, the ride page, and the list's first address
    const refs = stampedRefs(await get(`${base}${page}?${bust()}`));
    if (!refs.length) throw new Error(`${page || 'index.html'} links no stamped assets`);
    queue.push(...refs.filter((r) => !queue.some((x) => x.path === r.path)));
  }
  while (queue.length) {
    const fresh = queue.filter((r) => !seen.has(r.path));
    fresh.forEach((r) => seen.add(r.path));
    const wrong = fresh.find((r) => r.v !== sha7);
    if (wrong) throw new Error(`${wrong.path} stamped ${wrong.v}, not ${sha7}`);
    const bodies = await Promise.all(fresh.map((r) => get(`${base}${r.path}?v=${r.v}`)));
    queue = fresh.flatMap((r, i) => (r.path.endsWith('.js') ? stampedImports(bodies[i]).map((m) => ({ ...m, path: r.path.replace(/[^/]+$/, '') + m.path })) : []));
  }
  return seen.size;
}

/** Ride the demo in headless Chrome and return the verdict. */
function browserRide(base, chrome, budgetMs) {
  const args = ['--headless=new', '--no-sandbox', '--disable-gpu', '--no-first-run', '--mute-audio', `--virtual-time-budget=${budgetMs}`, '--dump-dom', `${base}ride.html?smoke=1&${bust()}`];
  return new Promise<string>((resolve) => {
    execFile(chrome, args, { timeout: 60000, maxBuffer: 32 << 20 }, (err, stdout) => {
      if (err && !stdout) return resolve(`fail: chrome ${err.code ?? err.message}`);
      resolve(smokeVerdict(stdout) ?? 'fail: no verdict in the page');
    });
  });
}

/** Run the whole check; returns the report. */
export async function smoke({ url, sha, browser = true, chrome = 'google-chrome', waitMs = 120000, budgetMs = 20000, pages = [] }) {
  const base = url.endsWith('/') ? url : `${url}/`;
  const sha7 = sha.slice(0, 7);
  const t0 = Date.now();
  const report: { ok: boolean, sha: string, assets: number, smoke: string|null, pages: Record<string, string>, ms: number, why: string, browserMs?: number } = { ok: false, sha: sha7, assets: 0, smoke: browser ? null : 'skipped', pages: {}, ms: 0, why: '' };
  try {
    await waitForVersion(base, sha7, waitMs);
    // Pages edges can serve the old index for a few seconds after version.json flips
    for (let tries = 0; ; tries++) {
      try {
        report.assets = await checkAssets(base, sha7);
        break;
      } catch (err) {
        if (tries >= 45) throw err;
        await sleep(2000);
      }
    }
    if (browser) {
      const tb = Date.now();
      [report.smoke, report.pages] = await Promise.all([browserRide(base, chrome, budgetMs), openPages(base, pages, { chrome, sha7 })]);
      report.browserMs = Date.now() - tb;
      if (report.smoke !== 'pass') throw new Error(`demo ride: ${report.smoke}`);
      const broken = Object.entries(report.pages).filter(([, said]) => said !== 'pass');
      if (broken.length) throw new Error(broken.map(([page, said]) => `${page}: ${said}`).join('; '));
    }
    report.ok = true;
  } catch (err) {
    report.why = err.message;
  }
  report.ms = Date.now() - t0;
  return report;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const a = parseArgs(process.argv.slice(2));
  if (!a.url || !a.sha) {
    console.error('usage: check.mts --url <site url> --sha <commit> [--src built-from] [--no-browser] [--chrome path] [--wait-ms n]');
    process.exit(2);
  }
  const report = await smoke({ url: a.url, sha: a.sha, browser: !a['no-browser'], chrome: a.chrome || process.env.CHROME || 'google-chrome', waitMs: Number(a['wait-ms'] || 120000), budgetMs: Number(a['budget-ms'] || 20000), pages: otherPages(a.src || '.') });
  if (a['force-fail']) Object.assign(report, { ok: false, why: 'forced failure (drill)' });
  console.log(JSON.stringify(report));
  process.exit(report.ok ? 0 : 1);
}
