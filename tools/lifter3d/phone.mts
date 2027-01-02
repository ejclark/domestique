#!/usr/bin/env node
/**
 * How long until the 3D lifter stands on a phone? The workout page on a slow phone and a slow network: from opening it, and from the tap that
 * starts the workout, to the moment he can be drawn, and what each part took.
 *   node tools/lifter3d/phone.mts [slow|fast] [day] [--wait ms] [--cpu 4] [--json] [--files]     --wait: how long he looks at the start page
 * The site is served as Pages does it: squeezed, many files at once over one connection. There is no graphics card here, so nothing is really
 * drawn: a phone's own time to draw the first pictures comes on top.
 */
import { createSecureServer } from 'node:http2';
import type { AddressInfo } from 'node:net';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { onDisk, served } from '../ts/js.mts';
import { open } from './film.mts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
/** down: bits a second, wait: ms before an answer. slow: a page tester's usual slow phone network. */
export const NETS = { slow: { down: 1.6e6, wait: 150 }, fast: { down: 9e6, wait: 60 } };
/**
 * What the gate holds him to (tools/e2e/lifter-phone.mts), on the slow phone and the slow network, after another day is picked: ms from opening
 * the page until he stands, the longest the page may stand still meanwhile, and KB of his own that come over the network, squeezed. On Dec 27
 * it was 14 s, 2 s and 670 KB; before that 40 s, 10 s and 690 KB. Finer skin has to fit in the seconds too.
 */
// stands: of the app as it is released, which is what the gate times since Jan 1 (ADR 0131): 14.7 to 19.4 s, by the machine GitHub gives (14 visits on 8 of them), so the limit leaves the slowest room. To see less
// than that, two commits on one machine: two.mts. Run as source it comes in hundreds of files and takes longer: source, ms more.
// kb was 800 for the drawn man alone (670). The film man (docs/adr/0121) brings 1.1 MB of his own, fetched once and kept: 1.9 before his shape was packed (2530 in all, now 1775). He may not
// cost time: on a line too slow for him the drawn man stands there within the same seconds, and he comes at the next visit.
// pics: his pictures and the one moving film on the lifting page (lifter3d/how/, loops/), which come whether he stands or not: counted apart since the page opens on them (ADR 0123).
export const SOON = { stands: 23000, source: 3000, still: 4000, kb: 1900, pics: 450 };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.txt': 'text/plain', '.bin': 'application/octet-stream' };
/** The site over one connection, squeezed where that helps. line: { down, wait } makes the line itself slow, so that Chrome's own brake isn't needed. */
export async function host(root = ROOT, line = null) {
  let free = 0; // when the line has room again
  /** One answer after the other goes down the line, in pieces, as a server does that knows which file was asked for first. */
  const send = (res, body) => {
    if (!line) return res.end(body);
    const from = Math.max(performance.now(), free), PIECE = 8192; free = from + (body.length * 8000) / line.down;
    for (let at = 0; at < body.length || !at; at += PIECE) setTimeout(() => { if (!res.destroyed) at + PIECE >= body.length ? res.end(body.subarray(at)) : res.write(body.subarray(at, at + PIECE)); }, from - performance.now() + (Math.min(at + PIECE, body.length) * 8000) / line.down);
  };
  const dir = mkdtempSync(join(tmpdir(), 'phone-')), [key, cert] = ['key', 'cert'].map((n) => join(dir, n)), ready = new Map(), sent = new Map();
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-keyout', key, '-out', cert], { stdio: 'ignore' });
  const server = createSecureServer({ key: readFileSync(key), cert: readFileSync(cert) }, async (req, res) => {
    if (line) await new Promise((ok) => { setTimeout(ok, line.wait); });
    const rel = normalize(decodeURIComponent(new URL(req.url, 'https://x').pathname)), file = onDisk(join(root, rel));
    if (rel === '/version.json') return res.writeHead(200, { 'content-type': 'application/json' }).end('{"version":"phone"}');
    if (rel.includes('..') || !file || !statSync(file).isFile()) return res.writeHead(404).end();
    const kind = extname(rel), small = /html|js|css|json|svg|txt/.test(kind);
    if (!ready.has(file)) ready.set(file, small ? gzipSync(telling(`${served(file)}`)) : readFileSync(file));
    res.writeHead(200, { 'content-type': TYPES[kind] ?? 'application/octet-stream', 'cache-control': 'max-age=600', ...(small && { 'content-encoding': 'gzip' }) }); send(res, ready.get(file)); sent.set(rel, ready.get(file).length);
  });
  await new Promise<void>((ok) => { server.listen(0, '127.0.0.1', ok); });
  return { url: `https://127.0.0.1:${(server.address() as AddressInfo).port}/`, sent, close: () => server.close() };
}
/** Nothing is drawn, and the card says it is one: what is left is what the phone has to fetch and work out. */
const CARD = `performance.setResourceTimingBufferSize(2000); window.stood = []; new PerformanceObserver((l) => stood.push(...l.getEntries().map((e) => [e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true });
  // Chrome slows down only the page's own thread: a picture painted on another one is held back until a phone would have it too
  { const Real = Worker; window.Worker = class extends Real { postMessage(m) { this.asked = performance.now(); super.postMessage(m); } set onmessage(f) { super.onmessage = (e) => setTimeout(() => f(e), (performance.now() - this.asked) * (SLOWER - 1)); } }; }
  { const p = WebGL2RenderingContext.prototype, was = p.getParameter; p.getParameter = function (x) { return x === 37446 ? 'A Fast Card' : was.call(this, x); };
  for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'readPixels']) p[f] = () => {};
  const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return g.call(this, k, o && { ...o, failIfMajorPerformanceCaveat: false }); }; }`;
const STATE = `import('/src/strength/in3d.js').then((m) => JSON.stringify({ ...m.state(), has: m.has(IDEA) }))`;
/** The app as it goes out (a site with b/) has no script under its own name: on its way to the browser, the line that notes when he stood (in3d.ts) is made to tell the page too. */
const STOOD = /(\.openMs ?= ?)(performance\.now\(\))/g, TOLD = `JSON.stringify({ has: Boolean(window.stands), loads: window.stands?.length ?? 0 })`;
export const telling = (js: string) => js.replace(STOOD, (_, a, now) => `${a}((window.stands??=[]).push(${now}),${now})`);
/** The app as a phone gets it, built by the release's own script. @param repo a checkout, whole */
export function released(repo: string = ROOT): string {
  const site = join(mkdtempSync(join(tmpdir(), 'phone-site-')), 'site'), r = spawnSync('bash', [join(repo, '.github/workflows/build-site.sh'), repo, site, 'a5'.repeat(20)], { encoding: 'utf8' });
  if (r.status || /NOT bundled/.test(r.stderr)) throw new Error(r.stderr);
  return site;
}

/**
 * What a page has asked for and not been given, from Chrome's own network events. frozen(): Chrome's brake on the network hung. Once in some two
 * hundred visits it does (Dec 27): from one moment on nothing at all comes in, from our server or from anybody else's, and only a reload helps. A page
 * that waits for a file of its own is not that, nor one whose files were refused.
 */
export function traffic(clock = Date.now) {
  const asked = new Map(), failed = [];
  let last = clock();
  const open = () => [...asked.values()];
  return {
    heard({ method, params: p }) {
      if (method === 'Network.requestWillBeSent') asked.set(p.requestId, { url: p.request.url, headers: false });
      else if (method === 'Network.responseReceived' && asked.has(p.requestId)) asked.get(p.requestId).headers = p.response.status;
      else if (method === 'Network.loadingFinished') asked.delete(p.requestId);
      else if (method === 'Network.loadingFailed') { failed.push({ url: asked.get(p.requestId)?.url, why: p.errorText }); asked.delete(p.requestId); } else if (method !== 'Network.dataReceived') return;
      last = clock();
    },
    open, failed: () => failed, quiet: () => clock() - last,
    frozen: () => clock() - last > 15000 && !failed.length && new Set(open().map((r) => new URL(r.url).host)).size > 1,
  };
}

const EASY = `(() => { const b = [...document.querySelectorAll('#week button')].find((b) => b.textContent.includes('Easy day')); b?.click(); return Boolean(b); })()`;
/** Another day picked by hand, as soon as it is there to pick: a slow phone may draw the week after it says it is ready. */
async function pickEasy(p) {
  for (const end = Date.now() + 10000; !(await p.run(EASY)); await new Promise((ok) => setTimeout(ok, 100))) if (Date.now() > end) throw new Error('no easy day to pick in the week');
}
/** What the page says of him, and when he stood: the app as released tells the moment itself, the source is asked until he is there. */
const reader = (p, bundled: boolean, ex: string) => ({
  state: async () => JSON.parse(await p.run(bundled ? TOLD : STATE.replace('IDEA', JSON.stringify(ex)))),
  there: (has: boolean) => p.run(bundled && has ? 'window.stands[0]' : 'performance.now()'),
});
/** One visit. @param o wait: ms on the start page before the tap; change: he picks the easy day by hand first */
export async function visit({ net = 'slow', day = 'easy', cpu = 4, wait = 3000, root = ROOT, change = false, ex = 'bodyweight-squat', froze = 0, list = false }: { net?: string, day?: string, cpu?: number, wait?: number, root?: string, ex?: string; change?: boolean; froze?: number; list?: boolean } = {}) {
  const site = await host(root), bundled = existsSync(join(root, 'b')), { down, wait: latency } = NETS[net], t = traffic();
  const p = await open(`${site.url}strength.html${day ? `?look=${day}` : ''}`, 412, 915, {
    heard: t.heard, before: CARD.replace('SLOWER', String(cpu)), ready: `document.documentElement?.dataset.ready === 'strength'`, flags: ['--ignore-certificate-errors', '--autoplay-policy=no-user-gesture-required'],
    first: async (send) => {
      await send('Network.enable'); await send('Network.setBypassServiceWorker', { bypass: true });
      await send('Network.emulateNetworkConditions', { offline: false, latency, downloadThroughput: down / 8, uploadThroughput: down / 16 });
      await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 2.625, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await send('Emulation.setCPUThrottlingRate', { rate: cpu });
    },
  }).catch((e) => { site.close(); if (froze || !t.frozen()) throw e; return null; });
  if (!p) return visit({ net, day, cpu, wait, root, change, ex, froze: 1, list });
  try {
    const now = () => p.run('performance.now()'), page = await p.run(`performance.now()`), him = reader(p, bundled, ex);
    await new Promise((ok) => setTimeout(ok, wait)); if (change) await pickEasy(p); const tap = await now(); await p.run(`document.getElementById('start').click()`);
    let s; for (const end = Date.now() + 120000; Date.now() < end; ) { s = await him.state(); if (s.has || s.why) break; await new Promise((ok) => setTimeout(ok, 100)); }
    const there = await him.there(s.has), files = JSON.parse(await p.run(`JSON.stringify(performance.getEntriesByType('resource').map((r) => [new URL(r.name).pathname, r.startTime, r.responseEnd]))`)), stood = JSON.parse(await p.run('JSON.stringify(stood)')).filter(([at]) => at > page).map(([, ms]) => ms);
    const solid = files.filter(([f]) => f.includes('/lifter3d/')), kb = (is) => Math.round([...site.sent].reduce((a, [f, b]) => a + (is(f) ? b : 0), 0) / 1024), pics = (f) => /\/lifter3d\/(how|loops)\/.*\.(webp|mp4)$/.test(f), his = (f) => f.includes('/lifter3d/') && !pics(f);
    return { net, day, cpu, froze, page: Math.round(page), tap: Math.round(tap), there: s.has ? Math.round(there) : null, afterTap: s.has ? Math.max(0, Math.round(there - tap)) : null, man: s.man, why: s.why, loads: s.loads, loadMs: s.loadMs,
      longest: Math.round(Math.max(0, ...stood)), kb: { page: kb((f) => !his(f) && !pics(f)), solid: kb(his), pics: kb(pics) }, files: { page: files.length - solid.length, solid: solid.length }, solidFrom: Math.round(Math.min(...solid.map((f) => f[1]))), solidIn: Math.round(Math.max(...solid.map((f) => f[2]))), ...(list && { list: files.map(([f, a, b]) => [f, Math.round(a), Math.round(b), site.sent.get(f) ?? 0]) }) };
  } finally { await p.close(); site.close(); }
}
if (process.argv[1]?.endsWith('phone.mts')) {
  const words = [], o: Loose = {}; for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a === '--json' || a === '--change' || a === '--files') o[a.slice(2)] = true; else if (a.startsWith('--')) o[a.slice(2)] = process.argv[++i]; else words.push(a); }
  const r = await visit({ net: words[0], day: words[1] ?? 'easy', ...(o.cpu && { cpu: +o.cpu }), ...(o.wait && { wait: +o.wait }), ...(o.root && { root: o.root }), change: Boolean(o.change), list: Boolean(o.files) });
  console.log(o.json ? JSON.stringify(r) : `${r.net}, ${r.day || 'the next'} day: the page answers after ${(r.page / 1000).toFixed(1)} s; Start at ${(r.tap / 1000).toFixed(1)} s; ${r.man === 'film' ? 'the film man' : 'the drawn man'} stands ${r.there ? `at ${(r.there / 1000).toFixed(1)} s, ${(r.afterTap / 1000).toFixed(1)} s after Start` : `never: ${r.why || 'two minutes gone'}`}. Page ${r.kb.page} KB in ${r.files.page} files and ${r.kb.pics} KB of his pictures; he is ${r.kb.solid} KB in ${r.files.solid} files, fetched from ${(r.solidFrom / 1000).toFixed(1)} to ${(r.solidIn / 1000).toFixed(1)} s; loaded ${r.loads} time(s), the last took ${(r.loadMs / 1000).toFixed(1)} s; the page stood still for ${(r.longest / 1000).toFixed(1)} s at the longest`);
  process.exit(0);
}
