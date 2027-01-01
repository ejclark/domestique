/**
 * Think out loud (how-said-talk.html, ADR 0146), walked on a laptop from the door to the one question and what it says after. Made up: the listeners, whose lines
 * the walk writes, the voice, which only takes time, and Claude. What is judged is the page's own: whose turn it is, what is sent, what is kept. With the real
 * listeners and a computer voice that rambles and cuts in: talk-real.mjs.
 */
import { pathToFileURL } from 'node:url';
import { MAC_LAPTOP, PIXEL_6 } from '../e2e/devices.mjs';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { must } from './walk.mjs';

const KEY = 'sk-ant-api03-made-up-for-the-walk';
/** A coin that falls as the walk says, and Claude, who answers from a list and writes down what came. Nothing goes to Anthropic. */
export const CLAUDE = `window.COIN = 1; { const real = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (a) => (a instanceof Uint8Array && a.length === 1 ? a.fill(window.COIN) : real(a)); }
  window.SENT = []; window.ANSWERS = []; { const real = window.fetch; window.fetch = async (url, o) => { if (String(url) === '/local/talk') { const t = JSON.parse(o.body); window.SENT.push({ at: performance.now(), body: { messages: [{ content: (t.history.at(-1)?.cut ? '(cut)\\n' : '') + t.said }] } }); return real(url, o); } if (!String(url).startsWith('https://api.anthropic.com/')) return real(url, o);
    const body = JSON.parse(o.body); if (/one word: ready/.test(body.messages[0].content)) return new Response(JSON.stringify({ content: [{ type: 'text', text: 'ready' }], usage: { input_tokens: 20, output_tokens: 5 } }));
    window.SENT.push({ at: performance.now(), body }); await new Promise((ok) => setTimeout(ok, 700));
    return new Response(JSON.stringify({ content: [{ type: 'text', text: window.ANSWERS.shift() ?? 'Go on.' }], usage: { input_tokens: 1500, output_tokens: 200 } })); }; }`;
const ROOM = `if (location.protocol.startsWith('http')) { window.streams = []; navigator.mediaDevices.getUserMedia = async () => { const c = new AudioContext({ sampleRate: 48000 }), out = c.createMediaStreamDestination(), o = new OscillatorNode(c, { frequency: 140 }); o.connect(new GainNode(c, { gain: 0.1 })).connect(out); await c.resume(); o.start(); window.streams.push(out.stream); return out.stream; }; }`;
const WORKERS = `window.hear = null; window.Worker = class { constructor(url) { this.small = /reader/.test(url); this.n = 0; if (!this.small) window.hear = (text, done = true) => { const at = String(done ? this.n++ : this.n); this.say({ k: 'line', text, done, at, from: 0, sec: 1 }); }; } say(d) { setTimeout(() => this.onmessage?.({ data: d }), 0); } terminate() {}
  postMessage(d) { if (d.k === 'have') this.say({ k: 'have', is: false }); if (d.k === 'load') { this.say({ k: 'loading', got: 30e6, all: 61e6 }); setTimeout(() => this.say({ k: 'ready', pieces: '▁a 0\\n<blk> 1' }), 50); } if (d.k === 'read') { const T = Math.ceil(d.frames / 4); this.say({ k: 'read', id: d.id, lp: new Float32Array(T * 2), size: 2 }); } } }`;
const VOICE = `window.SAID = []; window.BY = new Set(); { let on = null; const s = { getVoices: () => [{ name: 'far away', lang: 'en-US', localService: false, default: true }, { name: 'here', lang: 'en-US', localService: true, default: false }], speak(u) { on = u; window.BY.add(u.voice?.name); window.SAID.push(u.text); setTimeout(() => u.onstart?.(), 10); u.t = setTimeout(() => { on = null; u.onend?.(); }, 250 * u.text.split(' ').length); }, cancel() { const u = on; on = null; if (u) { clearTimeout(u.t); window.CUT = performance.now(); setTimeout(() => u.onerror?.({ error: 'interrupted' }), 0); } } }; Object.defineProperty(window, 'speechSynthesis', { value: s }); window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } }; }`;

const state = (s) => `document.documentElement.dataset.state === '${s}'`, whose = (s) => `document.documentElement.dataset.whose === '${s}'`;
const text = (p) => p.evaluate('document.body.innerText');

/** One talk: he rambles and stops, hands over, hears it out, asks, cuts in, ends it by his words. */
async function one(p, shot) {
  await p.tap('#start, #again');
  await p.waitFor(state('talking'), 'the page to listen', 30000);
  await p.evaluate(`window.ANSWERS = ['You want them moved. What holds you back?', 'Then leave them for a week and look again on Friday, before you dig anything up at all.', 'The roses, then.']; window.SENT.length = 0;`);
  await p.evaluate(`hear('I keep thinking about the beans.'); hear('How do you even move a bed of beans?')`);
  await p.evaluate('new Promise((ok) => setTimeout(ok, 4000))');
  must(await p.evaluate(whose('his')) && await p.evaluate('SENT.length === 0'), 'it took a pause for the end of his turn');
  await shot('1-his');
  await p.evaluate(`hear('Maybe the south side. Over to you.')`);
  await p.waitFor(whose('claude'), 'Claude to speak', 8000);
  await p.evaluate(`hear('You want them moved')`); // its own voice, back through the microphone
  await shot('2-claude');
  await p.waitFor(whose('his'), 'his turn again', 8000);
  must(await p.evaluate('SAID.length === 2 && !window.CUT'), 'its own voice stopped it');
  await p.evaluate(`hear('What do you think?')`);
  await p.waitFor(whose('claude'), 'an answer to his question', 8000);
  await p.evaluate(`hear('Wait, I meant the roses', false)`);
  await p.waitFor(whose('his'), 'it to stop when he cuts in', 2000);
  await p.evaluate(`hear('Wait, I meant the roses.')`);
  await p.evaluate(`document.activeElement.blur()`);
  for (const type of ['keyDown', 'keyUp']) await p.send('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32, ...(type === 'keyDown' && { text: ' ' }) });
  await p.waitFor(whose('claude'), 'an answer after his press', 8000);
  await p.waitFor(whose('his'), 'his turn after that', 8000);
  const sent = await p.evaluate('SENT.map((s) => s.body.messages.map((m) => m.content))');
  await p.evaluate(`hear('End the talk.')`);
  await p.waitFor(state('judge'), 'the one question', 8000);
  return sent;
}

export const talkScenario = {
  name: 'think out loud, to the one question', here: true,
  async run(p, base, device) {
    const browser = await launch(findChrome());
    try { await both(await Cdp.open(browser.ws), device === MAC_LAPTOP ? null : p, base); } finally { await browser.stop(); }
  },
};
export async function both(cdp, here, base, shot = async () => {}) {
  const phone = here ?? await cdp.page(PIXEL_6);
  await phone.go(`${base}how-said-talk.html`);
  await phone.waitFor(state('phone'), 'the page on a phone', 20000);
  const lap = await cdp.page(MAC_LAPTOP), { waitFor } = lap;
  lap.waitFor = async (...a) => waitFor(...a).catch(async (err) => { throw new Error(`${err.message}; the laptop shows ${JSON.stringify(await lap.evaluate('({ ...document.documentElement.dataset, sent: window.SENT?.length, said: window.SAID?.length, cut: window.CUT, now: performance.now(), text: document.body.innerText.slice(0, 300) })').catch((e) => e.message))} ${lap.errors.join('; ')}`); });
  await lap.send('Page.addScriptToEvaluateOnNewDocument', { source: [CLAUDE, ROOM, WORKERS, VOICE].join('\n') });
  await lap.go(`${base}how-said-talk.html`);
  await lap.waitFor(state('door'), 'who answers, with no key here', 20000);
  await shot(lap, '0-door');
  await lap.evaluate(`document.querySelector('input').value = '${KEY}'`);
  await lap.tap('#keep');
  await lap.waitFor(state('start'), 'the first screen, once there is a key', 20000);
  await shot(lap, '0-start');
  const sent = await one(lap, (n) => shot(lap, n));
  must(sent.length === 3 && sent[0][0] === 'I keep thinking about the beans. How do you even move a bed of beans? Maybe the south side. Over to you.', `sent: ${JSON.stringify(sent)}`);
  must(/^\(They started talking/.test(sent[2].at(-1)) && /Wait, I meant the roses\.$/.test(sent[2].at(-1)) && !/beans/.test(sent[2].at(-1)), `after he cut in: ${JSON.stringify(sent[2])}`);
  must(!/This one|silences|words alone/.test(await text(lap)), 'it shows which talk it was before he has judged');
  await shot(lap, '3-judge');
  await lap.tap('#yes');
  await lap.waitFor(state('told'), 'which it was');
  must(/This one had the marks/.test(await text(lap)) && /1 of 16 talks/.test(await text(lap)) && /about 2 cents/.test(await text(lap)), `after: ${await text(lap)}`);
  await shot(lap, '4-told');
  await lap.evaluate('window.COIN = 0; window.CUT = null; SAID.length = 0');
  const plain = await one(lap, async () => {});
  must(JSON.stringify(plain[0]) === JSON.stringify(sent[0]), 'without a mark to show, the two kinds of talk differ');
  await lap.tap('#no');
  await lap.waitFor(state('told'), 'which the second was');
  const kept = await lap.evaluate(`localStorage.getItem('domestique:talk-trial')`);
  must(/your words alone/.test(await text(lap)) && /2 of 16/.test(await text(lap)), `after the second: ${await text(lap)}`);
  must(JSON.parse(kept).length === 2 && !/beans|roses/.test(kept), `what is kept: ${kept}`);
  must(!await lap.evaluate('window.streams.some((s) => s.getTracks().some((t) => t.readyState === "live"))'), 'the microphone is still on after the talk');
  must(await lap.evaluate(`[...BY].join() === 'here'`), 'an answer was spoken by a voice that isn’t this computer’s own');
  must(!lap.errors.length, `errors: ${lap.errors.join('; ')}`);
}

// node tools/look/ask.mjs run tools/hear/talk.mjs --times 8: again and again on one machine, for a failure that comes by chance
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const home = await serve(process.cwd());
  let bad = 0;
  for (let i = 0, n = Number(process.argv[process.argv.indexOf('--times') + 1]) || 1; i < n; i += 1) {
    const browser = await launch(findChrome());
    try { await both(await Cdp.open(browser.ws), null, home.url); console.log('passed'); } catch (err) { bad += 1; console.log('FAILED', err.message); } finally { await browser.stop(); }
  }
  home.close();
  process.exit(bad ? 1 : 0);
}
