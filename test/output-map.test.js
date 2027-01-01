/** Tests for the output map: power as cadence times resistance, and which control closes the gap. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isoTorque, torqueScale, xy, bandPath, fixArrows, CAD, frame, torqueTicks, guideWatts } from '../src/output-map.js';
import { fixHint } from '../src/fix.js';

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

test('the plot box leaves room for axis numbers and fills the rest', () => {
  const b = frame(240, 90);
  assert.ok(b.x >= 18 && b.y >= 0);
  assert.equal(b.x + b.w, 234);
  assert.equal(b.y + b.h, 76);
  const [x, y] = xy(CAD[0], 0, [0, 50], b);
  assert.deepEqual([x, y], [b.x, b.y + b.h]);
});

test('resistance ticks stay few and round', () => {
  assert.deepEqual(torqueTicks(50), [20, 40]);
  assert.deepEqual(torqueTicks(30), [10, 20]);
  assert.deepEqual(torqueTicks(40), [10, 20, 30]);
});

test('round-watt guides skip the one the target stripe would crowd', () => {
  assert.deepEqual(guideWatts(200, null), [100, 200, 300]);
  assert.deepEqual(guideWatts(200, [210, 238]), [100, 300]);
  assert.deepEqual(guideWatts(200, [80, 110]), [200, 300]);
});

test('fixArrows: one arrow, on the pill to change', () => {
  assert.deepEqual(fixArrows(200, 90, 212, 240), { rpm: 'up', nm: '' });
  assert.deepEqual(fixArrows(150, 100, 212, 240), { rpm: '', nm: 'up' });
  assert.deepEqual(fixArrows(260, 92, 212, 240), { rpm: 'down', nm: '' });
  assert.deepEqual(fixArrows(400, 75, 212, 240), { rpm: '', nm: 'down' });
  assert.deepEqual(fixArrows(225, 90, 212, 240), { rpm: '', nm: '' });
  assert.deepEqual(fixArrows(null, 90, 212, 240), { rpm: '', nm: '' });
});
