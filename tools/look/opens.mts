#!/usr/bin/env node
/**
 * Does a part make a page open slower, jump or flash? Opens the page with and without the part, turn about, on one machine, and times both.
 * "Without" hands back every file with the part's word in its name empty; a lost one would make the page load itself again. Runs on GitHub's machine:
 *
 *   node tools/look/ask.mts run tools/look/opens.mts --out "{out}" --at ride.html --part night-ride --size phone,laptop --seed tools/look/night.json
 *
 * opens.json: per size and side the middle of --runs loads (ms; shift is layout shift, a score, and moved says what moved). film-<size>-<side>/ holds the first seconds as drawn, named by ms.
 * The line and the processor are made slower (10 Mbit/s, 60 ms, a phone's processor 4 times), so a time here compares two sides and isn't his phone's.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mts';
import { deviceOf } from './shots.mts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const LINE = { offline: false, latency: 60, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 };

/** The middle value; of an even number, the lower of the two in the middle. */
export const middle = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)];

/** One row per size and side: the middle of each number over its loads. */
export function table(loads: {size: string, side: string; moved?: boolean}[]) {
  const rows = new Map();
  for (const { size, side, moved, ...n } of loads) rows.set(`${size} ${side}`, [...(rows.get(`${size} ${side}`) ?? []), n]);
  return Object.fromEntries([...rows].map(([k, all]) => [k, Object.fromEntries(Object.keys(all[0]).map((f) => [f, middle(all.map((x) => x[f]))]))]));
}

const WATCH = `window.__o = { lcp: 0, shift: 0, busy: 0, moved: [] };
new PerformanceObserver((l) => l.getEntries().forEach((e) => { __o.lcp = e.startTime; })).observe({ type: 'largest-contentful-paint', buffered: true });
new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.hadRecentInput) return; __o.shift += e.value; __o.moved.push(e.value.toFixed(4) + ' at ' + Math.round(e.startTime) + ': ' + e.sources.map((x) => x.node?.id || x.node?.className || x.node?.nodeName).join(', ')); })).observe({ type: 'layout-shift', buffered: true });
new PerformanceObserver((l) => l.getEntries().forEach((e) => { __o.busy += e.duration; })).observe({ type: 'longtask', buffered: true });`;
const READ = `(() => { const n = performance.getEntriesByType('navigation')[0], r = Math.round; return { first: r(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? -1), largest: r(__o.lcp), ready: r(n.domContentLoadedEventEnd), loaded: r(n.loadEventEnd), busy: r(__o.busy), shift: Number(__o.shift.toFixed(4)), kb: r(performance.getEntriesByType('resource').reduce((s, e) => s + e.transferSize, 0) / 1024), moved: __o.moved }; })()`;

/** One load. With a folder it also keeps the picture each time the page draws. */
async function open(cdp, url, { size, part, seed, film }: {size: string, part: string|null, seed: object, film?: string}) {
  const p = await cdp.page(deviceOf(size));
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http')) for (const [k, v] of Object.entries(${JSON.stringify(seed)})) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));${WATCH}` });
  await p.send('Network.emulateNetworkConditions', LINE);
  await p.send('Emulation.setCPUThrottlingRate', { rate: deviceOf(size).touch ? 4 : 1 });
  const TYPE = { css: 'text/css', js: 'text/javascript' };
  const hollow = (m) => { if (m.method === 'Fetch.requestPaused') cdp.send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: TYPE[m.params.request.url.split(/[?#]/)[0].split('.').at(-1)] ?? 'text/plain' }], body: '' }, m.sessionId).catch(() => {}); };
  if (part) { cdp.listeners.push(hollow); await p.send('Fetch.enable', { patterns: [{ urlPattern: `*${part}*` }] }); }
  const t0 = Date.now();
  const drawn = (m) => {
    if (m.method !== 'Page.screencastFrame') return;
    writeFileSync(join(film, `${String(Date.now() - t0).padStart(5, '0')}.jpg`), Buffer.from(m.params.data, 'base64'));
    cdp.send('Page.screencastFrameAck', { sessionId: m.params.sessionId }, m.sessionId).catch(() => {});
  };
  if (film) { mkdirSync(film, { recursive: true }); cdp.listeners.push(drawn); await p.send('Page.startScreencast', { format: 'jpeg', quality: 60, maxWidth: 480, maxHeight: 480 }); }
  await p.go(url);
  await p.waitFor("performance.getEntriesByType('navigation')[0]?.loadEventEnd > 0", url);
  await new Promise((ok) => { setTimeout(ok, film ? 7000 : 1200); });
  const got = await p.evaluate(READ);
  cdp.listeners = cdp.listeners.filter((f) => f !== drawn && f !== hollow);
  await p.close();
  return got;
}

export async function opens({ out, at, part, sizes, seed = {}, runs = 5, root = ROOT, chrome = findChrome() }) {
  if (!chrome) throw new Error('no Chrome found: this runs on GitHub (tools/look/ask.mts)');
  mkdirSync(out, { recursive: true });
  const site = await serve(root), browser = await launch(chrome), cdp = await Cdp.open(browser.ws), loads = [];
  const sides = [['with', null], ['without', part]];
  try {
    for (const size of sizes) {
      await open(cdp, site.url + at, { size, part: null, seed }); // the first load of a browser is slower: not counted
      for (let i = 0; i < runs; i += 1) for (const [side, block] of i % 2 ? [...sides].reverse() : sides) loads.push({ size, side, ...await open(cdp, site.url + at, { size, part: block, seed }) });
      for (const [side, block] of sides) await open(cdp, site.url + at, { size, part: block, seed, film: join(out, `film-${size}-${side}`) });
    }
  } finally {
    await browser.stop();
    site.close();
  }
  const middles = table(loads);
  writeFileSync(join(out, 'opens.json'), JSON.stringify({ at, part, runs, middles, loads }, null, 1));
  return middles;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const a = process.argv.slice(2);
  const opt = (f, d?) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  if (!opt('--part')) { console.error('say which part: --part night-ride'); process.exit(2); }
  opens({ out: resolve(opt('--out', 'out')), at: opt('--at', 'ride.html'), part: opt('--part'), sizes: opt('--size', 'phone,laptop').split(','), runs: Number(opt('--runs', 5)), root: resolve(opt('--root', ROOT)), seed: opt('--seed') ? JSON.parse(readFileSync(opt('--seed'), 'utf8')) : {} })
    .then((m) => { console.table(m); }, (e) => { console.error(e.message); process.exitCode = 1; });
}
