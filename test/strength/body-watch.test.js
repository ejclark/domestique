/** An extra lift from the body map while the day's watch reps are still on their way: those reps must survive it. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, storage, nothingHurts } from './page-dom.js';
import { KEY } from '../../src/strength/store.js';

const T0 = new Date(2026, 11, 23, 7, 30).getTime();
const waiting = { at: T0 - 3600e3, end: T0 - 1200e3, workout: { name: 'Day A', items: [] }, log: [], before: {}, after: {} };
storage.set(KEY, JSON.stringify({ buddy: false, watch: true, watched: waiting, startAt: T0 - 7 * 864e5, sessions: [] }));
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: T0 });
await import('../../src/strength/main.js');

const $ = (id) => byId[id];
const kept = () => JSON.parse(storage.get(KEY));

test('an extra lift is saved, and the day\'s reps are still waited for', () => {
  $('body-row').click();
  $('body-arms').click();
  $('body-go').children[0].click();
  nothingHurts(mock);
  for (let k = 0; k < 300 && $('summary').hidden; k++) {
    for (let t = 0; t < 1000; t += 250) mock.timers.tick(250);
    if (!$('done').hidden) $('done').click();
    else if ($('live').dataset.screen === 'rest') $('skip').click();
    else if (!$('ask').hidden) $('rir-row').children[2].click();
  }
  assert.equal(kept().sessions[0].name, 'Arms');
  assert.equal(kept().watched?.at, waiting.at);
});
