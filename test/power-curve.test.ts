import { test } from 'node:test';
import assert from 'node:assert/strict';
import { curveFromRides, chaseRecord, recentRecords, recentRecordSecs, powerCurveHtml, label, CHASE_MIN_SEC } from '../src/power-curve.ts';
import { sampleCurveRides, renderCurve } from '../src/curve-ui.ts';
import { madeUp } from '../tools/types/made-up.mts';

const DAY = 86400000;

test('labels read as lengths of effort', () => {
  assert.deepEqual([10, 60, 600, 3600].map(label), ['10 s', '1 min', '10 min', '1 hour']);
});

test('the sample shows two recent records and a sustained record to chase', () => {
  const now = 1e12;
  const rides = sampleCurveRides(now);
  const curve = curveFromRides(rides);
  assert.equal(recentRecords(rides, now), 2);
  const c = chaseRecord(curve, rides, now);
  assert.deepEqual(c, { sec: 600, record: 214, recent: 209, short: 5 });
  assert.ok(c.sec >= CHASE_MIN_SEC);
  // the count names which lengths, and the list marks them
  const secs = recentRecordSecs(rides, now);
  assert.deepEqual(secs, [30, 180]);
  const html = powerCurveHtml({ curve, last: rides[2].bests, chase: c, records: 2, recordSecs: secs });
  assert.match(html, /2 records in the last 6 weeks: 30 s and 3 min\./);
  assert.match(html, /<li data-recent="true"><b>3 min<\/b> 270 W/);
  assert.match(html, /<li><b>10 min<\/b>/);
  assert.match(powerCurveHtml({ curve, last: [], chase: null, records: 3, recordSecs: [10, 30, 180] }), /: 10 s, 30 s, 3 min\./);
  assert.match(powerCurveHtml({ curve, last: [], chase: null, records: 4, recordSecs: [10, 30, 60, 180] }), /4 records in the last 6 weeks\.</);
});

test('a ride older than 6 weeks neither counts as recent nor sets the chase', () => {
  const now = 100 * DAY;
  const rides = [{ at: now - 50 * DAY, bests: [{ sec: 600, w: 200, best: true, was: 190 }] }, { at: now - 43 * DAY, bests: [{ sec: 600, w: 195 }] }];
  const curve = curveFromRides(rides);
  assert.equal(recentRecords(rides, now), 0);
  assert.equal(chaseRecord(curve, rides, now), null);
  // a recent ride at the record is no chase: the record is already matched
  assert.equal(chaseRecord(curve, [...rides, { at: now - DAY, bests: [{ sec: 600, w: 200 }] }], now), null);
  // junk readings are skipped
  assert.deepEqual(curveFromRides([{ at: 1, bests: [{ sec: 60, w: NaN }, { sec: 30, w: 0 }] }]), {});
  // the earlier ride keeps a tie
  assert.deepEqual(curveFromRides([{ at: 5, bests: [{ sec: 60, w: 300 }] }, { at: 2, bests: [{ sec: 60, w: 300 }] }])[60], { w: 300, at: 2 });
});

test('the page fills, or shows its empty note', () => {
  const els = { 'curve-body': { innerHTML: '' }, 'curve-empty': { hidden: false } };
  const doc = { getElementById: (id) => els[id] ?? null };
  renderCurve([], {}, madeUp({ doc }));
  assert.equal(els['curve-body'].innerHTML, '');
  assert.equal(els['curve-empty'].hidden, false);
  renderCurve(sampleCurveRides(1e12), {}, madeUp({ doc, now: 1e12, sample: true }));
  assert.match(els['curve-body'].innerHTML, /pc-curve.*Made-up rides/s);
  assert.equal(els['curve-empty'].hidden, true);
  // the last ride is drawn dashed against the best ever
  assert.match(els['curve-body'].innerHTML, /class="pc-last"/);
});

test('edges: a saved best equal to a ride keeps the ride date, junk saved values are skipped, the 6-week edge counts', () => {
  assert.deepEqual(curveFromRides([{ at: 7, bests: [{ sec: 60, w: 300 }] }], { 60: 300, 10: 0, 30: NaN })[60], { w: 300, at: 7 });
  assert.deepEqual(Object.keys(curveFromRides([], { 10: 0, 30: NaN, 60: 0.5 })), ['60']);
  const now = 100 * DAY;
  const edge = [{ at: now - 42 * DAY, bests: [{ sec: 600, w: 200, best: true, was: 190 }] }];
  assert.equal(recentRecords(edge, now), 1);
  assert.equal(recentRecords([{ at: now + DAY, bests: [{ sec: 600, w: 200, best: true, was: 190 }] }], now), 0); // a clock in the future
  assert.equal(recentRecords([{ at: now - 42 * DAY - 1, bests: [{ sec: 600, w: 200, best: true, was: 190 }] }], now), 0);
  // ties in closeness keep the shorter length
  const curve = { 600: { w: 200, at: 1 }, 1800: { w: 100, at: 1 } };
  assert.equal(chaseRecord(curve, [{ at: now - DAY, bests: [{ sec: 600, w: 190 }, { sec: 1800, w: 95 }] }], now).sec, 600);
  // ticks run 10s to 60m; a one-point line isn't drawn
  const html = powerCurveHtml({ curve: { 10: { w: 500, at: 1 }, 3600: { w: 180, at: 1 } }, last: [{ sec: 60, w: 300 }], chase: null, records: 0 });
  assert.match(html, />10s<\/text>.*>1m<\/text>.*>60m<\/text>/s);
  assert.doesNotMatch(html, /pc-last/);
  assert.match(html, /class="pc-all"/);
  assert.doesNotMatch(powerCurveHtml({ curve: { 10: { w: 500, at: 1 } }, last: [], chase: null, records: 0 }), /polyline/);
});
