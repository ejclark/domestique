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
  assert.equal(r.check(180000).sec, 60);
  assert.equal(r.check(190000), null);
  assert.equal(r.check(210000).sec, 180);
});
