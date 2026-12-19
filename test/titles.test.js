/** Tests for ride titles: each rule, its order, and its edges. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rideTitle, mainZone, MIN_TITLE_MS } from '../src/titles.js';

const base = { movingMs: 3600000, efforts: [], steady: null, power: [0, 0, 0, 0, 0, 0, 0], heart: [0, 0, 0, 0, 0] };
const e = (...zones) => zones.map((zone) => ({ zone }));

test('no title under 5 minutes', () => {
  assert.equal(MIN_TITLE_MS, 300000);
  assert.equal(rideTitle({ ...base, movingMs: MIN_TITLE_MS - 1, planName: 'X' }), null);
  assert.equal(rideTitle({ ...base, movingMs: MIN_TITLE_MS, planName: 'X' }), 'X');
});

test('order: plan name, then efforts, then steady, then most time', () => {
  const all = { ...base, planName: 'P', efforts: e(5, 5), steady: { zone: 2, minutes: 60 }, power: [0, 10, 0, 0, 0, 0, 0] };
  assert.equal(rideTitle(all), 'P');
  assert.equal(rideTitle({ ...all, planName: null }), '2 hard efforts, mostly Z5');
  assert.equal(rideTitle({ ...all, planName: null, efforts: e(5) }), '60 steady minutes, heart rate Z2');
  assert.equal(rideTitle({ ...all, planName: null, efforts: [], steady: null }), '60 minutes, mostly Z2');
});

test('efforts name a free ride only', () => {
  assert.equal(rideTitle({ ...base, free: false, efforts: e(4, 4), power: [0, 0, 0, 9, 0, 0, 0] }), '60 minutes, mostly Z4');
});

test('most time: power first, heart rate with no power, harder zone on a tie, none with nothing', () => {
  assert.equal(rideTitle({ ...base, power: [0, 5, 5, 0, 0, 0, 0] }), '60 minutes, mostly Z3');
  assert.equal(rideTitle({ ...base, heart: [0, 0, 0, 7, 3] }), '60 minutes, mostly heart rate Z4');
  assert.equal(rideTitle({ ...base, movingMs: 5.6 * 60000, heart: [1, 0, 0, 0, 0] }), '6 minutes, mostly heart rate Z1');
  assert.equal(rideTitle(base), null);
});

test('main zone: the most efforts, the harder zone on a tie', () => {
  assert.equal(mainZone(e(4, 5, 5)), 5);
  assert.equal(mainZone(e(4, 4, 5)), 4);
  assert.equal(mainZone(e(4, 5)), 5);
});

test('minutes round to the nearest, and Z1 counts as a zone', () => {
  assert.equal(rideTitle({ ...base, movingMs: 30.5 * 60000, power: [5, 0, 0, 0, 0, 0, 0] }), '31 minutes, mostly Z1');
  assert.equal(rideTitle({ ...base, movingMs: 30.49 * 60000, power: [5, 0, 0, 0, 0, 0, 0] }), '30 minutes, mostly Z1');
});

test('with a title and no effort word, the summary does not add "Ride done" under it', async () => {
  const { rideSummary, summaryHtml } = await import('../src/summary.js');
  const samples = Array.from({ length: 1800 }, (_, i) => ({ t: i * 1000, hr: 150, watts: null }));
  const s = rideSummary({ samples, np: null, movingMs: 1800000, ftp: 200, maxHr: 190, lthr: 173 });
  assert.equal(s.title, '30 minutes, mostly heart rate Z3');
  assert.doesNotMatch(summaryHtml(s), /Ride done/);
  const short = rideSummary({ samples: samples.slice(0, 120), np: null, movingMs: 120000, ftp: 200, maxHr: 190 });
  assert.match(summaryHtml(short), /Ride done/);
});
