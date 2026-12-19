/** Tests for the simulated sensors: scripted loop shape and log replay. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DemoRide, LogReplay, demoScript } from '../src/demo.js';
import { Coach } from '../src/coach.js';

test('script has a stop at a light', () => {
  assert.deepEqual(demoScript(210), { watts: 0, rpm: 0 });
  assert.equal(demoScript(210 + 360).watts, 0, 'loops');
});

test('heart rate lags power and rises through the push', () => {
  const d = new DemoRide();
  const hrs = Array.from({ length: 200 }, () => d.next().hr);
  assert.ok(hrs[10] < hrs[140]);
  assert.ok(hrs[178] > hrs[150], 'still climbing at the end of the push (it lags ~25 s)');
  assert.ok(hrs[195] < hrs[178], 'and comes down once it eases');
});

test('the coach sees the demo stop and roll', () => {
  const d = new DemoRide();
  const c = new Coach({ mode: 'hr', low: 150, high: 165 });
  const cues = [];
  for (let s = 0; s < 280; s++) {
    const r = d.next();
    const { cue } = c.update(s * 1000, r);
    if (cue) cues.push(cue);
  }
  assert.ok(cues.some((x) => x.startsWith('Stopped')));
  assert.ok(cues.some((x) => x.startsWith('Rolling again')));
});

test('replay plays samples then ends', () => {
  const r = new LogReplay([{ hr: 120, watts: 100 }, { hr: 121 }]);
  assert.deepEqual(r.next(), { hr: 120, watts: 100, rpm: null, leftPct: null });
  assert.equal(r.next().watts, null);
  assert.equal(r.next(), null);
});
