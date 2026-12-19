// Baseline accuracy (Eric, Dec 19: power zones off FTP are one of the best
// measures of a workout "as long as your baseline capabilities are known and
// accurate"). Each threshold shows when it was set, and FTP is checked against
// your own recent rides by TrainingPeaks' rule: best recent 20 minutes x 95%,
// or best 45 to 60 minutes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baselineCheck, stampAnchor } from '../src/baseline.js';

const DAY = 86400000;
const now = Date.UTC(2026, 11, 19, 14);
const ride = (daysAgo, bests) => ({ at: now - daysAgo * DAY, bests: Object.entries(bests).map(([sec, w]) => ({ sec: Number(sec), w })) });
const set = Date.UTC(2026, 11, 3);

test('a hard 20 minutes above what FTP predicts says FTP may be set low, by name and date', () => {
  const b = baselineCheck({ ftp: 200, ftpAt: set, lthr: 173, lthrAt: null, rides: [ride(7, { 1200: 225, 3600: 190 })], now, timeZone: 'UTC' });
  assert.equal(b.ftp.problem, true);
  assert.equal(b.ftp.estimate, 214);
  assert.equal(b.ftp.text, 'Your FTP may be set low: you held 225 W for 20 min on Dec 12, and 95% of that is 214 W, above your FTP of 200 W (set Dec 3).');
  assert.equal(b.lthr.text, 'Threshold heart rate 173 bpm (date not recorded).');
});

test('an hour held above FTP counts too; the higher estimate wins', () => {
  const b = baselineCheck({ ftp: 200, ftpAt: set, rides: [ride(3, { 1200: 214, 3600: 210 })], now, timeZone: 'UTC' });
  assert.equal(b.ftp.estimate, 210);
  assert.equal(b.ftp.text, 'Your FTP may be set low: you held 210 W for an hour on Dec 16, above your FTP of 200 W (set Dec 3).');
});

test('rides that fit FTP say so; a lower one says only an all-out effort can show a drop', () => {
  const fit = baselineCheck({ ftp: 200, ftpAt: set, rides: [ride(5, { 1200: 212 })], now, timeZone: 'UTC' });
  assert.equal(fit.ftp.problem, false);
  assert.equal(fit.ftp.text, 'FTP 200 W (set Dec 3) fits your rides: 95% of your best 20 min in 6 weeks is 201 W.');
  const low = baselineCheck({ ftp: 200, ftpAt: null, rides: [ride(5, { 1200: 190 })], now, timeZone: 'UTC' });
  assert.equal(low.ftp.problem, false);
  assert.equal(low.ftp.text, 'FTP 200 W (date not recorded): your hardest 20 min in 6 weeks gives 181 W, which shows FTP has dropped only if that was all-out.');
});

test('the edges: 3% over is a problem, just under is not; rides older than 6 weeks do not count', () => {
  assert.equal(baselineCheck({ ftp: 200, rides: [ride(1, { 3600: 206 })], now }).ftp.problem, true);
  assert.equal(baselineCheck({ ftp: 200, rides: [ride(1, { 3600: 205 })], now }).ftp.problem, false);
  assert.equal(baselineCheck({ ftp: 200, rides: [ride(1, { 3600: 194 })], now }).ftp.text.startsWith('FTP 200 W (date not recorded) fits'), true);
  assert.equal(baselineCheck({ ftp: 200, rides: [ride(1, { 3600: 193 })], now }).ftp.text.includes('only if that was all-out'), true);
  const old = baselineCheck({ ftp: 200, ftpAt: set, rides: [ride(43, { 1200: 260 })], now, timeZone: 'UTC' });
  assert.equal(old.ftp.problem, false);
  assert.equal(old.ftp.text, 'FTP 200 W (set Dec 3); no hard 20-minute or hour effort in the last 6 weeks to check it against.');
  assert.equal(baselineCheck({ ftp: 200, rides: [ride(42, { 1200: 260 })], now }).ftp.problem, true); // day 42 still counts
});

test('no threshold heart rate: nothing to say about it', () => {
  assert.equal(baselineCheck({ ftp: 200, rides: [], now }).lthr, null);
  assert.equal(baselineCheck({ ftp: 200, lthr: 173, lthrAt: set, rides: [], now, timeZone: 'UTC' }).lthr.text, 'Threshold heart rate 173 bpm (set Dec 3).');
});

test('changing FTP or threshold heart rate stamps the day it was set; other settings do not', () => {
  const at = {};
  stampAnchor(at, 'power', now);
  stampAnchor(at, 'lthr', now);
  stampAnchor(at, 'hr', now);
  assert.deepEqual(at, { power: now, lthr: now });
});
