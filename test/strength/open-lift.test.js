import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backLine, isCold, reopen } from '../../src/strength/open-lift.js';

const work = (set) => ({ kind: 'work', ex: 'curl', name: 'Curl', load: 'each', set, of: 2, reps: 10, weight: 15, rir: [2, 3], restSec: 60 });
const open = { savedAt: 0, workout: { name: 'Incline and curls', items: [] }, session: { steps: [work(1), work(2)], phase: 'rest', i: 0, log: [], startedAt: 0, restSec: 60, restEnd: 60000 } };
const left = (now) => { const s = reopen(open, now); return (s.restEnd - now) / 1000; };

test('three hours away: a light set first, and a rest long enough for it', () => {
  const now = 3 * 3600 * 1000;
  assert.equal(isCold(open, now), true);
  assert.equal(backLine(open, now), 'Back in Incline and curls. Do a light set first.');
  assert.equal(left(now), 120);
});

test('ten minutes away: on where they left it, after a short rest', () => {
  const now = 10 * 60000;
  assert.equal(backLine(open, now), 'Back in Incline and curls, where you left it.');
  assert.equal(left(now), 30);
});
