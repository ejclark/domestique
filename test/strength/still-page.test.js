/** The Paused screen on the page: what its buttons promise is what gets written down. Voice, recogniser and clock are stand-ins, as in buddy-page.test.js. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from './page-dom.js';
import { OPEN_KEY } from '../../src/strength/open-lift.js';
import { CLAUDE_KEY } from '../../src/talk-claude.js';
import { KEY } from '../../src/strength/store.js';

const said = [];
let current = null;
globalThis.speechSynthesis = {
  speaking: false, pending: false, getVoices: () => [], resume() {},
  speak(u) { said.push(u.text); current = u; u.onstart?.(); setTimeout(() => { if (current === u) { current = null; u.onend?.(); } }, 400 + u.text.length * 60); },
  cancel() { const u = current; current = null; u?.onerror?.({ error: 'interrupted' }); },
};
globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
const recs = [];
globalThis.SpeechRecognition = class extends EventTarget {
  constructor() { super(); recs.push(this); }
  start() { this.onstart?.(); }
  abort() { this.aborted = true; this.onend?.(); }
};
const asked = [];
globalThis.fetch = async (url, o) => {
  if (!String(url).includes('anthropic')) return { ok: false };
  asked.push({ url, headers: o.headers, body: JSON.parse(o.body) });
  return { ok: true, json: async () => ({ stop_reason: 'end_turn', usage: { input_tokens: 800, output_tokens: 40 }, content: [{ type: 'text', text: JSON.stringify({ say: 'Two left is the plan.', sets: [{ n: 3, reps: null, left: 2 }], weight: 'same', act: 'none', feedback: false }) }] }) };
};
storage.set(CLAUDE_KEY, 'sk-ant-made-up');
storage.set(KEY, JSON.stringify({ usual: { at: 0, weights: {} } })); // asked before: they didn't know
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
await import('../../src/strength/main.js');

const $ = (id) => byId[id];
const text = (id) => $(id).textContent;
const micro = () => new Promise((ok) => setImmediate(ok));
const advance = async (ms) => { for (let t = 0; t < ms; t += 250) { mock.timers.tick(250); await micro(); } };
const emit = (words, isFinal) => {
  const r = recs.at(-1);
  const e = Object.assign(new Event('result'), { resultIndex: 0, results: [Object.assign([{ transcript: words, confidence: 0.9 }], { isFinal })] });
  r.onresult?.(e);
  r.dispatchEvent(e);
};
const say = async (words) => { emit(words, false); await advance(500); emit(words, true); await advance(1000); };

test('Q: I paused in the middle of a set, then pressed "I did this set, all 10 reps". Is that what is kept?', async () => {
  for (const id of ['still-go', 'sure-stay']) $(id).focus ??= () => {};
  $('start').click();
  await advance(3000);
  await say('no'); // nothing hurts
  const until = async (ok, act) => { for (let k = 0; k < 60 && !ok(); k += 1) { await advance(4000); await act?.(); } assert.ok(ok()); };
  const inSet = () => $('live').dataset.screen === 'set';
  await until(inSet, () => say('ready'));
  while (!/^Set 1/.test(text('label'))) { // past the warm-ups
    await advance(45_000);
    await say('done');
    await until(inSet, () => say('ready'));
  }
  await advance(30_000); // some of the way through the count
  await say('pause');
  assert.equal($('still').hidden, false);
  const all = Number(/All (\d+) reps/.exec($('still-done').textContent)[1]);
  $('still-done').click();
  const from = said.length;
  await advance(45_000); // and not a word from them
  assert.ok(!said.slice(from).some((x) => /Did you get them all/.test(x)), 'the button has said how many');
  const kept = JSON.parse(storage.get(OPEN_KEY)).session.log.filter((r) => r.kind === 'work');
  assert.deepEqual(kept.map((r) => r.reps), [all]);
});

test('Q: A word for pain in the middle of a set. Does the page stop, ask, and do what I tap?', async () => {
  const inSet = () => $('live').dataset.screen === 'set';
  const until = async (ok, act) => { for (let k = 0; k < 60 && !ok(); k += 1) { await advance(4000); await act?.(); } assert.ok(ok()); };
  await until(inSet, () => say('ready'));
  await advance(14_000);
  await say('my tummy hurts');
  assert.deepEqual([$('still').hidden, text('still-title')], [false, 'Did something hurt?']);
  $('still-go').click();
  await advance(1000);
  assert.deepEqual([$('still').hidden, inSet()], [true, true], 'the set goes on');
  await advance(9000);
  await say('my tummy really hurts');
  assert.equal($('still').hidden, false);
  $('still-done').click();
  await advance(1000);
  assert.equal(inSet(), false, 'the set is over');
});
