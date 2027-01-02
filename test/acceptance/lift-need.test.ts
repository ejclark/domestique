/** What a workout needs, seen before Start: each piece once, which band, and how the weights go up. Made-up lifter. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.ts';
import { SPLITS, resolveDay } from '../../src/strength/program.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { ladder, needs, needsSaid } from '../../src/strength/need.ts';

const L = (weight: number, reps: number) => ({ weight, reps, guess: false, last: 'up' });
const LIFTS = { 'db-bench': L(35, 9), row: L(35, 10), 'close-press': L(20, 11), 'hammer-curl': L(17.5, 10), 'lateral-raise': L(8, 15) };
const stepsOf = (id: string) => buildSteps(resolveDay(id, { kit: DEFAULT_KIT, lifts: LIFTS }), { superset: true, kit: DEFAULT_KIT }) as Parameters<typeof needs>[0];

test('Q: What do I get out before I start, and which weights does it take?', () => {
  const list = needs(stepsOf('u4a'), DEFAULT_KIT), by = (id: string) => list.find((p) => p.id === id);
  assert.equal(list[0].name, 'Bench');
  assert.deepEqual(by('dials')?.weights, [17.5, 25, 35, 20], 'in the order the dials are turned, each once');
  assert.deepEqual(by('fixed')?.weights, [8], 'the fixed pair stands beside the adjustable one, by its own weight');
  assert.match(needsSaid(list), /^Bench\. Dials: 17\.5, 25, 35, 20 pounds\. Fixed: 8 pounds\./);
});

test('Q: A band caught me off guard halfway. Does every day with a band say so up front, and which?', () => {
  let bands = 0;
  for (const { days } of Object.values(SPLITS)) for (const id of days) {
    const steps = stepsOf(id), want = new Set(steps.filter((s) => s.load === 'band').map((s) => s.weight));
    const got = needs(steps, DEFAULT_KIT).filter((p) => p.id === 'band').map((p) => p.name);
    assert.equal(got.length, want.size, id);
    assert.ok(got.every((n) => /^(Medium|Heavy|Both) bands?$/.test(n)), `${id}: ${got}`);
    bands += want.size;
  }
  assert.ok(bands > 0);
});

test('Q: Does it leave anything out? Every weight and every piece of every day is on it', () => {
  for (const { days } of Object.values(SPLITS)) for (const id of days) {
    const steps = stepsOf(id), list = needs(steps, DEFAULT_KIT), weights = new Set(list.flatMap((p) => p.weights));
    for (const s of steps) if (['each', 'one', 'ez'].includes(s.load) && s.weight) assert.ok(weights.has(s.weight), `${id}: ${s.ex} ${s.weight}`);
    for (const s of steps) if (EXERCISES[s.ex].kit.includes('bench')) assert.equal(list[0].id, 'bench', id);
  }
});

test('Q: How do the weights step up to my working set? A lift with one weight has no steps', () => {
  assert.deepEqual(ladder(stepsOf('u4a'), 'db-bench'), [17.5, 25, 35]);
  assert.deepEqual(ladder(stepsOf('u4a'), 'row'), []);
});
