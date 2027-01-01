import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT } from '../../src/strength/library.js';
import { DAYS, resolveDay } from '../../src/strength/program.js';
import { buildSteps, TIMING, groups, restText, workSets } from '../../src/strength/planner.js';
import { CHANGE, planMin, planSec, setSec } from '../../src/strength/pace.js';

const kit = DEFAULT_KIT;
const order = (steps) => steps.filter((s) => s.kind === 'work').map((s) => `${s.ex}${s.set}`);
const dayA = resolveDay('f3a', { kit });

test('straight sets: every set of a lift, then the next, 90 s rests, none after the last', () => {
  const steps = buildSteps(dayA, { kit, warmup: false });
  assert.deepEqual(order(steps).slice(0, 4), ['split-squat1', 'split-squat2', 'split-squat3', 'row1']);
  assert.ok(steps.slice(0, -1).every((s) => s.restSec === 90));
  assert.equal(steps.at(-1).restSec, 0);
});

test('supersets alternate the pair: A1 B1 A2 B2 A3 B3, a 25 s move after A to turn the dials, 75 s shared rest after B', () => {
  const steps = buildSteps(dayA, { kit, warmup: false, superset: true });
  assert.deepEqual(order(steps).slice(0, 6), ['split-squat1', 'row1', 'split-squat2', 'row2', 'split-squat3', 'row3']);
  assert.equal(steps[0].restSec, TIMING.MOVE + TIMING.DIAL, '10 lb each, then one at 20');
  assert.equal(steps[0].pair, 'A');
  assert.equal(steps[1].restSec, TIMING.ROUND_REST);
  assert.equal(steps[1].pair, 'B');
  assert.equal(steps.at(-1).restSec, 0);
});

test('a pair with unequal sets finishes the longer one with full rests', () => {
  const w = { items: [{ ...dayA.items[0], sets: 3 }, { ...dayA.items[1], sets: 2 }] };
  const steps = buildSteps(w, { kit, warmup: false, superset: true });
  assert.deepEqual(order(steps), ['split-squat1', 'row1', 'split-squat2', 'row2', 'split-squat3']);
  assert.equal(steps[2].restSec, TIMING.MOVE + TIMING.DIAL);
  assert.equal(steps.at(-1).restSec, 0);
});

test('an odd item out runs as straight sets', () => {
  assert.deepEqual(groups([1, 2, 3], true), [[1, 2], [3]]);
  assert.deepEqual(groups([1, 2, 3], false), [[1], [2], [3]]);
});

test('warm-up: two light sets of the first lift at about 50% and 75%, rounded down to a real dumbbell setting', () => {
  const steps = buildSteps(dayA, { kit });
  // 10 lb: 50% = 5 is a setting; 75% = 7.5 is one too (the 552 steps 2.5 lb to 25)
  assert.deepEqual(steps.slice(0, 2).map((s) => [s.kind, s.weight, s.reps, s.side]), [['warmup', 5, 8, true], ['warmup', 7.5, 5, true]]);
  assert.equal(steps.filter((s) => s.kind === 'work').length, 22);
});

test('a bodyweight or band first lift gets no warm-up sets', () => {
  for (const ex of ['push-up', 'band-pull-apart']) {
    const w = { items: [{ ex, sets: 3, low: 8, high: 12, reps: 10, weight: 1 }] };
    assert.equal(buildSteps(w, { kit }).filter((s) => s.kind === 'warmup').length, 0, ex);
  }
});

test('work steps carry per-side reps and slow lowering for the screen and voice', () => {
  const w = { items: [{ ...dayA.items[0], tempo: true }] };
  const s = buildSteps(w, { kit, warmup: false })[0];
  assert.equal(s.side, true);
  assert.equal(s.tempo, true);
});

test('a change of lift takes its own time each time a new lift (or a new pair) starts, not between rounds', () => {
  const two = { items: [{ ...dayA.items[0], sets: 1 }, { ...dayA.items[1], sets: 1 }] };
  const sets = (steps) => steps.reduce((t, s) => t + setSec(s), 0);
  const straight = buildSteps(two, { kit, warmup: false });
  const pair = buildSteps(two, { kit, warmup: false, superset: true });
  const over = (steps) => planSec(steps) - sets(steps);
  assert.equal(Math.round(over(straight) - over(pair)), TIMING.REST_STRAIGHT + CHANGE - TIMING.MOVE - TIMING.DIAL, 'the B lift of a pair shares the pair setup');
});

test('Day A: about 64 min straight, about 49 with supersets, and the same sets', () => {
  const [straight, paired] = [false, true].map((superset) => buildSteps(dayA, { kit, superset }));
  assert.deepEqual([planMin(straight), planMin(paired)], [64, 49]);
  assert.deepEqual([workSets(straight), workSets(paired)], [22, 22]);
});

test('rest words for the plain list', () => {
  const pair = (a, wa, b, wb, k = kit) => restText([{ ex: a, weight: wa }, { ex: b, weight: wb }], true, k);
  assert.equal(pair('rdl', 15, 'leg-extension', 10), 'rest 15 s between, 75 s after each pair');
  assert.equal(pair('split-squat', 10, 'row', 20), 'rest 25 s between, 75 s after each pair', 'the dials turn in between');
  assert.equal(pair('db-bench', 20, 'row', 20), 'rest 15 s between, 75 s after each pair', 'same weight');
  assert.equal(pair('db-hip-thrust', 25, 'calf-raise', 20), 'rest 15 s between, 75 s after each pair', 'one dumbbell each');
  assert.equal(pair('cs-row', 20, 'lateral-raise', 8), 'rest 15 s between, 75 s after each pair', 'the fixed pair has no dial');
  assert.equal(pair('cs-row', 20, 'lateral-raise', 8, { ...kit, lightdb: false }), 'rest 25 s between, 75 s after each pair');
  assert.equal(restText([1], true), 'rest 90 s between sets');
  assert.equal(restText([1, 2], false), 'rest 90 s between sets');
});

test('a short day: a small lift done alone rests a minute between its sets; big lifts, pairs, the way to another lift and other days rest as before', () => {
  const small = { ex: 'curl', sets: 3, low: 10, high: 12, reps: 10, weight: 10 };
  const big = { ex: 'row', sets: 2, low: 8, high: 12, reps: 10, weight: 20 };
  const rests = (w, o = {}) => buildSteps(w, { kit: DEFAULT_KIT, warmup: false, ...o }).map((s) => s.restSec);
  assert.deepEqual(rests({ brisk: true, items: [small, big] }), [60, 60, 90, 90, 0]);
  assert.deepEqual(rests({ items: [small, big] }), [90, 90, 90, 90, 0]);
  assert.deepEqual(rests({ brisk: true, items: [small, big, small] }, { superset: true }).slice(-3), [60, 60, 0], 'the one left without a partner');
  assert.deepEqual(rests({ brisk: true, items: [small, big, small] }, { superset: true }).slice(0, -3), rests({ items: [small, big, small] }, { superset: true }).slice(0, -3), 'the pair is the same');
});

test('the four short days are brisk, and no other day is', () => {
  assert.deepEqual(Object.values(DAYS).filter((d) => d.brisk).map((d) => d.id), ['u4a', 'l4a', 'u4b', 'l4b']);
  assert.equal(resolveDay('u4a', { kit: DEFAULT_KIT }).brisk, true, 'and it reaches the workout');
  assert.equal(resolveDay('easy', { kit: DEFAULT_KIT }).brisk, undefined);
});
