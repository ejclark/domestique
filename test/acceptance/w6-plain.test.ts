/**
 * W6, round 7 expert and held-out findings (metrics/findings.jsonl):
 * F-37 the FTP check said "don't lower it" on a floor below the set FTP;
 * F-39 past rides and the headline said "Tempo work" / "VO2 max work", so a
 * beginner couldn't tell easy rides from hard; F-42 (with F-27) after a missed
 * interval nothing said whether it counts or what to do next. Rider questions
 * with answer keys worked out from the stated rules (baseline.ts, summary.ts
 * rideVerdict, missed.ts), read from the screens a blind rider sees.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summaryScreen, historyScreen, liveScreen } from '../../tools/ux-eval/screens.mts';
import { baselineCheck } from '../../src/baseline.ts';
import { rideSummary, summaryParts, rideVerdict, effortWord } from '../../src/summary.ts';
import { listLine } from '../../src/history.ts';
import { shareModel } from '../../src/share-card.ts';
import { closingLine } from '../../src/bookends.ts';
import { missJudge, missSpoken, missAfter, missNext } from '../../src/missed.ts';
import { ridePurpose } from '../../src/purpose.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const answerTo = (text, q) => {
  const lines = text.split('\n');
  return lines[lines.indexOf(q) + 1] ?? '';
};
const top = (o) => summaryScreen(o).screen.split('▸ More')[0];

// ---- F-37: only evidence at or above the set FTP says "don't lower it"

/** FTP 200 W, dated; a recent best 20 minutes of 193 W (95%: 183 W); today a ride over an hour at the given weighted power. */
const held = (np, ftp = 200, movingMs = 5400000) => baselineCheck({ ftp, ftpAt: 0, rides: [{ at: 0, bests: [{ sec: 1200, w: 193 }] }], now: 0, today: { np, movingMs } }).ftp;

test('F-37: should I lower my FTP after holding 184 W for 90 minutes on a 200 W FTP? A: it proves at least 184 W, can\'t confirm 200 W, the 20-minute test settles it', () => {
  const a = answerTo(top({ ride: 'pushing', profile: 'owner' }), 'Is my FTP still right?');
  assert.match(a, /^Can't confirm 200 W: /);
  assert.match(a, /proves your FTP is at least 184 W, not that it is 200 W/);
  assert.match(a, /183 W .*only if you went all out/); // sum-05's key: the 183 W is FTP only if that was all-out
  assert.match(a, /A 20-minute all-out test settles whether to lower it/);
  assert.doesNotMatch(a, /don't lower/i);
});

test('F-37 edges: "don\'t lower it" only at or above the set FTP, both sides of each edge', () => {
  // at the set FTP (rounded to the watt, as shown): the ride supports keeping it
  assert.equal(held(200).answer, "Don't lower it: this ride held 200 W for 90 minutes, weighted for surges, and FTP is about the most you can hold for an hour, so yours is at least 200 W, the same as your 200 W.");
  assert.equal(held(199.5).answer.slice(0, 14), "Don't lower it"); // rounds to 200
  assert.equal(held(200).doubt, null);
  // one watt under: a floor below it, so no "don't lower it"
  assert.match(held(199.4).answer, /^Can't confirm 200 W: this ride held 199 W for 90 minutes, weighted for surges, which proves your FTP is at least 199 W, not that it is 200 W\./);
  assert.equal(held(199.4).doubt, 'not confirmed by your rides');
  assert.match(held(190, 200, 5430000).answer, /held 190 W for 91 minutes/); // 90.5 minutes, rounded as the clock shows
  for (let np = 183; np < 199.5; np += 0.5) assert.doesNotMatch(held(np).answer, /^Don't lower/, `np ${np}`);
  // 3% or more over the set FTP (206 W): at least that, and the set value may be low; 205 W isn't
  assert.match(held(206).answer, /at least 206 W, above your 200 W\. 200 W may even be set low\. A 20-minute all-out test settles it/);
  assert.equal(held(206).doubt, 'which may be low');
  assert.doesNotMatch(held(205.4).answer, /set low/);
  assert.equal(held(205.4).doubt, null);
  // no ride today, or one not over an hour: the rides' own best speaks, and can't confirm either
  assert.match(held(220, 200, 3780000).answer, /^Can't confirm 200 W: your best 20 minutes in the last 6 weeks averaged 193 W, and 95% of that is 183 W, which is your FTP only if you went all out\. A 20-minute all-out test settles whether to lower it: 95% of its average is your FTP\.$/);
  // the fit band still says yes on its own evidence (3% under: 194 W of 200 fits; 193 W doesn't)
  const best = (w) => baselineCheck({ ftp: 200, ftpAt: 0, rides: [{ at: 0, bests: [{ sec: 3600, w }] }], now: 0 }).ftp.answer;
  assert.match(best(194), /^Yes, 200 W fits your rides/);
  assert.match(best(193), /^Can't confirm 200 W/);
});

test('F-37: an FTP the rides can\'t confirm isn\'t marked as fine on the summary, and the trust line doesn\'t vouch for it', () => {
  const s = rideSummary({ samples: Array.from({ length: 5400 }, () => ({ watts: 184, hr: 160, rpm: 88 })), np: 184, movingMs: 5400000, ftp: 200, ftpAt: 0, maxHr: 190, baselineRides: [{ at: 0, bests: [{ sec: 1200, w: 193 }] }], now: 0 });
  const html = summaryParts(s).top;
  assert.match(html, /<p class="sm-ftp" data-ok="false">Can't confirm 200 W/);
  assert.doesNotMatch(html, /Numbers look sound/);
});

// ---- F-39: a plain effort word on a stated basis leads, then what it trained, zone detail last

test('F-39: which past rides were easy? A: each row leads with easy, moderate, hard or very hard and its basis; zone detail last', () => {
  const rows = historyScreen({ profile: 'new' }).screen.split('\n').filter((l) => l.startsWith('[button:')).map((l) => l.slice(9).replace(/\] \[Discard\]$/, ''));
  assert.deepEqual(rows.map((r) => r.split(' · ')[1]), ['Moderate ride (feels 3–4 of 10)', 'Very hard ride (feels 6–7 of 10)', 'Very hard ride (feels 6–7 of 10)', 'Easy ride (whole ride 55% of FTP)']);
  assert.deepEqual(rows.map((r) => r.split(' · ').at(-1)), ['33 min in Z3, tempo', '14 min in Z5, VO2 max', '21 min in Z5, VO2 max', '31 min in Z2, endurance']);
  assert.ok(rows[0].includes('brisk group-ride pace') && rows[0].indexOf('brisk') < rows[0].indexOf('33 min'), 'what it trained, before the zone');
  for (const r of rows) assert.doesNotMatch(r, /Tempo work|VO2 max work/);
  // hist-01 still finds the hardest by its load beside the date
  assert.match(rows.join('\n'), /Dec 14.{0,60}Load 126/);
});

test('F-39 edges: the effort word from how the trained level feels (Coggan) or the whole-ride share (TrainingPeaks), the harder of the two', () => {
  const v = (level, name, effort, pct = 70) => rideVerdict({ trained: { level, name, sec: 1200 }, effort, effortBy: 'power', intensityPct: pct });
  assert.equal(v(3, 'tempo', 'Easy ride').word, 'Moderate ride');
  assert.equal(v(3, 'tempo', 'Easy ride').basis, 'feels 3–4 of 10');
  assert.equal(v(4, 'threshold', 'Moderate ride').word, 'Hard ride');
  assert.equal(v(5, 'VO2 max', 'Moderate ride').word, 'Very hard ride');
  assert.equal(v(6, 'anaerobic capacity', 'Easy ride').word, 'Very hard ride');
  assert.equal(v(6, 'anaerobic capacity', 'Easy ride').what, 'short all-out bursts');
  // the whole ride reads harder than the trained level: the harder word, on its own basis
  assert.deepEqual([v(3, 'tempo', 'Hard ride', 88).word, v(3, 'tempo', 'Hard ride', 88).basis], ['Hard ride', 'whole ride 88% of FTP']);
  assert.equal(v(3, 'tempo', 'Moderate ride').basis, 'feels 3–4 of 10'); // a tie stays with the trained level
  // endurance or nothing trained: the whole-ride share, both sides of each TrainingPeaks edge
  for (const [f, w] of [[0.749, 'Easy ride'], [0.75, 'Moderate ride'], [0.849, 'Moderate ride'], [0.85, 'Hard ride'], [0.949, 'Hard ride'], [0.95, 'Very hard ride'], [1.2, 'Very hard ride']] as const) assert.equal(effortWord(f), w, `IF ${f}`);
  const easy = v(2, 'endurance', 'Easy ride', 60);
  assert.deepEqual(easy, { word: 'Easy ride', basis: 'whole ride 60% of FTP', what: 'all-day pace', zone: '20 min in Z2, endurance', label: 'Easy ride, all-day pace', by: 'power' });
  assert.equal(rideVerdict({ trained: null, effort: 'Hard ride', effortBy: 'hr', intensityPct: null }).label, 'Hard ride');
});

test('F-39: headline, past-rides row, share card and closing voice line say the same effort', () => {
  const s = rideSummary({ samples: Array.from({ length: 3600 }, (_, i) => ({ watts: i < 600 || i >= 3000 ? 120 : 160, hr: 140, rpm: 88 })), np: 152, movingMs: 3600000, ftp: 200, maxHr: 190 });
  assert.equal(s.effort, 'Moderate ride, brisk group-ride pace');
  const head = summaryParts(s).top.match(/<p class="sm-head">([^<]*)/)[1];
  assert.ok(head.startsWith('Moderate ride (feels 3–4 of 10) · brisk group-ride pace'), head);
  assert.match(listLine({ id: Date.UTC(2026, 11, 18, 18), sum: s }, 'UTC'), /^Fri, Dec 18 · Moderate ride \(feels 3–4 of 10\) · .* · brisk group-ride pace · 40 min in Z3, tempo$/);
  const card = shareModel({ sum: s, samples: [], ftp: 200, maxHr: 190, date: new Date(0) });
  assert.ok([card.title, card.verdict].includes('Moderate ride, brisk group-ride pace'), JSON.stringify(card));
  assert.equal(closingLine(s.effort), 'Ride done. Moderate ride, brisk group-ride pace.');
  // a ride saved before plain verdicts still lists as it did
  assert.equal(listLine({ id: Date.UTC(2026, 11, 18, 18), sum: { moving: '60:00', tss: 53, verdict: { word: 'Tempo work', basis: '33 min in Z3', by: 'trained' } } }, 'UTC'), 'Fri, Dec 18 · 60:00 · Load 53 · Tempo work (33 min in Z3)');
});

test('F-39: the key under "How hard was it?" says what the effort words rest on', () => {
  assert.match(summaryScreen({ ride: 'steady' }).screen, /Easy to very hard: how its main work feels on Coggan's 10-point scale: easy under 3, moderate 3 to 4 \(tempo\), hard 4 to 5 \(threshold\), very hard 6 and up\./);
});

// ---- F-42, F-27: after a missed interval, does it still count, and what next?

test('F-42 edges: an interval under its band still counts as the work its average reached (Coggan zone), both sides of each edge', () => {
  const B = [190, 210] satisfies [number, number]; // 95-105% of a 200 W FTP: Z4 threshold
  assert.equal(missJudge(190, B, 200), null); // in the band: no miss
  assert.equal(missJudge(189.9, B, 200).words, 'still counts as threshold work (Z4)');
  assert.equal(missJudge(182, B, 200).words, 'still counts as threshold work (Z4)'); // 91% of FTP: Z4 starts here
  assert.equal(missJudge(181.9, B, 200).words, 'still counts, though it averaged tempo power (Z3), not threshold');
  assert.equal(missJudge(181.9, B, 200).counts, false);
  // a VO2 band starts where Z5 does (106%), so a near miss averaged threshold power
  assert.equal(missJudge(211, [212, 240], 200).words, 'still counts, though it averaged threshold power (Z4), not VO2 max');
  assert.equal(missJudge(NaN, B, 200), null);
  assert.equal(missJudge(150, B, 0), null);
  assert.equal(missJudge(0, B, 200), null); // no power at all isn't an interval ridden
  assert.equal(missJudge(100, B, 200).words, 'still counts, though it averaged recovery power (Z1), not threshold'); // Z1, under 55%
  assert.equal(missJudge(40, [60, 100], 200).words, 'still counts as recovery work (Z1)'); // a Z1 target, under it
});

test('F-42: what next after a miss: the rest\'s ceiling then the next interval, or the cool-down after the last', () => {
  const steps = [{ kind: 'warmup' }, { kind: 'work', rep: 1 }, { kind: 'rest' }, { kind: 'work', rep: 2 }, { kind: 'cooldown' }];
  const band = (st) => (st.kind === 'rest' ? [80, 110] : [190, 210]);
  assert.deepEqual(missAfter(steps, 1, madeUp(band)), { restHi: 110, nextRep: 2 });
  assert.deepEqual(missAfter(steps, 3, madeUp(band)), { restHi: null, nextRep: null });
  // back-to-back intervals: the rest after the next one isn't this one's
  assert.deepEqual(missAfter([{ kind: 'work', rep: 1 }, { kind: 'work', rep: 2 }, { kind: 'rest' }], 0, madeUp(band)), { restHi: null, nextRep: 2 });
  assert.equal(missNext({ restHi: 110, nextRep: 2 }), 'ease under 110 W, then go for interval 2');
  assert.equal(missNext({ restHi: null, nextRep: null }), 'that was the last one, so spin easy');
  assert.equal(missSpoken(184, [190, 210], 200, { nextRep: 2 }), ' It still counts as threshold work. Then go for interval 2.');
  assert.equal(missSpoken(181, [190, 210], 200, { nextRep: null }), ' It still counts as tempo work. That was the last one.');
  assert.equal(missSpoken(195, [190, 210], 200, { nextRep: 2 }), '');
});

test('F-42 (live): in the rest after a missed interval, does it still count and what do I do now? A: still counts; ease under 110 W, then interval 2', () => {
  const r = liveScreen({ plan: 'threshold', at: 1100, persona: 'fader', view: 'workout', heart: { hrShift: 30, from: 980 } });
  assert.ok(r.heard.some((h) => /That one averaged 184 watts, under target\. It still counts as threshold work\. Then go for interval 2\./.test(h)), r.heard.join('\n'));
  assert.match(r.screen, /Interval 1 of 3 .*▼ UNDER .*still counts as threshold work \(Z4\) · now ease under 110 W, then go for interval 2/);
  // live-12's answer is still there
  assert.match(r.screen, /184 W/);
});

test('F-42 (summary): did the missed ones count? A: each says so, and that no redo is needed', () => {
  const head = (watts) => ridePurpose({ checks: watts.map((w) => ({ watts: w, band: [190, 210] })), maxHr: 190, ftp: 200 }).headline;
  assert.match(head([200, 185, 200]), /Interval 2 still counts as threshold work \(Z4\); no need to redo it\.$/);
  assert.match(head([185, 186, 200]), /Intervals 1 and 2 still count as threshold work \(Z4\); no need to redo them\.$/);
  assert.match(head([185, 170, 200]), /Interval 1 still counts as threshold work \(Z4\)\. Interval 2 still counts, though it averaged tempo power \(Z3\), not threshold; no need to redo them\.$/);
  assert.doesNotMatch(head([200, 200, 215]), /still count/); // over the band isn't a miss
});
