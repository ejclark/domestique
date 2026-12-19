/** Tests for the share card's content (the drawing is checked on the live page). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slices, shareModel, BARS } from '../src/share-card.js';
import { POWER_ZONES } from '../src/zones.js';

test('slices: the tallest slice is 1, others in proportion, empty slices are flat with no zone', () => {
  const vals = [...Array(BARS).fill(100), ...Array(BARS).fill(200), ...Array(BARS).fill(null)];
  const b = slices(vals, 200, POWER_ZONES);
  assert.equal(b.length, BARS);
  assert.equal(b[0].h, 0.5);
  assert.equal(b[0].zone, 0); // 100 of 200 is under 55%
  assert.equal(b[Math.floor(BARS / 2)].h, 1);
  assert.equal(b[Math.floor(BARS / 2)].zone, 3); // 100% of FTP is threshold
  assert.deepEqual(b[BARS - 1], { h: 0, zone: -1 });
});

test('slices: zero and missing readings are left out of a slice average', () => {
  const vals = Array.from({ length: BARS * 2 }, (_, i) => (i % 2 ? 0 : 150));
  assert.ok(slices(vals, 200, POWER_ZONES).every((x) => x.h === 1 && x.zone === 1)); // 150 of 200 is endurance
});

const sum = { effort: null, moving: '30:00', tss: null, hrLoad: null, avgW: null, trained: null };

test('a ride with no verdict, load or power still says what it can', () => {
  const m = shareModel({ sum, samples: Array.from({ length: 120 }, () => ({ hr: 140 })), ftp: 200, maxHr: 190, date: new Date('2026-12-21T12:00:00') });
  assert.equal(m.title, 'Ride done');
  assert.equal(m.date, 'Mon, Dec 21');
  assert.deepEqual(m.stats, [['moving', '30:00'], ['avg heart rate', '140 bpm']]);
  assert.equal(m.trained, null);
});

test('paused seconds are left out of the picture', () => {
  const samples = [...Array.from({ length: BARS }, () => ({ watts: 100 })), ...Array.from({ length: BARS }, () => ({ watts: 0, held: true }))];
  const m = shareModel({ sum: { ...sum, avgW: 100 }, samples, ftp: 200, maxHr: 190, date: new Date() });
  assert.ok(m.bars.every((b) => b.h === 1));
});

test('a sample ride says so where the date goes', () => {
  const m = shareModel({ sum, samples: [{ watts: 100 }], ftp: 200, maxHr: 190, date: new Date(), sample: true });
  assert.equal(m.date, 'Sample ride');
});

test('the card is cut into 60 slices, each its own stretch of the ride', () => {
  assert.equal(BARS, 60);
  const vals = Array.from({ length: BARS }, (_, i) => (i + 1) * 10);
  const b = slices(vals, 200, POWER_ZONES);
  assert.equal(b[0].h, 10 / 600);
  assert.equal(b[29].h, 300 / 600);
  assert.equal(slices(Array(BARS).fill(1), 200, POWER_ZONES)[0].h, 1); // a 1 W reading still counts
});

test('power is drawn only when the pedals reported real watts', () => {
  const hr = (watts) => Array.from({ length: 120 }, () => ({ watts, hr: 141 }));
  assert.equal(shareModel({ sum, samples: hr(0), ftp: 200, maxHr: 190, date: new Date() }).by, 'heart rate');
  assert.equal(shareModel({ sum, samples: hr(null), ftp: 200, maxHr: 190, date: new Date() }).by, 'heart rate');
  assert.equal(shareModel({ sum: { ...sum, avgW: 1 }, samples: hr(1), ftp: 200, maxHr: 190, date: new Date() }).by, 'power');
});

test('average heart rate rounds to the nearest beat', () => {
  const samples = Array.from({ length: 10 }, (_, i) => ({ hr: i < 6 ? 141 : 140 })); // 140.6
  assert.deepEqual(shareModel({ sum, samples, ftp: 200, maxHr: 190, date: new Date() }).stats.at(-1), ['avg heart rate', '141 bpm']);
});
