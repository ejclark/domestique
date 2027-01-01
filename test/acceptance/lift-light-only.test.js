/**
 * "It went well twice, so the page puts me on the next dumbbell up." For the overhead triceps extension the next one is an adjustable
 * one, long enough to hit the pad on the way down and the head on the way up. It stays on the light fixed dumbbells, and the
 * reps climb. Made-up numbers only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';
import { DEFAULT_KIT as kit, EXERCISES, hasKit, nextWeight, weightsFor } from '../../src/strength/library.js';
import { resolveDay } from '../../src/strength/program.js';
import { liftUpdates, nextForWorkout } from '../../src/strength/progression.js';
import { backupOf, swapItem } from '../../src/strength/swap.js';
import { nextText } from '../../src/strength/words.js';

const ex = EXERCISES.triceps;
const thursday = (o = {}) => resolveDay('u4b', { kit, ...o });
const mine = (o) => thursday(o).items.find((i) => i.ex === 'triceps');

test('Q: Every rep, every time, for a season. Does it ever hand me a dumbbell that hits my head?', () => {
  let lifts        = {};
  const seen = [];
  for (let n = 0; n < 24; n += 1) {
    const it = mine({ lifts });
    seen.push(it.weight);
    const log = Array.from({ length: it.sets }, () => ({ kind: 'work', ex: 'triceps', reps: it.high + 4, weight: it.weight, rir: 4 }));
    lifts = { ...lifts, ...liftUpdates({ items: [it] }, nextForWorkout({ items: [it] }, log, kit), {}) };
  }
  assert.deepEqual([...new Set(seen)], [8]);
  assert.ok(lifts.triceps.high === 20, 'the reps go up instead');
});

test('Q: What does it say after a good one? More reps, not more weight', () => {
  const it = mine({ lifts: { triceps: { weight: 8, reps: 15, guess: false, last: 'again' } } });
  const [n] = nextForWorkout({ items: [it] }, [1, 2, 3].map(() => ({ kind: 'work', ex: 'triceps', reps: 15, weight: 8, rir: 2 })), kit);
  assert.deepEqual([n.action, n.stage, n.weight, n.high], ['max', 'reps', 8, 20]);
  assert.match(nextText(n, { ...ex, high: it.high }), /reps/);
});

test('Q: An older version already moved me up, or I said I press a lot. Does that get round it?', () => {
  assert.equal(mine({ lifts: { triceps: { weight: 10, reps: 12, guess: false } } }).weight, 8);
  assert.equal(mine({ told: { 'db-bench': 50 } }).weight, 8);
  assert.equal(nextWeight(ex, kit, 8), null);
  assert.deepEqual(weightsFor(ex, kit), [8]);
});

test('Q: I ask for ten out loud', async () => {
  const g = gym({ workout: { name: 'T', items: [{ ...mine({}), sets: 2 }] }, key: null });
  await g.wait(16);
  await g.say('make it ten');
  await g.wait(6);
  assert.equal(g.session.step.weight, 8);
  assert.match(g.last(), /stops at 8 pounds?.*more reps/s);
});

test('Q: And if I have no light dumbbells, or want the other one? The kickback, which an adjustable one fits', () => {
  assert.ok(!hasKit(ex, { ...kit, lightdb: false }));
  assert.ok(thursday({ kit: { ...kit, lightdb: false } }).items.some((i) => i.ex === 'kickback'));
  assert.equal(backupOf('triceps', kit, thursday().items.map((i) => i.ex)), 'kickback');
  const to = swapItem(mine({}), 'kickback', { kit });
  assert.ok(to.weight <= 8 && to.guess);
});
