import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT } from '../../src/strength/library.js';
import { nextTime, nextForWorkout, liftUpdates, ceilingStage, CEILING } from '../../src/strength/progression.js';
import { EXERCISES } from '../../src/strength/library.js';

const kit = DEFAULT_KIT;
const squat = { ex: 'goblet-squat', sets: 3, low: 8, high: 12, reps: 10, weight: 35 };
const curl = { ex: 'curl', sets: 3, low: 8, high: 12, reps: 10, weight: 15 };
const sets = (reps, rir, weight = 35) => reps.map((r, k) => ({ reps: r, rir: Array.isArray(rir) ? rir[k] : rir, weight }));

test('every set at the top (12) with 2 left: up to the next dumbbell setting, back to the bottom (8)', () => {
  assert.deepEqual(nextTime(squat, sets([12, 12, 12], 2), kit), { action: 'up', weight: 40, reps: 8, from: 35 });
});

test('the step is the real dumbbell step: 2.5 lb up to 25, then 5 lb (Bowflex 552 settings)', () => {
  assert.equal(nextTime({ ...squat, weight: 22.5 }, sets([12, 12, 12], 2, 22.5), kit).weight, 25);
  assert.equal(nextTime({ ...squat, weight: 25 }, sets([12, 12, 12], 2, 25), kit).weight, 30);
  assert.equal(nextTime({ ...squat, weight: 50 }, sets([12, 12, 12], 2, 50), kit).weight, 52.5);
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
  assert.equal(nextTime({ ...curl, last: 'again' }, sets([12, 12, 12], 0, 15), kit).action, 'up');
});

test('no answer for reps in reserve does not block a raise (the guess is noisy anyway)', () => {
  assert.equal(nextTime(squat, sets([12, 12, 12], null), kit).action, 'up');
});

test('reps above the top count as the top', () => {
  assert.equal(nextTime(squat, sets([14, 13, 12], 2), kit).action, 'up');
});

test('hold aims one rep above the fewest done, not the most', () => {
  assert.equal(nextTime(squat, sets([10, 9, 9], 2), kit).reps, 10);
});

test('hold aims at least the bottom of the range, at most the top', () => {
  assert.equal(nextTime(squat, sets([5, 4, 4], 0), kit).reps, 8);
  assert.equal(nextTime(squat, sets([12, 12, 12], 0), kit).reps, 12);
});

test('the EZ bar climbs by plate pairs and skips totals one plate of each size cannot make', () => {
  const rdl = { ex: 'ez-rdl', sets: 3, low: 8, high: 12, reps: 10, weight: 85 };
  assert.equal(nextTime(rdl, sets([12, 12, 12], 2, 85), kit).weight, 90);
  // 20 lb bar + 17.5 a side = 55; 20 a side can't be made (no second 10), so the next is 25 a side = 70
  assert.equal(nextTime({ ...rdl, weight: 55 }, sets([12, 12, 12], 2, 55), kit).weight, 70);
});

test('bands climb lighter → heavier → both', () => {
  const pa = { ex: 'band-pull-apart', sets: 2, low: 15, high: 20, reps: 18, weight: 1 };
  assert.equal(nextTime(pa, sets([20, 20], 1, 1), kit).weight, 2);
  assert.equal(nextTime(pa, sets([20, 20], 1, 2), kit).weight, 3);
  assert.equal(nextTime(pa, sets([20, 20], 1, 3), kit).action, 'max');
});

const bench = { ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 52.5 };
const top = (it) => sets(Array(it.sets).fill(it.high), 2, 52.5);

test('ceiling rung 1: at 52.5 lb with every set at 12, the range widens to 20, same weight, one more rep', () => {
  const n = nextTime(bench, top(bench), kit);
  assert.deepEqual(n, { action: 'max', weight: 52.5, from: 52.5, stage: 'reps', reps: 13, high: CEILING.high });
});

test('ceiling rung 2: at the top of the widened range, lower over 3 s, back to the bottom', () => {
  const it = { ...bench, high: 20 };
  const n = nextTime(it, top(it), kit);
  assert.equal(n.stage, 'tempo');
  assert.equal(n.reps, 8);
  assert.equal(n.weight, 52.5);
});

test('ceiling rung 3: with slow lowering topped too, move to the harder lift at a guessed start', () => {
  const it = { ...bench, ex: 'rdl', high: 20, tempo: true };
  const n = nextTime(it, top(it), kit);
  assert.equal(n.stage, 'harder');
  assert.equal(n.to, 'ez-rdl');
  assert.equal(n.toLoad, 'ez');
  assert.equal(n.weight, 90, '2 × 52.5 × 0.9 = 94.5, down to a total the plates can make');
  assert.equal(nextTime({ ...it, ex: 'rfe-split-squat' }, top(it), kit).to, 'rfe-1half', 'split squats go to 1½ reps, same dumbbells');
  assert.equal(nextTime({ ...it, ex: 'rfe-split-squat' }, top(it), kit).weight, 52.5);
});

test('ceiling rung 4: no harder lift, add a set (up to 5), then hold', () => {
  const raise = { ex: 'lateral-raise', sets: 3, low: 12, high: 20, reps: 16, weight: 52.5, tempo: true };
  assert.equal(nextTime(raise, top(raise), kit).stage, 'set');
  assert.equal(ceilingStage({ ...raise, sets: 5 }, EXERCISES['lateral-raise']), 'done');
});

test('a ceiling lift never stalls silently: every program lift at its top has a next move', () => {
  for (const ex of Object.values(EXERCISES)) {
    const s = ceilingStage({ sets: 3, high: 12, tempo: false }, ex);
    assert.equal(s, 'reps', ex.id);
    if (ex.harder) assert.ok(EXERCISES[ex.harder], `${ex.id} → ${ex.harder}`);
  }
});

test('the raise starts from the weight actually lifted on the last set', () => {
  assert.equal(nextTime(squat, sets([12, 12, 12], 2, 40), kit).weight, 45);
  const mixed = [35, 35, 40].map((w) => ({ reps: 12, rir: 2, weight: w }));
  assert.deepEqual(nextTime(squat, mixed, kit), { action: 'up', weight: 45, reps: 8, from: 40 });
});

test('liftUpdates: kept per lift; a lift not done is left alone; guesses become real', () => {
  const w = { items: [{ ...squat, guess: true }, curl] };
  const log = sets([12, 12, 12], 2).map((s) => ({ ...s, kind: 'work', ex: 'goblet-squat' }));
  const up = liftUpdates(w, nextForWorkout(w, log, kit), {});
  assert.deepEqual(up, { 'goblet-squat': { weight: 40, reps: 8, tempo: false, guess: false, last: 'up' } });
});

test('liftUpdates: ceiling rungs are kept (widened top, tempo, added sets) and a harder move leaves a pointer', () => {
  const w1 = { items: [bench] };
  const log = (it) => top(it).map((s) => ({ ...s, kind: 'work', ex: it.ex }));
  assert.equal(liftUpdates(w1, nextForWorkout(w1, log(bench), kit), {})['db-bench'].high, 20);
  const it2 = { ...bench, high: 20, slotHigh: 12 };
  assert.equal(liftUpdates({ items: [it2] }, nextForWorkout({ items: [it2] }, log(it2), kit), {})['db-bench'].tempo, true);
  const it3 = { ...bench, ex: 'rdl', high: 20, slotHigh: 12, tempo: true };
  const up3 = liftUpdates({ items: [it3] }, nextForWorkout({ items: [it3] }, log(it3), kit), {});
  assert.equal(up3.rdl.to, 'ez-rdl');
  assert.deepEqual(up3['ez-rdl'], { weight: 90, reps: 8, tempo: false, guess: true, last: 'harder' });
  const raise = { ex: 'lateral-raise', sets: 3, low: 12, high: 20, reps: 16, weight: 52.5, tempo: true };
  assert.equal(liftUpdates({ items: [raise] }, nextForWorkout({ items: [raise] }, log(raise), kit), {})['lateral-raise'].addSets, 1);
});

test('warm-up sets are not counted', () => {
  const log = [{ kind: 'warmup', ex: 'goblet-squat', reps: 5, weight: 15, rir: null }, ...sets([12, 12, 12], 2).map((s) => ({ ...s, kind: 'work', ex: 'goblet-squat' }))];
  assert.equal(nextForWorkout({ items: [squat] }, log, kit)[0].action, 'up');
});
