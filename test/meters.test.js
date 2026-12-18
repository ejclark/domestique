/** Pillar gauges: scales, the lit stretch, and where a reading sits. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meterScale, meterBand, frac } from '../src/meters.js';

const coach = { mode: 'power', low: 200, high: 230, anchors: { hr: 190, power: 200 } };

test('meterScale: the big dial scales, and 50–120 rpm', () => {
  assert.deepEqual(meterScale('hr', coach), [95, 190]);
  assert.deepEqual(meterScale('power', coach), [80, 280]);
  assert.deepEqual(meterScale('cadence', coach), [50, 120]);
});

test('meterBand: coached band, a rest from zero, sweet spot, else none', () => {
  assert.deepEqual(meterBand('power', coach, [80, 95]), [200, 230]);
  assert.deepEqual(meterBand('power', { ...coach, ceilingOnly: true }, [80, 95]), [0, 230]);
  assert.equal(meterBand('hr', coach, [80, 95]), null);
  assert.deepEqual(meterBand('cadence', coach, [80, 95]), [80, 95]);
});

test('frac: clamped place on the scale', () => {
  assert.equal(frac(180, [80, 280]), 0.5);
  assert.equal(frac(20, [80, 280]), 0);
  assert.equal(frac(400, [80, 280]), 1);
  assert.equal(frac(null, [80, 280]), null);
});
