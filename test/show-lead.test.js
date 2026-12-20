/** The show's opening line promises only the intervals it plays (P-236). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { showReps, ShowRide, SHOW_SEC } from '../src/show.js';
import { demoLead } from '../src/workout.js';

test('the show plays two of the quick plan\'s three intervals, and says so', () => {
  assert.equal(showReps(), 2);
  assert.equal(new ShowRide().played, 2);
  assert.equal(demoLead(3, showReps()), 'Quick demo, the first 2 of 3 short intervals. ');
});

test('Simulate (no early stop) still names the whole quick plan', () => {
  assert.equal(demoLead(3), 'Quick demo, 3 short intervals. ');
  assert.equal(demoLead(3, 3), 'Quick demo, 3 short intervals. ');
});

test('a longer show would promise more', () => {
  assert.equal(showReps(SHOW_SEC + 60), 3);
});
