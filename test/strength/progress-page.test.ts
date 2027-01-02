/** Your progress on the page itself: found from the start screen and after a workout, read from the saved rows, tape typed in, Close and Back. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from './page-dom.ts';
import { KEY } from '../../src/strength/store.ts';
import { K } from '../../src/saved-keys.ts';
import { readBody } from '../../src/strength/body-log.ts';
import { dayStart } from '../../src/strength/finish-line.ts';
import { madeUpLifter } from './made-up-lifter.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const NOW = dayStart('2027-01-17') + 19 * 3600000;
/** Just enough of IndexedDB for records('lift'): one store, answers a moment later. */
const kept = new Map();
const later = <T,>(result: T) => { const r: { result: T, onsuccess?: () => void } = { result }; queueMicrotask(() => r.onsuccess?.()); return r; };
const store = { put: (v) => { kept.set(v.id, structuredClone(v)); return {}; }, get: (id) => ({ result: kept.get(id) }), getAll: () => ({ result: [...kept.values()] }) };
globalThis.indexedDB = madeUp({ open: () => later({ transaction: () => { const tx: { objectStore: () => typeof store, oncomplete?: () => void } = { objectStore: () => store }; queueMicrotask(() => queueMicrotask(() => tx.oncomplete())); return tx; }, close() {} }) });

globalThis.fetch = madeUp(async () => ({ ok: false }));
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: NOW });
const { rows, body } = madeUpLifter(NOW, { miss: [5], tape: false });
storage.set(KEY, JSON.stringify({ startAt: 1, days: 4, buddy: false, gearSeen: true, usual: { at: 0, weights: {} }, sessions: rows.map(({ log, items, ...s }) => s).reverse() }));
for (const r of rows) kept.set(r.id, r);
storage.set(K.liftBody, JSON.stringify(body));
await import('../../src/strength/main.ts');
const $ = (id) => byId[id];
const text = (id) => $(id).textContent;
const settle = async () => { for (let i = 0; i < 200; i++) await Promise.resolve(); };
const type = (day, arm, chest) => { $('tape-day').value = day; $('tape-arm').value = arm; $('tape-chest').value = chest; $('tape-save').click(); };

test('Progress on the first screen opens the screen alone', async () => {
  $('progress-row').click();
  assert.deepEqual([$('progress-sheet').hidden, $('progress-sheet').dataset.reading], [false, 'true'], 'open at once, and it says that the saved workouts are being read: never half a page that jumps');
  await settle();
  assert.deepEqual([$('progress-sheet').hidden, $('progress-sheet').dataset.reading], [false, undefined], 'all of it at once');
  assert.equal($('pick').hidden, true);
  assert.match(text('progress-body'), /^On track1 workout missed/);
  assert.match(text('progress-work'), /^Workouts, week 3 of 911 of 30 to reach1234567891 missed\. You can miss 5 more and still reach 30\./);
  assert.match(text('progress-lifts'), /Dumbbell bench press[^]*20 → 22\.5 lb/, 'from the saved rows');
  assert.equal($('tape-day').value, '2027-01-17', 'today is filled in');
});

test('a reading typed in is kept for its day, a slip is caught in words, and what was typed stays to be put right', async () => {
  type('2026-12-24', '110', '');
  assert.match(text('tape-said'), /Check the arm: 7 to 30 inches/);
  assert.equal($('tape-arm').value, '110');
  assert.deepEqual(readBody(globalThis.localStorage).tape, []);
  type('2026-12-24', '11', '33');
  await settle();
  assert.match(text('tape-said'), /Saved for Dec 24, on this device only/);
  assert.equal($('tape-arm').value, '');
  type('2027-01-17', '11.5', '');
  await settle();
  assert.deepEqual(readBody(globalThis.localStorage).tape, [{ day: '2026-12-24', arm: 11, chest: 33 }, { day: '2027-01-17', arm: 11.5 }]);
  assert.match(text('progress-tape'), /Right armDec 24 to Jan 1711 → 11\.5 inChestDec 24start, 33 in/);
  assert.equal(readBody(globalThis.localStorage).energy.length, body.energy.length, 'the ratings beside them stay');
});

test('a number that was taken out as he went to Save keeps the other one back once, and says which', () => {
  const before = readBody(globalThis.localStorage).tape.length, chest = $('tape-chest');
  Object.assign(chest, { ariaInvalid: 'true', ownerDocument: globalThis.document, getAttribute: () => null, removeAttribute: () => { chest.ariaInvalid = null; }, focus() {} });
  type('2026-12-30', '11.2', '');
  assert.match(text('tape-said'), /^Nothing saved yet: the chest can’t be right\. Type it again, or press Save once more to leave it out\.$/);
  assert.deepEqual([$('tape-arm').value, readBody(globalThis.localStorage).tape.length, chest.ariaInvalid], ['11.2', before, null]);
});

test('Save says when it would write over a reading', () => {
  $('tape-day').value = '2026-12-24'; $('tape-day').change();
  assert.equal(text('tape-save'), 'Replace Dec 24’s reading');
  $('tape-day').value = '2027-01-02'; $('tape-day').change();
  assert.equal(text('tape-save'), 'Save reading');
});

test('measuring has the sheet to itself, the last reading by each box; Back goes to progress, not out of it', () => {
  $('tape-open').click();
  assert.deepEqual([$('tape-form').hidden, $('progress-lifts').hidden, text('progress-close')], [false, true, 'Back']);
  assert.equal(text('tape-arm-last'), 'Last: 11.5 in, Jan 17');
  assert.match($('tape-chest-pic').innerHTML, /tape level round the chest/);
  $('progress-close').click();
  assert.deepEqual([$('tape-form').hidden, $('progress-lifts').hidden, $('progress-sheet').hidden, text('progress-close')], [true, false, false, 'Close']);
});

test('a plan too small for the goal says so beside a button that opens the plan’s settings', async () => {
  const four = $('days').children.findIndex((b) => /^4/.test(b.textContent));
  $('progress-close').click();
  $('days').children.find((b) => /^2/.test(b.textContent)).click();
  $('progress-row').click();
  await settle();
  const change = $('progress-work').all().find((e) => e.tagName === 'BUTTON');
  assert.match(text('progress-work'), /days a week you end on \d+\. 30 takes 4 days\.Change the plan$/);
  change.click();
  assert.deepEqual([$('progress-sheet').hidden, $('pick').hidden, $('settings-panel').hidden], [true, true, false], 'the settings alone');
  $('days').children[four].click();
  $('settings-close').click();
  await settle();
  assert.deepEqual([$('progress-sheet').hidden, $('settings-panel').hidden], [false, true], 'and back to what the change was for');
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
