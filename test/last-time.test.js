/** Tests for racing the last run of the same workout. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastTime, lastTimeText } from '../src/last-time.js';
import { vo2Workout } from '../src/sample-rides.js';

const past = [{ at: 1000, plan: 'A', intervals: [200, 200] }, { at: 3000, plan: 'A', intervals: [210, 190] }, { at: 2000, plan: 'A', intervals: [100, 100] }];

test('picks the newest matching run, not the first in the list', () => {
  assert.equal(lastTime({ plan: 'A', intervals: [205, 195] }, past).at, 3000);
});

test('average difference rounds to the nearest watt', () => {
  assert.equal(lastTime({ plan: 'A', intervals: [211, 191] }, past).avgDiff, 1); // +1, +1
  assert.equal(lastTime({ plan: 'A', intervals: [211, 190] }, past).avgDiff, 1); // +0.5 rounds up
  assert.equal(lastTime({ plan: 'A', intervals: [210, 189] }, past).avgDiff, -0); // -0.5 rounds to 0
});

test('no plan, no intervals, or no past: nothing', () => {
  assert.equal(lastTime({ plan: 'A', intervals: [] }, past), null);
  assert.equal(lastTime(null, past), null);
  assert.equal(lastTime({ plan: 'A', intervals: [1, 2] }, []), null);
  assert.equal(lastTimeText(null), '');
});

test('the workout sample saves one average per effort, in order', () => {
  const { samples, intervals } = vo2Workout(0, 200);
  assert.equal(intervals.length, 5);
  assert.equal(samples.length, 600 + 5 * 360 + 600);
  const first = samples.slice(600, 780).reduce((a, s) => a + s.watts, 0) / 180;
  assert.equal(intervals[0], Math.round(first));
  assert.ok(intervals[0] > intervals[4]); // the efforts ease slightly, as written
});

test('one watt more still reads as more', () => {
  assert.match(lastTimeText(lastTime({ plan: 'A', intervals: [211, 191] }, past), 'UTC'), /1 W more on average\.$/);
  assert.match(lastTimeText(lastTime({ plan: 'A', intervals: [209, 189] }, past), 'UTC'), /1 W less on average\.$/);
});
