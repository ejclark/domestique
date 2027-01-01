/**
 * How you say it (how-said.html, ADR 0144), walked from its first screen to the marks on a laptop. The microphone plays a made-up talk of buzzes and the worker
 * writes its words with their times; what is measured and drawn is the page's own. With the real engine and a computer voice: how-said-real.mjs.
 */
import { MAC_LAPTOP, PIXEL_6 } from '../e2e/devices.mjs';
import { Cdp, findChrome, launch } from '../e2e/run.mjs';
import { must } from './walk.mjs';

const state = (s) => `document.documentElement.dataset.state === '${s}'`;
/** Twelve words; the seventh is louder, higher and longer, and after the ninth comes a second and a half of nothing. */
const TALK = `window.TALK = 'table window garden paper yellow market river button winter pocket table window'.split(' ').map((word, i) => i === 6 ? { word, sec: 0.6, hz: 175, loud: 0.5 } : { word, sec: 0.3 + (i % 3) * 0.02, hz: 118 + (i % 4) * 4, loud: 0.17 });
  window.TIMES = []; { let t = 0.4; TALK.forEach((w, i) => { TIMES.push([w.word, t, t + w.sec]); t += w.sec + (i === 8 ? 1.5 : 0.07); }); window.TALKS = t + 0.3; }`;
const MIC = `if (location.protocol.startsWith('http')) { window.streams = []; navigator.mediaDevices.getUserMedia = async () => {
  const c = new AudioContext({ sampleRate: 48000 }), b = c.createBuffer(1, Math.ceil(TALKS * 48000), 48000), x = b.getChannelData(0), out = c.createMediaStreamDestination();
  TALK.forEach((w, i) => { const a = Math.round(TIMES[i][1] * 48000), n = Math.round(w.sec * 48000); for (let k = 0; k < n; k += 1) { let v = 0; for (let h = 1; h < 8; h += 1) v += Math.sin(2 * Math.PI * w.hz * h * k / 48000) / h; x[a + k] = v * w.loud * 0.4 * Math.min(1, k / 1000, (n - k) / 1000); } });
  const s = new AudioBufferSourceNode(c, { buffer: b }); s.connect(out); await c.resume(); window.play = () => s.start(); window.streams.push(out.stream); return out.stream; }; }`;
/**
 * Both workers, made up. The listener counts the sound that comes and writes the talk; its clock starts with the first piece that isn't silent. The small reader
 * is sure of each word from its first moment to its last.
 */
const WORKER = `window.Worker = class { constructor(url) { this.small = /reader/.test(url); this.n = 0; this.first = null; } say(d) { setTimeout(() => this.onmessage?.({ data: d }), 0); } terminate() {}
  postMessage(d) { const names = [...new Set(TALK.map((w) => w.word))], size = names.length + 1;
    if (d.k === 'have') return this.say({ k: 'have', is: false }); if (d.k === 'load') { this.say({ k: 'loading', got: 30e6, all: this.small ? 61e6 : 165e6 }); return setTimeout(() => this.say({ k: 'ready', pieces: [...names.map((w) => '▁' + w), '<blk>'].map((w, i) => w + ' ' + i).join('\\n') }), 50); }
    if (d.k === 'read') { const T = Math.ceil(d.frames / 4), lp = new Float32Array(T * size).fill(-20); for (let t = 0; t < T; t += 1) { const at = t * 0.04 - window.FIRST, i = TIMES.findIndex(([, a, b]) => at >= a && at < b); lp[t * size + (i < 0 ? size - 1 : names.indexOf(TIMES[i][0]))] = 0; } return this.say({ k: 'read', id: d.id, lp, size }); }
    if (d.k === 'sound') { if (this.first === null) { const k = d.x.findIndex((v) => Math.abs(v) > 0.01); if (k >= 0) window.FIRST = this.first = (this.n + k) / 16000 - TIMES[0][1]; } this.n += d.x.length; if (this.first !== null) this.say({ k: 'line', text: 'table window garden', done: false, at: '1', from: 0, sec: 1 }); return; }
    if (d.k === 'end') { this.say({ k: 'line', text: TALK.map((w) => w.word).join(' '), done: true, at: '1', from: this.first, sec: TALKS }); this.say({ k: 'ended' }); } } }`;

/** @param {object} p a page @param {{shot?: (name: string) => Promise<void>}} [o] from the first screen to the marks */
export async function walkSaid(p, { shot = async () => {} } = {}) {
  await shot('1-start');
  await p.tap('#start');
  await p.waitFor(state('talking'), 'the page to listen', 30000);
  await p.evaluate('window.play()');
  await p.waitFor(`/garden/.test(document.querySelector('.live')?.textContent)`, 'his words while he talks');
  await p.evaluate('new Promise((ok) => setTimeout(ok, TALKS * 1000 + 400))');
  await shot('2-talking');
  await p.waitFor(`/^I can’t hear you/.test(document.querySelector('.shout:not([hidden])')?.innerText)`, 'a shout once the microphone gives nothing', 8000);
  await shot('2b-deaf');
  await p.tap('#end');
  await p.waitFor(state('done'), 'the marks', 15000);
  await shot('3-marks');
  return p.evaluate(`({ text: document.getElementById('said').dataset.text, plain: document.querySelector('.talk').textContent, marks: [...document.querySelectorAll('.mark')].map((b) => b.dataset.kind + ' ' + b.innerText.replace(/\\s+/g, ' ')), open: window.streams.some((s) => s.getTracks().some((t) => t.readyState === 'live')), wide: document.documentElement.scrollWidth > innerWidth })`);
}
export const howSaidScenario = {
  name: 'how you say it, from talk to marks', here: true,
  async run(p, base, device) {
    const browser = await launch(findChrome());
    try { await both(await Cdp.open(browser.ws), device === MAC_LAPTOP ? null : p, base); } finally { await browser.stop(); }
  },
};
async function both(cdp, here, base) {
  const phone = here ?? await cdp.page(PIXEL_6);
  await phone.go(`${base}how-said.html`);
  await phone.waitFor(`document.documentElement.dataset.ready === 'how-said'`, 'the page on a phone');
  must(await phone.evaluate(state('phone')), 'a phone is offered 165 MB it has no memory for');
  const lap = await cdp.page(MAC_LAPTOP);
  await lap.send('Page.addScriptToEvaluateOnNewDocument', { source: `${TALK}\n${MIC}\n${WORKER}` });
  await lap.go(`${base}how-said.html`);
  await lap.waitFor(state('start'), 'the first screen, with the headers it needs', 20000);
  must(await lap.evaluate('crossOriginIsolated'), 'the page has no threads: its headers never came');
  const got = await walkSaid(lap);
  must(got.plain === 'table window garden paper yellow market river button winter pocket table window', `plain is: ${got.plain}`);
  must(got.marks.length === 2 && /^leaned on river louder, higher, longer$/.test(got.marks[0]) && /^silence 1\.[456] s$/.test(got.marks[1]), `marked: ${JSON.stringify(got.marks)}; ${got.text}`);
  must(!got.open, 'the microphone is still on after the talk');
  must(!got.wide, 'the marks are wider than the screen');
  await lap.tap('.mark');
  must(/2 marks, 1 not true/.test(await lap.evaluate(`document.getElementById('tally').textContent`)), 'a mark that isn’t true can’t be said so');
  must(!lap.errors.length, `errors: ${lap.errors.join('; ')}`);
}
