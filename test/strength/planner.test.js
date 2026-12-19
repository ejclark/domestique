import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT } from '../../src/strength/library.js';
import { resolveDay } from '../../src/strength/program.js';
import { buildSteps, estimates, estimateSec, TIMING, groups, restText } from '../../src/strength/planner.js';

const kit = DEFAULT_KIT;
const order = (steps) => steps.filter((s) => s.kind === 'work').map((s) => `${s.ex}${s.set}`);
const dayA = resolveDay('f3a', { kit });

test('straight sets: every set of a lift, then the next, 90 s rests, none after the last', () => {
  const steps = buildSteps(dayA, { kit, warmup: false });
  assert.deepEqual(order(steps).slice(0, 4), ['rfe-split-squat1', 'rfe-split-squat2', 'rfe-split-squat3', 'row1']);
  assert.ok(steps.slice(0, -1).every((s) => s.restSec === 90));
  assert.equal(steps.at(-1).restSec, 0);
});

test('supersets alternate the pair: A1 B1 A2 B2 A3 B3, a 15 s move after A, 75 s shared rest after B', () => {
  const steps = buildSteps(dayA, { kit, warmup: false, superset: true });
  assert.deepEqual(order(steps).slice(0, 6), ['rfe-split-squat1', 'row1', 'rfe-split-squat2', 'row2', 'rfe-split-squat3', 'row3']);
  assert.equal(steps[0].restSec, TIMING.MOVE);
  assert.equal(steps[0].pair, 'A');
  assert.equal(steps[1].restSec, TIMING.ROUND_REST);
  assert.equal(steps[1].pair, 'B');
  assert.equal(steps.at(-1).restSec, 0);
});

test('a pair with unequal sets finishes the longer one with full rests', () => {
  const w = { items: [{ ...dayA.items[0], sets: 3 }, { ...dayA.items[1], sets: 2 }] };
  const steps = buildSteps(w, { kit, warmup: false, superset: true });
  assert.deepEqual(order(steps), ['rfe-split-squat1', 'row1', 'rfe-split-squat2', 'row2', 'rfe-split-squat3']);
  assert.equal(steps[2].restSec, TIMING.MOVE);
  assert.equal(steps.at(-1).restSec, 0);
});

test('an odd item out runs as straight sets', () => {
  assert.deepEqual(groups([1, 2, 3], true), [[1, 2], [3]]);
  assert.deepEqual(groups([1, 2, 3], false), [[1], [2], [3]]);
});

test('warm-up: two light sets of the first lift at about 50% and 75%, rounded down to a real dumbbell setting', () => {
  const steps = buildSteps(dayA, { kit });
  // 15 lb: 50% = 7.5 is a setting; 75% = 11.25 rounds down to 10 (the 552 steps 2.5 lb to 25)
  assert.deepEqual(steps.slice(0, 2).map((s) => [s.kind, s.weight, s.reps, s.side]), [['warmup', 7.5, 8, true], ['warmup', 10, 5, true]]);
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

test('setup time: a minute each time a new lift (or a new pair) starts, not between rounds', () => {
  const two = { items: [{ ...dayA.items[0], sets: 1 }, { ...dayA.items[1], sets: 1 }] };
  const straight = buildSteps(two, { kit, warmup: false });
  assert.equal(estimateSec(straight), 2 * TIMING.SET_SEC + TIMING.REST_STRAIGHT + TIMING.SETUP);
  const pair = buildSteps(two, { kit, warmup: false, superset: true });
  assert.equal(estimateSec(pair), 2 * TIMING.SET_SEC + TIMING.MOVE, 'the B lift of a pair shares the pair setup');
});

test('Day A: about 56 min straight, about 36 with supersets (supersets cut about a third)', () => {
  const e = estimates(dayA, kit);
  assert.equal(e.straight, 56);
  assert.equal(e.superset, 36);
  assert.equal(e.sets, 22);
  const cut = 1 - e.superset / e.straight;
  assert.ok(cut > 0.25 && cut < 0.45, `cut ${cut}`);
});

test('rest words for the plain list', () => {
  assert.equal(restText([1, 2], true), 'rest 15 s between, 75 s after each pair');
  assert.equal(restText([1], true), 'rest 90 s between sets');
  assert.equal(restText([1, 2], false), 'rest 90 s between sets');
});
