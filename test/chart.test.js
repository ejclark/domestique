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

test('expected heart rate tracks power and drift shows above it', async () => {
  const { expectedHr } = await import('../src/chart.js');
  const pts = [];
  for (let i = 0; i < 400; i++) {
    const watts = 150 + 40 * Math.sin(i / 30);
    const lagged = 150 + 40 * Math.sin((i - 25) / 30);
    const drift = i > 200 ? (i - 200) * 0.05 : 0;
    pts.push({ watts, hr: 90 + 0.4 * lagged + drift });
  }
  const exp = expectedHr(pts);
  assert.ok(exp, 'fits once there is enough riding');
  assert.ok(Math.abs(pts[150].hr - exp[150]) < 6, 'close in the fitted half');
  assert.ok(pts[399].hr - exp[399] > 5, 'heart rate above the prediction late in the drift');
  assert.equal(expectedHr(pts.slice(0, 50)), null);
});
