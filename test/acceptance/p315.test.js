/**
 * P-315 (UI audit, sourced facts): a ride at 82% of FTP read "Moderate ride
 * (whole ride 82% of FTP) · all-day pace", as if 82% were all-day pace.
 * 82% is tempo-endurance in Coggan's terms; "all-day pace" is what the zone
 * the ride spent most time in trains. When the whole ride reads harder than
 * that zone feels, the phrase says it's where most of the time went.
 * Q1 the harder whole-ride basis keeps the word and says "most time at".
 * Q2 when the whole ride and the trained zone agree, the phrase is as before.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rideVerdict, verdictLine } from '../../src/summary.js';

const v = (level, name, effort, pct) => rideVerdict({ trained: { level, name, sec: 1200 }, effort, effortBy: 'power', intensityPct: pct });

test('Q1 a whole ride harder than its most-ridden zone says most time at that zone', () => {
  const r = v(2, 'endurance', 'Moderate ride', 82);
  assert.equal(r.what, 'most time at all-day pace');
  assert.equal(r.label, 'Moderate ride, most time at all-day pace');
  assert.equal(verdictLine(r), 'Moderate ride (whole ride 82% of FTP) · most time at all-day pace · 20 min in Z2, endurance');
  assert.equal(v(3, 'tempo', 'Hard ride', 88).what, 'most time at brisk group-ride pace');
});

test('Q2 when they agree, the phrase stays plain', () => {
  assert.equal(v(2, 'endurance', 'Easy ride', 60).label, 'Easy ride, all-day pace');
  assert.equal(v(3, 'tempo', 'Moderate ride', 80).label, 'Moderate ride, brisk group-ride pace');
});
