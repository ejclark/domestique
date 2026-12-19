/**
 * H8 and the reviewer's top risk: the summary says plainly when the numbers
 * it rests on (FTP, max heart rate) look wrong, guessed or out of date, with
 * the rule and the day the setting was last changed, and never calls the
 * numbers sound while the inputs disagree. Rider questions written before
 * the fix; answers read from the summary's top, as a rider sees it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rideSummary, summaryParts } from '../../src/summary.js';

const DAY = 86400000;
const NOW = Date.UTC(2026, 11, 19, 15);
const steady = (n, watts, hr) => Array.from({ length: n }, () => ({ watts, hr, rpm: 88 }));
const text = (html) => html.replace(/<[^>]+>/g, '');
/** The answer line right under a question heading, as text. */
function answer(top, q) {
  const sec = top.match(new RegExp(`<section class="sm-q" data-q="${q}">[\\s\\S]*?</section>`))?.[0] ?? '';
  return text(sec.match(/<\/h3><p [^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '');
}
const ride = (o) => summaryParts(rideSummary({ np: o.samples.reduce((a, s) => a + (s.watts ?? 0), 0) / o.samples.length, movingMs: o.samples.length * 1000, timeZone: 'UTC', now: NOW, baselineRides: [], ...o })).top;

test('Q: heart rate sat two zones above power the whole ride. Can I trust the numbers? A: no; FTP may be high or threshold heart rate low, with their dates', () => {
  // threshold 173: heart rate 150 is 87% of it, Coggan level 3; 100 W is 50% of FTP 200, level 1
  const top = ride({ samples: steady(3600, 100, 150), ftp: 200, ftpAt: NOW - 90 * DAY, maxHr: 190, maxHrAt: NOW - 10 * DAY, lthr: 173, lthrAt: NOW - 5 * DAY });
  const a = answer(top, 'trust');
  assert.match(a, /^Check the numbers:/);
  assert.match(a, /heart rate sat in Z3 while power sat in Z1/);
  assert.match(a, /FTP \(200 W, set Sep 20\) may be set high/);
  assert.match(a, /threshold heart rate \(173, set Dec 14\) low/);
  assert.doesNotMatch(top, /look sound/);
});

test('Q: is my FTP still right, when it was set three months ago and this ride was easy? A: not "keep": not confirmed, may be out of date, test it', () => {
  const top = ride({ samples: steady(3600, 110, 120), ftp: 200, ftpAt: NOW - 90 * DAY, maxHr: 185, lthr: 173, lthrAt: NOW - 5 * DAY });
  const a = answer(top, 'ftp');
  assert.doesNotMatch(a, /^Keep/);
  assert.match(a, /set Sep 20, over 6 weeks ago/);
  assert.match(top, /20-minute all-out test/);
  assert.doesNotMatch(answer(top, 'trust'), /look sound/);
});

test('Q: FTP and max heart rate have no date recorded (F-16, F-18). Can I trust the numbers? A: sensors steady, worked out from FTP 200 W; nothing claims the value is not yours and no "check your settings" on an easy ride', () => {
  const top = ride({ samples: steady(3600, 110, 120), ftp: 200, maxHr: 190 });
  const ftp = answer(top, 'ftp');
  // an unstamped 200 W may be the rider's own, typed before dates were kept, so it says both plainly
  assert.match(ftp, /200 W has no date recorded and is also where the app starts: if you never set your FTP, a 20-minute all-out test gives your own\./);
  assert.doesNotMatch(top, /not yours|starting value|Check your settings|set in Settings/);
  const a = answer(top, 'trust');
  assert.equal(a, 'Sensors steady: no dropouts or spikes; the share of FTP weighs surges more than a plain average: 110 W against your FTP of 200 W.');
  // a stamped FTP that nothing doubts is vouched for, with its date
  const set = ride({ samples: steady(3600, 110, 120), ftp: 200, ftpAt: NOW - 3 * DAY, maxHr: 190, baselineRides: [{ at: NOW - 2 * DAY, bests: [{ sec: 1200, w: 210 }] }] });
  assert.match(answer(set, 'trust'), /^Numbers look sound: sensors steady; .*against your FTP of 200 W, set Dec 16\.$/);
});

test('Q (F-18): an easy ride with a sensor problem. A: the caveat names the problem below the verdict, and says what it rests on in the fold, once', () => {
  const s = steady(3600, 140, 145);
  for (let i = 600; i < 900; i++) s[i].hr = null; // 5 minutes of heart rate missing: 8% of the ride
  const top = ride({ samples: s, ftp: 200, ftpAt: NOW - 3 * DAY, maxHr: 186, maxHrAt: NOW - 3 * DAY, lthr: 173, lthrAt: NOW - 3 * DAY });
  assert.ok(top.indexOf('data-q="hard"') < top.indexOf('data-q="trust"'), 'the verdict comes first');
  assert.match(answer(top, 'trust'), /^Check the numbers: Heart rate dropped out for 5:00 \(8% of the ride\)/);
  assert.equal((top.match(/Worked out from your FTP, 200 W, and threshold heart rate, 173 \(change them in Settings\)\./g) ?? []).length, 1);
});

test('Q: my heart rate went past my max. A: the summary says so, says the max is at least that, and to raise it', () => {
  const s = steady(1800, 150, 150);
  for (let i = 900; i < 910; i++) s[i].hr = 193;
  const top = ride({ samples: s, ftp: 200, ftpAt: NOW - 3 * DAY, maxHr: 190, maxHrAt: NOW - 200 * DAY, lthr: null });
  const a = answer(top, 'trust');
  assert.match(a, /^Check the numbers: Heart rate held 193 for 5 seconds or more, over your max of 190 \(set Jun 2\)/);
  assert.match(a, /at least 193/);
  // a one-second strap glitch is not a new max
  const g = steady(1800, 150, 150);
  g[900].hr = 230;
  assert.doesNotMatch(ride({ samples: g, ftp: 200, ftpAt: NOW - 3 * DAY, maxHr: 190, maxHrAt: NOW - 3 * DAY }), /over your max/);
});

test('Q: heart-rate load and power load disagree. A: the answer is not "sound"', () => {
  // 2 h at 120 W (60% of 200) with heart rate 158 (91% of 173): load from heart rate well over power's
  const top = ride({ samples: steady(7200, 120, 158), ftp: 200, ftpAt: NOW - 3 * DAY, maxHr: 190, maxHrAt: NOW - 3 * DAY, lthr: 173, lthrAt: NOW - 3 * DAY });
  const a = answer(top, 'trust');
  assert.doesNotMatch(a, /sound/);
  assert.match(a, /^Check the numbers:/);
});

test('guard: a ride whose settings are recent and agree still reads sound, so the check can pass', () => {
  // 140 W is 70% of 200 (level 2); 145 bpm is 84% of 173 (level 2), and its load agrees with power's; the 20-minute best checks FTP: 95% of 210 is 200
  const top = ride({ samples: steady(3600, 140, 145), ftp: 200, ftpAt: NOW - 3 * DAY, maxHr: 186, maxHrAt: NOW - 3 * DAY, lthr: 173, lthrAt: NOW - 3 * DAY, baselineRides: [{ at: NOW - 2 * DAY, bests: [{ sec: 1200, w: 210 }] }] });
  assert.match(answer(top, 'ftp'), /^Yes, 200 W fits your rides/);
  assert.match(answer(top, 'trust'), /^Numbers look sound:/);
});
