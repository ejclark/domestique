/** Past workouts on the page itself: found from the start screen, the newest open, an idea on its way out with both halves in view, two taps to delete. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { byId, storage } from './page-dom.js';
import { KEY } from '../../src/strength/store.js';
import { K } from '../../src/saved.js';

const kept = new Map();
const later = (result) => { const r = { result }; queueMicrotask(() => r.onsuccess?.()); return r; };
const store = { put: (v) => { kept.set(v.id, structuredClone(v)); return {}; }, get: (id) => ({ result: kept.get(id) }), getAll: () => ({ result: [...kept.values()] }), getAllKeys: () => ({ result: [...kept.keys()] }) };
globalThis.indexedDB = { open: () => later({ transaction: () => { const tx = { objectStore: () => store }; queueMicrotask(() => queueMicrotask(() => tx.oncomplete())); return tx; }, close() {} }) };
globalThis.fetch = async () => ({ ok: false });
const opened = [];
globalThis.open = (...a) => opened.push(a);
const AT = Date.parse('2026-12-26T18:00:00Z');
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: AT + 3600_000 });
const row = (at, name) => ({ id: at, at, name, dayId: 'f3a', minutes: 10, setsDone: 1, setsPlanned: 1, items: [], weights: {}, log: [{ kind: 'work', ex: 'row', set: 1, of: 1, weight: 25, reps: 10 }] });
for (const r of [row(AT - 864e5, 'Older'), row(AT, 'Newest')]) kept.set(r.id, r);
storage.set(KEY, JSON.stringify({ startAt: 1, days: 3, buddy: false, sessions: [...kept.values()].map(({ log, items, ...s }) => s).reverse() }));
storage.set(K.buddyLog, JSON.stringify([{ at: AT - 5000, name: 'Newest', build: 'abc1234', dropped: 0, sets: [], over: true, feedback: [{ id: 1, ms: 20_000, where: 'x', text: 'feedback the button is small', lift: 'row', set: 1 }],
  lines: [[4000, 'heard', { text: 'ready', act: 'ready' }], [20_000, 'heard', { text: 'feedback the button is small', act: 'feedback' }, 'row', 1], [22_000, 'spoke', { kind: 'reply', text: 'Got it.' }, 'row', 1], [30_000, 'heard', { text: 'my knee hurts', act: 'pain' }, 'row', 1]] }]));
await import('../../src/strength/main.js');
const $ = (id) => byId[id];
const settle = async () => { for (let i = 0; i < 300; i++) await Promise.resolve(); };
const buttons = () => $('past-list').all().filter((e) => e.tagName === 'BUTTON');
const named = (re) => buttons().find((b) => re.test(b.textContent));

test('the start screen has the way in, and it opens the newest with its notes and what was said', async () => {
  await settle();
  assert.equal($('past-row').hidden, false);
  $('past-row').click();
  await settle();
  assert.deepEqual([$('past-panel').hidden, $('pick').hidden], [false, true]);
  const text = $('past-list').textContent;
  assert.ok(text.indexOf('Newest') < text.indexOf('Older'));
  assert.match(text, /25 lb dumbbell, 10 reps/);
  assert.match(text, /Every word, on this device only/);
  assert.match(text, /my knee hurts/);
});

test('an idea shows both halves before anything goes; what touches the body starts unticked; signed out only the clean line goes', async () => {
  named(/Make it an issue/).click();
  await settle();
  const send = $('past-list').all().find((e) => e.className === 'st-papers-send');
  assert.match(send.textContent, /Everybody can read this[^]*This stays on the device[^]*Got it\./);
  const box = send.all().find((e) => e.tagName === 'TEXTAREA');
  const go = send.all().find((e) => /Open it in GitHub/.test(e.textContent) && e.tagName === 'BUTTON');
  go.click();
  await settle();
  assert.match(send.textContent, /Say in a line what should change/);
  box.value = 'Make the button larger, my knee hurts'; go.click(); await settle();
  assert.match(send.textContent, /everybody can read it/);
  assert.equal(opened.length, 0, 'one question first');
  box.value = 'Make the button larger'; go.click(); await settle();
  assert.equal(opened.length, 1);
  assert.match(decodeURIComponent(opened[0][0]), /Make\+the\+button\+larger/);
  assert.doesNotMatch(opened[0][0], /small|knee/);
});

test('two taps delete what was said; the notes stay, and the report for the chat lets go of it', async () => {
  const drop = named(/Delete what was said/);
  drop.click();
  assert.match(drop.textContent, /Tap again/);
  assert.ok(kept.get(AT).said.lines, 'one tap deletes nothing');
  drop.click();
  await settle();
  assert.deepEqual(Object.keys(kept.get(AT).said), ['off']);
  assert.match($('past-list').textContent, /You deleted what was said/);
  assert.match($('past-list').textContent, /25 lb dumbbell, 10 reps/);
  assert.equal(storage.get(K.buddyLog), undefined);
  $('past-close').click();
  assert.deepEqual([$('past-panel').hidden, $('pick').hidden], [true, false]);
});

test('no other sheet has a word to say about its parts: one that hid a name we took left the whole page empty', () => {
  const names = (file) => new Set(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '').match(/\.st-[a-z-]+/g));
  const ours = [...names('past.css')].filter((n) => n.startsWith('.st-paper'));
  assert.ok(ours.length > 4);
  const html = readFileSync(new URL('../../strength.html', import.meta.url), 'utf8');
  const others = [...html.matchAll(/href="([\w-]+\.css)/g)].map((m) => m[1]).filter((f) => f !== 'past.css');
  assert.ok(others.length > 5);
  for (const f of others) assert.deepEqual(ours.filter((n) => names(f).has(n)), [], f);
});
