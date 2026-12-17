/** Tests for the chart's scaling helpers. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { yFor, rangeFor } from '../src/chart.js';

test('top of range maps to the top padding, bottom to the bottom', () => {
  assert.equal(yFor(200, 100, 200, 100, 0), 0);
  assert.equal(yFor(100, 100, 200, 100, 0), 100);
  assert.equal(yFor(500, 100, 200, 100, 0), 0, 'clamped');
});

test('range keeps the band and all points on screen', () => {
  const [lo, hi] = rangeFor([120, 190, null], [90, 180], [150, 160]);
  assert.ok(lo <= 90 && hi >= 190);
});
