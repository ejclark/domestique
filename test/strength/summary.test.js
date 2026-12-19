import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT } from '../../src/strength/library.js';
import { summarize } from '../../src/strength/summary.js';

const w = { name: 'Test', items: [
  { ex: 'goblet-squat', sets: 2, low: 8, high: 12, reps: 12, weight: 35 },
  { ex: 'push-up', sets: 2, low: 8, high: 12, reps: 10, weight: 0 },
  { ex: 'curl', sets: 2, low: 8, high: 12, reps: 10, weight: 15 },
] };
const log = [
  { kind: 'warmup', ex: 'goblet-squat', reps: 8, weight: 15, rir: null },
  { kind: 'work', ex: 'goblet-squat', reps: 12, weight: 35, rir: 2 },
  { kind: 'work', ex: 'goblet-squat', reps: 12, weight: 35, rir: 2 },
  { kind: 'work', ex: 'push-up', reps: 10, weight: 0, rir: 1 },
  { kind: 'work', ex: 'push-up', reps: 9, weight: 0, rir: null },
];

test('summary: time, sets, reps, and what goes up next time', () => {
  const s = summarize(w, log, DEFAULT_KIT, { startedAt: 0, endedAt: 26.6 * 60000, setsPlanned: 6 });
  assert.equal(s.minutes, 27);
  assert.equal(s.setsDone, 4);
  assert.equal(s.reps, 43, 'warm-up reps not counted');
  assert.equal(s.upCount, 1);
  assert.equal(s.lifts[0].sets, '2 × 12, 12 at 35 lb dumbbell');
  assert.match(s.lifts[0].nextText, /Up next time: 35 lb dumbbell → 40 lb dumbbell/);
  assert.equal(s.lifts[1].sets, '2 × 10, 9 at bodyweight');
  assert.equal(s.lifts[1].rir, '1');
  assert.match(s.lifts[1].nextText, /Same weight.*aim for 10 reps: not every set reached 12/);
  assert.equal(s.lifts[2].sets, 'not done');
  assert.equal(s.lifts[2].nextText, 'Not done this time');
});

test('a short workout still says at least 1 minute', () => {
  assert.equal(summarize(w, [], DEFAULT_KIT, { startedAt: 0, endedAt: 5000, setsPlanned: 6 }).minutes, 1);
});
