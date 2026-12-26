/** Is a lift going up, all of them together, and which did he beat: the edges of each rule. Invented numbers only. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OVERALL, OWN, STALL, levelOf, together, trendOf, worth } from '../../src/strength/lift-trend.js';
import { beaten } from '../../src/strength/beaten.js';
import { worth as finishWorth } from '../../src/strength/finish/climb.js';
import { madeUpRow } from './made-up-lifter.js';

const DAY = 86400000;
const T0 = new Date(2030, 0, 7, 7).getTime();
const runs = (...levels) => levels.map((level) => ({ level, told: false }));

test('a set is worth its weight and reps together, as on the finish page; a leg lift carries part of the lifter too, a pair of dumbbells half of it each', () => {
  assert.equal(worth('db-bench', { weight: 20, reps: 10 }), finishWorth('db-bench', { weight: 20, reps: 10 }));
  assert.equal(worth('split-squat', { weight: 10, reps: 0 }), 10 + OWN / 2);
  assert.equal(worth('goblet-squat', { weight: 10, reps: 0 }), 10 + OWN);
  assert.equal(worth('leg-extension', { weight: 10, reps: 0 }), 10, 'the bench carries him');
  assert.equal(worth('push-up', { weight: 0, reps: 30 }), 2);
  assert.ok(worth('split-squat', { weight: 8, reps: 16 }) > worth('split-squat', { weight: 10, reps: 5 }));
});

test('a workout’s level is its three best sets; at the top of the reps asked for, or easy on every set, it shows no limit', () => {
  const sets = (...list) => list.map(([weight, reps, rir = null]) => ({ weight, reps, rir }));
  const of = (...list) => levelOf({ ex: 'db-bench', high: 12 }, sets(...list));
  assert.equal(of([30, 0], [30, 0], [30, 0], [10, 0]).level, 30);
  assert.deepEqual([of([20, 12], [20, 12]).told, of([20, 12], [20, 11]).told, of([20, 12, 0], [20, 12]).told], [true, false, false]);
  assert.deepEqual([of([20, 8, 3], [20, 8, 4]).told, of([20, 8, 3], [20, 8, 2]).told, of([20, 8, 3], [20, 8]).told], [true, false, false]);
});

test('up is three in a hundred over the first time; a stall needs four workouts with no better one and one before them', () => {
  assert.deepEqual(trendOf(runs(100)), { since: null, lately: null, up: false, stalled: false });
  assert.deepEqual([trendOf(runs(100, 103.1)).up, trendOf(runs(100, 102.9)).up], [true, false]);
  assert.equal(trendOf(runs(...Array(STALL).fill(100))).stalled, false);
  assert.equal(trendOf(runs(...Array(STALL + 1).fill(100))).stalled, true);
  assert.equal(trendOf(runs(100, 100, 101, 100, 100)).stalled, false, 'one better one');
  assert.equal(trendOf(runs(90, 110, 100, 100, 101, 101)).stalled, false, 'the one high day long ago was a good day, and it is over the days around it');
  assert.equal(trendOf([...runs(100, 100, 100, 100), { level: 100, told: true }]).stalled, false);
  assert.deepEqual([trendOf(runs(80, 100, 100, 100, 100, 100, 100)).up, trendOf(runs(80, 100, 100, 100, 100, 100, 100)).stalled], [false, true], 'a stall is said, though it is over its first time');
});

test('all together: too early until half the lifts have something, then going up, no clear gain, or none', () => {
  const lifts = (lately, since = 0.2, n = 10) => Array.from({ length: 10 }, (_, i) => ({ since, lately: i < n ? lately : null }));
  assert.equal(together(lifts(OVERALL.flat)).state, 'no');
  assert.equal(together(lifts(OVERALL.flat + 0.001)).state, 'unclear');
  assert.equal(together(lifts(OVERALL.upLately + 0.001)).state, 'yes');
  assert.equal(together(lifts(0, 0.2, 5)).state, 'no', 'half is enough');
  assert.equal(together(lifts(0, 0.2, 4)).state, 'yes', 'under half it goes by the first time');
  assert.equal(together(lifts(0, OVERALL.up - 0.001, 4)).state, 'early');
  assert.equal(together([]).state, 'early');
});

const row = (day, sets, over = {}) => ({ ...madeUpRow('u4a', T0 + day * DAY, (it) => (sets[it.ex] ? { weight: sets[it.ex][0], reps: sets[it.ex][1] } : { weight: 5, reps: 5 })), ...over });
const names = (b) => b.beats.map((x) => x.ex);

test('the lifts he beat: more reps or more weight than the same set last time, the most gained first', () => {
  const b = beaten([row(0, { 'db-bench': [45, 8], row: [30, 10] }), row(7, { 'db-bench': [45, 10], row: [35, 10] })], T0 + 8 * DAY);
  assert.deepEqual(names(b), ['row', 'db-bench']);
  assert.deepEqual(b.beats[1], { ex: 'db-bench', load: 'each', did: { weight: 45, reps: 10 }, last: { weight: 45, reps: 8 } });
  assert.equal(b.at, T0 + 7 * DAY);
});

test('a heavier weight for so few reps that it is worth less is a step in the plan, not a beat', () => {
  assert.deepEqual(names(beaten([row(0, { 'db-bench': [20, 12] }), row(7, { 'db-bench': [22.5, 7] })], T0 + 8 * DAY)), []);
  assert.deepEqual(names(beaten([row(0, { 'db-bench': [20, 12] }), row(7, { 'db-bench': [22.5, 9] })], T0 + 8 * DAY)), ['db-bench']);
});

test('nothing beaten: a first time has nothing to beat, an older beat still shows with its day, two weeks on it is no news', () => {
  const [a, b, c] = [row(0, { 'db-bench': [45, 8] }), row(7, { 'db-bench': [45, 10] }), row(14, { 'db-bench': [45, 9] })];
  assert.deepEqual(beaten([a], T0 + DAY), { at: null, beats: [], tried: 0, workouts: 0 });
  assert.equal(beaten([a, b, c], T0 + 15 * DAY).at, b.at);
  const late = beaten([a, b, c], T0 + 22 * DAY);
  assert.deepEqual([late.at, late.workouts, late.tried > 0], [null, 1, true]);
  assert.equal(beaten([a, { ...b, discarded: 1 }], T0 + 8 * DAY).at, null);
});
