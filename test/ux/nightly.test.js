/** The nightly check's drop rule (tools/ux-eval/nightly.mjs). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drops, DROP } from '../../tools/ux-eval/nightly.mjs';

test('a persona losing more than the allowed points of time in band is a drop; within it is not', () => {
  const base = { 'vo2/power': { steady: 74, eager: 39 } };
  assert.equal(DROP, 5);
  assert.deepEqual(drops({ 'vo2/power': { steady: 69, eager: 39 } }, base), []); // exactly 5 down: allowed
  assert.deepEqual(drops({ 'vo2/power': { steady: 68, eager: 45 } }, base), ['vo2/power steady: time in band 74% → 68%']);
  assert.deepEqual(drops({}, base), ['vo2/power steady: time in band 74% → -%', 'vo2/power eager: time in band 39% → -%']);
});
