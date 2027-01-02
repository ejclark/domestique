/** The finish page of a workout that ended in an older version, looked at again after an update: whole, in pictures. Numbers made up. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, storage } from './page-dom.ts';
import { open, refresh, seen, type_ } from './address-bar.ts';
import { KEY } from '../../src/strength/store.ts';
import { tab } from '../../src/saved.ts';
import { K } from '../../src/saved-keys.ts';
import { DEFAULT_KIT } from '../../src/strength/library.ts';
import { resolveDay } from '../../src/strength/program.ts';
import { madeUp } from '../../tools/types/made-up.mts';

globalThis.fetch = madeUp(async () => ({ ok: false }));
const NOW = Date.UTC(2026, 11, 28, 15), MIN = 60000;
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: NOW });

test('Q: "I pressed Done, then the page got its update. Can I see what I did again?" At #done, in pictures, without lifting again', async () => {
  storage.clear();
  storage.set(KEY, JSON.stringify({ startAt: 1, buddy: false, gearSeen: true, usual: { at: 0, weights: {} }, sessions: [{ name: 'Day A', at: 5, minutes: 30 }] }));
  const workout = resolveDay('f3a', { kit: DEFAULT_KIT });
  const row = (ex, set, reps, weight) => ({ kind: 'work', ex, name: ex, load: 'each', set, of: 2, reps, weight, rir: null });
  const log = [row('split-squat', 1, 10, 10), row('split-squat', 2, 10, 10), row('row', 1, 7, 20), row('row', 2, 9, 20)];
  await open(mock); // his tab: what it keeps goes when it closes
  tab.setItem(K.liftDone, JSON.stringify({ workout, log, kit: DEFAULT_KIT, times: { startedAt: NOW - 18 * MIN, endedAt: NOW, setsPlanned: 4 }, demo: false, kept: true, dayId: 'f3a', rates: true, endedAt: NOW, row: null, ending: null })); // no line and no steps: they came later
  await refresh(mock); // the update
  type_('#done');
  assert.deepEqual([location.hash, seen()], ['#done', ['summary']]);
  const tiles = byId['sum-menu'].children;
  assert.deepEqual(tiles.map((t) => t.dataset.did), ['true', 'true', ...Array(workout.items.length - 2).fill('false')]);
  assert.match(tiles[1].textContent, /7, 9/);
  assert.match(tiles[2].textContent, /skipped/);
  assert.deepEqual([byId['sum-title'].textContent, byId['sum-line'].textContent], ['Done for today', '4 sets in 18 minutes']);
  byId.again.click();
  await refresh(mock);
  assert.deepEqual(seen(), ['pick']);
  assert.equal(JSON.parse(storage.get(KEY)).sessions.length, 1, 'looking saves nothing');
  type_('#done');
  assert.deepEqual(seen(), ['summary'], 'after Done as well, as long as this tab is open and no other workout has begun');
});
