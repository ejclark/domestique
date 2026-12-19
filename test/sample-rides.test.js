/** The sample rides behave like the rides they stand for, so the summary they show is a fair check. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freeRide, strapOnlyRide } from '../src/sample-rides.js';
import { RideStats } from '../src/metrics.js';
import { rideSummary, summaryHtml } from '../src/summary.js';

const run = (samples, extra = {}) => {
  const stats = new RideStats();
  for (const s of samples) stats.add(s);
  const snap = stats.snapshot();
  return { snap, sum: rideSummary({ samples, np: snap.np, movingMs: snap.movingMs, ftp: 200, maxHr: 190, practice: true, driftPct: snap.driftPct, speedEst: true, ...extra }) };
};

test('sample free ride: 90 minutes, same every time, heart rate stays under 190', () => {
  const a = freeRide(0);
  assert.equal(a.length, 5400);
  assert.deepEqual(freeRide(0).slice(0, 50), a.slice(0, 50));
  assert.ok(Math.max(...a.map((s) => s.hr)) < 190);
  assert.ok(a.every((s, i) => s.t === i * 1000));
});

test('sample free ride: its summary says what it trained and lands a load', () => {
  const { sum } = run(freeRide(0), { lthr: 173 });
  assert.ok(sum.trained);
  assert.ok(sum.tss > 50);
  assert.match(summaryHtml(sum), /Trained, by power zones:/);
});

test('sample strap-only ride: an hour, no power, a heart-rate load with threshold set', () => {
  const s = strapOnlyRide(0);
  assert.equal(s.length, 3600);
  assert.ok(s.every((x) => x.watts === null));
  const { snap, sum } = run(s, { lthr: 173, speedEst: false });
  assert.equal(snap.movingMs, 3600000);
  assert.ok(sum.hrLoad.value > 30);
  assert.match(summaryHtml(sum), /from heart rate/);
});
