#!/usr/bin/env node
/**
 * The test with two microphones (two-mics.html, ADR 0135), walked from its first screen to its result on a laptop. In the release check both microphones are
 * made up: they read the line off the screen, the new one's download fails once first. With the real engine, its real model and a computer voice, on GitHub's machine:
 *   node tools/look/ask.mjs run tools/hear/two-mics.mjs --out "{out}" --minutes 20            this version, built as a deploy builds it
 *   ... --url https://...                                                                      the live page
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { MAC_LAPTOP, PIXEL_6 } from '../e2e/devices.mjs';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { LINES } from '../../src/two-mics.js';
import { MIC, must } from './walk.mjs';

const h1 = (re) => `${re}.test(document.querySelector('h1')?.textContent)`, state = (s) => `document.documentElement.dataset.state === '${s}'`;
/** Chrome's own, made up: it writes the line on the screen, except every third, and nothing while nobody talks. */
const CHROME = `window.SpeechRecognition = window.webkitSpeechRecognition = class extends EventTarget {
  start() { setTimeout(() => this.onstart?.({}), 0); let was = '', n = 0; const all = []; this.t = setInterval(() => {
    const now = document.querySelector('.say b')?.textContent ?? ''; if (now === was) return; was = now;
    if (!now || now === 'Shh' || (n += 1) % 3 === 0) return;
    all.push(Object.assign([{ transcript: now, confidence: 0.9 }], { isFinal: true })); this.onresult?.({ resultIndex: all.length - 1, results: all });
  }, 20); }
  stop() { clearInterval(this.t); setTimeout(() => this.onend?.({}), 0); } abort() { this.stop(); }
}`;
/** The new one's worker, made up: the first one's download breaks off; the second hears each line, and two words of the song. */
const WORKER = `window.workers = 0; window.Worker = class {
  constructor(url) { window.workerAsked = String(url); }
  say(d) { setTimeout(() => this.onmessage?.({ data: d }), 0); }
  postMessage(d) {
    if (d.k === 'have') return this.say({ k: 'have', is: false });
    if (d.k !== 'load') return;
    this.n = window.workers += 1;
    this.say({ k: 'loading', got: 80e6, all: 165e6 });
    if (this.n === 1) return this.say({ k: 'fail', why: 'the download stopped' });
    this.say({ k: 'ready' }); let was = '';
    this.t = setInterval(() => { this.say({ k: 'pass', sound: 10, busy: 4 }); const now = document.querySelector('.say b')?.textContent ?? ''; if (!now || now === was) return; was = now; this.say({ k: 'line', text: now === 'Shh' ? 'oh baby' : now, done: true }); }, 20);
  }
  terminate() { clearInterval(this.t); }
}`;
/** The waits between lines, a tenth as long: what is checked is the way through, not the pace. */
const QUICK = `{ const real = window.setTimeout; window.setTimeout = (f, ms = 0, ...a) => real(f, ms >= 900 ? ms / 10 : ms, ...a); }`;

/** From both microphones open to the result. @param {object} p a page (tools/e2e/run.mjs) @param {{shot?: (name: string) => Promise<void>, wait?: number}} [o] */
export async function walk(p, { shot = async () => {}, wait = 20000 } = {}) {
  await p.waitFor(`${h1('/First in quiet/')} && document.getElementById('next')`, 'both microphones, open', wait);
  await shot('2-quiet');
  await p.tap('#next');
  await p.waitFor(`document.querySelector('.say b')?.textContent === ${JSON.stringify(LINES[0])}`, 'the first line');
  await shot('3-line');
  await p.waitFor(`${h1('/with your playlist/')} && document.getElementById('next')`, 'the second half', 90000);
  await shot('4-music');
  await p.tap('#next');
  await p.waitFor(state('done'), 'the result', 120000);
  await shot('5-result');
  const got = await p.evaluate(`({ text: document.getElementById('two').dataset.text, seen: document.getElementById('two').innerText, open: window.streams?.filter((s) => s.getTracks().some((t) => t.readyState === 'live')).length ?? 0, wide: document.documentElement.scrollWidth > innerWidth, tall: document.documentElement.scrollHeight > innerHeight })`);
  must(got.open === 0, 'the microphone is still on after the result');
  must(!got.wide, 'the result is wider than the screen');
  return got;
}
const helpers = `navigator.serviceWorker.getRegistrations().then((rs) => rs.map((r) => new URL(r.scope).pathname + ' ' + (r.active?.scriptURL ?? '').split('/').pop()))`;

export const twoMicsScenario = {
  name: 'two microphones, start to result', here: true, // made-up microphones, put in before the page's own code
  async run(p, base, device) {
    // a phone is told so, before anything is downloaded
    const browser = await launch(findChrome());
    try { await both(await Cdp.open(browser.ws), device === MAC_LAPTOP ? null : p, base); } finally { await browser.stop(); }
  },
};
async function both(cdp, here, base) {
  const phone = here ?? await cdp.page(PIXEL_6);
  await phone.go(`${base}two-mics.html`);
  await phone.waitFor(`document.documentElement.dataset.ready === 'two-mics'`, 'the page on a phone');
  must(await phone.evaluate(state('phone')), 'a phone is offered 165 MB it has no memory for');
  const lap = await cdp.page(MAC_LAPTOP);
  await lap.send('Page.addScriptToEvaluateOnNewDocument', { source: `${MIC};${CHROME};${WORKER};${QUICK}` });
  // the lifting page was here first, with the app's own helper
  await lap.go(`${base}strength.html`);
  await lap.waitFor(`navigator.serviceWorker.ready.then(() => true)`, 'the app’s own helper');
  await lap.go(`${base}two-mics.html`);
  await lap.waitFor(state('start'), 'the first screen, with the headers it needs', 20000);
  must(await lap.evaluate('crossOriginIsolated'), 'the page has no threads: its headers never came');
  await lap.tap('#start');
  await lap.waitFor(`${state('stopped')} && document.getElementById('start')`, 'word that the download broke off');
  must(/the download stopped/.test(await lap.evaluate('document.body.innerText')) && await lap.evaluate(`Boolean(document.querySelector('a[href="hear.html"]'))`), 'a broken download doesn’t say so, or takes the old test away');
  await lap.tap('#start');
  const got = await walk(lap);
  must(/The new one heard you better/.test(got.seen) && /Understood in quiet: new 10 of 10, Chrome [67] of 10/.test(got.text) && /Words it took from the music: new 2, Chrome 0/.test(got.text), `it was told: ${got.text}`);
  // and the app is as it was: its own helper, none of the headers
  await lap.go(`${base}strength.html`);
  await lap.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page after it', 60000);
  const after = await lap.evaluate(`${helpers}.then((all) => ({ all, by: navigator.serviceWorker.controller?.scriptURL.split('/').pop(), apart: crossOriginIsolated }))`);
  must(after.by === 'sw.js' && !after.apart && after.all.length === 2 && after.all.some((x) => /\/two-mics\.html two-mics-sw\.js$/.test(x)), `the app is no longer on its own helper: ${JSON.stringify(after)}`);
  must(!lap.errors.length, `errors: ${lap.errors.join('; ')}`);
}

/** Real engine, real model, a computer voice that says each line as it shows. Chrome's own has no microphone here, so its column stays empty. */
async function real() {
  const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null);
  const out = resolve(opt('--out') ?? mkdtempSync(join(tmpdir(), 'two-'))), dir = mkdtempSync(join(tmpdir(), 'two-voice-'));
  mkdirSync(out, { recursive: true });
  execFileSync('sudo', ['apt-get', 'update', '-qq']);
  execFileSync('sudo', ['apt-get', 'install', '-y', '-qq', 'libttspico-utils']);
  const voice = Object.fromEntries(LINES.map((l, i) => { const f = join(dir, `${i}.wav`); execFileSync('pico2wave', ['-l', 'en-US', '-w', f, l]); return [l, readFileSync(f).toString('base64')]; }));
  let url = opt('--url'), home = null;
  if (!url) {
    const site = mkdtempSync(join(tmpdir(), 'two-site-'));
    execFileSync('bash', ['.github/workflows/build-site.sh', '.', site, execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()], { env: { ...process.env, HEAR_FILES: '1' }, stdio: 'inherit' });
    home = await serve(site);
    url = home.url;
  }
  const speaks = `(() => { const V = ${JSON.stringify(voice)}; let ac, box; navigator.mediaDevices.getUserMedia = async () => { ac = new AudioContext(); box = ac.createMediaStreamDestination(); await ac.resume();
    let was = ''; setInterval(async () => { const now = document.querySelector('.say b')?.textContent ?? ''; if (now === was) return; was = now; if (!V[now]) return; const s = ac.createBufferSource(); s.buffer = await ac.decodeAudioData(Uint8Array.from(atob(V[now]), (c) => c.charCodeAt(0)).buffer); s.connect(box); s.start(ac.currentTime + 0.3); }, 50);
    return box.stream; };
    window.SpeechRecognition = window.webkitSpeechRecognition = class extends EventTarget { start() { setTimeout(() => this.onstart?.({}), 0); } stop() { setTimeout(() => this.onend?.({}), 0); } abort() { this.stop(); } }; })()`;
  const browser = await launch(findChrome());
  try {
    const p = await (await Cdp.open(browser.ws)).page(MAC_LAPTOP), shot = async (name) => writeFileSync(join(out, `${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: speaks });
    await p.go(`${url}strength.html`);
    await p.go(`${url}two-mics.html`);
    await p.waitFor(state('start'), 'the first screen', 30000);
    await shot('1-start');
    const at = Date.now();
    await p.tap('#start');
    const got = await walk(p, { shot, wait: 240000 });
    console.log(JSON.stringify({ seconds: Math.round((Date.now() - at) / 1000), errors: p.errors, ...got }, null, 1));
    must(/new (9|10|[78]) of 10/.test(got.text), 'the real one hardly heard the computer voice');
    must(!p.errors.length, p.errors.join('; '));
  } finally { await browser.stop(); home?.close(); }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) real().catch((e) => { console.error(e.message); process.exit(1); });
