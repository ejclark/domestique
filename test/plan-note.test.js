/** Tests for the workout panel's plan note. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('the plan note says who moved the plan, how much and why', async () => {
  const { planNote } = await import('../src/workout.js');
  assert.equal(planNote('up', 4, 'strong'), 'Coach raised the plan 4% after a strong interval');
  assert.equal(planNote('down', 3, 'easier'), 'Coach eased the plan 3% when you chose easier');
  assert.equal(planNote('up', 2, 'harder', 'Go now'), 'Coach raised the plan 2% after you picked "Go now"');
  assert.equal(planNote('up', 2, undefined), 'Coach raised the plan 2%');
  assert.equal(planNote('flat', 0, 'strong'), '');
});
