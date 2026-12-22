/**
 * W6, round 6 findings F-15 to F-20 and F-4 (metrics/findings.jsonl): the
 * summary's trust and FTP checks, the heart-rate load's basis, the past-rides
 * label, and a VO2 workout stopped early. Rider questions with answer keys
 * worked out from the stated rules (baseline.js, summary.js rideVerdict,
 * purpose.js), read from the screens a blind rider sees (tools/ux-eval).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summaryScreen, historyScreen } from '../../tools/ux-eval/screens.mjs';
import { baselineCheck, ALL_OUT_FLOOR } from '../../src/baseline.js';
import { rideSummary, summaryParts, plannedIntervals } from '../../src/summary.js';

const screen = (o) => summaryScreen(o).screen.split('▸ More')[0];
/** The line after a question heading. */
const answerTo = (text, q) => {
  const lines = text.split('\n');
  return lines[lines.indexOf(q) + 1] ?? '';
};

test('F-16: the owner set 200 W but Settings kept no date. Is my FTP mine? A: no claim either way, and nothing says "set in Settings"', () => {
  const s = screen({ ride: 'pushing', profile: 'owner' });
  assert.doesNotMatch(s, /not yours|starting value|set in Settings|Check your settings/);
  // the FTP check, the one place that speaks to it, says what is known: no date, and the app's own start is also 200 W
  const steady = screen({ ride: 'steady', profile: 'owner' });
  assert.match(answerTo(steady, 'Is my FTP still right?'), /200 W has no date recorded and is also where the app starts: if you never set your FTP, a 20-minute all-out test gives your own\.$/);
});

test('F-17: I only wore a strap. What did the load rest on? A: threshold heart rate, said once, and max heart rate not at all', () => {
  const s = screen({ ride: 'strap', profile: 'owner' });
  assert.equal(answerTo(s, 'Can I trust the numbers?'), 'Sensors steady: no dropouts or spikes; load from your threshold heart rate of 173.');
  assert.equal((s.match(/threshold heart rate of \d+/g) ?? []).length, 1); // the key's "an hour at your threshold heart rate" agrees
  assert.doesNotMatch(s, /max heart rate/);
});

test('F-18: an easy ride with steady sensors. Is the app broken? A: no warning; the verdict stands and the trust line says what was measured', () => {
  const s = screen({ ride: 'easy', profile: 'new' });
  assert.match(answerTo(s, 'How hard was it?'), /^Easy ride \(whole ride 55% of FTP\)/);
  const t = answerTo(s, 'Can I trust the numbers?');
  assert.match(t, /^Sensors steady: no dropouts or spikes; /);
  assert.doesNotMatch(t, /Check|settings/i);
  assert.ok(s.indexOf('How hard was it?') < s.indexOf('Can I trust the numbers?'), 'the verdict comes first');
});

test('F-19, F-37: should I lower my FTP after a ride that held 92% of it for 90 minutes? A: it proves at least 184 W, can\'t confirm 200 W, and the 183 W is named as 95% of a 193 W best', () => {
  const a = answerTo(screen({ ride: 'pushing', profile: 'owner' }), 'Is my FTP still right?');
  assert.equal(a, "Can't confirm 200 W: this ride held 184 W for 90 minutes, weighted for surges, which proves your FTP is at least 184 W, not that it is 200 W. Your best 20 minutes gives 183 W (95% of its 193 W average), which is your FTP only if you went all out. A 20-minute all-out test settles whether to lower it: 95% of its average is your FTP.");
});

test('F-19: a ride with no all-out effort. A: it can\'t tell, and offers no lower number', () => {
  const a = answerTo(screen({ ride: 'steady', profile: 'owner' }), 'Is my FTP still right?');
  assert.match(a, /^Can't tell from your rides: none in the last 6 weeks had an all-out effort to check 200 W against\. Your hardest 20 minutes averaged 156 W, well under it\./);
  assert.doesNotMatch(a, /95%|points to|lower/);
});

test('F-19 edges: the all-out floor (95% of Coggan\'s threshold start, 91%) and the hour held, both sides', () => {
  assert.equal(ALL_OUT_FLOOR, 0.91 * 0.95);
  const at = (w, today) => baselineCheck({ ftp: 200, ftpAt: 0, rides: [{ at: 0, bests: [{ sec: 1200, w }] }], now: 0, today }).ftp;
  // 95% of 182 W is 172.9: 173 W, at the floor of 172.9 W: a possible drop, said with "only if"
  assert.match(at(182).answer, /^Can't confirm 200 W: .* is 173 W, which is your FTP only if you went all out\. A 20-minute all-out test/);
  assert.equal(at(182).status, 'unconfirmed');
  // 95% of 181 W is 172 W, under it: no all-out effort
  assert.match(at(181).answer, /^Can't tell from your rides/);
  assert.equal(at(181).status, 'unknown');
  // a ride over 63 minutes whose weighted power reached the estimate rules the drop out; one watt short, or exactly 63 minutes, doesn't
  assert.match(at(190, { np: 181, movingMs: 3780001 }).answer, /^Can't confirm 200 W: this ride held 181 W for 63 minutes/);
  assert.match(at(190, { np: 180.4, movingMs: 3780001 }).answer, /^Can't confirm 200 W: your best 20 minutes/);
  assert.match(at(190, { np: 181, movingMs: 3780000 }).answer, /^Can't confirm 200 W: your best 20 minutes/);
  assert.match(at(190, { np: 180.6, movingMs: 3780001 }).answer, /held 181 W/); // weighted power rounds to the watt, as shown
  // exactly at the floor counts as a possible drop: 2000 W x 0.8645 is 1729 W, 95% of 1820 W
  assert.equal(baselineCheck({ ftp: 2000, ftpAt: 0, rides: [{ at: 0, bests: [{ sec: 1200, w: 1820 }] }], now: 0 }).ftp.status, 'unconfirmed');
  // a tie between the hour and 95% of the 20 minutes names the hour, in every answer
  const tie = (ftp, today) => baselineCheck({ ftp, ftpAt: 0, rides: [{ at: 0, bests: [{ sec: 1200, w: 160 }, { sec: 3600, w: 152 }] }], now: 0, today }).ftp.answer;
  assert.match(tie(250), /Your hardest hour averaged 152 W, well under it/);
  assert.match(tie(170, { np: 153, movingMs: 4000000 }), /Your best hour gives 152 W, which is your FTP only if you went all out/);
});

test('F-20, F-39: past rides. Is the tempo ride called easy, and do the labels match each summary\'s headline? A: no; each leads with the same plain effort word on its basis', () => {
  const rows = historyScreen({ profile: 'owner' }).screen.split('\n').filter((l) => l.startsWith('[button:'));
  assert.deepEqual(rows.map((r) => r.split(' · ')[1]), ['Moderate ride (feels 3–4 of 10)', 'Very hard ride (feels 6–7 of 10)', 'Very hard ride (feels 6–7 of 10)', 'Easy ride (whole ride 55% of FTP)']);
  for (const [ride, row] of [['steady', rows[0]], ['pushing', rows[2]], ['easy', rows[3]]]) {
    const head = answerTo(screen({ ride, profile: 'owner' }), 'How hard was it?');
    assert.ok(head.startsWith(row.split(' · ')[1]), `${ride}: "${head}" vs "${row}"`);
  }
});

test('F-20: the verdict word on a ride without power stays the heart-rate effort word, with its basis', () => {
  const s = rideSummary({ samples: Array.from({ length: 3600 }, () => ({ hr: 170 })), np: null, movingMs: 3600000, ftp: 200, maxHr: 190, lthr: 173 });
  assert.equal(s.verdict.by, 'hr');
  assert.equal(s.verdict.basis, 'by heart rate');
  assert.equal(s.effort, s.verdict.word);
});

test('F-4: a 5 x 3 VO2 workout stopped after 3, fading. A: the planned count, then how the 3 went, then plain pacing advice', () => {
  assert.equal(plannedIntervals('5 × 3 min VO2'), 5);
  assert.equal(plannedIntervals('Steady'), null);
  assert.equal(plannedIntervals(null), null);
  const job = screen({ ride: 'workout', reps: 3, fade: 0.05 }).split('\n').find((l) => l.startsWith('Workout: ')); // under the interval bars (round 12)
  // F-42: the one just under says it still counts, and what it averaged, before the pacing tip
  assert.equal(job, 'Workout: stopped after 3 of 5 planned intervals; 2 of those 3 on target, 1 just under; the last was 12% under the first, a possible sign of tiring. Interval 3 still counts, though it averaged threshold power (Z4), not VO2 max; no need to redo it. Pacing tip: start the first one a little easier, near 212 W, so the last can hold it. Over the first 3, 6 W less per interval than last time (Dec 8).');
  // the whole workout says nothing of a plan cut short
  assert.match(screen({ ride: 'workout' }), /\nWorkout: all 5 intervals on target/);
  const full = summaryParts(rideSummary({ samples: [], np: null, movingMs: 0, ftp: 200, maxHr: 190, free: false, planName: '5 × 3 min VO2', checks: [] })).top;
  assert.doesNotMatch(full, /planned/);
});

test('F-4 edges: pacing advice only when the first was in its band\'s top quarter or over and the last fell under its band, both sides', async () => {
  const { ridePurpose } = await import('../../src/purpose.js');
  const head = (pairs, planned = null) => ridePurpose({ checks: pairs.map(([watts, band]) => ({ watts, band })), maxHr: 190, ftp: 200, planned }).headline;
  const B = [212, 240]; // top quarter starts at 233 W
  assert.match(head([[233, B], [211, B]]), / Pacing tip: start the first one a little easier, near 212 W, so the last can hold it\.$/);
  assert.doesNotMatch(head([[232.9, B], [211, B]]), /Pacing/);
  assert.doesNotMatch(head([[233, B], [212, B]]), /Pacing/);
  assert.doesNotMatch(head([[250, B]]), /Pacing/); // one interval can't fade
  // the advice names the first interval's own band floor, and reads the last interval's band
  assert.match(head([[250, B], [200, [205, 230]]]), /near 212 W/);
  assert.doesNotMatch(head([[250, B], [206, [205, 230]]]), /Pacing/);
  assert.doesNotMatch(head([[226, [212, 240]], [211, [212, 240]]]), /Pacing/); // first not in the top quarter
  // the planned count shows only when fewer were ridden than planned
  assert.match(head([[220, B], [220, B]], 2), /^Workout: all 2 intervals on target/);
  assert.match(head([[220, B], [220, B]], 3), /^Workout: stopped after 2 of 3 planned intervals; both on target/);
  // one interval ridden (deploy shot a3e5bf4 read "all 1 on target")
  assert.equal(head([[220, B]], 5), 'Workout: stopped after 1 of 5 planned intervals; it was on target.');
  assert.match(head([[150, B]], 5), /^Workout: stopped after 1 of 5 planned intervals; it was (?!on target)[a-z ]+\. Interval 1 still counts/);
});
