/** Tests for today's load against the rider's own recent average: every border. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyAverage, relativeLoad, relativeText, WINDOW_DAYS, MIN_DAYS } from '../src/relative-load.js';

const DAY = 86400000;
const now = Date.parse('2026-12-19T18:00:00Z');

test('the window is 42 days, and two weeks of history is the least that counts', () => {
  assert.equal(WINDOW_DAYS, 42);
  assert.equal(MIN_DAYS, 14);
  assert.equal(dailyAverage([{ at: now - 13 * DAY, load: 70 }], now), null);
  assert.deepEqual(dailyAverage([{ at: now - 14 * DAY, load: 70 }], now), { perDay: 5, days: 14 });
});

test('rides older than 42 days, in the future, or without a load are left out', () => {
  const rides = [{ at: now - 43 * DAY, load: 999 }, { at: now - 42 * DAY, load: 84 }, { at: now + DAY, load: 999 }, { at: now - DAY, load: null }];
  assert.deepEqual(dailyAverage(rides, now), { perDay: 2, days: 42 });
  assert.equal(dailyAverage([], now), null);
});

test('a partial day rounds up to a whole day', () => {
  assert.deepEqual(dailyAverage([{ at: now - 14.2 * DAY, load: 150 }], now), { perDay: 10, days: 15 });
});

test('borders sit halfway between Friel targets', () => {
  const avg = { perDay: 100, days: 42 };
  assert.equal(relativeLoad(99, avg).kind, 'easy');
  assert.equal(relativeLoad(100, avg).kind, 'moderate');
  assert.equal(relativeLoad(137, avg).kind, 'moderate');
  assert.equal(relativeLoad(138, avg).kind, 'hard');
  assert.equal(relativeLoad(200, avg).kind, 'hard');
  assert.equal(relativeLoad(201, avg).kind, 'beyond');
});

test('no comparison without a load or an average', () => {
  assert.equal(relativeLoad(null, { perDay: 50, days: 42 }), null);
  assert.equal(relativeLoad(50, null), null);
  assert.equal(relativeLoad(50, { perDay: 0, days: 42 }), null);
  assert.equal(relativeText(null), '');
});

test('each kind has its own words, with the ratio and the average', () => {
  const avg = { perDay: 40, days: 20 };
  const texts = [20, 45, 70, 100].map((l) => relativeText(relativeLoad(l, avg)));
  assert.equal(new Set(texts).size, 4);
  assert.match(texts[0], /^For you, an easy ride: 0\.5 times your daily average load over the last 20 days \(40\)\. Friel puts an easy one at about 0\.75 times\.$/);
  assert.match(texts[1], /^For you, a moderate ride: .*a moderate one at about 1\.25 times/);
  assert.match(texts[2], /^For you, a hard ride: .*a hard one at 1\.5 to 2 times/);
  assert.match(texts[3], /^For you, more than a hard ride: /);
});

test('edges: a ride at this very moment is not past, the average rounds to the nearest, an average of 1 counts', () => {
  assert.equal(dailyAverage([{ at: now - 20 * DAY, load: 999 }, { at: now, load: 999 }], now).perDay, 50);
  assert.equal(dailyAverage([{ at: now - 14 * DAY, load: 20 }], now).perDay, 1); // 1.43
  assert.equal(dailyAverage([{ at: now - 14 * DAY, load: 21 }], now).perDay, 2); // 1.5
  assert.equal(relativeLoad(2, { perDay: 1, days: 14 }).kind, 'hard');
  assert.equal(relativeLoad(137.5, { perDay: 100, days: 42 }).kind, 'hard'); // 1.375 is the border
});
