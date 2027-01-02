#!/usr/bin/env node
/**
 * What he waits for, in ms, on a pretend phone: the app as it is released, a processor made slower and a phone's line. One part at a time, on GitHub's machine:
 *
 *   node tools/look/ask.mts run tools/look/feel.mts --out "{out}" --part open [--page strength.html] [--runs 5]
 *   --part open    a page opened the first time, the second, and again from the phone's own copy (also by way of the front door, and on a weak signal)
 *   --part set     Lifting by taps: Start, a set, a rest, the next set, and how steadily the 3D lifter moves
 *   --part long    a whole workout by voice, hours in minutes: does it get slower or hungrier for memory?
 *   --part ride    a practice ride: to the first number, and the work in each second of every view
 *   --part hour    a real ride of 65 minutes by a clock turned by hand: the work in a second, early and late
 *   --part talk    from the last word he says to the first sound of the answer, Claude and the phone's voice answering at once
 *   --profile      the page's own source in place of the release, and where its time goes, by function
 *   --trace        the same seconds as Chrome's own kinds of work (drawing, pictures, styles), of the release
 *   --root <dir>   another checkout (ask.mts --camera gives it)
 *
 * The processor is slowed until it is as quick as a mid-range phone's, PHONE below: GitHub's machines differ by half, so one fixed brake would measure the machine. --cpu 4 holds it at four times.
 * feel.json: every single try and, a name, its middle, lowest and highest. Times of two versions compare only from one machine: --was <commit> plays both in turns.
 * What it can't see: the phone's graphics card (there is none here, so nothing of the 3D is drawn), Chrome's own start, heat, a battery running low.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createSecureServer } from 'node:http2';
import { mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { Cdp, findChrome, launch } from '../e2e/run.mts';
import { PRIMARY } from '../e2e/devices.mts';
import { released } from '../lifter3d/phone.mts';
import { lifter } from '../rehearse/lifter.ts';
import { rider } from '../rehearse/rider.ts';
import { worldSource } from '../rehearse/world.ts';
import { onDisk, served } from '../ts/js.mts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
type Page = Awaited<ReturnType<Cdp['page']>>;
type Line = { down: number, wait: number };
/** One thing timed: what, and ms (or what its name says). */
export type Timed = { side: string, what: string, v: number };
/** bits a second down, ms before an answer. usual: the line the lifting page's limits are held to (tools/lifter3d/phone.mts). weak: one bar. */
const LINES: Record<'usual' | 'weak', Line> = { usual: { down: 9e6, wait: 60 }, weak: { down: 3e5, wait: 1200 } };
/**
 * How quick the phone is, by Lighthouse's own measure (quickness): 125 to 800 is its "mid-tier mobile", 800 to 1200 "high-end mobile" (docs/throttling.md). His Pixel 6 was a high-end phone
 * of 2021; 500 stands for it on a warm handlebar, so a time here is rather too long than too short.
 */
const PHONE = 500;
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.bin': 'application/octet-stream' };
/** The longest one try may take. */
const MOST_MS = 8 * 60000;
const pause = (ms: number): Promise<void> => new Promise((ok) => { setTimeout(ok, ms); });

/** Lowest, middle and highest of each name, a side. */
export function spread(all: Timed[]): Record<string, { n: number, low: number, mid: number, high: number }> {
  const by = new Map<string, number[]>();
  for (const { side, what, v } of all) by.set(`${side}${what}`, [...(by.get(`${side}${what}`) ?? []), v]);
  return Object.fromEntries([...by].map(([k, vs]) => { const s = vs.toSorted((a, b) => a - b); return [k, { n: s.length, low: s[0], mid: s[Math.floor((s.length - 1) / 2)], high: s[s.length - 1] }]; }));
}

/** The site as Pages sends it: squeezed, many files down one line, an unchanged file answered with "the same". The line is slow here, so that the service worker's own asking is slowed too. */
async function host(root: string, line: Line) {
  const dir = mkdtempSync(join(tmpdir(), 'feel-')), [key, cert] = ['key', 'cert'].map((n) => join(dir, n)), ready = new Map<string, { body: Buffer, tag: string, small: boolean }>();
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-keyout', key, '-out', cert], { stdio: 'ignore' });
  let free = 0, kb = 0, asked = 0;
  const server = createSecureServer({ key: readFileSync(key), cert: readFileSync(cert) }, async (req, res) => {
    asked += 1;
    await pause(line.wait);
    const rel = normalize(decodeURIComponent(new URL(req.url ?? '/', 'https://x').pathname)).replace(/\/$/, '/index.html');
    const file = rel.startsWith('/raw/') ? onDisk(join(ROOT, 'src', rel.slice(5))) : onDisk(join(root, rel));
    if (rel === '/version.json' && !file) { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"version":"feel"}'); return; }
    if (rel.includes('..') || !file || !statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
    let f = ready.get(file);
    if (!f) { const small = /html|js|css|json|svg|webmanifest/.test(extname(rel)), raw = Buffer.from(served(file)); ready.set(file, f = { small, body: small ? gzipSync(raw) : raw, tag: `"${createHash('sha1').update(raw).digest('hex').slice(0, 16)}"` }); }
    const { body, tag, small } = f, head = { 'content-type': TYPES[extname(rel)] ?? 'application/octet-stream', 'cache-control': 'max-age=600', etag: tag };
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, head); res.end(); return; }
    res.writeHead(200, { ...head, ...(small && { 'content-encoding': 'gzip' }) });
    const from = Math.max(performance.now(), free), PIECE = 8192; free = from + (body.length * 8000) / line.down; kb += body.length / 1024;
    for (let at = 0; at < body.length || !at; at += PIECE) setTimeout(() => { if (res.destroyed) return; if (at + PIECE >= body.length) res.end(body.subarray(at)); else res.write(body.subarray(at, at + PIECE)); }, from - performance.now() + (Math.min(at + PIECE, body.length) * 8000) / line.down);
  });
  await new Promise<void>((ok) => { server.listen(0, '127.0.0.1', ok); });
  return { url: `https://127.0.0.1:${(server.address() as AddressInfo).port}/`, line, sent: () => { const was = { kb: Math.round(kb), asked }; kb = asked = 0; return was; }, close: () => server.close() };
}

/** In the page, before its own scripts: when it drew, when it could be pressed, each tap, and how long it stood still. */
const WATCH = `if (location.protocol.startsWith('http') && !window.feel) { const f = window.feel = { lcp: 0, still: [], taps: [], ready: 0, tap: 0 }, now = performance.now.bind(performance), raf = requestAnimationFrame.bind(window), later = setTimeout.bind(window);
  const on = (type, fn, more) => { try { new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true, ...more }); } catch {} };
  on('largest-contentful-paint', (e) => { f.lcp = e.startTime; }); on('longtask', (e) => f.still.push([e.startTime, e.duration])); on('event', (e) => /^(click|pointerup)$/.test(e.name) && f.taps.push([e.name, e.startTime, e.processingStart, e.processingEnd, e.duration]), { durationThreshold: 16 });
  addEventListener('click', (e) => { f.tap = e.timeStamp; try { sessionStorage.setItem('feel:tap', String(performance.timeOrigin + e.timeStamp)); } catch {} }, true);
  f.now = now;
  /** When it is so and drawn. */
  f.until = (is, most = 60000) => new Promise((ok) => { const from = now(), look = () => { let v = false; try { v = is(); } catch {} if (v) raf(() => later(() => ok(now()), 0)); else if (now() - from > most) ok(-1); else raf(look); }; look(); });
  f.frames = (ms) => new Promise((ok) => { const gaps = [], from = now(); let was = from; const next = () => { const t = now(); gaps.push(t - was); was = t; if (t - from < ms) raf(next); else ok(gaps.slice(1)); }; raf(next); });
  f.until(() => { const b = document.getElementById('start'); return document.documentElement.dataset.ready === 'strength' ? !b.disabled : b && window.feelBooted; }).then((t) => { f.ready = t; });
  addEventListener('domestique:booted', () => { window.feelBooted = true; }); }`;
/** A graphics card that says it is one and draws nothing (tools/lifter3d/phone.mts): what is left is the page's own work. A picture painted beside the page is held back as long as a phone would take. */
const card = (cpu: number): string => `if (location.protocol.startsWith('http')) { const Real = Worker; window.Worker = class extends Real { postMessage(...m) { this.asked = Date.now(); super.postMessage(...m); } set onmessage(f) { super.onmessage = (e) => setTimeout(() => f(e), (Date.now() - this.asked) * ${cpu - 1}); } };
  const p = WebGL2RenderingContext.prototype, was = p.getParameter; p.getParameter = function (x) { return x === 37446 ? 'A Fast Card' : was.call(this, x); };
  for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'readPixels']) p[f] = () => {};
  const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return g.call(this, k, o && { ...o, failIfMajorPerformanceCaveat: false }); }; }`;
/** A phone that hears what the test says, a word each 330 ms, and whose voice begins at once; Claude answers at once too. So what is timed is ours. */
const TALKS = `if (location.protocol.startsWith('http')) { const real = window.fetch, now = performance.now.bind(performance); window.spoke = []; window.ear = null;
  window.fetch = (u, o) => (String(u?.url ?? u).startsWith('https://api.anthropic.com/') ? Promise.resolve(new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Nice and steady. Hold it there.' }], usage: { input_tokens: 400, output_tokens: 30 } }), { status: 200 })) : real(u, o));
  window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { window.ear = this; setTimeout(() => this.onstart?.(), 0); } stop() { if (window.ear === this) window.ear = null; setTimeout(() => this.onend?.(), 0); } abort() { this.stop(); } };
  const put = (text, isFinal) => window.ear?.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text, confidence: isFinal ? 0.9 : 0 }], { isFinal })] });
  /** finalMs: how long after the last word Chrome closes the line. @returns when the last word came, and when the line was closed */
  window.sayIt = async (text, finalMs = 450) => { const w = text.split(' '); for (let n = 0; !window.ear && n < 100; n++) await new Promise((ok) => setTimeout(ok, 50)); let last = 0; for (let i = 1; i <= w.length; i++) { put(w.slice(0, i).join(' '), false); last = now(); await new Promise((ok) => setTimeout(ok, i < w.length ? 330 : finalMs)); } put(text, true); return { last, closed: now() }; };
  let on = null; const queue = []; const next = () => { if (on || !queue.length) return; const u = on = queue.shift(); window.spoke.push([now(), u.text]); u.onstart?.({}); u.off = setTimeout(() => { on = null; u.onend?.({}); next(); }, 300 + u.text.split(' ').length * 120); };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { get speaking() { return Boolean(on); }, get pending() { return queue.length > 0; }, speak(u) { queue.push(u); next(); }, cancel() { const u = on; queue.length = 0; on = null; if (u) { clearTimeout(u.off); setTimeout(() => u.onerror?.({ error: 'interrupted' }), 0); } }, resume() {}, pause() {}, getVoices: () => [], addEventListener() {}, removeEventListener() {} } });
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } }; }`;

const USUAL = { at: 1, weights: {} };
/** A lifter some weeks in, who has answered what the page asks once. */
const lifting = (more: object): string => { const s = JSON.parse(readFileSync(join(ROOT, 'tools/look/lifting-week.json'), 'utf8')); return keep({ 'domestique:strength:v2': { ...s['domestique:strength:v2'], usual: USUAL, ...more } }); };
/** Put in the store once, before the page's own scripts. */
const keep = (seed: Record<string, unknown>): string => `if (location.protocol.startsWith('http') && !localStorage.getItem('feel:seeded')) { localStorage.setItem('feel:seeded', '1'); for (const [k, v] of Object.entries(${JSON.stringify(seed)})) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }`;
const RIDER = { 'ride-coach:claude': 'sk-ant-fake-not-real', 'ride-coach:plan': 'threshold', 'ride-coach:coach': { mode: 'power', anchors: { hr: 190, power: 200, lthr: 173 } } };

const before = (p: Page, source: string) => p.send('Page.addScriptToEvaluateOnNewDocument', { source });
/** A finger on the middle of it, as Chrome itself takes one. @returns when the click came, ms of the page */
async function press(p: Page, sel: string): Promise<number> {
  const at = await p.evaluate(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); feel.tap = 0; return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] }); await pause(60); await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  for (let n = 0; n < 200; n++) { const t = await p.evaluate('feel.tap'); if (t) return t; await pause(25); }
  throw new Error(`no click came of a finger on ${sel}`);
}
/** What Chrome itself counted since the page began: seconds of work, memory, nodes. */
async function counted(p: Page): Promise<Record<string, number>> {
  const { metrics } = await p.send('Performance.getMetrics');
  return Object.fromEntries(metrics.map((m: { name: string, value: number }) => [m.name, m.value]));
}
/** Work of the page's own thread in so many seconds: first with nobody looking, since asking for every picture makes some, then how steadily the pictures come. */
async function working(p: Page, sec: number): Promise<Record<string, number>> {
  const was = await counted(p), from = Date.now(); await pause(sec * 1000); const is = await counted(p), s = (Date.now() - from) / 1000;
  const each = (k: string): number => Math.round(((is[k] - was[k]) * 1000) / s), at = await p.evaluate('feel.now()'), gaps: number[] = (await p.evaluate(`feel.frames(${sec * 500})`)).toSorted((a: number, b: number) => a - b);
  const share = (q: number): number => Math.round(gaps[Math.floor((gaps.length - 1) * q)]), stood: number[] = await p.evaluate(`feel.still.filter(([t]) => t > ${at} - ${sec * 1000}).map(([, ms]) => ms)`);
  return { 'work ms a second': each('TaskDuration'), 'of it script': each('ScriptDuration'), 'of it styles': each('RecalcStyleDuration'), 'of it layout': each('LayoutDuration'), 'styles worked out a second': Math.round((is.RecalcStyleCount - was.RecalcStyleCount) / s), 'pictures a second': Math.round(gaps.length / (sec / 2)), 'worst gap in 20 ms': share(0.95), 'longest standstill ms': Math.round(Math.max(0, ...stood)) };
}
/** What moves by itself on the page right now: what, and which of its looks. */
const MOVING = `[...new Set(document.getAnimations().filter((a) => a.playState === 'running').map((a) => { const e = a.effect, t = e.target; return (t.id ? '#' + t.id : t.tagName.toLowerCase() + '.' + (t.className.baseVal ?? t.className)) + (e.pseudoElement ?? '') + ' ' + (a.animationName ?? a.transitionProperty) + ' [' + [...new Set(e.getKeyframes().flatMap((k) => Object.keys(k)))].filter((k) => !/^(offset|computedOffset|easing|composite)$/.test(k)) + ']'; }))]`;
/** The same seconds with everything that moves by itself held still: what the moving costs. */
async function still(k: Kit, p: Page, where: string): Promise<void> {
  console.log(`${where} moves: ${(await p.evaluate(MOVING)).join('; ') || 'nothing'}`);
  await p.evaluate(`document.head.insertAdjacentHTML('beforeend', '<style id="feel-still">*, *::before, *::after { animation: none !important; transition: none !important; }</style>')`); await pause(700);
  for (const [what, v] of Object.entries(await working(p, 5))) k.note(`${where}, held still: ${what}`, v);
  await p.evaluate(`document.getElementById('feel-still').remove()`);
}
type Kit = { out: string, cdp: Cdp, site: Awaited<ReturnType<typeof host>>, cpu: number, page: string, note: (what: string, v: number) => void, profile: (p: Page, name: string, during: () => Promise<unknown>) => Promise<void> };
/** A tab of a phone: slow, watched, and with whatever else it is told before the page's own scripts. */
async function tab({ cdp, cpu }: Kit, sources: string[], beside?: Page): Promise<Page> {
  const p = await cdp.page(PRIMARY, { beside });
  for (const s of [WATCH, ...sources]) await before(p, s);
  await p.send('Performance.enable'); await p.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  return p;
}
const READY = 'window.feel?.ready > 0';
/** Opened by its address, until Start can be pressed. */
async function opened(k: Kit, p: Page, what: string, at: string = k.page): Promise<void> {
  k.site.sent(); await p.send('Page.navigate', { url: k.site.url + at }); await pause(300); await p.waitFor(READY, `${at}, ${what}`, 90000); await pause(1500);
  const r = await p.evaluate(`({ first: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? -1, lcp: feel.lcp, ready: feel.ready, work: feel.still.filter(([at]) => at < feel.ready).reduce((a, [, ms]) => a + ms, 0), worst: Math.max(0, ...feel.still.filter(([at]) => at < feel.ready).map(([, ms]) => ms)) })`), { kb, asked } = k.site.sent();
  for (const [name, v] of [['first words', r.first], ['largest drawn', r.lcp], ['Start can be pressed', r.ready], ['busy before that', r.work], ['longest standstill', r.worst], ['KB', kb], ['files asked for', asked]] as const) k.note(`${what}: ${name}`, Math.round(v));
}

const screen = (is: string): string => `document.getElementById('live').dataset.screen === '${is}'`;
/** A picture of it and what stands on it, so that a number is known to be of the screen it names. */
async function seen(k: Kit, p: Page, name: string): Promise<void> {
  const { data } = await p.shot({ format: 'jpeg', quality: 60 }); writeFileSync(join(k.out, `${name}.jpg`), Buffer.from(data, 'base64'));
  console.log(`${name}: ${await p.evaluate(`JSON.stringify({ ...document.getElementById('live')?.dataset }) + ' canvases ' + document.querySelectorAll('canvas').length + ' ' + document.body.innerText.replace(/\\s+/g, ' ').slice(0, 300)`)}`);
}
/** What the page asks is tapped away, and a rest skipped, until a set is on. */
async function toSet(p: Page): Promise<void> {
  for (let n = 0; n < 60 && !(await p.evaluate(screen('set'))); n++) {
    await pause(500);
    await p.evaluate(`(() => { const a = document.getElementById('ask-box'), s = document.getElementById('skip'); if (!a.hidden) a.querySelector('button')?.click(); else if (${screen('ready')}) document.getElementById('done').click(); else if (s?.checkVisibility() && ${screen('rest')}) s.click(); })()`);
  }
}
/** Says it, and waits for the next line out loud. seen: what it changes on the screen, if anything. */
async function ask(k: Kit, p: Page, what: string, text: string, seen = 'false'): Promise<void> {
  const r = await p.evaluate(`(async () => { for (let n = 0; speechSynthesis.speaking && n < 200; n++) await new Promise((ok) => setTimeout(ok, 100)); await new Promise((ok) => setTimeout(ok, 1500)); const n = spoke.length; const shown = feel.until(() => ${seen}, 9000); const { last, closed } = await sayIt(${JSON.stringify(text)}); for (let i = 0; spoke.length === n && i < 900; i++) await new Promise((ok) => setTimeout(ok, 10)); const s = spoke[n]; return { last, closed, at: s?.[0] ?? -1, text: s?.[1] ?? '', shown: ${seen === 'false' ? '-1' : 'await shown'} }; })()`);
  if (r.at > 0) { k.note(`${what}: last word to the answer`, Math.round(r.at - r.last)); k.note(`${what}: line closed to the answer`, Math.round(r.at - r.closed)); } else k.note(`${what}: no answer`, 1);
  if (r.shown > 0) k.note(`${what}: last word to the screen`, Math.round(r.shown - r.last));
  console.log(`${what}: "${text}" > "${r.text}"`);
}
/** Until a set is on, by voice. */
async function readyBy(k: Kit, p: Page, most: number, what: string): Promise<void> {
  for (let n = 0; n < most && !(await p.evaluate(screen('set'))); n++) await ask(k, p, what, 'ready', screen('set'));
}
/** Three sets of Lifting, all said out loud. */
async function talkLift(k: Kit, p: Page): Promise<void> {
  await ask(k, p, 'nothing hurts', 'no'); await readyBy(k, p, 3, 'before the first set');
  for (const lb of [20, 25, 20]) { await pause(6000); await ask(k, p, 'lift, done', 'done', screen('rest')); await pause(1500); await ask(k, p, 'lift, a weight', `make it ${lb} pounds`); await readyBy(k, p, 4, 'lift, ready'); }
}

const PARTS: Record<string, (k: Kit) => Promise<void>> = {
  async open(k) {
    const seed = k.page === 'strength.html' ? [lifting({ buddy: false })] : [keep({ ...RIDER, 'ride-coach:device:hr': 'none' })];
    const p = await tab(k, seed);
    await opened(k, p, 'first time'); await pause(14000); // the worker is there, and fetches what the page may ask for later
    await opened(k, p, 'second time'); await pause(12000);
    await p.send('Page.navigate', { url: 'about:blank' });
    { const q = await tab(k, seed, p); await k.profile(q, 'open', () => opened(k, q, 'again, watched')); await q.send('Page.close').catch(() => {}); }
    for (let n = 0; n < 3; n++) { const q = await tab(k, seed, p); await opened(k, q, 'again'); await q.send('Page.close').catch(() => {}); }
    { const q = await tab(k, seed, p); await q.send('Network.setBypassServiceWorker', { bypass: true }); await opened(k, q, 'again, files not by way of the worker, filling'); await q.send('Page.close').catch(() => {}); }
    { const q = await tab(k, seed, p); await q.send('Network.setBypassServiceWorker', { bypass: true }); await opened(k, q, 'again, files not by way of the worker'); await q.send('Page.close').catch(() => {}); }
    const q = await tab(k, seed, p); // the way from the home screen: the list of apps, a tap, the page
    await q.send('Page.navigate', { url: k.site.url }); await q.waitFor(`document.querySelector('a[href*="${k.page}"]')?.getClientRects().length`, 'the front door'); await pause(2500);
    k.note('front door: first words', Math.round(await q.evaluate(`performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? -1`)));
    await press(q, `a[href*="${k.page}"]`).catch(() => 0); await q.waitFor(`location.pathname.endsWith(${JSON.stringify(k.page)}) && ${READY}`, 'the page behind the tile', 60000);
    const way = await q.evaluate(`(() => { const from = Number(sessionStorage.getItem('feel:tap')); return { first: performance.timeOrigin + (performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0) - from, ready: performance.timeOrigin + feel.ready - from }; })()`);
    k.note('tile to first words', Math.round(way.first)); k.note('tile to Start', Math.round(way.ready)); await q.send('Page.close').catch(() => {});
    { const was = { ...k.site.line }; Object.assign(k.site.line, LINES.weak); const w = await tab(k, seed, p); await opened(k, w, 'again, one bar of signal'); Object.assign(k.site.line, was); await w.send('Page.close').catch(() => {}); }
    await p.close();
  },
  async set(k) {
    const he = `document.querySelector('canvas.st-3d')?.isConnected`;
    const p = await tab(k, [card(k.cpu), lifting({ buddy: false })]);
    await p.send('Page.navigate', { url: `${k.site.url}strength.html` }); await p.waitFor(READY, 'the lifting page', 90000); await k.profile(p, 'first-screen', () => pause(9000));
    k.note('first screen, its first 9 seconds: longest standstill ms', Math.round(await p.evaluate('Math.max(0, ...feel.still.filter(([at]) => at > feel.ready).map(([, ms]) => ms))')));
    for (const [at, ms] of await p.evaluate('feel.still.filter(([at, ms]) => at > feel.ready && ms > 150)') as [number, number][]) k.note('first screen, each standstill over 150 ms', Math.round(ms)), console.log(`stood still ${Math.round(ms)} ms, ${Math.round(at - await p.evaluate('feel.ready'))} ms after Start could be pressed`);
    for (const [what, v] of Object.entries(await working(p, 5))) k.note(`first screen, nobody touching it: ${what}`, v);
    await still(k, p, 'first screen');
    const began = await press(p, '#start'), since = async (is: string, what: string, from: number): Promise<void> => { const t = await p.evaluate(`feel.until(() => ${is})`); k.note(what, t < 0 ? -1 : Math.round(t - from)); };
    await since(`!document.getElementById('live').hidden`, 'Start to the workout on screen', began); await seen(k, p, 'after-start');
    await Promise.all([since(he, 'Start to the 3D lifter, questions tapped away', began), toSet(p)]); await seen(k, p, 'first-set'); k.note('Start to the first set, questions tapped away', Math.round(await p.evaluate('feel.now()') - began));
    await pause(1500);
    for (let n = 0; n < 4; n++) {
      for (const [what, v] of Object.entries(await working(p, 6))) k.note(`in a set: ${what}`, v);
      if (n === 0) await still(k, p, 'in a set');
      if (n === 1) await k.profile(p, 'set', () => pause(6000));
      if (n === 0) await seen(k, p, 'a-set');
      const done = await press(p, '#done'); await since(screen('rest'), 'Done to the rest', done); await pause(1200);
      for (const [what, v] of Object.entries(await working(p, 6))) k.note(`in a rest: ${what}`, v);
      if (n === 0) await still(k, p, 'in a rest');
      if (!(await p.evaluate(`document.getElementById('skip').checkVisibility()`))) { await toSet(p); continue; }
      const skip = await press(p, '#skip'); await since(screen('set'), 'Skip to the set', skip); await pause(1200);
    }
    const taps: [string, number, number, number, number][] = await p.evaluate('feel.taps');
    for (const [name, , , , ms] of taps) if (name === 'click') k.note('a tap to the next picture (Chrome)', Math.round(ms));
    k.note('errors', p.errors.length); if (p.errors.length) console.log(p.errors.slice(0, 3));
    await p.close();
  },
  async long(k) {
    const p = await tab(k, [worldSource({}), card(1), lifting({ buddy: true }), keep({}), `if (location.protocol.startsWith('http')) localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real');`]);
    await p.send('HeapProfiler.enable'); await p.send('Page.navigate', { url: `${k.site.url}strength.html` }); await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page', 90000);
    await pause(3000); await p.tap('#start');
    for (let n = 1; n <= 24; n++) {
      const was = await counted(p), at = await p.evaluate('rehearsal.now()'), r = await p.evaluate(`(${lifter})({ stopAt: ${n}, maxMin: 15 }).then((r) => ({ sets: r.sets, over: r.over, late: r.timedOut }))`);
      const is = await counted(p), sec = (await p.evaluate('rehearsal.now()') - at) / 1000; await p.send('HeapProfiler.collectGarbage'); const clean = await counted(p);
      const row = { 'work ms a second': ((is.TaskDuration - was.TaskDuration) * 1000) / sec, 'memory MB': clean.JSHeapUsedSize / 1e6, nodes: clean.Nodes, listeners: clean.JSEventListeners, 'the 3D lifter there': Number(Boolean(await p.evaluate(`document.querySelector('canvas.st-3d')?.isConnected`))) };
      for (const [what, v] of Object.entries(row)) k.note(`set ${String(n).padStart(2, '0')}: ${what}`, Math.round(v * 10) / 10);
      if (r.over || r.late) break;
    }
    const errors = await p.evaluate('rehearsal.errors'); k.note('errors', errors.length); if (errors.length) console.log(errors.slice(0, 3));
    await p.close();
  },
  async ride(k) {
    const p = await tab(k, [keep(RIDER)]);
    await p.send('Page.navigate', { url: `${k.site.url}ride.html` }); await p.waitFor(READY, 'the ride page', 90000); await pause(3000);
    const from = await p.evaluate(`(() => { const t = feel.now(); document.getElementById('demo').click(); return t; })()`), words = `document.getElementById('cluster-view').innerText`;
    k.note('Start to the ride on screen', Math.round(await p.evaluate(`feel.until(() => document.body.dataset.riding === 'true' && document.getElementById('clock').getClientRects().length)`) - from));
    k.note('Start to the first number', Math.round(await p.evaluate(`feel.until(() => /\\d{2,}/.test(${words}))`) - from));
    await p.evaluate(`window.wordsWere = ${words}`); k.note('Start to numbers that move', Math.round(await p.evaluate(`feel.until(() => ${words} !== wordsWere)`) - from));
    const views: string[] = await p.evaluate(`[...document.querySelectorAll('[data-view-pill]')].map((b) => b.dataset.viewPill)`);
    for (const v of views) {
      await p.evaluate(`document.querySelector('[data-view-pill="${v}"]').click()`);
      await pause(1500); for (const [what, n] of Object.entries(await working(p, 6))) k.note(`riding, ${v}: ${what}`, n);
      if (['overview', 'heart', 'pwr'].includes(v)) await still(k, p, `riding, ${v}`);
    }
    await k.profile(p, 'ride', () => pause(8000));
    k.note('errors', p.errors.length); if (p.errors.length) console.log(p.errors.slice(0, 3));
    await p.close();
  },
  async hour(k) {
    const p = await tab(k, [worldSource({}), `window.ownScripts = 'raw';`, keep(RIDER)]);
    await p.send('HeapProfiler.enable'); await p.send('Page.navigate', { url: `${k.site.url}ride.html` }); await p.waitFor('window.feelBooted', 'the ride page', 90000); await pause(1500);
    await p.evaluate(`rehearsal.run(1500).then(() => { document.getElementById('setup-bike')?.click(); rehearsal.ble.hr = 88; rehearsal.ble.watts = 0; })`);
    for (const kind of ['hr', 'power']) { await p.tap(`#connect-${kind}`); await p.evaluate('rehearsal.run(2500)'); }
    await p.tap('#start'); await p.evaluate('rehearsal.run(3000)');
    for (let min = 5; min <= 65; min += 5) {
      await p.evaluate('feel.still.length = 0'); const was = await counted(p), ride = (): Promise<unknown> => p.evaluate(`(${rider})({ min: 5 }).then(() => 1)`);
      if (min === 10 || min === 65) await k.profile(p, `hour-${min}`, ride); else await ride();
      const is = await counted(p), still: number[] = (await p.evaluate('feel.still.map(([, ms]) => ms)')); await p.send('HeapProfiler.collectGarbage'); const clean = await counted(p), name = `minute ${String(min).padStart(2, '0')}`;
      const row = { 'work ms a second': ((is.TaskDuration - was.TaskDuration) * 1000) / 300, 'of it script': ((is.ScriptDuration - was.ScriptDuration) * 1000) / 300, 'longest standstill ms': Math.max(0, ...still), 'standstills over 50 ms': still.length, 'memory MB': clean.JSHeapUsedSize / 1e6, nodes: clean.Nodes, 'kept on the phone KB': (await p.evaluate(`(localStorage.getItem('ride-coach:current-log') ?? '').length`)) / 1024 };
      for (const [what, v] of Object.entries(row)) k.note(`${name}: ${what}`, Math.round(v * 10) / 10);
    }
    const errors = await p.evaluate('rehearsal.errors'); k.note('errors', errors.length); if (errors.length) console.log(errors.slice(0, 3));
    await p.close();
  },
  async talk(k) {
    const p = await tab(k, [TALKS, keep(RIDER)]);
    await p.send('Page.navigate', { url: `${k.site.url}ride.html` }); await p.waitFor(READY, 'the ride page', 90000); await pause(1500); await p.tap('#start');
    await p.waitFor(`document.getElementById('gear-mic').dataset.state === 'on'`, 'the microphone', 20000); await pause(9000);
    for (let n = 0; n < 3; n++) { await ask(k, p, 'ride, a number', "what's my heart rate"); await ask(k, p, 'ride, asks Claude', n % 2 ? 'should I ease off a little here' : 'did I go out too hard'); }
    await p.close();
    const q = await tab(k, [TALKS, lifting({ buddy: true }), `if (location.protocol.startsWith('http')) localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real');`]);
    await q.send('Page.navigate', { url: `${k.site.url}strength.html` }); await q.waitFor(READY, 'the lifting page', 90000); await pause(1500); await q.tap('#start'); await pause(3000);
    await talkLift(k, q);
    k.note('errors', p.errors.length + q.errors.length); await q.close();
  },
};

/** Where the time went, by function: its own, and with all it called. */
export function summed({ nodes, samples, timeDeltas }: { nodes: { id: number, children?: number[], callFrame: { functionName: string, url: string, lineNumber: number } }[], samples: number[], timeDeltas: number[] }): { own: [string, number][], whole: [string, number][] } {
  const by = new Map(nodes.map((n) => [n.id, n])), up = new Map<number, number>(), own = new Map<string, number>(), whole = new Map<string, number>();
  for (const n of nodes) for (const c of n.children ?? []) up.set(c, n.id);
  const name = (id: number): string => { const { functionName = '', url = '', lineNumber = 0 } = by.get(id)?.callFrame ?? {}; return `${functionName || '(no name)'} ${url.replace(/^.*?\/\/[^/]*\//, '').replace(/\?.*/, '')}:${lineNumber + 1}`; };
  samples.forEach((id, i) => {
    const ms = timeDeltas[i] / 1000, seen = new Set<string>(); own.set(name(id), (own.get(name(id)) ?? 0) + ms);
    for (let at: number | undefined = id; at !== undefined; at = up.get(at)) { const n = name(at); if (!seen.has(n)) { seen.add(n); whole.set(n, (whole.get(n) ?? 0) + ms); } }
  });
  const top = (m: Map<string, number>, most: number): [string, number][] => [...m].toSorted((a, b) => b[1] - a[1]).slice(0, most).map(([n, ms]) => [n, Math.round(ms * 10) / 10]);
  return { own: top(own, 40), whole: top(whole, 90) };
}

type Traced = { name: string, ph: string, pid: number, tid: number, ts: number, dur?: number, args?: { name?: string } };
/** Chrome's own list of what its threads did while `during` ran: ms by kind of work, the busiest page's main thread, each kind without what went on inside it; and its longest pieces. */
async function traced(cdp: Cdp, during: () => Promise<unknown>): Promise<{ kinds: [string, number][], longest: [string, number][] }> {
  const got: Traced[] = [], hear = (m: { method?: string, params?: { value?: Traced[] } }): void => { if (m.method === 'Tracing.dataCollected') got.push(...(m.params?.value ?? [])); };
  cdp.listeners.push(hear); await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'toplevel', 'gpu', 'blink', 'v8'] } });
  await during(); const over = new Promise<void>((ok) => { cdp.listeners.push((m: { method?: string }) => { if (m.method === 'Tracing.tracingComplete') ok(); }); }); await cdp.send('Tracing.end'); await over;
  const main = new Set(got.filter((e) => e.name === 'thread_name' && e.args?.name === 'CrRendererMain').map((e) => `${e.pid} ${e.tid}`)), by = Map.groupBy(got.filter((e) => e.ph === 'X' && e.dur && main.has(`${e.pid} ${e.tid}`)), (e) => `${e.pid} ${e.tid}`);
  const all = [...by.values()].map((es) => es.toSorted((a, b) => a.ts - b.ts || (b.dur ?? 0) - (a.dur ?? 0))).toSorted((a, b) => b.reduce((n, e) => n + (e.dur ?? 0), 0) - a.reduce((n, e) => n + (e.dur ?? 0), 0))[0] ?? [];
  const own = new Map<string, number>(), open: { end: number, name: string }[] = [];
  for (const { name, ts, dur = 0 } of all) {
    while (open.length && open[open.length - 1].end <= ts) open.pop();
    const over = open[open.length - 1]; if (over) own.set(over.name, (own.get(over.name) ?? 0) - dur);
    own.set(name, (own.get(name) ?? 0) + dur); open.push({ name, end: ts + dur });
  }
  const ms = (v: number): number => Math.round(v / 100) / 10;
  return { kinds: [...own].toSorted((a, b) => b[1] - a[1]).slice(0, 30).map(([n, v]) => [n, ms(v)]), longest: all.filter((e) => (e.dur ?? 0) > 50000).toSorted((a, b) => (b.dur ?? 0) - (a.dur ?? 0)).slice(0, 40).map((e) => [`${e.name} at ${ms(e.ts - all[0].ts)}`, ms(e.dur ?? 0)]) };
}

/** The seconds of `during`, and where they went, written down: how 'profile', by function; 'trace', by Chrome's kinds of work; '', only the walk, where the walk needs them. */
async function watched({ cdp, p, during, how, name, file }: { cdp: Cdp, p: Page, during: () => Promise<unknown>, how: string, name: string, file: string }): Promise<void> {
  if (!how) { if (/^(hour|open|first)/.test(name)) await during(); return; }
  if (how === 'trace') { writeFileSync(file, JSON.stringify(await traced(cdp, during), null, 1)); return; }
  await p.send('Profiler.enable'); await p.send('Profiler.setSamplingInterval', { interval: 500 }); await p.send('Profiler.start'); await during();
  const got = await p.send('Profiler.stop'); writeFileSync(file, JSON.stringify(summed(got.profile), null, 1));
}

/** @param sides folders to open, by name: '' for the only one */
export async function feel({ part, out, sides, cpu: fixed = 0, runs = 3, page = 'strength.html', how = '' }: { part: string, out: string, sides: Record<string, string>, cpu?: number, runs?: number, page?: string, how?: string }) {
  const chrome = findChrome(), play = PARTS[part];
  if (!chrome) throw new Error('no Chrome found: this runs on GitHub (tools/look/ask.mts)');
  if (!play) throw new Error(`--part ${part}: one of ${Object.keys(PARTS).join(', ')}`);
  mkdirSync(out, { recursive: true });
  const own = join(mkdtempSync(join(tmpdir(), 'chrome-')), 'chrome'); writeFileSync(own, `#!/bin/sh\nexec "${chrome}" --ignore-certificate-errors --autoplay-policy=no-user-gesture-required "$@"\n`, { mode: 0o755 });
  const all: Timed[] = [], browser = await launch(own, { solid: true }), cdp = await Cdp.open(browser.ws);
  try {
    const sum = await quickness(cdp), cpu = fixed || Math.round(Math.min(8, Math.max(1, sum / PHONE)) * 10) / 10; console.log(`this machine: ${sum} by Lighthouse's measure, slowed ${cpu} times`); all.push({ side: '', what: 'machine', v: sum });
    for (let i = 0; i < runs; i++) for (const [side, root] of i % 2 ? Object.entries(sides).reverse() : Object.entries(sides)) {
      const site = await host(root, { ...LINES.usual });
      const k: Kit = { out, cdp, site, cpu, page, note: (what, v) => { all.push({ side: side && `${side} `, what, v }); }, profile: (p, name, during) => watched({ cdp, p, during, how: i ? '' : how, name, file: join(out, `${how}-${side || 'now'}-${name}.json`) }) };
      try { await Promise.race([play(k), pause(MOST_MS).then(() => { throw new Error(`no end after ${MOST_MS / 60000} minutes`); })]); } catch (e) { console.log(`${side} try ${i + 1} broke off after "${all.at(-1)?.what}": ${(e as Error).message}`); all.push({ side: side && `${side} `, what: 'broke off', v: 1 }); } finally { site.close(); }
      writeFileSync(join(out, 'feel.json'), JSON.stringify({ part, page, cpu, spread: spread(all), all }, null, 1));
    }
  } finally { await browser.stop(); }
  return spread(all);
}
/** How quick this machine is, as Lighthouse measures it (core/gather/driver/environment.js, pageFunctions.computeBenchmarkIndex): strings built and lists copied for half a second each. */
async function quickness(cdp: Cdp): Promise<number> {
  const p = await cdp.page();
  try {
    return await p.evaluate(`(() => { const one = () => { const t = Date.now(); let n = 0; while (Date.now() - t < 500) { let s = ''; for (let j = 0; j < 10000; j++) s += 'a'; if (s.length === 1) throw new Error('x'); n++; } return Math.round(n / 10 / ((Date.now() - t) / 1000)); };
      const two = () => { const a = [], b = []; for (let i = 0; i < 100000; i++) a[i] = b[i] = i; const t = Date.now(); let n = 0; while (n % 10 !== 0 || Date.now() - t < 500) { const from = n % 2 === 0 ? a : b, to = n % 2 === 0 ? b : a; for (let j = 0; j < from.length; j++) to[j] = from[j]; n++; } return Math.round(n / 10 / ((Date.now() - t) / 1000)); };
      return Math.round((one() + two()) / 2); })()`);
  } finally { await p.close(); }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const a = process.argv.slice(2), opt = (f: string, d: string): string => (a.includes(f) ? a[a.indexOf(f) + 1] : d), root = resolve(opt('--root', ROOT)), was = opt('--was', ''), profile = a.includes('--profile');
  const sides: Record<string, string> = {};
  if (was) {
    const at = join(mkdtempSync(join(tmpdir(), 'was-')), 'repo');
    execFileSync('git', ['fetch', '--depth', '1', 'origin', was], { cwd: root }); execFileSync('git', ['worktree', 'add', '--detach', at, was], { cwd: root });
    sides.was = profile ? at : released(at);
  }
  sides[was ? 'now' : ''] = profile ? root : released(root);
  feel({ part: opt('--part', 'open'), out: resolve(opt('--out', 'out')), sides, cpu: Number(opt('--cpu', '0')), runs: Number(opt('--runs', '3')), page: opt('--page', 'strength.html'), how: profile ? 'profile' : a.includes('--trace') ? 'trace' : '' })
    .then((s) => { for (const [k, v] of Object.entries(s)) console.log(`${k}: ${v.mid} (${v.low} to ${v.high}, ${v.n})`); process.exit(0); }, (e) => { console.error(e); process.exit(1); });
}
