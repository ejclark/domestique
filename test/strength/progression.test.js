import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT } from '../../src/strength/library.js';
import { nextTime, nextForWorkout, applyNext } from '../../src/strength/progression.js';

const kit = DEFAULT_KIT;
const squat = { ex: 'goblet-squat', low: 8, high: 12, reps: 10, weight: 35 };
const curl = { ex: 'curl', low: 8, high: 12, reps: 10, weight: 15 };
const sets = (reps, rir, weight = 35) => reps.map((r, k) => ({ reps: r, rir: Array.isArray(rir) ? rir[k] : rir, weight }));

test('every set at the top (12) with 2 left: up one dumbbell step, back to the bottom (8)', () => {
  assert.deepEqual(nextTime(squat, sets([12, 12, 12], 2), kit), { action: 'up', weight: 40, reps: 8, from: 35 });
});

test('one set at 11 (one short of the top): hold the weight, aim one rep above the fewest', () => {
  assert.deepEqual(nextTime(squat, sets([12, 12, 11], 2), kit), { action: 'hold', weight: 35, reps: 12, from: 35, why: 'short' });
});

test('top reps but a compound went to failure (0 left, plan 1-3): hold', () => {
  assert.equal(nextTime(squat, sets([12, 12, 12], [2, 1, 0]), kit).action, 'hold');
});

test('edge: 1 left on a compound is still inside the plan, so it goes up', () => {
  assert.equal(nextTime(squat, sets([12, 12, 12], 1), kit).action, 'up');
});

test('isolation lifts may go to 0 left and still go up', () => {
  assert.equal(nextTime(curl, sets([12, 12, 12], 0, 15), kit).action, 'up');
});

test('no answer for reps in reserve does not block a raise (the guess is noisy anyway)', () => {
  assert.equal(nextTime(squat, sets([12, 12, 12], null), kit).action, 'up');
});

test('reps above the top count as the top', () => {
  assert.equal(nextTime(squat, sets([14, 13, 12], 2), kit).action, 'up');
});

test('hold aims at least the bottom of the range, at most the top', () => {
  assert.equal(nextTime(squat, sets([5, 4, 4], 0), kit).reps, 8);
  assert.equal(nextTime(squat, sets([12, 12, 12], 0), kit).reps, 12);
});

test('at the heaviest dumbbell: no step up, say add reps or slow the lowering', () => {
  assert.equal(nextTime({ ...squat, weight: 50 }, sets([12, 12, 12], 2, 50), kit).action, 'max');
  assert.equal(nextTime({ ...squat, weight: 45 }, sets([12, 12, 12], 2, 45), kit).weight, 50);
});

test('bodyweight lifts never get a weight step', () => {
  const pu = { ex: 'pull-up', low: 8, high: 12, reps: 10, weight: 0 };
  assert.equal(nextTime(pu, sets([12, 12, 12], 2, 0), kit).action, 'max');
});

test('the barbell uses its own step', () => {
  const bb = { ex: 'bb-row', low: 8, high: 12, reps: 10, weight: 95 };
  assert.equal(nextTime(bb, sets([12, 12, 12], 2, 95), { ...kit, barStep: 10 }).weight, 105);
});

test('the raise starts from the weight actually lifted on the last set', () => {
  assert.equal(nextTime(squat, sets([12, 12, 12], 2, 40), kit).weight, 45);
  const mixed = [35, 35, 40].map((w) => ({ reps: 12, rir: 2, weight: w }));
  assert.deepEqual(nextTime(squat, mixed, kit), { action: 'up', weight: 45, reps: 8, from: 40 });
});

test('a lift not done this time is left alone', () => {
  const w = { items: [squat, curl] };
  const log = sets([12, 12, 12], 2).map((s) => ({ ...s, kind: 'work', ex: 'goblet-squat' }));
  const next = nextForWorkout(w, log, kit);
  assert.equal(next[1].action, 'none');
  const after = applyNext({ ...w, items: [{ ...squat, guess: true }, curl] }, next);
  assert.equal(after.items[0].weight, 40);
  assert.equal(after.items[0].guess, false);
  assert.equal(after.items[1], curl);
});

test('warm-up sets are not counted', () => {
  const log = [{ kind: 'warmup', ex: 'goblet-squat', reps: 5, weight: 15, rir: null }, ...sets([12, 12, 12], 2).map((s) => ({ ...s, kind: 'work', ex: 'goblet-squat' }))];
  assert.equal(nextForWorkout({ items: [squat] }, log, kit)[0].action, 'up');
});
