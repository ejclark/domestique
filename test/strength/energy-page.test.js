/** "Energy right now?" on the page itself: after a real workout, one tap or none, and never in the way of saving. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from './page-dom.js';
import { KEY } from '../../src/strength/store.js';
import { readBody } from '../../src/strength/body-log.js';
import { K } from '../../src/saved.js';

globalThis.fetch = async () => ({ ok: false });
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
storage.set(KEY, JSON.stringify({ startAt: 1, buddy: false, gearSeen: true, usual: { at: 0, weights: {} } }));
await import('../../src/strength/main.js');
const $ = (id) => byId[id];
const sessions = () => JSON.parse(storage.get(KEY)).sessions;
const rated = () => readBody(globalThis.localStorage).energy;
const tap = (n) => $('energy').all().find((e) => e.tagName === 'BUTTON' && e.textContent === String(n)).click();
function lift() {
  startWell(mock);
  for (let i = 0; i < 4; i++) { // two to warm up, two that count
    $('done').click();
    for (let t = 0; t < 120; t++) mock.timers.tick(1000);
  }
}
const finish = () => { $('finish').click(); $('finish').click(); };

test('after a workout: it is already saved, one tap rates it, another number replaces it, the same one takes it off', () => {
  lift();
  finish();
  assert.equal(sessions().length, 1, 'saved before any answer');
  assert.equal($('energy').hidden, false);
  assert.match($('energy').textContent, /Energy right now\?12345DrainedChargedOne tap, or skip it\./);
  tap(4);
  assert.deepEqual(rated(), [], 'the tail of a double tap on Finish rates nothing');
  mock.timers.tick(1000);
  tap(4);
  assert.deepEqual(rated(), [{ at: sessions()[0].at, n: 4 }]);
  assert.match($('energy').textContent, /this device only/);
  tap(2);
  assert.deepEqual(rated().map((e) => e.n), [2]);
  tap(2);
  assert.deepEqual(rated(), []);
  tap(5);
  assert.doesNotMatch(storage.get(KEY), /energy/, 'the saved lifts keep their shape');
  $('again').click();
  assert.equal($('pick').hidden, false);
});

test('skipped: the way on is the same button, and nothing is written', () => {
  const was = storage.get(K.liftBody);
  lift();
  finish();
  $('again').click();
  assert.equal(sessions().length, 2);
  assert.equal(storage.get(K.liftBody), was);
});

test('not asked when nothing was done, of the made-up workout, or of one closed long ago', () => {
  startWell(mock); finish();
  assert.equal($('energy').hidden, true, 'no sets');
  $('again').click();
  $('show').click(); $('finish').click();
  assert.equal($('energy').hidden, true, 'made up');
  $('again').click();
  lift();
  const open = storage.get(K.liftOpen);
  finish(); $('again').click();
  storage.set(K.liftOpen, open); // the page had closed on it
  for (let h = 0; h < 3; h++) mock.timers.tick(3_600_000);
  $('open-done').click();
  assert.equal($('energy').hidden, true, 'its "right now" was three hours ago');
});

test('Q: I pressed End workout by mistake, and lifted on. Is the question still over my set, and does an old one delete anything?', () => {
  $('again').click();
  startWell(mock);
  for (let i = 0; i < 3; i++) { $('done').click(); if (i < 2) for (let t = 0; t < 120; t++) mock.timers.tick(1000); }
  assert.equal($('live').dataset.screen, 'rest');
  $('finish').click();
  assert.equal($('sure').hidden, false);
  for (let t = 0; t < 120; t++) mock.timers.tick(1000); // the rest ran out, and the next set began
  assert.deepEqual([$('sure').hidden, $('live').hidden, $('live').dataset.screen], [true, false, 'set']);
  const open = storage.get(K.liftOpen);
  finish(); $('again').click();
  storage.set(K.liftOpen, open);
  $('mark').click(); // the start screen again, with a workout left open on it
  assert.equal($('open-lift').hidden, false);
  $('open-drop').click();
  assert.ok(storage.has(K.liftOpen), 'one press only asks');
  $('sure-stay').click();
  assert.equal($('open-lift').hidden, false);
  $('open-drop').click(); $('sure-go').click();
  assert.deepEqual([storage.has(K.liftOpen), $('open-lift').hidden, $('sure').hidden], [false, true, true]);
});
