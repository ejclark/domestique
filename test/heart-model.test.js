/** heart-model.js: every number and edge pinned from its stated rule (LESSONS: tests that pin, not just run). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heartAt, heartStep, bodyOf, DRIFT_PCT_PER_HOUR, REST_HR, LAG_SEC, LTHR_OF_MAX } from '../src/heart-model.js';

test('the sourced constants: 2% an hour drift, 60 bpm at 0 W, 25 s lag, threshold at 0.91 of max', () => {
  assert.equal(DRIFT_PCT_PER_HOUR, 2);
  assert.equal(REST_HR, 60);
  assert.equal(LAG_SEC, 25);
  assert.equal(LTHR_OF_MAX, 0.91);
});

test('bodyOf: a set value wins; zero or missing falls back to the app\'s starting values', () => {
  assert.deepEqual(bodyOf({ hr: 0, power: 0, lthr: 0 }), { ftp: 200, lthr: 173, maxHr: 190, restHr: 60 });
  assert.deepEqual(bodyOf({ hr: 1, power: 1, lthr: 1 }), { ftp: 1, lthr: 1, maxHr: 1, restHr: 60 }, 'any positive value is the rider\'s');
  assert.equal(bodyOf({ hr: 190, lthr: 1 }).lthr, 1);
  assert.equal(bodyOf({ hr: 191 }).lthr, 174, '191 x 0.91 = 173.8, rounded');
  assert.equal(bodyOf({ hr: 189 }).lthr, 172, '171.99, rounded');
});

test('heartStep: one second closes 1/25 of the gap to the drifted line; any pedaling counts as riding', () => {
  const body = bodyOf({ hr: 190, power: 200, lthr: 173 });
  assert.ok(Math.abs(heartStep(173, { watts: 200, sec: 3600, body }) - (173 + (173 * 1.02 - 173) / 25)) < 1e-9);
  assert.ok(Math.abs(heartStep(173, { watts: 200, sec: 1800, body }) - (173 + (173 * 1.01 - 173) / 25)) < 1e-9);
  assert.ok(Math.abs(heartStep(80, { watts: 1, sec: 0, body }) - (80 + (heartAt(1, body) - 80) / 25)) < 1e-9, '1 W is riding, not stopped');
  assert.ok(Math.abs(heartStep(80, { watts: 0, sec: 0, body }) - (80 + (75 - 80) / 25)) < 1e-9, 'stopped heads for 75');
  assert.equal(heartStep(189.9, { watts: 400, sec: 0, body }), 189.9 + (190 - 189.9) / 25, 'aims at max, not past it');
});
