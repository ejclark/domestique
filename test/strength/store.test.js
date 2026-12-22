import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StrengthStore, memoryStorage, KEY, KEEP } from '../../src/strength/store.js';
import { DEFAULT_KIT } from '../../src/strength/library.js';

test('a fresh phone gets the home kit, 3 days, Build, supersets on, and today as the program start', () => {
  const st = new StrengthStore(memoryStorage(), 1000);
  assert.deepEqual(st.kit, DEFAULT_KIT);
  assert.equal(st.data.days, 3);
  assert.equal(st.data.phase, 'build');
  assert.equal(st.data.superset, true);
  assert.equal(st.data.short, false);
  assert.equal(st.data.startAt, 1000);
});

test('the start date is saved once and kept on later loads', () => {
  const mem = memoryStorage();
  new StrengthStore(mem, 1000);
  assert.equal(new StrengthStore(mem, 9999).data.startAt, 1000);
});

test('lift numbers, kit, settings and sessions survive a reload; reset drops a lift back to the program', () => {
  const mem = memoryStorage();
  const st = new StrengthStore(mem, 0);
  st.setLifts({ 'db-bench': { weight: 45, reps: 8 } });
  st.setLifts({ 'db-bench': { guess: false } });
  st.setKit({ ezBar: 25, legcurl: true });
  st.setPrefs({ days: 4, phase: 'lean', short: true });
  st.addSession({ dayId: 'u4a', name: 'Upper 1', minutes: 38 });
  const again = new StrengthStore(mem, 0);
  assert.deepEqual(again.lifts['db-bench'], { weight: 45, reps: 8, guess: false });
  assert.equal(again.kit.ezBar, 25);
  assert.equal(again.kit.legcurl, true);
  assert.equal(again.kit.dumbbells, true, 'other kit fields kept');
  assert.deepEqual([again.data.days, again.data.phase, again.data.short], [4, 'lean', true]);
  assert.equal(again.sessions.length, 1);
  again.resetLifts(['db-bench']);
  assert.equal(new StrengthStore(mem, 0).lifts['db-bench'], undefined);
});

test('changing days per week clears the day being viewed', () => {
  const st = new StrengthStore(memoryStorage(), 0);
  st.setPrefs({ pick: 'f3b' });
  assert.equal(st.data.pick, 'f3b');
  st.setPrefs({ days: 2 });
  assert.equal(st.data.pick, null);
});

test('an unknown days value falls back to 3', () => {
  const mem = memoryStorage();
  mem.setItem(KEY, JSON.stringify({ days: 7, startAt: 5 }));
  assert.equal(new StrengthStore(mem, 0).data.days, 3);
});

test('keeps the newest sessions only, once the older ones have rows of their own', () => {
  const st = new StrengthStore(memoryStorage(), 0);
  for (let k = 0; k < KEEP + 5; k++) {
    st.addSession({ k, at: k + 1 });
    st.kept.add(k + 1);
  }
  assert.equal(st.sessions.length, KEEP);
  assert.equal(st.sessions[0].k, KEEP + 4);
});

test('a broken saved value starts fresh instead of breaking the page; old v1 data is not read', () => {
  const mem = memoryStorage();
  mem.setItem(KEY, '{nope');
  mem.setItem('domestique:strength:v1', JSON.stringify({ kit: { dbMax: 50 } }));
  const st = new StrengthStore(mem, 0);
  assert.equal(st.kit.dbMax, undefined);
  assert.equal(st.data.days, 3);
});
