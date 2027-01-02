/** A phone with no room left, on the lifting page itself: the lift he just finished waits, open, and is kept once there is room. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from './page-dom.ts';
import { KEY } from '../../src/strength/store.ts';
import { OPEN_KEY } from '../../src/strength/open-lift.ts';
import { madeUp } from '../../tools/types/made-up.mts';

globalThis.fetch = madeUp(async () => ({ ok: false }));
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
storage.set(KEY, JSON.stringify({ startAt: 1, buddy: false, gearSeen: true, usual: { at: 0, weights: {} }, sessions: [{ name: 'Day A', at: 5, minutes: 30 }] }));
await import('../../src/strength/main.ts');
const $ = (id) => byId[id];
const kept = () => JSON.parse(storage.get(KEY)).sessions;

test('a finished lift a full phone couldn’t keep stays open, and Done keeps it once there is room', () => {
  startWell(mock);
  for (let i = 0; i < 4; i++) { // two to warm up, two that count
    $('done').click();
    for (let t = 0; t < 120; t++) mock.timers.tick(1000);
  }
  assert.ok(storage.has(OPEN_KEY), 'written down as it goes');
  const set = globalThis.localStorage.setItem;
  globalThis.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  $('finish').click(); $('finish').click();
  assert.equal(kept().length, 1, 'the phone has only the old one');
  assert.ok(storage.has(OPEN_KEY), 'so the new one isn’t let go');
  assert.match($('sum-saved').textContent, /^Not saved: .*still open/); assert.doesNotMatch($('sum-saved').textContent, /Saved on this/);
  globalThis.localStorage.setItem = set;
  $('again').click();
  assert.equal($('open-lift').hidden, false);
  $('open-done').click();
  assert.equal(kept().length, 2);
  assert.match($('sum-saved').textContent, /^Saved on this device/);
  assert.equal(storage.has(OPEN_KEY), false);
});

test('a lift finished with no sets done doesn’t claim to be saved', () => {
  $('again').click(); startWell(mock); $('finish').click(); $('finish').click();
  assert.equal(kept().length, 2); assert.equal($('sum-saved').textContent, ''); assert.match($('sum-line').textContent, /^Nothing counted/);
});
