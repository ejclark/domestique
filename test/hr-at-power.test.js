/** Tests for heart rate at a steady power: the bout rules and the comparison's edges. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { steadyHr, hrAtPower, hrAtPowerText, BOUT_S, STEADY_SHARE, MAX_SHARE, NOISE_PCT } from '../src/hr-at-power.js';

const secs = (n, s) => Array.from({ length: n }, (_, i) => ({ t: i * 1000, ...s }));

test('the rules: 5-minute bouts, 5% steadiness, 90% of FTP at most, 3% noise', () => {
  assert.equal(BOUT_S, 300);
  assert.equal(STEADY_SHARE, 0.05);
  assert.equal(MAX_SHARE, 0.9);
  assert.equal(NOISE_PCT, 3);
});

test('under 5 minutes is no bout; exactly 5 minutes is one', () => {
  assert.deepEqual(steadyHr(secs(299, { watts: 150, hr: 130 }), 200), {});
  assert.deepEqual(steadyHr(secs(300, { watts: 150, hr: 130 }), 200), { 150: 130 });
});

test('90% of FTP counts, just over does not', () => {
  assert.deepEqual(steadyHr(secs(300, { watts: 180, hr: 160 }), 200), { 180: 160 });
  assert.deepEqual(steadyHr(secs(300, { watts: 181, hr: 160 }), 200), {});
});

test('heart rate is read over the last minute of the bout', () => {
  const s = secs(300, { watts: 150, hr: 100 }).map((x, i) => ({ ...x, hr: i >= 240 ? 160 : 100 }));
  assert.deepEqual(steadyHr(s, 200), { 150: 160 });
});

test('a gap in power, missing heart rate or a paused second each spoil a bout', () => {
  const base = secs(300, { watts: 150, hr: 130 });
  assert.deepEqual(steadyHr(base.map((x, i) => (i === 10 ? { ...x, watts: null } : x)), 200), {});
  assert.deepEqual(steadyHr(base.map((x, i) => (i >= 240 && i < 272 ? { ...x, hr: null } : x)), 200), {}); // 28 of 60 left
  assert.deepEqual(steadyHr(base.map((x, i) => (i >= 240 && i < 270 ? { ...x, hr: null } : x)), 200), { 150: 130 }); // 30 of 60 left
  assert.deepEqual(steadyHr([...base, { watts: 150, hr: 200, held: true }], 200), { 150: 130 });
});

test('steadiness: a 30-second block 5% off the bout average still counts, 6% does not', () => {
  const at = (w) => secs(300, { hr: 130 }).map((x, i) => ({ ...x, watts: i < 30 ? w : 150 }));
  // bout mean shifts a little with the odd block: 157 vs mean 150.7 is 4.2% off; 160 vs 151 is 6% off
  assert.deepEqual(Object.keys(steadyHr(at(157), 200)), ['150']);
  assert.deepEqual(steadyHr(at(160), 200), {});
});

test('buckets are 10 W wide and the median of several bouts is kept', () => {
  const s = [...secs(300, { watts: 154, hr: 130 }), ...secs(300, { watts: 156, hr: 132 }), ...secs(300, { watts: 149, hr: 140 })];
  const got = steadyHr(s, 200);
  assert.ok(got[150] >= 130 && got[150] <= 140);
  assert.equal(steadyHr(secs(300, { watts: 145, hr: 120 }), 200)[150], 120);
  assert.equal(steadyHr(secs(300, { watts: 144, hr: 120 }), 200)[140], 120);
});

test('comparison: most past rides wins, then the higher power; three rides at most', () => {
  const past = [{ at: 5, hrAt: { 150: 140, 160: 150 } }, { at: 4, hrAt: { 150: 141, 160: 151 } }, { at: 3, hrAt: { 150: 142 } }, { at: 2, hrAt: { 150: 200 } }];
  assert.equal(hrAtPower({ 150: 140, 160: 150 }, past).watts, 150); // 3 rides beat 2
  assert.equal(hrAtPower({ 150: 140, 160: 150 }, past).before, 141); // the newest three: 140, 141, 142
  const tie = [{ at: 2, hrAt: { 150: 140, 160: 150 } }, { at: 1, hrAt: { 150: 140, 160: 150 } }];
  assert.equal(hrAtPower({ 150: 140, 160: 150 }, tie).watts, 160);
  assert.equal(hrAtPower({ 150: 140 }, [{ at: 1, hrAt: { 150: 140 } }, { at: 2, hrAt: { 150: 141 } }]).before, 141); // 140.5 rounds up
});

test('noise border: 2.9% is the same, 3% is different', () => {
  const past = [{ at: 1, hrAt: { 150: 100 } }, { at: 2, hrAt: { 150: 100 } }];
  assert.match(hrAtPowerText(hrAtPower({ 150: 103 }, past)), /3% over/);
  assert.match(hrAtPowerText(hrAtPower({ 150: 97 }, past)), /3% under/);
  const near = [{ at: 1, hrAt: { 150: 1000 } }, { at: 2, hrAt: { 150: 1000 } }];
  assert.match(hrAtPowerText(hrAtPower({ 150: 1029 }, near)), /about the same/);
  assert.equal(hrAtPowerText(null), '');
});

test('a zero-watt second spoils a bout; zero heart rate counts as missing; medians round to the nearest beat', () => {
  const base = secs(300, { watts: 150, hr: 130 });
  assert.deepEqual(steadyHr(base.map((x, i) => (i === 100 ? { ...x, watts: 0 } : x)), 200), {});
  assert.deepEqual(steadyHr(base.map((x, i) => (i === 100 ? { ...x, watts: 1 } : x)), 200), { 150: 130 });
  assert.deepEqual(steadyHr(base.map((x, i) => (i >= 240 && i < 271 ? { ...x, hr: 0 } : x)), 200), {}); // 29 of 60 left
  const two = [...secs(300, { watts: 150, hr: 130 }), ...secs(300, { watts: 150, hr: 131 })];
  assert.equal(steadyHr(two, 200)[150], 131); // bouts read 130, 130.6, 130.8, 131 (overlapping): median 130.7 rounds to 131
});
