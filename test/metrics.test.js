/** Tests for ride metrics: average and normalized power, kJ, EF, drift, clock text. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RideStats, summarize, clock, summaryCue } from '../src/metrics.js';

const steady = (secs, watts, hr, start = 0) =>
  Array.from({ length: secs }, (_, i) => ({ t: (start + i) * 1000, watts, hr, rpm: 90 }));

test('steady ride: NP equals average power, kJ is watts x seconds', () => {
  const s = summarize(steady(600, 200, 150));
  assert.equal(Math.round(s.avgWatts), 200);
  assert.equal(Math.round(s.np), 200);
  assert.equal(Math.round(s.kj), 120);
  assert.equal(s.ef.toFixed(2), '1.33');
});

test('stops count in elapsed time but not in moving average', () => {
  const s = summarize([...steady(300, 200, 150), ...steady(60, 0, 120, 300)]);
  assert.equal(s.elapsedMs, 360000);
  assert.equal(s.movingMs, 300000);
  assert.equal(Math.round(s.avgWatts), 200);
});

test('NP is higher than average for a variable ride', () => {
  const rows = [];
  for (let i = 0; i < 600; i++) rows.push({ t: i * 1000, watts: Math.floor(i / 60) % 2 ? 300 : 100, hr: 150 });
  const s = summarize(rows);
  assert.ok(s.np > s.avgWatts + 30);
});

test('drift shows fading: same watts, higher heart rate later', () => {
  const s = summarize([...steady(600, 200, 140), ...steady(600, 200, 154, 600)]);
  assert.equal(Math.round(s.driftPct), 9);
});

test('drift waits for 10 moving minutes', () => {
  const st = new RideStats();
  for (const r of steady(300, 200, 150)) st.add(r);
  assert.equal(st.snapshot().driftPct, null);
});

test('clock text', () => {
  assert.equal(clock(65000), '1:05');
  assert.equal(clock(3725000), '1:02:05');
});

test('summary cue', () => {
  const cue = summaryCue(summarize(steady(600, 200, 150)), 80);
  assert.match(cue, /^Ride done\. 10 minutes moving, 200 average watts, normalized 200, 120 kilojoules, average heart rate 150, in your band 80 percent/);
});

test('ride-average left share counts pedaling seconds only', () => {
  const st = new RideStats();
  st.add({ t: 0, watts: 200, leftPct: 48 });
  st.add({ t: 1000, watts: 200, leftPct: 52 });
  st.add({ t: 2000, watts: 0, leftPct: 90 });
  assert.equal(st.snapshot().avgLeftPct, 50);
});

test('metrics: a held (paused) second runs the clock and counts nothing else', async () => {
  const { RideStats } = await import('../src/metrics.js');
  const s = new RideStats();
  s.add({ t: 0, watts: 200, hr: 150, rpm: 90 });
  s.add({ t: 1000, watts: 300, hr: 100, rpm: 60, held: true });
  s.add({ t: 2000, watts: 200, hr: 150, rpm: 90 });
  const snap = s.snapshot();
  assert.equal(snap.elapsedMs, 3000);
  assert.equal(snap.movingMs, 2000);
  assert.equal(snap.avgHr, 150);
  assert.equal(snap.avgWatts, 200);
  assert.equal(snap.avgRpm, 90);
});
