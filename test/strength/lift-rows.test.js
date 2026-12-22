/**
 * Every lift gets a row of its own, and none is lost on the way (ADR 0065): lifts saved in every older shape, a page closed
 * halfway, a rollback and back, a full phone, two pages open, a browser that keeps no rows. Made-up lifts only.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StrengthStore, memoryStorage, KEY, KEEP } from '../../src/strength/store.js';
import { keepLift, liftDetail, takeIn } from '../../src/strength/lift-rows.js';
import { saveReps } from '../../src/strength/watch-save.js';
import { memoryRows, records } from '../../src/saved.js';

const DAY = 86400000;
const T0 = 1_700_000_000_000;
/** A lift in each shape the site has ever saved one: marked done by hand, then coached, then with the lifts' ids. */
const SHAPES = [
  { dayId: 'f3a', name: 'Day A', at: T0, coached: false, setsDone: 0, minutes: 0 },
  { dayId: 'f3b', name: 'Day B', at: T0 + DAY, coached: true, minutes: 40, setsDone: 20, reps: 200, upCount: 2, lifts: [{ name: 'Bench', sets: '3 × 10', nextText: 'Up 5 lb' }] },
  { dayId: 'f3c', name: 'Day C', at: T0 + 2 * DAY, coached: true, minutes: 42, setsDone: 21, reps: 210, upCount: 1, lifts: [{ ex: 'db-bench', name: 'Bench', done: 3, sets: '3 × 10', nextText: 'Up 5 lb' }] },
  { dayId: 'f3a', name: 'Day A', at: T0 + 3 * DAY, coached: true, minutes: 38, setsDone: 22, reps: 220, upCount: 0, counted: 'watch', lifts: [] },
];
const older = (over = {}) => ({ kit: { ezBar: 25 }, startAt: T0, days: 3, lifts: { 'db-bench': { weight: 45, reps: 10 } }, sessions: SHAPES.toReversed(), ...over });
/** A phone with that on it, and its rows. */
function setup(value = older()) {
  const mem = memoryStorage();
  if (value) mem.setItem(KEY, JSON.stringify(value));
  const raw = memoryRows();
  return { mem, raw, rows: records('lift', { rows: raw }) };
}
/** The page from before the rows: reads the value once, writes all of it, cuts at 60, and knows nothing of `changed`. */
function oldPage(mem) {
  const data = { lifts: {}, sessions: [], ...JSON.parse(mem.getItem(KEY) ?? '{}') };
  const save = () => mem.setItem(KEY, JSON.stringify(data));
  return { data, save, add: (s) => { data.sessions = [s, ...data.sessions].slice(0, 60); save(); } };
}
const without = ({ changed, id, form, ...row }) => row;
const value = (mem) => JSON.parse(mem.getItem(KEY));

test('lifts saved in every older shape get a row each, word for word, and the old value isn’t touched', async () => {
  const { mem, raw, rows } = setup();
  const was = mem.getItem(KEY);
  assert.equal(await takeIn(new StrengthStore(mem), rows), 4);
  const kept = (await raw.all()).sort((a, b) => a.id - b.id);
  assert.deepEqual(kept.map(without), SHAPES);
  assert.deepEqual(kept.map((r) => [r.id, r.changed]), SHAPES.map((s) => [s.at, s.at]));
  assert.equal(mem.getItem(KEY), was);
  await takeIn(new StrengthStore(mem), rows);
  assert.deepEqual((await raw.all()).sort((a, b) => a.id - b.id), kept, 'opening it again changes nothing');
});

test('a page closed halfway through is finished by the next open', async () => {
  const { mem, raw } = setup();
  let left = 2;
  const cut = records('lift', { rows: { ...raw, put: async (r) => { if (!left--) throw new Error('closed'); await raw.put(r); } } });
  await takeIn(new StrengthStore(mem), cut);
  assert.equal((await raw.all()).length, 2);
  await takeIn(new StrengthStore(mem), records('lift', { rows: raw }));
  assert.deepEqual((await raw.all()).map((r) => r.id).sort(), SHAPES.map((s) => s.at));
});

test('after a rollback the older page finds every lift, and what it adds or edits is taken in, twice over', async () => {
  const { mem, raw, rows } = setup();
  const st = new StrengthStore(mem);
  await takeIn(st, rows);
  const at = T0 + 4 * DAY;
  st.addSession({ dayId: 'f3b', name: 'Day B', at, coached: true, minutes: 30, reps: 100, lifts: [] }, { 'db-bench': { weight: 50 } });
  await keepLift(st, rows, at, { log: [{ ex: 'db-bench', reps: 10, weight: 45 }], weights: { 'db-bench': { weight: 50 } } });
  for (const reps of [90, 80]) {
    const old = oldPage(mem);
    assert.equal(old.data.sessions[0].at, at, 'the newest lift is there');
    assert.equal(old.data.lifts['db-bench'].weight, 50);
    old.data.sessions[0].reps = reps; // as saving the watch's reps does
    old.save();
    const before = (await raw.get(at)).changed;
    await takeIn(new StrengthStore(mem), rows);
    const row = await raw.get(at);
    assert.equal(row.reps, reps);
    assert.equal(row.log.length, 1, 'every set is still there');
    assert.ok(row.changed > before);
    assert.equal(value(mem).sessions[0].changed, row.changed, 'both say when');
  }
  oldPage(mem).add({ dayId: 'f3c', name: 'Day C', at: at + DAY, coached: true, minutes: 41 });
  await takeIn(new StrengthStore(mem), rows);
  assert.equal((await raw.get(at + DAY)).minutes, 41);
});

test('a newer row from elsewhere isn’t written over by an older value', async () => {
  const { mem, raw, rows } = setup();
  await rows.put({ ...SHAPES[3], id: SHAPES[3].at, reps: 999 }, { changed: SHAPES[3].at + 5 });
  await takeIn(new StrengthStore(mem), rows);
  assert.equal((await raw.get(SHAPES[3].at)).reps, 999);
});

test('the 61st lift takes the first off the screen’s list only once that one has a row; where no rows can be kept, none goes', async () => {
  const many = Array.from({ length: KEEP }, (_, i) => ({ name: 'x', at: T0 + (KEEP - i) * DAY }));
  const { mem, raw, rows } = setup(older({ sessions: many }));
  const st = new StrengthStore(mem);
  st.addSession({ name: 'new', at: T0 + 100 * DAY });
  assert.equal(st.sessions.length, KEEP + 1, 'no rows yet');
  await takeIn(st, rows);
  st.addSession({ name: 'newer', at: T0 + 101 * DAY });
  assert.equal(st.sessions.length, KEEP);
  assert.equal((await raw.all()).length, KEEP + 1, 'and all are kept');
  assert.equal(await takeIn(st, null), 0);
  assert.equal(await keepLift(st, null, T0), false);
  assert.equal(await keepLift(st, rows, 12), false, 'no such lift');
});

test('a full phone says the lift isn’t kept, loses nothing it had, and keeps it once there is room', () => {
  const { mem } = setup();
  let full = false;
  const phone = { ...mem, setItem: (k, v) => { if (full) throw new Error('QuotaExceededError'); mem.setItem(k, v); } };
  const st = new StrengthStore(phone);
  const was = mem.getItem(KEY);
  full = true;
  assert.equal(st.addSession({ name: 'Day B', at: T0 + 9 * DAY }, { 'db-bench': { weight: 50 } }), false);
  assert.equal(mem.getItem(KEY), was);
  full = false;
  st.setKit({ legcurl: true });
  assert.equal(value(mem).sessions[0].at, T0 + 9 * DAY, 'the page still had it');
  assert.equal(value(mem).lifts['db-bench'].weight, 50);
});

test('two pages open: a lift finished on one survives a tick on the other', () => {
  const { mem } = setup();
  const [a, b] = [new StrengthStore(mem), new StrengthStore(mem)];
  b.addSession({ name: 'Day B', at: T0 + 9 * DAY }, { 'db-bench': { weight: 50 } });
  a.setKit({ legcurl: true });
  assert.equal(value(mem).sessions.length, 5);
  assert.equal(a.lifts['db-bench'].weight, 50);
  assert.equal(value(mem).kit.legcurl, true);
});

test('a lift finished twice, the page closed in between, is there once and moves the weights once', () => {
  const { mem } = setup();
  const lift = { name: 'Day B', at: T0 + 9 * DAY, reps: 100 };
  assert.equal(new StrengthStore(mem).addSession(lift, { 'db-bench': { weight: 50 } }), true);
  assert.equal(new StrengthStore(mem).addSession(lift, { 'db-bench': { weight: 55 } }), true);
  assert.equal(value(mem).sessions.filter((s) => s.at === lift.at).length, 1);
  assert.equal(value(mem).lifts['db-bench'].weight, 50);
});

test('reps put right by the watch reach the row: the sets, the reps and the weights it leaves', async () => {
  const { mem, raw, rows } = setup();
  const st = new StrengthStore(mem);
  const at = T0 + 9 * DAY;
  const items = [{ ex: 'db-bench', sets: 1, reps: [8, 12], target: 12, weight: 45 }];
  const log = [{ kind: 'work', ex: 'db-bench', name: 'Bench', load: 'db', set: 1, of: 1, reps: 12, weight: 45, rir: 2, t: at }];
  st.addSession({ name: 'Day B', at, reps: 12, lifts: [] }, { 'db-bench': { weight: 50 } });
  await keepLift(st, rows, at, { ...liftDetail({ items }, st.lifts, { log, endedAt: at + 1000, awayMs: 0 }) });
  assert.deepEqual([(await raw.get(at)).weights['db-bench'].weight, (await raw.get(at)).end], [50, at + 1000]);
  st.setPrefs({ watched: { at, end: at + 1000, name: 'Day B', items, log, before: { 'db-bench': { weight: 45, reps: 10 } }, after: { 'db-bench': { ...st.lifts['db-bench'] } } } });
  const r = saveReps(st, [{ i: 0, reps: 8 }]);
  assert.equal(st.data.watched, null);
  await keepLift(st, rows, r.at, { ...liftDetail(r, st.lifts), log: r.log });
  const row = await raw.get(at);
  assert.deepEqual([row.log[0].reps, row.reps, row.counted, row.end], [8, 8, 'watch', at + 1000]);
  assert.deepEqual(row.weights['db-bench'], st.lifts['db-bench']);
  assert.ok(row.changed > at);
});
