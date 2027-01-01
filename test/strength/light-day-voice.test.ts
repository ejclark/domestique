/** A light day by voice on the page itself, and what is told on its finish page afterwards: the saved weight follows (ADR 0157). Made-up numbers and lines. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, readyWhenTaught, storage } from './page-dom.ts';
import { KEY } from '../../src/strength/store.ts';

const said: string[] = [], recs = [];
let current = null;
Object.assign(globalThis, {
  speechSynthesis: {
    speaking: false, pending: false, getVoices: () => [], resume() {},
    speak(u) { said.push(u.text); current = u; u.onstart?.(); setTimeout(() => { if (current === u) { current = null; u.onend?.(); } }, 400 + u.text.length * 60); },
    cancel() { const u = current; current = null; u?.onerror?.({ error: 'interrupted' }); },
  },
  SpeechSynthesisUtterance: class { text: string; constructor(t: string) { this.text = t; } },
  SpeechRecognition: class extends EventTarget {
    room: ReturnType<typeof setInterval>; onstart?: () => void; onend?: () => void; onsoundstart?: () => void;
    constructor() { super(); recs.push(this); }
    start() { this.onstart?.(); this.room = setInterval(() => this.onsoundstart?.(), 5000); }
    abort() { clearInterval(this.room); this.onend?.(); }
  },
  fetch: async () => { throw new Error('offline'); },
});
const MON = new Date(2030, 0, 7, 7).getTime(), $ = (id: string) => byId[id];
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: MON });
storage.set(KEY, JSON.stringify({ startAt: MON - 20 * 86400000, planAt: MON, days: 4, buddy: true, gearSeen: true, usual: { at: 0, weights: {} }, superset: false, lifts: { 'db-bench': { weight: 35, reps: 10, guess: false, last: 'hold' } } }));
await import('../../src/strength/main.ts');
const bench = () => { const { weight, last } = JSON.parse(storage.get(KEY)).lifts['db-bench']; return [weight, last]; };
const advance = async (ms: number) => { for (let t = 0; t < ms; t += 250) { mock.timers.tick(250); await new Promise((ok) => setImmediate(ok)); } };
const say = async (words: string) => {
  for (const isFinal of [false, true]) {
    const r = recs.at(-1), e = Object.assign(new Event('result'), { resultIndex: 0, results: [Object.assign([{ transcript: words, confidence: 0.9 }], { isFinal })] });
    r.onresult?.(e); r.dispatchEvent(e); await advance(1000);
  }
};

test('Q: "Make it 30", three sets, done. "My shoulder was acting up, though." The usual weight was coming back, and the finish page takes that back', async () => {
  $('start').click(); await advance(1000);
  readyWhenTaught(mock); await advance(12000);
  if (!$('ask-box').hidden) { await say('nothing hurts'); await advance(12000); }
  await say('not sure'); await advance(15000);
  for (let n = 0; n < 12 && !/bench/i.test($('exercise').textContent); n += 1) { $('skip').click(); await advance(1000); }
  await say('make it 30'); await advance(9000);
  assert.ok(said.some((l) => /30 pounds.*35 again next time/.test(l)), said.slice(-4).join('\n'));
  for (let n = 0; n < 200 && $('summary').hidden; n += 1) {
    if (!$('ask').hidden) { $('rir-row').children[2]?.click(); await advance(750); }
    if ($('done').hidden) { $('skip').click(); await advance(1000); } else { await advance(40000); if (!$('done').hidden) $('done').click(); await advance(1000); }
    if (!$('ask-box').hidden) { $('ask-box').all().find((e) => e.tagName === 'BUTTON')?.click(); await advance(750); }
  }
  assert.equal($('summary').hidden, false, `the workout is over: ${$('label').textContent} ${$('exercise').textContent} ${$('ask-box').textContent}`);
  assert.deepEqual(bench(), [35, 'light']);
  await advance(15000);
  await say('my shoulder was acting up on the bench'); await advance(3000);
  assert.deepEqual(bench(), [30, 'hold']);
  assert.doesNotMatch($('summary').textContent, /Back to 35/);
});
