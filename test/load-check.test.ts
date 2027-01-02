/** Tests for the power-vs-heart-rate load check: both sides of every edge. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCheck, loadCheckText, AGREE_PER_HOUR, MIN_CHECK_MS } from '../src/load-check.ts';

const h = 3600000;
const c = (tss, hr, movingMs = h, hardEfforts = 0) => loadCheck({ tss, hr, movingMs, hardEfforts });

test('agree within one table row an hour, on both sides', () => {
  assert.equal(AGREE_PER_HOUR, 10);
  assert.equal(c(80, 90).kind, 'agree');
  assert.equal(c(80, 70).kind, 'agree');
  assert.equal(c(80, 91).kind, 'hr-high');
  assert.equal(c(80, 69).kind, 'hr-low');
});

test('the gap is per hour: two hours allow twice the gap', () => {
  assert.equal(c(160, 180, 2 * h).kind, 'agree');
  assert.equal(c(160, 181, 2 * h).kind, 'hr-high');
  assert.equal(c(160, 139, 2 * h).kind, 'hr-low');
});

test('heart rate low with efforts above threshold is lag, not a wrong setting', () => {
  assert.equal(c(100, 60, h, 1).kind, 'lags');
  assert.equal(c(100, 60, h, 0).kind, 'hr-low');
  assert.equal(c(60, 100, h, 3).kind, 'hr-high'); // efforts don't explain a high heart rate
});

test('no check without both loads, or under 20 minutes', () => {
  assert.equal(MIN_CHECK_MS, 1200000);
  assert.equal(c(null, 50), null);
  assert.equal(c(50, null), null);
  assert.equal(c(50, 50, MIN_CHECK_MS - 1), null);
  assert.deepEqual(c(50, 50, MIN_CHECK_MS), { hr: 50, kind: 'agree' });
});

test('each kind has its own sentence and the heart-rate number', () => {
  assert.equal(loadCheckText(null), '');
  const texts = (['agree', 'lags', 'hr-low', 'hr-high'] as const).map((kind) => loadCheckText({ hr: 42, kind }));
  assert.equal(new Set(texts).size, 4);
  for (const t of texts) assert.match(t, /42/);
  assert.match(texts[2], /lower than power/);
  assert.match(texts[3], /higher than power/);
  assert.match(texts[1], /lags/);
});
