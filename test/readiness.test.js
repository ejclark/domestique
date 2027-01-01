// Today's readiness from Garmin sleep and HRV (Eric, Dec 19). Rider questions:
// Is today a hard day or an easy one, by my own normal? How did I sleep?
// Why doesn't it compare with my rides yet?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseWellness, hrvState, readinessView } from '../src/readiness.js';
import { SOURCES } from '../src/sources.js';

const NOW = Date.UTC(2026, 11, 19, 15);
const iso = (daysAgo) => new Date(NOW - daysAgo * 86400000).toISOString().slice(0, 10);
const days = (fn, n = 60) => Array.from({ length: n }, (_, i) => ({ id: iso(n - 1 - i), ...fn(n - 1 - i) }));

test('wellness rows are read by their intervals.icu field names; zeros and bad days drop out', () => {
  const w = parseWellness([{ id: '2026-12-18', hrv: 48, restingHR: 50, sleepSecs: 25200, sleepScore: 81, steps: 9000 }, { id: 'x' }, { id: '2026-12-17', hrv: 0, restingHR: null }]);
  assert.deepEqual(w, [{ day: '2026-12-17', hrv: null, rhr: null, sleepSecs: null, sleepScore: null }, { day: '2026-12-18', hrv: 48, rhr: 50, sleepSecs: 25200, sleepScore: 81 }]);
  assert.deepEqual(parseWellness(null), []);
});

test('this week against your own 60-day normal, by the AIS method: below, in, above, and too few readings', () => {
  const wobble = (a) => 48 + ((a % 5) - 2); // 46..50 around 48
  const steady = parseWellness(days((a) => ({ hrv: wobble(a) })));
  assert.equal(hrvState(steady, NOW).state, 'normal');
  const low = parseWellness(days((a) => ({ hrv: a < 7 ? 38 : wobble(a) })));
  const s = hrvState(low, NOW);
  assert.equal(s.state, 'below');
  assert.equal(s.week, 38);
  assert.ok(s.low > 38 && s.high < 50, JSON.stringify(s));
  assert.equal(hrvState(parseWellness(days((a) => ({ hrv: a < 7 ? 60 : wobble(a) }))), NOW).state, 'above');
  assert.equal(hrvState(parseWellness(days((a) => ({ hrv: a < 2 ? 48 : null }))), NOW).state, 'thin'); // under 3 this week
  assert.equal(hrvState(parseWellness(days((a) => ({ hrv: wobble(a) }), 10)), NOW).state, 'thin'); // under 14 in 60 days
});

test('the screen says what the drop meant in the HRV-guided study, sleep last night, resting HR, and why rides are not compared yet', () => {
  const low = parseWellness(days((a) => ({ hrv: a < 7 ? 38 : 48 + ((a % 5) - 2), restingHR: a < 7 ? 55 : 50, sleepSecs: a === 0 ? 23400 : 27000, sleepScore: a === 0 ? 68 : 80 })));
  const v = readinessView(low, NOW, 2);
  assert.equal(v.head, 'Suggested today: an easy ride or rest.');
  assert.match(v.lines[0], /^HRV: your last 7 days average 38 ms, below your normal range of \d+ to \d+\. In an HRV-guided training study, a drop like this meant an easy day or rest\.$/);
  assert.deepEqual(v.lines.slice(1), [
    'Sleep last night: 6 h 30 min, score 68; your usual is 7 h 30 min.',
    "Resting heart rate: your last 7 days average 55 bpm, usual 51.",
    'Not yet compared with how your rides went: that needs 10 rides with power (a minimum we set), and there are 2 in the last 90 days.',
  ]);
  const ok = readinessView(parseWellness(days((a) => ({ hrv: 48 + ((a % 5) - 2) }))), NOW, 12);
  assert.match(ok.head, /^Suggested today: a hard session is fine by your HRV\./); // no sleep in these days (rider-day.test.js)
  assert.match(ok.lines[0], /, in your normal range of .* a hard session was on\.$/);
  assert.equal(ok.lines.at(-1), 'Compared with how your rides went: coming next, with 12 rides with power to learn from.');
  assert.match(readinessView(parseWellness(days(() => ({ hrv: 48 }), 5)), NOW).head, /^No suggestion yet: Domestique needs 14 HRV readings in 60 days .* and has 5\.$/);
  assert.equal(readinessView([], NOW), null);
});

test('both sources behind readiness are in the registry', () => {
  assert.ok(SOURCES['hrv-ais']?.url && SOURCES['hrv-guided']?.url);
});

test('edges: exactly 3 readings this week and 14 in 60 days is enough; the 7th and 60th days back are outside', () => {
  // readings on days 0,1,2 (week) plus days 7..17 (11 more) = 14 in 60 days
  const at = (list) => parseWellness(list.map((a) => ({ id: iso(a), hrv: 48 })));
  const enough = [0, 1, 2, ...Array.from({ length: 11 }, (_, i) => 7 + i)];
  assert.equal(hrvState(at(enough), NOW).state, 'normal');
  assert.equal(hrvState(at(enough.slice(1)), NOW).state, 'thin'); // 2 this week
  assert.equal(hrvState(at([...enough.slice(0, 3), ...enough.slice(4)]), NOW).state, 'thin'); // 13 in 60 days
  assert.equal(hrvState(at([0, 1, 7, ...enough.slice(3)]), NOW).state, 'thin'); // day 7 is last week
  assert.equal(hrvState(at([0, 1, 2, 60, ...enough.slice(4)]), NOW).readings, 13); // day 60 is outside
  assert.equal(hrvState(at([0, 1, 2, 59, ...enough.slice(4)]), NOW).readings, 14);
  assert.equal(hrvState(at([-1, 0, 1, 2, ...enough.slice(3)]), NOW).readings, 14); // tomorrow's row ignored
});

test('the normal band is the 60-day mean of ln HRV plus or minus half its sample SD', () => {
  const vals = Array.from({ length: 60 }, (_, a) => ({ a, hrv: [40, 44, 48, 52, 56][a % 5] }));
  const s = hrvState(parseWellness(vals.map(({ a, hrv }) => ({ id: iso(a), hrv }))), NOW);
  const ln = vals.map((v) => Math.log(v.hrv));
  const m = ln.reduce((x, y) => x + y, 0) / ln.length;
  const sd = Math.sqrt(ln.reduce((x, y) => x + (y - m) ** 2, 0) / (ln.length - 1));
  assert.deepEqual([s.usual, s.low, s.high], [Math.round(Math.exp(m)), Math.round(Math.exp(m - 0.5 * sd)), Math.round(Math.exp(m + 0.5 * sd))]);
  const week = ln.slice(0, 7).reduce((x, y) => x + y, 0) / 7;
  assert.equal(s.week, Math.round(Math.exp(week)));
  // a week sitting exactly on the band edge is still normal
  assert.equal(hrvState(parseWellness(days(() => ({ hrv: 48 }))), NOW).state, 'normal');
});

test('sleep, resting HR and the ride count read exactly', () => {
  const d = parseWellness(days((a) => ({ hrv: 48, restingHR: a < 7 ? (a < 3 ? 51 : 50) : 49, sleepSecs: a === 2 ? 25529 : null, sleepScore: a === 2 ? 77 : null })));
  const v = readinessView(d, NOW, 10);
  assert.equal(v.lines[1], 'Sleep on Dec 17: 7 h 05 min, score 77.');
  assert.equal(v.lines[2], "Resting heart rate: your last 7 days average 50 bpm, usual 49."); // (3x51+4x50)/7 = 50.4; 60-day 49.4
  assert.equal(v.lines[3], 'Compared with how your rides went: coming next, with 10 rides with power to learn from.');
  const noScore = readinessView(parseWellness(days((a) => ({ hrv: 48, sleepSecs: a === 0 ? 27000 : null }))), NOW, 9);
  assert.equal(noScore.lines[1], 'Sleep last night: 7 h 30 min.');
  assert.match(noScore.lines[2], /needs 10 rides .* there are 9/);
  assert.equal(readinessView(parseWellness(days((a) => ({ hrv: 48, restingHR: a < 2 ? 50 : null }))), NOW).lines.length, 2); // 2 resting HR readings this week: no line
  assert.match(readinessView(parseWellness(days(() => ({ hrv: 48 }))), NOW).lines[1], /there are 0 in the last 90 days/);
});

test('sleep rounds to whole minutes without showing 60 min; resting HR needs 3 readings this week and 14 in 60 days', () => {
  const sleep = (secs) => readinessView(parseWellness(days((a) => ({ hrv: 48, sleepSecs: a === 0 ? secs : null }))), NOW).lines[1];
  assert.equal(sleep(25170), 'Sleep last night: 7 h 00 min.'); // 6 h 59.5 min
  assert.equal(sleep(25140), 'Sleep last night: 6 h 59 min.');
  assert.equal(sleep(22230), 'Sleep last night: 6 h 11 min.'); // 6 h 10.5 min rounds up
  const rhr = (list) => readinessView(parseWellness(days((a) => ({ hrv: 48, restingHR: list.includes(a) ? 50 : null }))), NOW).lines.filter((l) => l.startsWith('Resting')).length;
  const ok = [0, 1, 2, ...Array.from({ length: 11 }, (_, i) => 7 + i)];
  assert.equal(rhr(ok), 1);
  assert.equal(rhr(ok.slice(1)), 0); // 2 this week
  assert.equal(rhr([0, 1, 2, ...ok.slice(4)]), 0); // 13 in 60 days
});

test('rows with 0 or no HRV are not readings; HRV of 1 ms still is', () => {
  assert.equal(parseWellness([{ id: '2026-12-19', hrv: 1 }])[0].hrv, 1);
  assert.equal(parseWellness([{ id: '2026-12-19', hrv: 0.5 }])[0].hrv, 0.5);
});

test('the start-screen glance: verdict, HRV and last night\'s sleep closed; detail without the ride-count caveat; none without a normal range', () => {
  const low = readinessView(parseWellness(days((a) => ({ hrv: a < 7 ? 38 : 48 + ((a % 5) - 2), restingHR: 50, sleepSecs: a === 0 ? 23400 : null, sleepScore: a === 0 ? 68 : null }))), NOW, 2);
  assert.equal(low.glance.summary, 'Easy ride or rest · HRV low, slept 6 h 30 min');
  assert.deepEqual(low.glance.lines, low.lines.slice(0, 3));
  assert.ok(!low.glance.lines.some((l) => /rides with power/.test(l)));
  const ok = readinessView(parseWellness(days((a) => ({ hrv: 48, sleepSecs: a === 1 ? 27000 : null }))), NOW);
  assert.equal(ok.glance.summary, "Hard session is fine · HRV normal, last night's sleep not in yet"); // sleep from two nights ago is not "slept"
  assert.equal(readinessView(parseWellness(days((a) => ({ hrv: a < 7 ? 60 : 48 + ((a % 5) - 2) }))), NOW).glance.summary, "Hard session is fine · HRV high, last night's sleep not in yet");
  assert.equal(readinessView(parseWellness(days(() => ({ hrv: 48 }), 5)), NOW).glance, null);
});

test('sleep weighs into the call: HRV in range but short sleep means moderate; low HRV stays easy', async () => {
  const { dayCall, sleepLastNight } = await import('../src/readiness.js');
  const wk = (a) => 48 + ((a % 5) - 2);
  const mk = (tonight, usual = 26400, hrvLow = false) => parseWellness(days((a) => ({ hrv: hrvLow && a < 7 ? 38 : wk(a), sleepSecs: a === 0 ? tonight : usual, sleepScore: a === 0 ? 55 : 80 })));
  // 5 h 40 min against a usual of 7 h 20 min: short on both counts
  const v = readinessView(mk(20400), NOW);
  assert.equal(v.head, 'Suggested today: a moderate session (steady, no hard intervals), since you slept 5 h 40 min.');
  assert.match(v.lines[0], /On its own that would allow a hard session; last night's short sleep is why today is moderate\.$/);
  assert.equal(v.lines[1], 'Sleep last night: 5 h 40 min, score 55; your usual is 7 h 20 min.');
  assert.equal(v.glance.summary, 'Moderate session · HRV normal, short sleep 5 h 40 min');
  assert.deepEqual(dayCall(mk(20400), NOW), { call: 'moderate', words: 'Moderate session', state: 'under' });
  // under 6 h is short even for someone who usually sleeps 6 h
  assert.equal(dayCall(mk(21540, 21600), NOW).call, 'moderate'); // 5 h 59 min
  assert.equal(dayCall(mk(21600, 21600), NOW).call, 'hard'); // 6 h 00 min, at the usual
  // an hour under the usual is short even above 6 h
  assert.equal(dayCall(mk(26400 - 3600, 26400), NOW).call, 'moderate');
  assert.equal(dayCall(mk(26400 - 3599, 26400), NOW).call, 'hard');
  // low HRV: easy whatever the sleep
  assert.equal(dayCall(mk(30000, 26400, true), NOW).call, 'easy');
  // no reading last night: HRV decides alone
  assert.equal(dayCall(parseWellness(days((a) => ({ hrv: wk(a), sleepSecs: a === 0 ? null : 20000 }))), NOW).call, 'hard');
  assert.equal(sleepLastNight(parseWellness(days((a) => ({ hrv: 48, sleepSecs: a === 0 ? 27000 : null }))), NOW).usual, null); // too few nights for a usual
  assert.equal(dayCall(parseWellness(days(() => ({ hrv: 48 }), 5)), NOW), null);
});
