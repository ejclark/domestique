/** Tests for what the spotlight lights up, and for swipe order between views. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchItems, spokenFor } from '../src/spotlight.js';
import { neighbor } from '../src/views.js';
import { approach } from '../src/fx.js';

const live = { hr: 150, watts: 160, rpm: 85, leftPct: 50 };
const snap = { driftPct: null };

test('nothing to watch when in the band and pedaling evenly', () => {
  assert.deepEqual(watchItems({ live, snap, mode: 'hr', zone: 'in', phase: 'riding' }), []);
});

test('out of band lights the coached tile first', () => {
  const items = watchItems({ live, snap: { driftPct: 6 }, mode: 'power', zone: 'above', phase: 'riding' });
  assert.equal(items[0].target, 'tile-watts');
  assert.equal(items[0].tone, 'bad');
  assert.equal(items[1].key, 'drift');
});

test('no band alert while stopped or easing back in', () => {
  for (const phase of ['stopped', 'ramping']) {
    assert.equal(watchItems({ live, snap, mode: 'hr', zone: 'below', phase }).length, 0);
  }
});

test('drift, uneven balance and low cadence each point at their number', () => {
  const items = watchItems({ live: { ...live, leftPct: 44, rpm: 62 }, snap: { driftPct: 11 }, mode: 'hr', zone: 'in', phase: 'riding' });
  assert.deepEqual(items.map((i) => i.target), ['fat-drift', 'balance', 'tile-rpm']);
  assert.equal(items[0].tone, 'bad');
  assert.equal(items[1].text, 'Balance 44 / 56');
});

test('swipes walk the views and stop at the ends', () => {
  assert.equal(neighbor('overview', 1), 'focus');
  assert.equal(neighbor('focus', 1), 'pwr');
  assert.equal(neighbor('pwr', 1), 'heart');
  assert.equal(neighbor('heart', 1), 'dial');
  assert.equal(neighbor('dial', 1), 'lap');
  assert.equal(neighbor('lap', 1), 'power');
  assert.equal(neighbor('power', 1), 'all');
  assert.equal(neighbor('all', 1), 'data');
  assert.equal(neighbor('data', 1), 'lab');
  assert.equal(neighbor('lab', 1), 'lab');
  assert.equal(neighbor('overview', -1), 'overview');
});

test('rolling numbers ease toward the target and snap on big jumps', () => {
  assert.equal(approach(null, 150), 150);
  const next = approach(140, 150);
  assert.ok(next > 140 && next < 150);
  assert.equal(approach(150, 2), 2); // a sudden drop shows at once
  assert.equal(approach(150, null), null);
});

test('time in band splits into under, in and over shares', async () => {
  const { zoneSplit } = await import('../src/panels.js');
  assert.deepEqual(zoneSplit({ belowMs: 1000, inBandMs: 2000, aboveMs: 1000 }), { below: 25, in: 50, above: 25 });
  assert.equal(zoneSplit({ inBandMs: 0 }), null);
});

test('drift, balance and cadence are said out loud; the band is left to the coach', () => {
  const live = { rpm: 64, leftPct: 45.6 };
  assert.equal(spokenFor({ key: 'band' }, live, {}), null);
  assert.equal(spokenFor({ key: 'drift' }, live, {}), 'Heart rate up at the same power as the first half of the ride. Likely heat or thirst: drink.');
  assert.equal(spokenFor({ key: 'balance' }, live, {}), 'Balance 46 54. Even out your stroke.');
  assert.equal(spokenFor({ key: 'cadence' }, live, {}), 'Cadence 64. Spin a little quicker.');
  assert.equal(spokenFor({ key: 'cadence' }, { rpm: 121 }, {}), 'Cadence 121. Ease the spin a little.');
});
