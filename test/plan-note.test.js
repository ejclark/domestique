/** Tests for the workout panel's plan note. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('the plan note says who moved the plan, how much and why', async () => {
  const { planNote } = await import('../src/workout.js');
  assert.equal(planNote('up', 4, 'strong'), 'Coach raised the plan 4% after a strong interval');
  assert.equal(planNote('down', 3, 'easier'), 'Coach eased the plan 3% when you chose easier');
  const { choiceWords } = await import('../src/workout.js');
  assert.equal(planNote('up', 2, 'harder', choiceWords('end', 'rest')), 'Coach raised the plan 2% after you cut a rest short');
  assert.equal(choiceWords('extend', 'work'), 'after you added time to an interval');
  assert.equal(planNote('up', 2, undefined), 'Coach raised the plan 2%');
  assert.equal(planNote('flat', 0, 'strong'), '');
  assert.equal(planNote('up', 3, 'easier', 'after you took more rest', -0.03), 'Coach eased the plan 3% after you took more rest \u00b7 now +3% overall');
  assert.equal(planNote('up', 2, 'strong', null, 0.02), 'Coach raised the plan 2% after a strong interval');
});
