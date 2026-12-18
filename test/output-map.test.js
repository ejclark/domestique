/** Tests for the output map: power as cadence times resistance, and which control closes the gap. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isoTorque, torqueScale, xy, bandPath, fixHint, CAD } from '../src/output-map.js';

test('equal power: twice the cadence needs half the resistance', () => {
  assert.ok(Math.abs(isoTorque(230, 97) - 22.64) < 0.05);
  assert.ok(Math.abs(isoTorque(230, 60) / isoTorque(230, 120) - 2) < 1e-9);
});

test('the resistance scale leaves room for 150% of FTP at 60 rpm', () => {
  assert.deepEqual(torqueScale(200), [0, 50]);
  assert.deepEqual(torqueScale(80), [0, 30]);
  const [, top] = torqueScale(300);
  assert.ok(isoTorque(450, 60) <= top);
});

test('map points stay inside the plot', () => {
  const tq = torqueScale(200);
  assert.deepEqual(xy(CAD[0], 0, tq), [0, 140]);
  assert.deepEqual(xy(200, 999, tq), [300, 0]);
});

test('the target band is one closed stripe between two curves', () => {
  const d = bandPath(212, 240, torqueScale(200));
  assert.match(d, /^M[\d.]+ [\d.]+( L[\d.]+ [\d.]+)+ Z$/);
});

test('the hint names the control that closes the gap', () => {
  assert.equal(fixHint(200, 90, 212, 240), '5 rpm faster, or add resistance');
  assert.equal(fixHint(150, 100, 212, 240), 'Add resistance');
  assert.equal(fixHint(260, 92, 212, 240), '7 rpm slower, or ease resistance');
  assert.equal(fixHint(400, 75, 212, 240), 'Ease the resistance');
  assert.equal(fixHint(225, 90, 212, 240), '');
  assert.equal(fixHint(null, 90, 212, 240), '');
});
