/** Tests for the workout on the big dial: the gap to target and the step tag. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gap, gapText, gapParts, recoveryParts, dialTag, otherBand } from '../src/dial-target.js';

test('gap: below, inside and above the band', () => {
  assert.deepEqual(gap(150, 162, 181), { dir: 'up', by: 12 });
  assert.deepEqual(gap(170, 162, 181), { dir: 'in', by: 0 });
  assert.deepEqual(gap(189, 162, 181), { dir: 'down', by: 8 });
  assert.equal(gap(null, 162, 181), null);
});

test('gapText: plain words', () => {
  assert.equal(gapText({ dir: 'up', by: 12 }, 'power'), '▲ 12 W');
  assert.equal(gapText({ dir: 'in', by: 0 }, 'hr'), 'On target');
  assert.equal(gapText({ dir: 'down', by: 8 }, 'hr'), '▼ 8 bpm');
  assert.equal(gapText(null, 'hr'), '');
});

test('dialTag: steady, a step, and the next step lined up', () => {
  assert.equal(dialTag(null, 'power', 200).text, 'Steady ride');
  const step = { kind: 'work', rep: 1, ms: 180000, lo: 1.06, hi: 1.2 };
  const rest = { kind: 'rest', ms: 120000, lo: 0.5, hi: 0.6 };
  const plan = (left) => ({ done: false, pace: 1, current: () => step, next: () => rest, left: () => left, reps: () => 5 });
  const mid = dialTag(plan(90000), 'power', 200);
  assert.equal(mid.text, 'Interval 1/5');
  assert.equal(mid.soon, false);
  assert.equal(mid.frac, 0.5);
  const soon = dialTag(plan(5000), 'power', 200);
  assert.equal(soon.soon, true);
  assert.equal(soon.text, 'Interval 1/5', 'the clock lives on the workout strip, once');
  assert.ok(soon.next);
});

test('the leading dial that is not coached names the coached target', () => {
  assert.equal(otherBand({ mode: 'power', low: 80, high: 110, ceilingOnly: true }), 'power under 110 W');
  assert.equal(otherBand({ mode: 'hr', low: 162, high: 181 }), 'heart rate 162–181 bpm');
});

test('gapParts: the gap in fixed slots, arrow, number, unit', () => {
  assert.deepEqual(gapParts({ dir: 'up', by: 12 }, 'power'), { shape: 'full', glyph: '▲', n: '12', unit: 'W' });
  assert.deepEqual(gapParts({ dir: 'down', by: 8 }, 'hr'), { shape: 'full', glyph: '▼', n: '8', unit: 'bpm' });
  assert.equal(gapParts({ dir: 'in', by: 0 }, 'hr').shape, 'mark');
  assert.deepEqual(gapParts({ dir: 'down', by: 20 }, 'hr', true), { shape: 'mark', glyph: '▼', n: '', unit: '' });
  assert.equal(gapParts(null, 'hr').shape, '');
  assert.deepEqual(recoveryParts(12), { shape: 'full', glyph: '▼', n: '12', unit: '/30s' });
  assert.equal(recoveryParts(null).shape, '');
});
