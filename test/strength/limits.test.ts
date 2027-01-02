/** The edges of the rule (limits.ts), number by number. The days it is for are in limits-cases.ts. Made-up lifter. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_HISTORY, cameFrom, earned, extraFor, hardAreas, historyOf, reach, shownBy, tooMuch, typedLimit, wentPast } from '../../src/strength/limits.ts';
import { DEFAULT_KIT as kit } from '../../src/strength/library.ts';

const DAY = 86400000;
const NOW = new Date(2030, 0, 7, 12).getTime(); // a Monday
const row = (o = {}) => ({ ex: 'row', kind: 'work', weight: 20, reps: 8, rir: 3, ...o });
const work = (ex, sets) => Array(sets).fill({ ex, kind: 'work' });
const day = (ago, lifts, o = {}) => ({ at: NOW - ago, dayId: 'u4a', name: 'Bench and rows', setsDone: 4, setsPlanned: 4, lifts, ...o });
const lift = (o = {}) => ({ ex: 'row', name: 'One-arm dumbbell row', sets: '10, 10 at 20 lb', done: 2, ...o });

test('a step is earned with 4 or more left at the low end, or when the reps would still fit; never with under 2 left', () => {
  assert.equal(earned(row({ rir: 4 }), 22.5, 8, kit), true);
  assert.equal(earned(row({ rir: 4 }), 25, 12, kit), false);
  assert.equal(earned(row({ rir: 4, reps: 7 }), 22.5, 8, kit), false);
  assert.equal(earned(row({ rir: 2, reps: 12 }), 22.5, 8, kit), true);
  assert.equal(earned(row({ rir: 1, reps: 20 }), 22.5, 8, kit), false);
  assert.equal(earned(row({ rir: null, reps: 20 }), 22.5, 8, kit), false);
  assert.equal(earned(null, 22.5, 8, kit), false);
});

test('two sets with nothing left make a hard day for a part, as 1 or 2 left is on target; one does not, nor a warm-up', () => {
  assert.deepEqual(hardAreas([row({ rir: 0 }), row({ rir: 0 })]), ['back']);
  assert.deepEqual(hardAreas([row({ rir: 0 }), row({ rir: 1 })]), []);
  assert.deepEqual(hardAreas([row({ rir: 0 }), row({ rir: 0, kind: 'warmup' })]), []);
  assert.deepEqual(hardAreas([row({ rir: 0 }), row({ rir: null })]), []);
});

test('how far without a word: one step past what is known, half as much again past a guess', () => {
  assert.equal(reach('row', 20, false, kit), 22.5);
  assert.equal(reach('row', 20, true, kit), 30);
  const ask = (to, o = {}) => tooMuch({ ex: 'row', to, row: null, base: 20, guess: false, up: false, low: 8, steps: [], log: [], history: NO_HISTORY, kit, ...o })?.why ?? null;
  assert.deepEqual([ask(20), ask(22.5), ask(25)], [null, null, 'jump']);
  assert.deepEqual([ask(30, { guess: true }), ask(35, { guess: true })], [null, 'jump']);
  assert.equal(ask(22.5, { up: true, row: row({ rir: 1 }) }), 'jump', 'a second step in a day, not earned');
  assert.equal(ask(22.5, { up: true, row: row({ rir: 4 }) }), null);
  assert.deepEqual([ask(22.5, { code: 'plan' }), ask(22.5, { code: 'day' }), ask(20, { code: 'plan' })], ['plan', 'day', null]);
  const hard = [row({ rir: 0 }), row({ rir: 0 })];
  assert.equal(ask(15, { log: hard }), 'hard');
  const big = { ...NO_HISTORY, most: { back: 4 } };
  assert.deepEqual([ask(22.5, { history: big, steps: work('row', 6) }), ask(22.5, { history: big, steps: work('row', 7) })], [null, 'big']);
  const again = { ...NO_HISTORY, past: { back: NOW - 3 * DAY } };
  assert.deepEqual([ask(22.5, { history: again, row: row({ rir: 3 }) }), ask(22.5, { history: again, row: row({ rir: 4 }) }), ask(22.5, { history: again, row: row({ rir: 4, weight: 22.5 }) })], ['again', null, 'again']);
});

test('the day went past its plan when a set began above it, or a later one stepped above it unearned', () => {
  const item = { weight: 20, low: 8 };
  assert.equal(wentPast([row()], item, kit), false);
  assert.equal(wentPast([row({ weight: 22.5 })], item, kit), true);
  assert.equal(wentPast([row({ rir: 4 }), row({ weight: 22.5 })], item, kit), false, 'earned');
  assert.equal(wentPast([row({ rir: 1 }), row({ weight: 22.5 })], item, kit), true);
  assert.equal(wentPast([row({ weight: 15, rir: 1 }), row()], item, kit), false, 'back up to the plan');
});

test('what the saved days say: the heaviest of 30 days, the biggest day, and which part went past its plan in the last 6', () => {
  const best = (...s) => historyOf(s, NOW).best.row;
  assert.equal(best(day(3 * DAY, [lift({ sets: '10 at 20 lb, 8 at 25 lb' })]), day(5 * DAY, [lift()])), 25);
  assert.equal(best(day(29 * DAY, [lift()])), 20);
  assert.equal(best(day(31 * DAY, [lift()])), undefined);
  assert.equal(best(day(3 * DAY, [lift()], { coached: false })), undefined, 'marked done by hand: no weights to go by');
  assert.equal(best(day(3 * DAY, [lift({ done: 0 })])), undefined);
  const past = (ago) => Object.keys(historyOf([day(ago, [lift({ past: true })])], NOW).past);
  assert.deepEqual([past(3 * DAY), past(5.9 * DAY), past(6.1 * DAY), past(3600000)], [['back'], ['back'], [], []], 'today is judged by today');
  assert.deepEqual(Object.keys(historyOf([day(3 * DAY, [lift()])], NOW).past), []);
});

test('a jump is measured from what they lifted or said, never from our guess', () => {
  assert.deepEqual([cameFrom({ told: true, guess: true }), cameFrom({ guess: true }), cameFrom({ guess: false })], ['said', 'guess', 'lifted']);
  assert.equal(shownBy('row', []), null);
  assert.equal(shownBy('row', [row({ rir: 4 }), row({ rir: null }), row({ kind: 'warmup' }), row({ ex: 'curl' })]), null, 'too light, unrated, warming up, another lift');
  assert.equal(shownBy('row', [row({ rir: 3 }), row({ rir: 0, weight: 25 })]), 25);
  const ask = (o) => tooMuch({ ex: 'row', to: 50, row: null, base: null, guess: true, up: false, low: 8, steps: work('row', 9), log: [], history: { ...NO_HISTORY, most: { back: 2 } }, kit, ...o })?.why ?? null;
  assert.equal(ask({}), null, 'their first word on it is the start, whatever its size');
  assert.equal(ask({ log: [row({ rir: 4 })] }), 'big', 'how much a part has had is no guess');
  assert.equal(ask({ log: [row()], base: 20, history: NO_HISTORY }), 'jump');
});

test('the two easy sets: the one done least this week, never part of today, never where it hurts', () => {
  const word = (steps, week = {}, sore = []) => extraFor(steps, { ...NO_HISTORY, week }, sore)?.word ?? null;
  assert.equal(word(work('row', 2)), 'calves');
  assert.equal(word(work('row', 2), { calves: 3, core: 2 }), 'core');
  assert.equal(word(work('row', 2), {}, ['legs']), 'core');
  assert.equal(word(work('calf-raise-bw', 2)), 'core');
  assert.equal(word(work('calf-raise-bw', 2), {}, ['core']), null);
});

test('typed before Start: a step past the best is kept, two are asked about, and lifts with no weight never are', () => {
  const typed = (lb, was: { weight: number, guess?: boolean } = { weight: 20 }, best = {}) => typedLimit('row', lb, { was, history: { ...NO_HISTORY, best }, kit });
  assert.equal(typed(22.5), null);
  assert.deepEqual([typed(25).from, typed(25).safe, typed(25).line], [20, 22.5, '25 is a big jump from 20.']);
  assert.equal(typed(25, undefined, { row: 22.5 }), null);
  assert.equal(typed(50, { weight: 20, guess: true }), null, 'our guess is no measure');
  assert.equal(typedLimit('push-up', 40, { was: { weight: 0 }, history: NO_HISTORY, kit }), null);
});
