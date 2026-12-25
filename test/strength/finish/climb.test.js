import { test } from 'node:test';
import assert from 'node:assert/strict';
import { climbView, worth } from '../../../src/strength/finish/climb.js';
import { finishScene, layout, topOf } from '../../../src/strength/finish/scene.js';
import { forLifter, growthOf, WEEK_SETS, MONTHS3 } from '../../../src/strength/finish/growth.js';

// a made-up lifter
const DAY = 86400000, T0 = Date.UTC(2027, 0, 4, 12);
const row = (day, lifts, more = {}) => ({ at: T0 + day * DAY, items: lifts.map(([ex, , , o = {}]) => ({ ex, slot: ex, low: 8, ...o })), log: lifts.flatMap(([ex, weight, reps]) => [].concat(reps).map((n) => ({ kind: 'work', ex, weight, reps: n }))), ...more });
const bench = (day, w, r, o) => row(day, [['db-bench', w, r, o]]);
const pct = (rows) => climbView(rows).points.map((p) => Math.round(p.more * 100));

test('How much more am I lifting than on day one? Pounds and reps on one scale', () => {
  assert.equal(worth({ load: 'each' }, { weight: 30, reps: 15 }), 45);
  assert.deepEqual(pct([bench(0, 30, 10), bench(3, 30, 12), bench(6, 35, 10)]), [0, 5, 17]);
});

test('the very first workout is the start: no gain, and it says it is the first', () => {
  const v = climbView([bench(0, 30, 10)]);
  assert.equal(v.first, true); assert.equal(v.more, 0); assert.equal(v.points.length, 1);
  assert.deepEqual([climbView([]).points, climbView([]).first], [[], false]);
});

test('one bad day holds level; two in a row go down', () => {
  assert.deepEqual(pct([bench(0, 30, 10), bench(3, 35, 10), bench(6, 30, 10), bench(9, 30, 10)]), [0, 17, 17, 0]);
});

test('another day of the week with other lifts neither lifts nor sinks the line', () => {
  assert.deepEqual(pct([bench(0, 30, 10), bench(3, 35, 10), row(4, [['goblet-squat', 25, 10]]), row(7, [['goblet-squat', 25, 10]])]), [0, 17, 17, 17]);
});

test('a lift swapped for another goes on from where it stood, though the weights don’t compare', () => {
  const rows = [bench(0, 30, 10), bench(3, 35, 10), row(6, [['ez-floor-press', 60, 10, { slot: 'db-bench' }]]), row(9, [['ez-floor-press', 66, 10, { slot: 'db-bench' }]])];
  assert.deepEqual(pct(rows), [0, 17, 17, 28]);
});

test('light on purpose, thrown away or with no sets kept: not counted', () => {
  assert.deepEqual(pct([bench(0, 30, 10), bench(3, 15, 10, { light: true }), { ...bench(4, 90, 10), discarded: true }, { at: T0 + 5 * DAY }]), [0]);
});

test('weeks away are marked as away, and the line neither falls nor climbs across them', () => {
  const v = climbView([bench(0, 30, 10), bench(3, 35, 10), bench(24, 35, 10)]);
  assert.deepEqual(v.points.map((p) => p.away), [false, false, true]);
  assert.equal(v.points[2].more, v.points[1].more);
});

test('a lift with no weight counts its reps, and another band is another lift', () => {
  assert.deepEqual(pct([row(0, [['bodyweight-squat', null, 15]]), row(3, [['bodyweight-squat', null, 30]])]), [0, 33]);
  assert.deepEqual(pct([row(0, [['band-row', 1, 15]]), row(3, [['band-row', 2, 12]])]), [0, 0]);
});

test('nothing saved is changed by looking', () => {
  const rows = [bench(3, 35, 10), bench(0, 30, 10)], was = JSON.stringify(rows);
  climbView(rows); growthOf(rows);
  assert.equal(JSON.stringify(rows), was);
});

test('How far has he grown? Every muscle from 0 to 1, by the sets saved for it', () => {
  const week = (w) => [0, 2].map((d) => bench(w * 7 + d, 30, [10, 10, 10, 10, 10]));
  const full = Array.from({ length: MONTHS3 }, (_, w) => week(w)).flat();
  assert.equal(growthOf([]).chest, 0);
  assert.ok(Math.abs(growthOf(week(0)).chest - 1 / MONTHS3) < 1e-9);
  assert.ok(Math.abs(growthOf(full).chest - 1) < 1e-9);
  assert.equal(growthOf(full).quads, 0);
  assert.ok(Math.abs(growthOf(full).triceps - 0.5) < 1e-9, 'what helps gets half');
});

test('a huge week counts as one full week, and nothing goes past 1', () => {
  assert.ok(Math.abs(growthOf([bench(0, 30, Array(60).fill(10))]).chest - 1 / MONTHS3) < 1e-9);
  assert.equal(growthOf(Array.from({ length: 40 }, (_, w) => bench(w * 7, 30, Array(WEEK_SETS).fill(10)))).chest, 1);
});

test('time off stops him growing and never shrinks him', () => {
  const rows = [bench(0, 30, [10, 10, 10]), bench(7, 30, [10, 10, 10]), bench(60, 20, [8])];
  const at = rows.map((_, i) => growthOf(rows.slice(0, i + 1)).chest);
  assert.ok(at[0] < at[1] && at[1] < at[2]);
});

test('the 3D lifter gets every group he has, and nothing outside 0 to 1', () => {
  const g = forLifter(growthOf([bench(0, 30, [10, 10, 10])]));
  for (const m of ['chest', 'shoulders', 'side-delts', 'rear-delts', 'biceps', 'triceps', 'forearms', 'back', 'lower-back', 'core', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves']) assert.ok(g[m] >= 0 && g[m] <= 1, m);
});

test('the page: one scale from January to February, ending where he stands', () => {
  assert.equal(topOf(0), 40); assert.equal(topOf(0.06), topOf(0.33)); assert.equal(topOf(0.55), 60);
  const end = T0 + 62 * DAY, v = climbView([bench(0, 30, 10), bench(20, 35, 10)]), l = layout(v, end);
  assert.ok(l.now > l.then && l.now < l.x(end)); assert.ok(l.y(0.1) < l.y(0));
  const draw = (rows) => finishScene({ view: climbView(rows), end, name: 'A <day>', lifts: [], next: null, body: { then: 'x', now: 'y' } });
  assert.match(draw([bench(0, 30, 10), bench(20, 35, 10)]), /Lifting about 17% more/);
  assert.match(draw([bench(0, 30, 10)]), /Day one is in/); assert.doesNotMatch(draw([bench(0, 30, 10)]), /%/);
  assert.match(draw([bench(0, 30, 10), bench(3, 30, 10)]), /Level with day one/);
  assert.match(draw([bench(0, 30, 10), bench(30, 35, 10)]), /Good to see you back/);
  assert.match(draw([bench(0, 30, 10)]), /A &lt;day&gt;/);
});
