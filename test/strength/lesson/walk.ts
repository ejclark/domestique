/**
 * One day's workout in the page itself, by a made-up lifter who has done none of its lifts, for the lesson tests: by voice, or
 * with the buttons alone. The clock is Node's; the figure draws eight frames a second. Import page-dom.ts's page once a file.
 */
import { mock } from 'node:test';
import { byId, storage, nothingHurts } from '../page-dom.ts';
import { KEY } from '../../../src/strength/store.ts';
import { madeUp } from '../../../tools/types/made-up.mts';

declare const setTimeout: Window['setTimeout']; // the page's own answers a number
const DAY = 86400000;
export const FRI = new Date(2030, 0, 11, 8).getTime();
const day = (dayId, ago) => ({ dayId, name: dayId, at: FRI - ago * DAY, coached: true, setsDone: 15, minutes: 40, lifts: [] });
export const did = (lifts, ago) => ({ dayId: 'l4b', name: 'Hips and core', at: FRI - ago * DAY, coached: true, setsDone: 15, minutes: 40, lifts: lifts.map((ex) => ({ ex, name: ex, done: 3, sets: '3 × 10', nextText: '' })) });
export const $ = (id) => byId[id];
export const said = []; // { at, text }: every line out loud, seconds since the page opened
export const shown = []; // { at, text, tone }: every line that was up beside the figure
export const heard = { recs: [] };
let current = null;
const at = () => Math.round((Date.now() - FRI) / 100) / 10;

export async function open({ voice, sessions = [], more = {} }: {voice: boolean, sessions?: Loose[], more?: Loose}) {
  globalThis.requestAnimationFrame = (fn) => setTimeout(() => fn(Date.now()), 120);
  globalThis.cancelAnimationFrame = (h) => clearTimeout(h);
  globalThis.speechSynthesis = madeUp({
    speaking: false, pending: false, getVoices: () => [], resume() {},
    speak(u: Spoken) { said.push({ at: at(), text: u.text }); current = u; u.onstart?.(); setTimeout(() => { if (current === u) { current = null; u.onend?.(); } }, 400 + u.text.length * 60); },
    cancel() { const u = current; current = null; u?.onerror?.({ error: 'interrupted' }); },
  });
  globalThis.SpeechSynthesisUtterance = madeUp(class {
  declare text: any; constructor(t) { this.text = t; } });
  globalThis.fetch = madeUp(async () => ({ ok: false }));
  if (voice) globalThis.SpeechRecognition = class extends EventTarget { declare onend: () => void; declare onstart: () => void;
    constructor() { super(); heard.recs.push(this); }
    start() { this.onstart?.(); }
    abort() { this.onend?.(); }
  };
  storage.set(KEY, JSON.stringify({ days: 4, planAt: FRI - 4 * DAY, startAt: FRI - 30 * DAY, buddy: voice, watch: false, gearSeen: true, usual: { at: 1, weights: {} }, superset: true, ease: false, lifts: {}, sessions: [...sessions, day('u4b', 1), day('l4a', 3), day('u4a', 4)], ...more }));
  mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: FRI });
  await import('../../../src/strength/main.ts');
}
const micro = () => new Promise((ok) => setImmediate(ok));
export async function wait(sec) {
  for (let t = 0; t < sec * 1000; t += 60) {
    mock.timers.tick(60);
    if (t % 240 === 0) await micro();
    const [text, tone] = [$('steps').hidden ? '' : $('steps').textContent, $('steps').dataset.tone];
    if (text !== (shown.at(-1)?.text ?? '')) shown.push({ at: at(), text, tone, on: $('steps').children[0]?.dataset.on });
  }
}
/** A line out loud, heard whole. */
export async function say(words) {
  const send = (isFinal) => {
    const r = heard.recs.at(-1);
    const e = Object.assign(new Event('result'), { resultIndex: 0, results: [Object.assign([{ transcript: words, confidence: 0.95 }], { isFinal })] });
    r.onresult?.(e);
    r.dispatchEvent(e);
  };
  send(false);
  await wait(0.6);
  send(true);
  await wait(1);
}
export const start = async () => { $('start').click(); nothingHurts(mock); await wait(0.5); };
export const button = (host, label) => $(host).all().find((e) => e.tagName === 'BUTTON' && e.textContent === label);
export const screen = () => $('live').dataset.screen;
export const now = at;
