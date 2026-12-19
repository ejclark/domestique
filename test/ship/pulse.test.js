/** Pulse's ride numbers from ci.jsonl rows: cadence, power, zone 5, power curve. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pulse, bestRate, parseRows, curveSvg } from '../../pulse.js';

const row = (min, over = {}) => ({ kind: 'push', pushed_at: new Date(Date.UTC(2026, 11, 19, 10, min)).toISOString(), live_at: new Date(Date.UTC(2026, 11, 19, 10, min, 30)).toISOString(), push_to_live_s: 30, batched: false, red_minutes: 0, smoke: 'pass', reverted: false, ...over });

test('cadence is 3600 over the median push-to-live, so the 40 s target is 90 rpm', () => {
  const p = pulse([row(1, { push_to_live_s: 30 }), row(2, { push_to_live_s: 40 }), row(3, { push_to_live_s: 50 })]);
  assert.equal(p.cadence.medianS, 40);
  assert.equal(p.cadence.rpm, 90);
  assert.equal(p.cadence.onTarget, true);
});

test('power counts changes live in the last hour; zone 5 sums red minutes; reverted builds never count', () => {
  const p = pulse([row(1), row(2, { red_minutes: 1.5, live_at: null, conclusion: 'failure' }), row(3, { reverted: true, smoke: 'fail' })]);
  assert.equal(p.power.perHour, 1);
  assert.equal(p.z5.minutes, 1.5);
  assert.equal(p.drops.reverts, 1);
  assert.equal(p.drops.smokeFails, 1);
});

test('bestRate is the busiest window, per hour', () => {
  const h = 3600e3;
  assert.equal(bestRate([0, 1, 2, 5 * h], 1), 3);
  assert.equal(bestRate([0, 1, 2, 5 * h], 6), 0.7);
});

test('the curve chart labels every window, and the page reads the real rows', () => {
  const rows = parseRows(readFileSync(new URL('../../metrics/ci.jsonl', import.meta.url), 'utf8') + '\nnot json\n');
  const p = pulse(rows);
  assert.ok(p.cadence.n > 0);
  const svg = curveSvg(p.curve);
  for (const c of p.curve) assert.ok(svg.includes(`${c.hours} h`));
});
