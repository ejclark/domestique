/** "What do you usually lift?" on the page itself, for someone who taps: once, at the first Start, and in Plan settings after. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, storage } from './page-dom.js';
import { KEY } from '../../src/strength/store.js';

globalThis.fetch = async () => ({ ok: false });
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
storage.set(KEY, JSON.stringify({ startAt: 1, buddy: false, gearSeen: true }));
await import('../../src/strength/main.js');
const $ = (id) => byId[id];
const picks = () => $('usual-lifts').all().filter((e) => e.tagName === 'SELECT');
const saved = () => JSON.parse(storage.get(KEY));

test('Start asks first, starts on the answer, and does not ask again', () => {
  $('start').click();
  assert.deepEqual([$('usual').hidden, $('pick').hidden, $('live').hidden !== false], [false, true, true]);
  assert.equal(picks().length, 7, 'six lifts and how close to failure');
  const bench = picks().find((p) => p.dataset.usual === 'db-bench');
  bench.value = '35';
  for (const p of picks()) if (p !== bench && p.dataset.usual) p.value = '';
  picks().at(-1).value = '2';
  $('usual-go').click();
  assert.equal($('live').hidden, false, 'straight into the workout');
  assert.deepEqual([saved().usual.weights, saved().effort], [{ 'db-bench': 35 }, [1, 2]]);
  $('finish').click(); $('finish').click();
  $('again').click();
  $('start').click();
  assert.equal($('live').hidden, false);
});
