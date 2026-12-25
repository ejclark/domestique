/** Your progress on the page itself: found from the start screen and after a workout, read from the saved rows, tape typed in, Close and Back. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from './page-dom.js';
import { KEY } from '../../src/strength/store.js';
import { K } from '../../src/saved.js';
import { readBody } from '../../src/strength/body-log.js';
import { dayStart } from '../../src/strength/finish-line.js';
import { madeUpLifter } from './made-up-lifter.js';

const NOW = dayStart('2027-01-17') + 19 * 3600000;
/** Just enough of IndexedDB for records('lift'): one store, answers a moment later. */
const kept = new Map();
const later = (result) => { const r = { result }; queueMicrotask(() => r.onsuccess?.()); return r; };
const store = { put: (v) => { kept.set(v.id, structuredClone(v)); return {}; }, get: (id) => ({ result: kept.get(id) }), getAll: () => ({ result: [...kept.values()] }) };
globalThis.indexedDB = { open: () => later({ transaction: () => { const tx = { objectStore: () => store }; queueMicrotask(() => queueMicrotask(() => tx.oncomplete())); return tx; }, close() {} }) };

globalThis.fetch = async () => ({ ok: false });
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: NOW });
const { rows, body } = madeUpLifter(NOW, { miss: [5], tape: false });
storage.set(KEY, JSON.stringify({ startAt: 1, days: 4, buddy: false, gearSeen: true, usual: { at: 0, weights: {} }, sessions: rows.map(({ log, items, ...s }) => s).reverse() }));
for (const r of rows) kept.set(r.id, r);
storage.set(K.liftBody, JSON.stringify(body));
await import('../../src/strength/main.js');
const $ = (id) => byId[id];
const text = (id) => $(id).textContent;
const settle = async () => { for (let i = 0; i < 200; i++) await Promise.resolve(); };
const type = (day, arm, chest) => { $('tape-day').value = day; $('tape-arm').value = arm; $('tape-chest').value = chest; $('tape-save').click(); };

test('the start screen has the row with the count, and it opens the screen alone', async () => {
  assert.equal(text('progress-sub'), '11 of 36 workouts · lifts, tape, how hard');
  $('progress-row').click();
  await settle();
  assert.equal($('progress-sheet').hidden, false);
  assert.equal($('pick').hidden, true);
  assert.match(text('progress-body'), /Workouts11 of 36 · goal 301 missed\. You can miss 5 more and still reach 30\./);
  assert.match(text('progress-body'), /Dumbbell bench press[^]*20 lb × 10 → 22\.5 lb × 9/, 'from the saved rows');
  assert.equal($('tape-day').value, '2027-01-17', 'today is filled in');
});

test('a reading typed in is kept for its day, a slip is caught in words, and what was typed stays to be put right', async () => {
  type('2026-12-24', '110', '');
  assert.match(text('tape-said'), /Check the arm: 7 to 30 inches/);
  assert.equal($('tape-arm').value, '110');
  assert.deepEqual(readBody(globalThis.localStorage).tape, []);
  type('2026-12-24', '11', '33');
  await settle();
  assert.match(text('tape-said'), /Saved for Dec 24, on this phone only/);
  assert.equal($('tape-arm').value, '');
  type('2027-01-17', '11.5', '');
  await settle();
  assert.deepEqual(readBody(globalThis.localStorage).tape, [{ day: '2026-12-24', arm: 11, chest: 33 }, { day: '2027-01-17', arm: 11.5 }]);
  assert.match(text('progress-tape'), /Right arm\+0\.5 in11 in, Dec 24 → 11\.5 in, Jan 17ChestStart33 in, Dec 24/);
  assert.equal(readBody(globalThis.localStorage).energy.length, body.energy.length, 'the ratings beside them stay');
});

test('Save says when it would write over a reading', () => {
  $('tape-day').value = '2026-12-24'; $('tape-day').change();
  assert.equal(text('tape-save'), 'Replace Dec 24’s reading');
  $('tape-day').value = '2027-01-02'; $('tape-day').change();
  assert.equal(text('tape-save'), 'Save reading');
});

test('Close goes back to the start screen; the button after a workout opens it too; it never opens over a workout', async () => {
  $('progress-close').click();
  assert.deepEqual([$('progress-sheet').hidden, $('pick').hidden], [true, false]);
  startWell(mock);
  $('progress-row').click();
  await settle();
  assert.equal($('progress-sheet').hidden, true, 'a workout is on');
  for (let i = 0; i < 4; i++) { $('done').click(); for (let t = 0; t < 120; t++) mock.timers.tick(1000); }
  $('finish').click(); $('finish').click();
  $('sum-progress').click();
  await settle();
  assert.deepEqual([$('progress-sheet').hidden, $('summary').hidden, $('pick').hidden], [false, true, true]);
});
