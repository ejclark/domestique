/** Tests for the breathing-rate estimate from beat-to-beat intervals. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BreathRate, demoRr } from '../src/breath.js';

/** Feed `secs` seconds of simulated beats and return the last estimate. */
function run(hr, breaths, secs, noise = 0) {
  const b = new BreathRate();
  let est = null;
  for (let s = 0; s < secs; s++) {
    const rr = demoRr(hr, breaths, s).map((v) => v + (Math.random() - 0.5) * noise);
    b.push(rr, (s + 1) * 1000);
    est = b.rate((s + 1) * 1000);
  }
  return est;
}

test('finds the breathing rhythm in heart beats', () => {
  for (const breaths of [18, 26, 34]) {
    const est = run(150, breaths, 60);
    assert.ok(est !== null && Math.abs(est - breaths) < 2, `${breaths} -> ${est}`);
  }
});

test('needs half a minute of beats before guessing', () => {
  assert.equal(run(150, 24, 20), null);
});
