/**
 * Direction 3b, questions as headings: the after-ride summary is laid out as
 * the rider's own questions, each answered in the line right under it, with
 * the working folded below. Rider questions from the blind-task bank
 * (test/ux/tasks.json sum-01, sum-05, guard sum-02), written before the
 * change; they read the screen text the blind riders get.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summaryScreen } from '../../tools/ux-eval/screens.mjs';

/** The visible top of the summary (before the folded More), as lines. */
const topLines = (ride, profile) => {
  const { screen } = summaryScreen({ ride, profile });
  return screen.slice(0, screen.indexOf('▸ More (folded')).split('\n');
};
/** The line right under a question heading. */
const answerTo = (lines, q) => {
  const i = lines.indexOf(q);
  assert.ok(i >= 0, `no heading "${q}" in:\n${lines.join('\n')}`);
  return lines[i + 1];
};

test('Q: How hard was that ride, and will I be recovered for tomorrow? A: easy, load 30; most riders recover by tomorrow (sum-01)', () => {
  const lines = topLines('easy', 'new');
  assert.match(answerTo(lines, 'How hard was it?'), /^Easy ride\b.*load 30\b/);
  const rec = answerTo(lines, 'Am I recovered tomorrow?');
  assert.match(rec, /recover by tomorrow/);
  assert.match(rec, /^Most likely/, 'the first words answer the question');
});

test('Q: Based on this ride, should I lower my FTP? A: the ride proves at least 184 W, can\'t confirm 200 W; 183 W is FTP only if all-out (sum-05, F-19, F-37)', () => {
  const lines = topLines('pushing', 'owner');
  const a = answerTo(lines, 'Is my FTP still right?');
  // F-37: a floor of 184 W is under the set 200 W, so it supports neither keeping nor lowering
  assert.match(a, /^Can't confirm 200 W: this ride held 184 W for 90 minutes, weighted for surges, which proves your FTP is at least 184 W, not that it is 200 W\./);
  // the 183 W is named as what it is: 95% of the best 20 minutes' 193 W average
  assert.match(a, /Your best 20 minutes gives 183 W \(95% of its 193 W average\), which is your FTP only if you went all out\./);
  assert.doesNotMatch(a, /don't lower|not yours/i);
});

test('the questions come in the rider\'s order, each answered in its first line, the working folded under it', async () => {
  const lines = topLines('pushing', 'owner');
  const qs = ['Did it do its job?', 'How hard was it?', 'Am I recovered tomorrow?', 'Is my FTP still right?', 'Can I trust the numbers?'];
  const at = qs.map((q) => lines.indexOf(q));
  assert.ok(at.every((i) => i >= 0), `missing a question: ${at}`);
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  for (const q of qs) assert.doesNotMatch(answerTo(lines, q), /^▸/, `${q} opens on a fold, not an answer`);
  // in the page, a heading is followed by its answer, and every fold sits after it
  const { rideSummary, summaryParts } = await import('../../src/summary.js');
  const s = rideSummary({ samples: Array.from({ length: 3600 }, () => ({ watts: 110, hr: 120, rpm: 88 })), np: 110, movingMs: 3600000, ftp: 200, maxHr: 190, lthr: 173, baselineRides: [], now: 3600000 });
  const { top } = summaryParts(s);
  for (const sec of top.match(/<section class="sm-q"[\s\S]*?<\/section>/g)) {
    assert.match(sec, /^<section class="sm-q" data-q="\w+"><h3 class="sm-qh">[^<]+\?<\/h3><p /, sec);
  }
});

test('guard (sum-02): a ride with 33 min at tempo isn\'t headed a plain "Easy ride"', () => {
  const lines = topLines('steady', 'owner');
  assert.match(answerTo(lines, 'What did it train?'), /tempo, 33 min in Z3/);
  assert.doesNotMatch(answerTo(lines, 'How hard was it?'), /^Easy ride\b/);
});

test('answer keys: recovery verdict on both sides of each TrainingPeaks band edge; FTP with nothing to check against', async () => {
  const { recoveryAnswer } = await import('../../src/summary.js');
  const { baselineCheck } = await import('../../src/baseline.js');
  assert.equal(recoveryAnswer(null), null);
  assert.match(recoveryAnswer(149), /^Most likely: most riders recover by tomorrow/);
  assert.match(recoveryAnswer(150), /^Not fully: some tiredness tomorrow, gone in 2 days/);
  assert.match(recoveryAnswer(299), /^Not fully:/);
  assert.match(recoveryAnswer(300), /^Probably not: tiredness may last past 2 days/);
  assert.match(recoveryAnswer(449), /^Probably not:/);
  assert.match(recoveryAnswer(450), /^No: tiredness for several days is likely/);
  // F-16: no stamp can't tell the rider's own 200 W from the app's, so neither is claimed
  const none = baselineCheck({ ftp: 200, rides: [], now: 0 });
  assert.equal(none.ftp.answer, "Can't tell yet: no ride in the last 6 weeks had a hard 20 minutes or hour to check 200 W against. 200 W has no date recorded and is also where the app starts: if you never set your FTP, a 20-minute all-out test gives your own.");
  assert.doesNotMatch(none.ftp.answer, /not yours|starting value/);
  assert.equal(baselineCheck({ ftp: 200, ftpAt: 0, rides: [], now: 0 }).ftp.answer, "Can't tell yet: no ride in the last 6 weeks had a hard 20 minutes or hour to check 200 W against.");
  // 95% of 190 W is 180.5: 181 W, more than 3% under 200 W, so the lower verdict; F-19: it says which number is which
  const low = baselineCheck({ ftp: 200, rides: [{ at: 0, bests: [{ sec: 1200, w: 190 }] }], now: 0 });
  assert.match(low.ftp.answer, /^Can't confirm 200 W: your best 20 minutes in the last 6 weeks averaged 190 W, and 95% of that is 181 W, which is your FTP only if you went all out\. 200 W has no date recorded/);
  assert.equal(baselineCheck({ ftp: 200, ftpAt: 0, rides: [{ at: 0, bests: [{ sec: 1200, w: 190 }] }], now: 0 }).ftp.answer, "Can't confirm 200 W: your best 20 minutes in the last 6 weeks averaged 190 W, and 95% of that is 181 W, which is your FTP only if you went all out. A 20-minute all-out test settles whether to lower it: 95% of its average is your FTP.");
  assert.match(low.ftp.detail, /proves nothing unless the effort was all-out/);
  // a tie between the hour and 95% of the 20 minutes (190 W each) names the hour
  const tie = baselineCheck({ ftp: 210, rides: [{ at: 0, bests: [{ sec: 1200, w: 200 }, { sec: 3600, w: 190 }] }], now: 0 });
  assert.match(tie.ftp.answer, /^Can't confirm 210 W: your best hour in the last 6 weeks averaged 190 W, which is your FTP only if you went all out\. 210 W has no date recorded\. A 20-minute all-out test settles whether to lower it: 95% of its average is your FTP\.$/);
  assert.match(tie.ftp.text, /your best hour in the last 6 weeks averaged 190 W/);
});

test('the recovery scale marks the rider\'s own band, and only that one', async () => {
  const { rideSummary, summaryParts } = await import('../../src/summary.js');
  const s = rideSummary({ samples: Array.from({ length: 7200 }, () => ({ watts: 190, hr: 160, rpm: 90 })), np: 190, movingMs: 7200000, ftp: 200, maxHr: 190 });
  const { top } = summaryParts(s);
  assert.match(top, /\(this ride: 181\): under 150, most riders recover by tomorrow; <b>150 to 300, some tiredness tomorrow, gone in 2 days;<\/b> 300 to 450/);
  assert.equal((top.match(/<b>\d/g) ?? []).length, 1);
});

test('a ride saved before the FTP answer existed still reads whole', async () => {
  const { summaryParts } = await import('../../src/summary.js');
  const old = { moving: '60:00', power: [0, 3600, 0, 0, 0, 0, 0], heart: [0, 0, 0, 0, 0], bests: [], trust: [], baseline: { ftp: { text: 'Your FTP is 200 W.', problem: false, estimate: null }, lthr: null } };
  const { top } = summaryParts(old);
  assert.match(top, /<p class="sm-ftp" data-ok="true">Your FTP is 200 W\.<\/p><\/section>/);
  assert.doesNotMatch(top, /undefined/);
});
