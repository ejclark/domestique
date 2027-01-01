/**
 * Job 2 of the lifting plan: "I feel great today." Does the coach name a big jump before it is taken, and keep quiet on an
 * ordinary day? The days are in test/strength/limits-cases.ts, written before the rule.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextForWorkout } from '../../src/strength/progression.js';
import { SPEAK, QUIET } from '../strength/limits-cases.js';
import { walk } from '../strength/limits-lifter.js';
import { DEFAULT_KIT as kit } from '../../src/strength/library.js';

for (const c of SPEAK) {
  test(`speaks up: ${c.name}`, async () => {
    const all = (await walk(c)).at(-1).said;
    const said = all.filter((x) => x.why !== 'more');
    assert.deepEqual(said.map((x) => x.why), Array(c.times ?? 1).fill(c.why));
    assert.ok(all.filter((x) => x.extra).length <= 1, 'two easy sets are offered once a workout at most');
    assert.ok(said.every((x) => x.to == null || !x.extra), 'and never inside the question about a weight');
    for (const x of said) assert.ok(x.line.split(' ').length <= 26, `short enough to hear: ${x.line}`);
  });
}

for (const c of QUIET) {
  test(`stays quiet: ${c.name}`, async () => {
    const days = await walk(c);
    const { said, opens, ended } = days.at(-1);
    assert.deepEqual(said.map((x) => x.line), []);
    c.days.forEach((d, i) => { if (d.quiet) assert.deepEqual(days[i].said, []); });
    for (const [ex, lb] of Object.entries(c.opens ?? {})) assert.equal(opens[ex], lb, `${ex} opens at`);
    for (const [ex, lb] of Object.entries(c.gets ?? {})) assert.equal(ended[ex], lb, `${ex} ends at what was asked for`);
  });
}

test('Q: "My last set went as far as it should, 1 left. Am I held back for it?" No. Hard early sets, a set with nothing left, and a missed range still hold', () => {
  const item = (ex, weight) => ({ ex, low: 8, high: 12, reps: 12, weight, sets: 3, rir: [2, 3], assume: true }); // keeps 2 to 3 on the other sets
  const sets = (ex, weight, left, reps = 12) => left.map((rir, k) => ({ kind: 'work', ex, set: k + 1, weight, reps: k === 2 ? reps : 12, rir }));
  const items = [item('db-bench', 20), item('close-press', 12.5)]; // two lifts for the same part, each to 1 left at the end
  const next = (left, reps ) => nextForWorkout({ items }, items.flatMap((it) => sets(it.ex, it.weight, left, reps)), kit).map((n) => n.why ?? n.action);
  assert.deepEqual(next([3, 2, 1]), ['up', 'again'], 'the small lift reaches the top once more first');
  assert.deepEqual(next([2, 1, 1]), ['too-close', 'too-close'], 'an earlier set');
  assert.deepEqual(next([2, 2, 0]), ['too-close', 'too-close'], 'nothing left');
  assert.deepEqual(next([3, 2, 1], 7), ['short', 'short'], 'missed the range');
});
