import { madeUp } from '../../tools/types/made-up.mts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StrengthStore, memoryStorage, KEY, KEEP } from '../../src/strength/store.ts';
import { DEFAULT_KIT } from '../../src/strength/library.ts';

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
  st.addSession({ at: 1, dayId: 'u4a', name: 'Bench and rows', minutes: 38 });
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

test('a workout looked at is not kept, and one an older page kept is gone', () => {
  const st = new StrengthStore(older({ days: 4 }), FRI);
  st.setPrefs({ pick: 'f3b' } as object);
  assert.equal('pick' in st.data, false);
});

const FRI = new Date(2026, 11, 25, 9).getTime();
const MON = new Date(2026, 11, 28).getTime(), TODAY = new Date(2026, 11, 25).getTime();
const older = (more = {}) => { const mem = memoryStorage(); mem.setItem(KEY, JSON.stringify({ days: 3, startAt: 5, pick: 'f3b', lifts: { row: { weight: 35 } }, sessions: [{ dayId: 'f3a', at: 6 }], ...more })); return mem; };

test('a phone that already lifts on the old three days moves to four, from that day on, with everything it saved; one tap undoes it', () => {
  const mem = older();
  const st = new StrengthStore(mem, FRI);
  assert.deepEqual([st.data.days, st.data.was, st.data.planAt], [4, 3, TODAY]);
  assert.deepEqual([st.lifts, st.sessions, st.data.startAt], [{ row: { weight: 35 } }, [{ dayId: 'f3a', at: 6 }], 5]);
  assert.equal(new StrengthStore(mem, MON).data.was, 3, 'the note waits until it is answered');
  st.setPrefs({ days: 3 }, FRI);
  const back = new StrengthStore(mem, MON);
  assert.deepEqual([back.data.days, back.data.was], [3, null], 'and it stays undone');
  const kept = new StrengthStore(older(), MON + 9 * 3600000);
  assert.equal(kept.data.planAt, MON, 'opened on the Monday: today');
  kept.keepPlan();
  assert.deepEqual([kept.data.days, kept.data.was], [4, null]);
});

test('nobody else is moved: two days, four days, a new phone', () => {
  for (const days of [2, 4]) assert.deepEqual([new StrengthStore(older({ days }), FRI).data.days, new StrengthStore(older({ days }), FRI).data.was], [days, null]);
  assert.equal(new StrengthStore(older({ days: 4 }), FRI).data.planAt, new Date(2026, 11, 25).getTime(), 'four days already: this week goes on');
  const fresh = new StrengthStore(memoryStorage(), FRI);
  assert.deepEqual([fresh.data.days, fresh.data.was, fresh.data.planAt], [3, null, TODAY]);
});

test('a phone too full to write still shows the four days, and loses nothing', () => {
  const mem = older();
  const st = new StrengthStore({ getItem: mem.getItem, setItem: () => { throw new Error('full'); } }, FRI);
  assert.deepEqual([st.data.days, st.sessions.length], [4, 1]);
  assert.equal(JSON.parse(mem.getItem(KEY)).days, 3);
});

test('picking the days again restarts the plan; the same number again does not', () => {
  const st = new StrengthStore(memoryStorage(), FRI);
  st.setPrefs({ days: 4 }, MON + 86400000 + 9 * 3600000);
  assert.equal(st.data.planAt, new Date(2026, 11, 29).getTime());
  st.setPrefs({ days: 4 }, MON + 3 * 86400000);
  assert.equal(st.data.planAt, new Date(2026, 11, 29).getTime());
});

test('a missed day keeps one reason, and only the newest twenty stay', () => {
  const st = new StrengthStore(memoryStorage(), FRI);
  const day = (n) => `2026-12-${String(n).padStart(2, '0')}`;
  st.addMiss(day(1), 'time', 2);
  st.addMiss(day(1), 'tired', 3);
  assert.deepEqual(st.data.misses, [{ day: '2026-12-01', why: 'tired', at: 3 }]);
  for (let n = 2; n < 30; n++) st.addMiss(day(n), 'time', n);
  assert.equal(st.data.misses.length, 20);
  assert.equal(st.data.misses.at(-1).day, '2026-12-29');
});

test('an unknown days value falls back to 3', () => {
  const mem = memoryStorage();
  mem.setItem(KEY, JSON.stringify({ days: 7, startAt: 5 }));
  assert.equal(new StrengthStore(mem, 0).data.days, 3);
});

test('keeps the newest sessions only, once the older ones have rows of their own', () => {
  const st = new StrengthStore(memoryStorage(), 0);
  for (let k = 0; k < KEEP + 5; k++) {
    st.addSession(madeUp({ k, at: k + 1 } as object));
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
  assert.equal('dbMax' in st.kit, false);
  assert.equal(st.data.days, 3);
});
