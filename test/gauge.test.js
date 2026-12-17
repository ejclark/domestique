/** Tests for the effort dial's math: percent from a band, band from a percent, angles. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effortPct, bandAt, angleFor } from '../src/gauge.js';

test('effort is the band center as a percent of the anchor', () => {
  assert.equal(effortPct(145, 160, 190), 80);
  assert.equal(effortPct(140, 160, 200), 75);
});

test('a band moved to a new percent keeps its width', () => {
  assert.deepEqual(bandAt(81, 15, 190), [146, 161]);
  const [lo, hi] = bandAt(76, 20, 200);
  assert.equal(hi - lo, 20);
  assert.equal(effortPct(lo, hi, 200), 76);
});

test('every percent round-trips through a band for real anchors and widths', () => {
  for (const anchor of [160, 190, 250, 300]) {
    for (const width of [10, 15, 30]) {
      for (let pct = 40; pct <= 140; pct++) {
        const [lo, hi] = bandAt(pct, width, anchor);
        assert.equal(effortPct(lo, hi, anchor), pct);
      }
    }
  }
});

test('angles run from the left end to the right end and clamp', () => {
  assert.equal(angleFor(50, [50, 100]), Math.PI);
  assert.equal(angleFor(100, [50, 100]), 0);
  assert.equal(angleFor(30, [50, 100]), Math.PI);
});
