/** "Save pain notes with your workouts?" on the page itself, by tap: once, on the way out, then the switch in Plan settings and the way back. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from './page-dom.js';
import { K } from '../../src/saved.js';
import { KEY } from '../../src/strength/store.js';

const kept = new Map();
const later = (result) => { const r = { result }; queueMicrotask(() => r.onsuccess?.()); return r; };
const store = { put: (v) => { kept.set(v.id, structuredClone(v)); return {}; }, get: (id) => ({ result: kept.get(id) }), getAll: () => ({ result: [...kept.values()] }), getAllKeys: () => ({ result: [...kept.keys()] }) };
globalThis.indexedDB = { open: () => later({ transaction: () => { const tx = { objectStore: () => store }; queueMicrotask(() => queueMicrotask(() => tx.oncomplete())); return tx; }, close() {} }) };
globalThis.domestiqueHome = { home: 'http://home.test', google: 'x', notes: true };
globalThis.speechSynthesis = { speaking: false, pending: false, getVoices: () => [], resume() {}, speak(u) { u.onstart?.(); setTimeout(() => u.onend?.(), 500); }, cancel() {} };
globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
const recs = [];
globalThis.SpeechRecognition = class extends EventTarget { constructor() { super(); recs.push(this); } start() { this.onstart?.(); } abort() { this.onend?.(); } };
globalThis.fetch = async () => ({ ok: false });
storage.set(K.homeSignIn, JSON.stringify({ token: 'a'.repeat(64), person: 1, who: 'x', email: 'rider@example.com' }));
storage.set(KEY, JSON.stringify({ usual: { at: 0, weights: {} } }));
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_700_000_000_000 });
await import('../../src/strength/main.js');
const $ = (id) => byId[id];
const micro = () => new Promise((ok) => setImmediate(ok));
const advance = async (ms) => { for (let t = 0; t < ms; t += 250) { mock.timers.tick(250); await micro(); } };
const say = async (words) => { for (const isFinal of [false, true]) { const e = Object.assign(new Event('result'), { resultIndex: 0, results: [Object.assign([{ transcript: words, confidence: 0.9 }], { isFinal })] }); recs.at(-1).onresult?.(e); recs.at(-1).dispatchEvent(e); await advance(750); } };
const saved = () => JSON.parse(storage.get(KEY)).pain;
async function lift(words) {
  startWell(mock);
  await advance(3000);
  await say('ready'); await advance(3000);
  if (words) await say(words);
  await advance(2000);
  await say('done'); await advance(3000);
  $('finish').click(); $('finish').click();
  await advance(1500);
}

test('a workout with no word about it: Done is Done', async () => {
  await lift('');
  $('again').click();
  assert.deepEqual([$('pain-ask').hidden, $('pick').hidden, saved()], [true, false, undefined]);
});

test('something hurt: not a question in the workout; Done brings it once, with what each answer means; "Keep them here" is kept', async () => {
  await lift('my elbow hurts');
  assert.equal($('pain-ask').hidden, true, 'not over the finish screen');
  $('again').click();
  assert.deepEqual([$('pain-ask').hidden, $('summary').hidden, $('pick').hidden], [false, true, true]);
  assert.equal($('pain-title').textContent, 'Save pain notes with your workouts?');
  assert.match($('pain-why').textContent, /private account, and your coach can use them.*stay on this device/);
  $('pain-no').click();
  assert.deepEqual([$('pain-ask').hidden, $('pick').hidden, saved() < 0], [true, false, true]);
  await lift('my elbow hurts');
  $('again').click();
  assert.equal($('pain-ask').hidden, true, 'asked once');
});

test('the switch in Plan settings says what is so; off again, it offers to take the stored ones out', async () => {
  $('settings-row').click();
  await advance(250);
  assert.equal($('pain').checked, false);
  assert.match($('pain-line').textContent, /stays on this device\. It can miss some/);
  $('pain').checked = true; $('pain').change();
  assert.ok(saved() > 0);
  assert.match($('pain-line').textContent, /stored in your private account\. Your coach can use it next time/);
  const id = [...kept.keys()].at(-1);
  kept.set(id, { ...kept.get(id), said: { v: 1, whole: 1, words: 1, sorted: 1, pain: 9, build: 'x', marks: [], lines: [[0, 'me', 'my elbow hurts', 'row', 1, 'pain', 2]] } });
  await advance(250);
  $('pain').checked = false; $('pain').change();
  await advance(500);
  assert.equal($('pain-wipe').hidden, false);
  assert.match($('pain-said').textContent, /already stored stay in your account until you remove them/);
  $('pain-wipe').click();
  await advance(500);
  assert.ok(kept.get(id).said.pain < 0);
  assert.deepEqual([$('pain-wipe').hidden, /Removed from your account/.test($('pain-said').textContent)], [true, true]);
});
