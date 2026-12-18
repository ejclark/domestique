/** Tests for the Focus big panel's math: torque, track position, stroke circle. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { torqueNm, pos } from '../src/hero.js';
import { crankPoint, arcPath, sendsText, demoStroke } from '../src/stroke.js';

test('torque is power over crank angular speed', () => {
  assert.ok(Math.abs(torqueNm(200, 90) - 21.22) < 0.01);
  assert.equal(torqueNm(200, 10), null);
  assert.equal(torqueNm(null, 90), null);
});

test('track position clamps to 0..100', () => {
  assert.equal(pos(85, [50, 120]), 50);
  assert.equal(pos(10, [50, 120]), 0);
  assert.equal(pos(200, [50, 120]), 100);
});

test('crank points: 0 at the top, 90 at the front', () => {
  const [x0, y0] = crankPoint(0);
  const [x90, y90] = crankPoint(90);
  assert.ok(Math.abs(x0 - 50) < 1e-9 && Math.abs(y0 - 12) < 1e-9);
  assert.ok(Math.abs(x90 - 88) < 1e-9 && Math.abs(y90 - 50) < 1e-9);
});

test('arcs past 180 degrees use the large-arc flag, and wrap past the top', () => {
  assert.match(arcPath(350, 180), / 0 1 1 /);
  assert.match(arcPath(10, 120), / 0 0 1 /);
});

test('the note names what the pedals send when no angles come', () => {
  assert.equal(sendsText(['pedal-balance', 'crank-revs']), 'Your pedals send power, balance, cadence over Bluetooth, but no stroke angles.');
  assert.match(sendsText(null), /show here/);
});

test('demo peak drifts late on a grind', () => {
  assert.ok(demoStroke(0, 64).maxAngle > demoStroke(0, 90).maxAngle + 20);
});

test('the stroke note judges the peak against the usual range', async () => {
  const { strokeNote } = await import('../src/stroke.js');
  assert.equal(strokeNote(100), 'push peaks 100° past top · in the usual range (80–120°)');
  assert.equal(strokeNote(135), 'push peaks 135° past top · later than most (80–120°)');
  assert.equal(strokeNote(60), 'push peaks 60° past top · earlier than most (80–120°)');
  assert.equal(strokeNote(undefined), 'pedal stroke');
});
