#!/usr/bin/env node
/**
 * The test with two microphones (two-mics.mjs) with the real engine, its real model and a computer voice that says each line as it shows. Chrome's own has no
 * microphone here, so its column stays empty. On GitHub's machine:
 *   node tools/look/ask.mjs run tools/hear/two-real.mjs --out "{out}" --minutes 20            this version, built as a deploy builds it
 *   ... --url https://...                                                                      the live page
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { LINES } from '../../src/two-mics.js';
import { MAC_LAPTOP } from '../e2e/devices.mjs';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { state, walk } from './two-mics.mjs';
import { must } from './walk.mjs';

const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null);
const out = resolve(opt('--out') ?? mkdtempSync(join(tmpdir(), 'two-'))), dir = mkdtempSync(join(tmpdir(), 'two-voice-'));
mkdirSync(out, { recursive: true });
execFileSync('sudo', ['apt-get', 'update', '-qq']);
execFileSync('sudo', ['apt-get', 'install', '-y', '-qq', 'libttspico-utils']);
const voice = Object.fromEntries([...new Set(Object.values(LINES).flat())].map((l, i) => { const f = join(dir, `${i}.wav`); execFileSync('pico2wave', ['-l', 'en-US', '-w', f, l]); return [l, readFileSync(f).toString('base64')]; }));
let url = opt('--url'), home = null;
if (!url) {
  const site = mkdtempSync(join(tmpdir(), 'two-site-'));
  execFileSync('bash', ['.github/workflows/build-site.sh', '.', site, execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()], { env: { ...process.env, HEAR_FILES: '1' }, stdio: 'inherit' });
  home = await serve(site);
  url = home.url;
}
// a real microphone never stops sending, quiet or not; this one sent nothing between two lines, and no line ever ended (Dec 31): hence the hush
const speaks = `(() => { const V = ${JSON.stringify(voice)}; let ac, box; navigator.mediaDevices.getUserMedia = async () => { ac = new AudioContext(); box = ac.createMediaStreamDestination(); const hush = ac.createConstantSource(); hush.offset.value = 0; hush.connect(box); hush.start(); await ac.resume();
  let was = ''; setInterval(async () => { const now = document.querySelector('.say p')?.textContent === 'Say' ? document.querySelector('.say b').textContent : ''; if (now === was) return; was = now; if (!V[now]) return; const s = ac.createBufferSource(); s.buffer = await ac.decodeAudioData(Uint8Array.from(atob(V[now]), (c) => c.charCodeAt(0)).buffer); s.connect(box); s.start(ac.currentTime + 0.3); }, 50);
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
  const got = await walk(p, { shot, wait: 240000 }).catch(async (e) => { await shot('failed'); console.log(JSON.stringify({ errors: p.errors, seen: await p.evaluate('document.body.innerText') })); throw e; });
  console.log(JSON.stringify({ seconds: Math.round((Date.now() - at) / 1000), errors: p.errors, ...got }, null, 1));
  must(/new (9|10|[78]) of 10/.test(got.text), 'the real one hardly heard the computer voice');
  must(/on (9\d|100)% of the sound/.test(got.text), 'sound got lost on the way to the new one');
  must(!p.errors.length, p.errors.join('; '));
} finally { await browser.stop(); home?.close(); }
