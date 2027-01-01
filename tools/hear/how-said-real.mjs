#!/usr/bin/env node
/**
 * How you say it (how-said.html, ADR 0144) with the real engine and its real model; a computer voice talks. Pictures at the size of a TV and of a laptop. On GitHub's machine:
 *   node tools/look/ask.mjs run tools/hear/how-said-real.mjs --out "{out}" --minutes 20      this version, built as a deploy builds it
 *   ... --url https://...                                                                     the live page
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { MAC_LAPTOP } from '../e2e/devices.mjs';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { must } from './walk.mjs';

const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null);
const out = resolve(opt('--out') ?? mkdtempSync(join(tmpdir(), 'hs-'))), wav = join(tmpdir(), 'hs.wav');
mkdirSync(out, { recursive: true });
execFileSync('sudo', ['apt-get', 'update', '-qq']);
execFileSync('sudo', ['apt-get', 'install', '-y', '-qq', 'libttspico-utils']);
const lean = (w) => `<volume level="170"><pitch level="125"><speed level="70">${w}</speed></pitch></volume>`;
/** Made up: a talk about a garden, with two silences, two words leaned on and a slow stretch. */
const TALK = `I walked through the garden this morning and the tomatoes look fine. <break time="500ms"/> The beans are another story. <break time="500ms"/> I think we should move them to the ${lean('south')} side of the house. <break time="500ms"/> Or maybe <break time="1600ms"/> maybe we leave them where they are for one more week. <break time="500ms"/> The path needs new stones before the winter comes back. <break time="500ms"/> <speed level="50">I am not sure that we have enough of them.</speed> <break time="500ms"/> What I really want is a place to ${lean('sit')} in the evening. <break time="1200ms"/> Nothing else matters to me that much.`;
execFileSync('pico2wave', ['-l', 'en-US', '-w', wav, TALK]);
copyFileSync(wav, join(out, 'talk.wav'));
let url = opt('--url'), home = null;
if (!url) {
  const site = mkdtempSync(join(tmpdir(), 'hs-site-'));
  execFileSync('bash', ['.github/workflows/build-site.sh', '.', site, execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()], { env: { ...process.env, HEAR_FILES: '1' }, stdio: 'inherit' });
  home = await serve(site);
  url = home.url;
}
const MIC = `if (location.protocol.startsWith('http')) navigator.mediaDevices.getUserMedia = async () => {
  const c = new AudioContext({ sampleRate: 48000 }), b = await c.decodeAudioData(Uint8Array.from(atob('${readFileSync(wav).toString('base64')}'), (x) => x.charCodeAt(0)).buffer), out = c.createMediaStreamDestination(), s = new AudioBufferSourceNode(c, { buffer: b });
  s.connect(out); await c.resume(); window.play = () => { s.start(); return b.duration; }; return out.stream; };`;
/** What the engine itself wrote, with the time of each word, to measure again elsewhere. */
const LINES = `window.LINES = []; { const W = window.Worker; window.Worker = class extends W { constructor(...a) { super(...a); this.addEventListener('message', ({ data: d }) => { if (d.k === 'line' && d.done) window.LINES.push(d); }); } }; }`;
const browser = await launch(findChrome());
try {
  const p = await (await Cdp.open(browser.ws)).page(MAC_LAPTOP);
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${MIC}\n${LINES}` });
  const size = (width, height) => p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const shot = async (name) => writeFileSync(join(out, `${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
  const state = (s) => `['stopped', '${s}'].includes(document.documentElement.dataset.state)`;
  await size(1920, 1080);
  await p.go(`${url}how-said.html`);
  await p.waitFor(state('start'), 'the first screen', 30000);
  await shot('1-start-tv');
  await p.tap('#start');
  await p.waitFor(state('talking'), 'the page to listen', 300000);
  must(await p.evaluate(`document.documentElement.dataset.state === 'talking'`), `it stopped: ${await p.evaluate('document.body.innerText')}`);
  const sec = await p.evaluate('window.play()');
  await new Promise((ok) => { setTimeout(ok, (sec - 6) * 1000); });
  await shot('2-talking-tv');
  must(await p.evaluate(`document.querySelector('.shout').hidden`), 'it shouts though it hears');
  await new Promise((ok) => { setTimeout(ok, 8000); });
  const at = Date.now();
  await p.tap('#end');
  await p.waitFor(state('done'), 'the marks', 60000);
  const took = Date.now() - at;
  await shot('3-marks-tv');
  await size(1440, 820);
  await shot('3-marks-laptop');
  const got = await p.evaluate(`({ text: document.getElementById('said').dataset.text, plain: document.querySelector('.talk').textContent, lines: window.LINES, marks: [...document.querySelectorAll('.mark')].map((b) => b.innerText.replace(/\\s+/g, ' ')) })`);
  writeFileSync(join(out, 'said.json'), JSON.stringify({ ...got, took, sec, errors: p.errors }, null, 1));
  console.log(got.text, took, 'ms after the press');
} finally { await browser.stop(); home?.close(); }
