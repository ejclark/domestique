/**
 * The test with two microphones (two-mics.html, ADR 0135), walked from its first screen to its result on a laptop. In the release check both microphones are
 * made up: they read the line off the screen, the new one's download fails once first. With the real engine: two-real.mjs.
 */
import { MAC_LAPTOP, PIXEL_6 } from '../e2e/devices.mjs';
import { Cdp, findChrome, launch } from '../e2e/run.mjs';
import { MIC, must } from './walk.mjs';

const h1 = (re) => `${re}.test(document.querySelector('h1')?.textContent)`;
export const state = (s) => `document.documentElement.dataset.state === '${s}'`;
/** What is there to hear: the line that he is to say, or the song once it is alone. */
const LINE = `window.line = () => { const [a, b] = ['.say p', '.say b'].map((q) => document.querySelector(q)?.textContent ?? ''); return a === 'Say' ? b : /^Say nothing/.test(a) && b === '5' ? 'song' : ''; }`;
/** Chrome's own, made up: it writes the line on the screen, except every third, and nothing while nobody talks. */
const CHROME = `window.SpeechRecognition = window.webkitSpeechRecognition = class extends EventTarget {
  start() { setTimeout(() => this.onstart?.({}), 0); let was = '', n = 0; const all = []; this.t = setInterval(() => {
    const now = window.line(); if (now === was) return; was = now;
    if (!now || now === 'song' || (n += 1) % 3 === 0) return;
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
    this.n = window.workers += 1; window.workerNow = this;
    this.say({ k: 'loading', got: 80e6, all: 165e6 });
    if (this.n === 1) return this.say({ k: 'fail', why: 'the download stopped' });
    this.say({ k: 'ready' }); let was = '';
    this.t = setInterval(() => { this.say({ k: 'pass', sound: performance.now() / 1000, busy: 1 }); const now = window.line(); if (now === was) return; was = now; if (now) this.say({ k: 'line', text: now === 'song' ? 'oh baby' : now, done: true }); }, 20);
  }
  terminate() { clearInterval(this.t); }
}`;
/** The waits between lines, a tenth as long: what is checked is the way through, not the pace. */
const QUICK = `{ const real = window.setTimeout; window.setTimeout = (f, ms = 0, ...a) => real(f, ms >= 900 ? ms / 10 : ms, ...a); }`;

/** From both microphones open to the result. @param {object} p a page (tools/e2e/run.mjs) @param {{shot?: (name: string) => Promise<void>, wait?: number}} [o] */
export async function walk(p, { shot = async () => {}, wait = 20000 } = {}) {
  const to = async (ask, what, ms) => { // a test that stopped says so at once, in its own words
    await p.waitFor(`(${ask}) || ${state('stopped')}`, what, ms);
    if (await p.evaluate(state('stopped'))) { await shot('stopped'); throw new Error(`it stopped before ${what}: ${await p.evaluate('document.body.innerText')}`); }
  };
  await to(`${h1('/First in quiet/')} && document.getElementById('next')`, 'both microphones, open', wait);
  await shot('2-quiet');
  await p.tap('#next');
  await to(`document.querySelector('.say p')?.textContent === 'Say'`, 'a line to say', wait);
  await shot('3-line');
  await to(`${h1('/with your playlist/')} && document.getElementById('next')`, 'the second half', 90000);
  await shot('4-music');
  await p.tap('#next');
  await to(state('done'), 'the result', 120000);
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
  await lap.send('Page.addScriptToEvaluateOnNewDocument', { source: `${MIC};${LINE};${CHROME};${WORKER};${QUICK}` });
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
  must(/In quiet: the new one, by a little/.test(got.seen) && /Understood in quiet: new 10 of 10, Chrome 7 of 10/.test(got.text) && /Words taken from the music, fewer is better: new 2, Chrome 0/.test(got.text), `it was told: ${got.text}`);
  // a second try adds up, and a microphone that dies on the way ends the test instead of losing him lines
  await lap.tap('#again');
  await lap.waitFor(`${h1('/First in quiet/')} && document.getElementById('next')`, 'the second try');
  await lap.tap('#next');
  await lap.waitFor(`document.querySelector('.say p')?.textContent === 'Say'`, 'a line of the second try');
  await lap.evaluate(`window.streams.at(-1).getTracks().forEach((t) => t.stop()), window.workerNow.say({ k: 'fail', why: 'the engine died' })`);
  await lap.waitFor(state('stopped'), 'word that a microphone died');
  must(await lap.evaluate(`new Promise((ok) => setTimeout(() => ok(${state('stopped')} && !document.querySelector('.say')), 700))`), 'the test goes on behind the word that it stopped');
  // the engine's real worker starts under the headers the helper sends: it answers whether the model is here
  const bare = await cdp.page(MAC_LAPTOP);
  await bare.go(`${base}two-mics.html`);
  await bare.waitFor(state('start'), 'the page with its real worker', 20000);
  must(await bare.evaluate(`crossOriginIsolated && new Promise((ok) => { const w = new Worker('two-mics-worker.js', { type: 'module' }); w.onmessage = ({ data }) => ok(data.k === 'have' && data.is === false); w.onerror = () => ok(false); w.postMessage({ k: 'have' }); })`), 'the real worker doesn’t start under the headers');
  // and the app is as it was: its own helper, none of the headers
  await lap.go(`${base}strength.html`);
  await lap.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page after it', 60000);
  const after = await lap.evaluate(`${helpers}.then((all) => ({ all, by: navigator.serviceWorker.controller?.scriptURL.split('/').pop(), apart: crossOriginIsolated }))`);
  must(after.by === 'sw.js' && !after.apart && after.all.length === 2 && after.all.some((x) => /\/two-mics two-mics-sw\.js$/.test(x)), `the app is no longer on its own helper: ${JSON.stringify(after)}`);
  must(!lap.errors.length, `errors: ${lap.errors.join('; ')}`);
}
