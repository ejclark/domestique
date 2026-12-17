/** Tests for cadence/speed rate math, including counter wraparound and going stale. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RevRate, RollingAvg, wheelRpmToKph } from '../src/rates.js';
import { statusCue, balanceText } from '../src/cue.js';

test('cadence from two crank events', () => {
  const r = new RevRate();
  r.update(100, 0, 0);
  // 3 revs in 2 s -> 90 rpm
  assert.equal(r.update(103, 2048, 2000), 90);
});

test('cadence survives uint16 wraparound of revs and time', () => {
  const r = new RevRate();
  r.update(65535, 65000, 0);
  // +2 revs, time 65000 -> 1000 wraps by 1536 ticks = 1.5 s -> 80 rpm
  assert.equal(r.update(1, 1000, 1500), 80);
});

test('repeated reading with no new event keeps the last rate', () => {
  const r = new RevRate();
  r.update(0, 0, 0);
  r.update(2, 1024, 1000);
  assert.equal(r.update(2, 1024, 1500), 120);
});

test('rate drops to 0 when events go stale', () => {
  const r = new RevRate({ staleMs: 3000 });
  r.update(0, 0, 0);
  r.update(2, 1024, 1000);
  assert.equal(r.current(3999), 120);
  assert.equal(r.current(4001), 0);
});

test('wheel speed: 2155 mm at 155 rpm is about 20 km/h', () => {
  assert.ok(Math.abs(wheelRpmToKph(155, 2155) - 20.04) < 0.01);
});

test('rolling average keeps only the window', () => {
  const a = new RollingAvg(3000);
  a.push(100, 0);
  a.push(200, 2000);
  assert.equal(a.value(2000), 150);
  assert.equal(a.value(4000), 200);
  assert.equal(a.value(6000), null);
});

test('status cue reads only the sensors that have data', () => {
  assert.equal(statusCue({ hr: 141.6, watts: 165.2, rpm: null, mph: 17.4 }), 'Heart rate 142. 165 watts. 17 miles an hour.');
  assert.equal(statusCue({ hr: null, watts: null, rpm: null, mph: null }), 'No sensor data yet.');
});

test('virtual speed grows with the cube root of power', async () => {
  const { virtualMph, calibrateSpeedFactor } = await import('../src/rates.js');
  assert.ok(Math.abs(virtualMph(200) - 21.05) < 0.05);
  assert.ok(Math.abs(virtualMph(1600) / virtualMph(200) - 2) < 1e-9);
  assert.equal(virtualMph(0), 0);
  assert.equal(virtualMph(null), null);
  const f = calibrateSpeedFactor(20, 180);
  assert.ok(Math.abs(virtualMph(180, f) - 20) < 1e-9);
  assert.equal(calibrateSpeedFactor(0, 180), null);
});

test('balance line splits 3 s power by the left share', () => {
  assert.equal(balanceText(200, 49), 'L 98 W 49%  ·  R 102 W 51%');
  assert.equal(balanceText(200, 49, false), 'A 98 W 49%  ·  B 102 W 51%');
  assert.equal(balanceText(200, null), '');
  assert.equal(balanceText(0, 50), '');
});
