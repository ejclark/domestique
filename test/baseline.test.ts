// Baseline accuracy (Eric, Dec 19: power zones off FTP are one of the best
// measures of a workout "as long as your baseline capabilities are known and
// accurate"). Each threshold shows when it was set, and FTP is checked against
// your own recent rides by TrainingPeaks' rule: best recent 20 minutes x 95%,
// or best 45 to 60 minutes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baselineCheck, stampAnchor } from '../src/baseline.ts';

const DAY = 86400000;
const now = Date.UTC(2026, 11, 19, 14);
const ride = (daysAgo, bests) => ({ at: now - daysAgo * DAY, bests: Object.entries<number>(bests).map(([sec, w]) => ({ sec: Number(sec), w })) });
const set = Date.UTC(2026, 11, 3);

test('a hard 20 minutes above what FTP predicts says FTP may be set low, by name and date', () => {
  const b = baselineCheck({ ftp: 200, ftpAt: set, lthr: 173, lthrAt: null, rides: [ride(7, { 1200: 225, 3600: 190 })], now, timeZone: 'UTC' });
  assert.equal(b.ftp.problem, true);
  assert.equal(b.ftp.estimate, 214);
  assert.equal(b.ftp.text, 'Your FTP, the power you can hold for about an hour, is 200 W (set Dec 3) and looks low: you held 225 W for 20 minutes on Dec 12, which puts it nearer 214 W. Your zones and how hard a ride counts come from FTP, so rides now read harder than they were. You can raise it in Settings.');
  assert.equal(b.lthr.text, 'Threshold heart rate, the heart rate you can hold for about an hour, is 173 bpm (date not recorded).');
});

test('an hour held above FTP counts too; the higher estimate wins', () => {
  const b = baselineCheck({ ftp: 200, ftpAt: set, rides: [ride(3, { 1200: 214, 3600: 210 })], now, timeZone: 'UTC' });
  assert.equal(b.ftp.estimate, 210);
  assert.equal(b.ftp.text, 'Your FTP, the power you can hold for about an hour, is 200 W (set Dec 3) and looks low: you held 210 W for a whole hour on Dec 16. Your zones and how hard a ride counts come from FTP, so rides now read harder than they were. You can raise it in Settings.');
});

test('rides that fit FTP say so; a lower one says only an all-out effort can show a drop', () => {
  const fit = baselineCheck({ ftp: 200, ftpAt: set, rides: [ride(5, { 1200: 212 })], now, timeZone: 'UTC' });
  assert.equal(fit.ftp.problem, false);
  assert.equal(fit.ftp.text, 'Your FTP, the power you can hold for about an hour, is 200 W (set Dec 3) and fits your rides, so your zones should be right: your best 20 minutes in the last 6 weeks averaged 212 W, and 95% of that is 201 W.');
  const low = baselineCheck({ ftp: 200, ftpAt: null, rides: [ride(5, { 1200: 190 })], now, timeZone: 'UTC' });
  assert.equal(low.ftp.problem, false);
  // F-19: the number says what it is, the best average or 95% of it
  // F-37: evidence under the set FTP can't confirm it, and never says "don't lower it"
  assert.equal(low.ftp.answer, "Can't confirm 200 W: your best 20 minutes in the last 6 weeks averaged 190 W, and 95% of that is 181 W, which is your FTP only if you went all out. 200 W has no date recorded and is also where the app starts: if you never set your FTP, a 20-minute all-out test gives your own.");
  assert.match(low.ftp.text, /^Your FTP, the power you can hold for about an hour, is 200 W \(date not recorded\)\. Can't confirm 200 W/);
});

test('the edges: 3% over is a problem, just under is not; rides older than 6 weeks do not count', () => {
  assert.equal(baselineCheck({ ftp: 200, rides: [ride(1, { 3600: 206 })], now }).ftp.problem, true);
  assert.equal(baselineCheck({ ftp: 200, rides: [ride(1, { 3600: 205 })], now }).ftp.problem, false);
  assert.equal(baselineCheck({ ftp: 200, rides: [ride(1, { 3600: 194 })], now }).ftp.text, 'Your FTP, the power you can hold for about an hour, is 200 W (date not recorded) and fits your rides, so your zones should be right: your best hour in the last 6 weeks averaged 194 W.');
  assert.match(baselineCheck({ ftp: 200, rides: [ride(1, { 3600: 193 })], now }).ftp.answer, /^Can't confirm 200 W: your best hour in the last 6 weeks averaged 193 W, which is your FTP only if you went all out\. 200 W has no date recorded and is also where the app starts/);
  const old = baselineCheck({ ftp: 200, ftpAt: set, rides: [ride(43, { 1200: 260 })], now, timeZone: 'UTC' });
  assert.equal(old.ftp.problem, false);
  assert.equal(old.ftp.answer, "Can't tell yet: no ride in the last 6 weeks had a hard 20 minutes or hour to check 200 W against.");
  assert.equal(baselineCheck({ ftp: 200, rides: [ride(42, { 1200: 260 })], now }).ftp.problem, true); // day 42 still counts
});

test('no threshold heart rate: nothing to say about it', () => {
  assert.equal(baselineCheck({ ftp: 200, rides: [], now }).lthr, null);
  assert.equal(baselineCheck({ ftp: 200, lthr: 173, lthrAt: set, rides: [], now, timeZone: 'UTC' }).lthr.text, 'Threshold heart rate, the heart rate you can hold for about an hour, is 173 bpm (set Dec 3).');
});

test('changing FTP, threshold heart rate or max heart rate stamps the day it was set; other settings do not', () => {
  const at: Loose = {};
  stampAnchor(at, 'power', now);
  stampAnchor(at, 'lthr', now);
  stampAnchor(at, 'hr', now);
  stampAnchor(at, 'band', now);
  assert.deepEqual(at, { power: now, lthr: now, hr: now });
});
