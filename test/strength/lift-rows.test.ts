/**
 * Every lift gets a row of its own, and none is lost on the way (ADR 0065): lifts saved in every older shape, a page closed
 * halfway, a rollback and back, a full phone, two pages open, a browser that keeps no rows. Made-up lifts only.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StrengthStore, memoryStorage, KEY, KEEP } from '../../src/strength/store.ts';
import { keepLift, liftDetail, takeIn } from '../../src/strength/lift-rows.ts';
import { saveReps } from '../../src/strength/watch-save.ts';
import { memoryRows, records } from '../../src/saved.ts';
import { madeUp } from '../../tools/types/made-up.mts';
import type { Detail, Row } from '../../src/strength/shapes.ts';

const DAY = 86400000;
const T0 = 1_700_000_000_000;
/** A lift in each shape the site has ever saved one: marked done by hand, then coached, then with the lifts' ids. */
const SHAPES = [
  { dayId: 'f3a', name: 'Day A', at: T0, coached: false, setsDone: 0, minutes: 0 },
  { dayId: 'f3b', name: 'Day B', at: T0 + DAY, coached: true, minutes: 40, setsDone: 20, reps: 200, upCount: 2, lifts: [{ name: 'Bench', sets: '3 × 10', nextText: 'Up 5 lb' }] },
  { dayId: 'f3c', name: 'Day C', at: T0 + 2 * DAY, coached: true, minutes: 42, setsDone: 21, reps: 210, upCount: 1, lifts: [{ ex: 'db-bench', name: 'Bench', done: 3, sets: '3 × 10', nextText: 'Up 5 lb' }] },
  { dayId: 'f3a', name: 'Day A', at: T0 + 3 * DAY, coached: true, minutes: 38, setsDone: 22, reps: 220, upCount: 0, counted: 'watch', lifts: [] },
];
const older = (over = {}) => ({ kit: { ezBar: 25 }, startAt: T0, planAt: T0, days: 3, lifts: { 'db-bench': { weight: 45, reps: 10 } }, sessions: SHAPES.toReversed(), ...over });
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
  await keepLift(st, rows, { ...st.sessions[0], log: [{ ex: 'db-bench', reps: 10, weight: 45 }], weights: { 'db-bench': { weight: 50 } } });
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
  assert.equal(await keepLift(st, null, st.sessions[0]), false);
});

/** A phone whose store can be filled and emptied. */
function filling(mem) {
  const phone = { ...mem, full: false, setItem: (k, v) => { if (phone.full) throw new Error('QuotaExceededError'); mem.setItem(k, v); } };
  return phone;
}

test('a full phone says the lift isn’t kept and loses nothing; the lift may go on, and is kept whole once there is room', () => {
  const { mem } = setup();
  const phone = filling(mem);
  const st = new StrengthStore(phone);
  const was = mem.getItem(KEY);
  const at = T0 + 9 * DAY;
  phone.full = true;
  assert.equal(st.addSession({ name: 'Day B', at, reps: 80 }, { 'db-bench': { weight: 50 } }), false);
  assert.equal(mem.getItem(KEY), was);
  assert.equal(st.sessions.length, 4, 'nor does the page pretend it is');
  st.setKit({ legcurl: true });
  assert.equal(st.kit.legcurl, true, 'a tick shows, and waits');
  phone.full = false;
  assert.equal(st.addSession({ name: 'Day B', at, reps: 200 }, { 'db-bench': { weight: 55 } }), true);
  assert.deepEqual([value(mem).sessions[0].reps, value(mem).lifts['db-bench'].weight, value(mem).kit.legcurl], [200, 55, true]);
});

test('what a full phone turned down is made again on what another page has saved since', () => {
  const { mem } = setup();
  const phone = filling(mem);
  const [a, b] = [new StrengthStore(phone), new StrengthStore(mem)];
  phone.full = true;
  a.setKit({ legcurl: true });
  b.addSession({ name: 'Day B', at: T0 + 9 * DAY }, { 'db-bench': { weight: 50 } });
  phone.full = false;
  a.setPrefs({ short: true });
  assert.deepEqual([value(mem).sessions.length, value(mem).lifts['db-bench'].weight, value(mem).kit.legcurl, value(mem).short], [5, 50, true, true]);
});

test('the page closed right on Finish: the next open still finds every set for the row, and then lets the copy go', async () => {
  const { mem, raw, rows } = setup();
  const at = T0 + 9 * DAY;
  const detail: Detail = { log: [madeUp({ reps: 10 }), madeUp({ reps: 9 })], items: [], weights: {} };
  new StrengthStore(mem).addSession({ name: 'Day B', at, reps: 19 }, {}, detail);
  const st = new StrengthStore(mem);
  await takeIn(st, rows);
  assert.deepEqual((await raw.get(at)).log, detail.log);
  assert.deepEqual(value(mem).forRows, []);
  assert.equal(value(mem).sessions[0].log, undefined, 'the list itself stays small');
  for (let i = 1; i < 6; i++) st.addSession({ name: 'x', at: at + i }, {}, detail);
  assert.equal(value(mem).forRows.length, 3, 'where no rows can be kept it doesn’t pile up');
});

test('a lift finished again from a shorter copy doesn’t take sets out of its row', async () => {
  const { mem, raw, rows } = setup();
  const at = T0 + 9 * DAY;
  const sets = (n: number): Row[] => Array.from({ length: n }, () => madeUp({ reps: 10 }));
  const st = new StrengthStore(mem);
  await keepLift(st, rows, { name: 'Day B', at, reps: 200, log: sets(20) }); // the value had no room
  st.addSession({ name: 'Day B', at, reps: 80 }, {}, { log: sets(8) });
  await keepLift(st, rows, { name: 'Day B', at, reps: 80, log: sets(8) });
  for (let i = 0; i < 2; i++) {
    await takeIn(new StrengthStore(mem), rows);
    assert.deepEqual([(await raw.get(at)).log.length, (await raw.get(at)).reps], [20, 200]);
  }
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
  const items = [{ ex: 'db-bench', sets: 1, low: 8, high: 12, weight: 45 }];
  const log = [{ kind: 'work', ex: 'db-bench', name: 'Bench', load: 'db', set: 1, of: 1, reps: 12, weight: 45, rir: 2, t: at }];
  st.addSession({ name: 'Day B', at, reps: 12, lifts: [] }, { 'db-bench': { weight: 50 } });
  await keepLift(st, rows, { ...st.sessions[0], ...liftDetail({ items }, st.lifts, madeUp({ log, endedAt: at + 1000, awayMs: 0 })) });
  assert.deepEqual([(await raw.get(at)).weights['db-bench'].weight, (await raw.get(at)).end], [50, at + 1000]);
  st.setPrefs({ watched: { at, end: at + 1000, name: 'Day B', items, log, before: { 'db-bench': { weight: 45, reps: 10 } }, after: { 'db-bench': { ...st.lifts['db-bench'] } } } });
  assert.equal(saveReps(st, [{ i: 0, reps: 3 }], at - DAY), null, 'reps matched to another lift change nothing');
  assert.equal(st.data.watched.at, at);
  const r = saveReps(st, [{ i: 0, reps: 8 }], at);
  assert.equal(st.data.watched, null);
  await keepLift(st, rows, r.lift);
  const row = await raw.get(at);
  assert.deepEqual([row.log[0].reps, row.reps, row.counted, row.end], [8, 8, 'watch', at + 1000]);
  assert.deepEqual(row.weights['db-bench'], st.lifts['db-bench']);
  assert.ok(row.changed > at);
});
