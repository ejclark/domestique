/** The warm-up on the page, by voice and by tap: after "Anything hurting?" and before the first lift. Voice, recogniser and clock are stand-ins, as in still-page.test.ts. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, storage } from './page-dom.ts';
import { K } from '../../src/saved-keys.ts';
import { CLAUDE_KEY } from '../../src/talk-claude.ts';
import { KEY } from '../../src/strength/store.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const said = [];
let current = null;
globalThis.speechSynthesis = madeUp({
  speaking: false, pending: false, getVoices: () => [], resume() {},
  speak(u: Spoken) { said.push(u.text); current = u; u.onstart?.(); setTimeout(() => { if (current === u) { current = null; u.onend?.(); } }, 400 + u.text.length * 60); },
  cancel() { const u = current; current = null; u?.onerror?.({ error: 'interrupted' }); },
});
globalThis.SpeechSynthesisUtterance = madeUp(class {
declare text: any; constructor(t) { this.text = t; } });
const recs = [];
globalThis.SpeechRecognition = class extends EventTarget { declare onend: () => void; declare onstart: () => void;
  declare aborted: boolean;
  constructor() { super(); recs.push(this); }
  start() { this.onstart?.(); }
  abort() { this.aborted = true; this.onend?.(); }
};
const asked = [];
globalThis.fetch = madeUp(async (url, o: { body: string, headers: Record<string, string> }) => {
  if (!String(url).includes('anthropic')) return { ok: false };
  asked.push({ url, headers: o.headers, body: JSON.parse(o.body) });
  return { ok: true, json: async () => ({ stop_reason: 'end_turn', usage: { input_tokens: 800, output_tokens: 40 }, content: [{ type: 'text', text: JSON.stringify({ say: 'Two left is the plan.', sets: [{ n: 3, reps: null, left: 2 }], weight: 'same', act: 'none', feedback: false }) }] }) };
});
storage.set(CLAUDE_KEY, 'sk-ant-made-up');
storage.delete(K.liftWarm); // this one is about it
storage.set(KEY, JSON.stringify({ usual: { at: 0, weights: {} } })); // asked before: they didn't know
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
await import('../../src/strength/main.ts');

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


const boxes = () => $('ask-box').all().filter((e) => e.tagName === 'BUTTON').map((e) => e.textContent);
const press = async (label) => { $('ask-box').all().find((e) => e.tagName === 'BUTTON' && e.textContent === label).click(); await advance(700); };
const screen = () => $('live').dataset.screen;

test('Q: I press Start and nothing hurts. What is first, and can I skip it as easily as take it?', async () => {
  $('start').click();
  await advance(7000);
  assert.match(text('ask-box'), /Anything hurting/);
  await say('no');
  await advance(7000);
  assert.equal(screen(), 'warm');
  assert.equal(text('exercise'), 'Two-minute warm-up first?');
  assert.deepEqual(boxes(), ['Go', 'Skip']);
  assert.match(said.join(' '), /Two-minute warm-up first\?/);
  assert.equal($('stage').hidden, false);
  assert.equal($('done').hidden, true);
});

test('Q: I say go. What do I do, how long, and does the first lift follow by itself?', async () => {
  await say('go');
  assert.equal(text('exercise'), 'Arm swings');
  assert.match(text('label'), /^(1:5\d|2:00) left, then slow squats$/);
  assert.match(text('set-say'), /arms wide/);
  assert.deepEqual(boxes(), ['Skip warm-up']);
  await advance(40_000);
  assert.equal(text('exercise'), 'Slow squats');
  assert.match(said.join(' '), /Slow squats, as deep as feels easy/);
  await advance(40_000);
  assert.equal(text('exercise'), 'Band pull-aparts');
  const before = said.length;
  await advance(43_000);
  assert.equal(screen(), 'ready');
  assert.ok(!said.some((l) => /heard you yet/.test(l)), 'two silent minutes are no broken microphone');
  await advance(6000);
  assert.ok(said.length > before, 'the first lift is said');
  assert.equal($('done').hidden, false);
  for (let k = 0; k < 20 && screen() !== 'set'; k += 1) { await say('ready'); await advance(3000); }
  assert.equal(screen(), 'set');
});

test('Q: I end that one and start again: one tap on Skip and I am at the first lift; and by voice, in the middle of it', async () => {
  $('finish').click(); await advance(700); $('finish').click(); await advance(3000);
  storage.delete(K.liftWarm);
  $('again').click(); await advance(1000);
  $('start').click(); await advance(7000);
  if (/Anything hurting/.test(text('ask-box'))) { await say('no'); await advance(1500); }
  assert.equal(screen(), 'warm');
  await advance(700);
  await press('Skip');
  assert.equal(screen(), 'ready');
  $('leave').click(); await advance(1000);
  storage.delete(K.liftWarm);
  $('start').click(); await advance(7000);
  assert.equal(screen(), 'warm', text('ask-box'));
  await press('Go');
  await advance(20_000);
  await say('skip');
  await advance(700);
  assert.equal(screen(), 'ready');
  $('leave').click(); await advance(1000);
  $('start').click(); await advance(7000);
  assert.equal(screen(), 'ready', 'sent away a moment ago: not asked again');
});
