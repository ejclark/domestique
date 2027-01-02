/** The microphone is blocked for the page, and the coach asks before the first workout ever: every answer is a tap. Made-up numbers. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from '../strength/page-dom.ts';
import { KEY } from '../../src/strength/store.ts';
import { madeUp } from '../../tools/types/made-up.mts';

let current = null;
globalThis.speechSynthesis = madeUp({
  speaking: false, pending: false, getVoices: () => [], resume() {},
  speak(u: Spoken) { current = u; u.onstart?.(); setTimeout(() => { if (current === u) { current = null; u.onend?.(); } }, 400 + u.text.length * 60); },
  cancel() { const u = current; current = null; u?.onerror?.({ error: 'interrupted' }); },
});
globalThis.SpeechSynthesisUtterance = madeUp(class {
declare text: any; constructor(t) { this.text = t; } });
globalThis.SpeechRecognition = class extends EventTarget { declare onend: () => void; declare onerror: (e?: object) => void;
  start() { setTimeout(() => { this.onerror?.({ error: 'not-allowed' }); this.onend?.(); }, 50); }
  abort() { this.onend?.(); }
};
globalThis.fetch = madeUp(async () => ({ ok: false }));
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
await import('../../src/strength/main.ts');

const box = byId['ask-box'];
const advance = async (ms) => { for (let t = 0; t < ms; t += 250) { mock.timers.tick(250); await new Promise((ok) => setImmediate(ok)); } };
const kept = () => JSON.parse(storage.get(KEY));

test('Q: "What do you usually lift?" I blocked the microphone. Can I still answer?', async () => {
  startWell(mock);
  await advance(8000);
  assert.equal(box.hidden, false);
  assert.match(box.textContent, /What do you usually lift for 10 reps, in each hand\?/);
  assert.match(box.textContent, /Tap your answer/);
  assert.doesNotMatch(box.textContent, /[Ss]ay “/, 'nothing asks for a word nobody hears');
  const picks = box.all().filter((e) => e.tagName === 'SELECT');
  assert.ok(picks.length >= 3, 'a weight to pick for each lift');
  const bench = picks.find((e) => /bench press/i.test(e.attrs['aria-label']));
  bench.value = bench.children.map((o) => o.value).find((w) => Number(w) >= 25);
  bench.change();
  await advance(1000);
  assert.match(box.textContent, /Pick another, or start/);
  box.all().find((e) => e.tagName === 'BUTTON' && /That’s all, start/.test(e.textContent)).click();
  await advance(3000);
  assert.equal(box.hidden, true, 'asked once');
  assert.equal(kept().usual.weights['db-bench'], Number(bench.value));
  assert.equal(byId.done.textContent, "I'm ready", 'and the first set waits for a tap');
});
