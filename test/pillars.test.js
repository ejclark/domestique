/** Tests for the three pillars' arrows: the goal, the lever, and what to expect. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { side, cadenceDir, pillarArrows } from '../src/pillars.js';

const power = { mode: 'power', low: 212, high: 240 };
const hr = { mode: 'hr', low: 162, high: 181 };

test('side: a rest ceiling counts low as in', () => {
  assert.equal(side(200, 212, 240), 'below');
  assert.equal(side(60, 80, 110, true), 'in');
  assert.equal(side(130, 80, 110, true), 'above');
  assert.equal(side(null, 80, 110), null);
});

test('cadence points at the spin fix while it stays fair, else holds', () => {
  assert.equal(cadenceDir('up', { watts: 200, rpm: 90 }, 212), 'up'); // 95 rpm would do it
  assert.equal(cadenceDir('up', { watts: 150, rpm: 100 }, 212), 'hold'); // would need 141 rpm: turn the knob
  assert.equal(cadenceDir('down', { watts: 260, rpm: 92 }, 240), 'down');
  assert.equal(cadenceDir('hold', { watts: 220, rpm: 62 }, null), 'up');
  assert.equal(cadenceDir('hold', { watts: 220, rpm: 88 }, null), 'hold');
  assert.equal(cadenceDir(null, { watts: null, rpm: null }, null), null);
});

test('power coached: power is the goal, cadence the lever, rest heart rate falls', () => {
  const a = pillarArrows(power, { hr: 150, watts: 200, rpm: 90 }, 'work');
  assert.deepEqual([a.power, a.cadence, a.hr, a.act], ['up', 'up', null, 'power']);
  const r = pillarArrows({ mode: 'power', low: 80, high: 110, ceilingOnly: true }, { hr: 170, watts: 95, rpm: 85 }, 'rest');
  assert.deepEqual([r.power, r.hr, r.calm, r.act], ['hold', 'down', 'hr', null]);
});

test('heart rate coached: power does the asking unless heart rate is on its way', () => {
  const a = pillarArrows(hr, { hr: 150, watts: 180, rpm: 85 }, 'work');
  assert.deepEqual([a.hr, a.power, a.cadence, a.act], ['up', 'up', 'up', 'power']);
  const s = pillarArrows({ ...hr, settling: true }, { hr: 150, watts: 230, rpm: 85 }, 'work');
  assert.deepEqual([s.hr, s.power, s.calm, s.act], ['up', 'hold', 'hr', null]);
  const i = pillarArrows(hr, { hr: 170, watts: 230, rpm: 90 }, 'work');
  assert.deepEqual([i.hr, i.power, i.act], ['hold', 'hold', null]);
});
