import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATES, DEFAULT_KIT, fitKit, EXERCISES } from '../../src/strength/library.js';
import { buildSteps, estimates, TIMING, groups } from '../../src/strength/planner.js';

const kit = DEFAULT_KIT;
const order = (steps) => steps.filter((s) => s.kind === 'work').map((s) => `${s.ex}${s.set}`);

test('straight sets: every set of a lift, then the next, 90 s rests, none after the last', () => {
  const steps = buildSteps(TEMPLATES.q, { kit, warmup: false });
  assert.deepEqual(order(steps).slice(0, 4), ['goblet-squat1', 'goblet-squat2', 'goblet-squat3', 'row1']);
  assert.ok(steps.slice(0, -1).every((s) => s.restSec === 90));
  assert.equal(steps.at(-1).restSec, 0);
});

test('supersets alternate the pair: A1 B1 A2 B2 A3 B3, a 15 s move after A, 75 s shared rest after B', () => {
  const steps = buildSteps(TEMPLATES.a, { kit, warmup: false, superset: true });
  assert.deepEqual(order(steps).slice(0, 6), ['goblet-squat1', 'row1', 'goblet-squat2', 'row2', 'goblet-squat3', 'row3']);
  assert.equal(steps[0].restSec, TIMING.MOVE);
  assert.equal(steps[0].pair, 'A');
  assert.equal(steps[1].restSec, TIMING.ROUND_REST);
  assert.equal(steps[1].pair, 'B');
  assert.equal(steps.at(-1).restSec, 0);
});

test('a pair with unequal sets finishes the longer one with full rests', () => {
  const w = { items: [{ ...TEMPLATES.q.items[0], sets: 3 }, { ...TEMPLATES.q.items[1], sets: 2 }] };
  const steps = buildSteps(w, { kit, warmup: false, superset: true });
  assert.deepEqual(order(steps), ['goblet-squat1', 'row1', 'goblet-squat2', 'row2', 'goblet-squat3']);
  assert.equal(steps[2].restSec, TIMING.MOVE);
  assert.equal(steps.at(-1).restSec, 0);
});

test('an odd item out runs as straight sets', () => {
  assert.deepEqual(groups([1, 2, 3], true), [[1, 2], [3]]);
  assert.deepEqual(groups([1, 2, 3], false), [[1], [2], [3]]);
});

test('warm-up: two light sets of the first lift at about 50% and 75%, rounded down to the dumbbell step', () => {
  const steps = buildSteps(TEMPLATES.a, { kit });
  assert.deepEqual(steps.slice(0, 2).map((s) => [s.kind, s.weight, s.reps]), [['warmup', 15, 8], ['warmup', 25, 5]]);
  assert.equal(steps.filter((s) => s.kind === 'work').length, 18);
});

test('a bodyweight first lift gets no warm-up sets', () => {
  const w = { items: [{ ex: 'push-up', sets: 3, low: 8, high: 12, reps: 10, weight: 0 }] };
  assert.equal(buildSteps(w, { kit }).filter((s) => s.kind === 'warmup').length, 0);
});

test('Full body A: about 40 min straight, about 27 with supersets (supersets cut about a third)', () => {
  const e = estimates(TEMPLATES.a, kit);
  assert.equal(e.straight, 40);
  assert.equal(e.superset, 27);
  assert.equal(e.sets, 18);
  const cut = 1 - e.superset / e.straight;
  assert.ok(cut > 0.25 && cut < 0.45, `cut ${cut}`);
});

test('no bench: bench press becomes a floor press; no pull-up bar: pull-up becomes a one-arm row', () => {
  const k = { ...kit, bench: false, pullup: false };
  assert.equal(fitKit(TEMPLATES.a, k).items[2].ex, 'floor-press');
  const b = fitKit(TEMPLATES.b, k).items[1];
  assert.equal(b.ex, 'row');
  assert.equal(b.swappedFrom, 'pull-up');
  assert.ok(b.weight > 0, 'a row takes a weight');
});

test('no dumbbells and no barbell: everything falls back to bodyweight moves', () => {
  const k = { ...kit, dumbbells: false, barbell: false, bench: false, pullup: false };
  for (const it of fitKit(TEMPLATES.a, k).items) assert.equal(EXERCISES[it.ex].load, 'body', it.ex);
});

test('barbell only: the row becomes a barbell row at a 45 lb starting guess', () => {
  const k = { ...kit, dumbbells: false, barbell: true };
  const row = fitKit(TEMPLATES.a, k).items[1];
  assert.equal(row.ex, 'bb-row');
  assert.equal(row.weight, 45);
  assert.equal(row.guess, true);
});
