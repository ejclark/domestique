/** Lab: live record callouts (records.js). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RecordWatch, recordLine } from '../src/records.js';

test('a new 1-minute best is called once, with the old best', () => {
  const r = new RecordWatch({ 60: 250, 180: 400 });
  for (let i = 0; i < 59; i++) r.push(260);
  assert.equal(r.check(59000), null); // not a full minute yet
  r.push(260);
  const hit = r.check(60000);
  assert.deepEqual(hit, { sec: 60, w: 260, was: 250 });
  assert.deepEqual(r.check(60500), hit); // not said yet (the voice was busy): offered again
  r.commit(hit, 61000);
  assert.equal(recordLine(hit), 'New 1-minute best: 260 watts, up from 250.');
  r.push(270);
  assert.equal(r.check(100000), null); // each length once a ride
});

test('no saved best, no callout; glitches and gaps count as zero', () => {
  const r = new RecordWatch({});
  for (let i = 0; i < 120; i++) r.push(300);
  assert.equal(r.check(120000), null);
  const g = new RecordWatch({ 60: 200 });
  for (let i = 0; i < 60; i++) g.push(i % 2 ? 3000 : null);
  assert.equal(g.check(60000), null);
});

test('at most one line every 30 seconds', () => {
  const r = new RecordWatch({ 60: 100, 180: 100 });
  for (let i = 0; i < 180; i++) r.push(200);
  const a = r.check(180000);
  assert.equal(a.sec, 60);
  r.commit(a, 180000);
  assert.equal(r.check(190000), null);
  assert.equal(r.check(210000).sec, 180);
});

test('Simulate\'s free ride beats each pretend best', async () => {
  const { DemoRide } = await import('../src/demo.js');
  const { SIM_BESTS } = await import('../src/records.js');
  const d = new DemoRide();
  const r = new RecordWatch(SIM_BESTS);
  const hits = [];
  for (let t = 1; t <= 1260; t++) {
    r.push(d.next().watts);
    const h = r.check(t * 1000);
    if (h) { r.commit(h, t * 1000); hits.push(h.sec); }
  }
  assert.deepEqual(hits, [60, 180, 600, 1200]);
});

test('Simulate heart rate stays under a 190 max through the long free ride', async () => {
  const { DemoRide } = await import('../src/demo.js');
  const d = new DemoRide();
  let top = 0;
  for (let t = 0; t < 1800; t++) top = Math.max(top, d.next().hr);
  // the 60 s push to 145% of FTP is the only place it nears max (heart-model.js: never past it)
  assert.ok(top < 190, `top ${top}`);
});
