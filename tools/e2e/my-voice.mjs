/**
 * The laptop's trial of knowing one voice (ADR 0119), as the lifter walks it: switched on in Plan and settings, the first Start asks for the sample, the workout
 * begins by itself, another voice says "pause" and nothing happens, theirs does it; then Forget my voice. Real sound path and server;
 * the microphone hums and the model is made up, so this says nothing about how often it is right (research/whose-voice does).
 */
import { writeFileSync } from 'node:fs';
import { createLocal } from '../local/serve.mjs';

const must = (ok, why) => { if (!ok) throw new Error(why); };
const shot = async (p, name) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/${name}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
const screen = (is) => `!document.getElementById('live').hidden && document.getElementById('live').dataset.screen === '${is}'`;
const KEY = `JSON.parse(localStorage.getItem('domestique:my-voice'))`;
/** Whoever window.voice says is talking. */
const ORT = `export const env = { wasm: {} };
export class Tensor { constructor(type, data, dims) { Object.assign(this, { type, data, dims }); } }
export const InferenceSession = { create: async () => ({ run: async () => ({ embs: { data: Float32Array.from({ length: 192 }, (_, i) => (i === (window.voice ?? 0) ? 1 : 0)) } }) }) };`;
const MIC = `(() => {
  if (!location.protocol.startsWith('http')) return;
  localStorage.getItem('domestique:strength:v2') ?? localStorage.setItem('domestique:strength:v2', JSON.stringify({ usual: { at: Date.now(), weights: {} } })); // asked before what they usually lift
  navigator.mediaDevices.getUserMedia = async () => {
    const c = new AudioContext(), hum = new OscillatorNode(c, { frequency: 180 }), out = c.createMediaStreamDestination();
    hum.connect(out); hum.start(); await c.resume();
    return out.stream;
  };
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start(track) {
      window.shared = track?.kind === 'audio';
      window.hear = (t) => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: t, confidence: 0.9 }], { isFinal: true })] });
      this.onstart?.();
    }
    stop() { this.onend?.(); }
    abort() { this.onend?.(); }
  };
})()`;

export const myVoiceScenario = {
  name: 'the laptop knows my voice',
  here: true, // the laptop's own server
  async run(p) {
    let local, port;
    const whose = { read: async (n) => (n === 'ort.wasm.min.mjs' ? Buffer.from(ORT) : null), type: () => 'text/javascript', here: async () => true, bring: async () => {} };
    for (let left = 5; ; left -= 1) {
      port = 20000 + Math.floor(Math.random() * 10000);
      local = createLocal({ port, whose, practice: true, ask: async () => ({ error: 'busy' }) });
      try { await local.listen(); break; } catch (e) { if (e.code !== 'EADDRINUSE' || !left) throw e; }
    }
    try {
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: MIC });
      await p.go(`http://localhost:${port}/strength.html?day=easy`);
      await p.waitFor(`document.documentElement.dataset.ready === 'strength' && document.getElementById('my-voice')`, 'the lifting page, with the trial in its settings');
      must(await p.evaluate(`!document.getElementById('my-voice').checked && !globalThis.domestiqueWhose()`), 'the trial is on before anyone switched it on');
      await p.tap('#my-voice');
      await p.waitFor(`localStorage.getItem('domestique:know-my-voice') === 'yes'`, 'the trial, switched on');
      await p.evaluate(`document.getElementById('settings-panel').hidden = false; document.getElementById('my-voice-row').scrollIntoView({ block: 'center' })`);
      await shot(p, '1-switch');
      await p.evaluate(`document.getElementById('settings-panel').hidden = true`);
      await p.tap('#start');
      await p.waitFor(`!document.getElementById('my-voice-sheet').hidden`, 'the lines to read, before the workout');
      const cut = await p.evaluate(`[...document.querySelectorAll('#my-voice-sheet :is(h1, p, button)')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < 0 || r.right > innerWidth || r.bottom > innerHeight); }).map((e) => e.textContent)`);
      must(!cut.length, `off the screen: ${cut.join(' | ')}`);
      await shot(p, '2-read-this');
      await p.tap('#my-voice-sheet .st-primary');
      await p.waitFor(`document.querySelector('#my-voice-sheet progress').value > 0.3`, 'the bar, filling');
      await shot(p, '3-reading');
      await p.waitFor(`document.getElementById('my-voice-sheet').hidden`, 'the sample, taken', 25000);
      must(await p.evaluate(`${KEY}.voice.length === 192 && Object.keys(${KEY}).join() === 'voice,at'`), 'more than numbers and a day was kept');
      try {
        await p.waitFor(`!document.getElementById('live').hidden`, 'the workout, by itself');
        await p.waitFor(`(() => { // whatever stands before the first set: nothing hurts, and ready
          if (${screen('set')}) return true;
          if (Date.now() - (window.asked ?? 0) < 2500) return false;
          window.asked = Date.now();
          const no = document.querySelector('#ask-box:not([hidden]) button');
          if (no?.getClientRects().length) no.click(); else window.hear?.('ready');
        })()`, 'the first set', 60000);
      } catch (e) {
        await shot(p, 'stuck');
        throw new Error(`${e.message}; on the screen: ${(await p.evaluate(`document.querySelector('main').innerText`)).replace(/\s+/g, ' ').slice(0, 300)}`);
      }
      await p.waitFor(`window.shared === true`, 'one microphone for the words and the sound');
      const paused = `!document.getElementById('still').hidden`; // not "done": so early in a set the coach believes it from nobody
      const told = () => p.evaluate(`JSON.stringify({ ...globalThis.domestiqueWhose()?.told, screen: document.getElementById('live').dataset.screen, still: ${paused} })`);
      await p.evaluate('new Promise((ok) => setTimeout(ok, 6000))'); // the coach's own words at the start of a set are over
      await p.evaluate(`window.voice = 1; window.hear('pause')`);
      await p.waitFor(`globalThis.domestiqueWhose().told.other === 1`, 'the other voice, told apart').catch(async (e) => { await shot(p, 'stuck'); throw new Error(`${e.message}; ${await told()}`); });
      await p.evaluate('new Promise((ok) => setTimeout(ok, 5000))'); // the same word within 2.5 s is the phone's own repeat (talk-listen.js)
      must(!(await p.evaluate(paused)), 'another voice paused the workout');
      await p.evaluate(`window.voice = 0; window.hear('pause')`);
      await p.waitFor(paused, 'their own "pause"').catch(async (e) => {
        await shot(p, 'stuck');
        throw new Error(`${e.message}; ${await told()}`);
      });
      await shot(p, '4-paused');
      await p.evaluate(`document.getElementById('my-voice-forget').click()`);
      must(await p.evaluate(`localStorage.getItem('domestique:my-voice') === null && !globalThis.domestiqueWhose()`), 'the numbers are still there after Forget my voice');
      must(!p.errors.length, `errors: ${p.errors.join(' | ')}`);
    } finally { local.server.closeAllConnections(); local.server.close(); }
  },
};
