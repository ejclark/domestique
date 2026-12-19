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

test('Q: Based on this ride, should I lower my FTP? A: only if the hardest 20 minutes (183 W) was all-out (sum-05)', () => {
  const lines = topLines('pushing', 'owner');
  const a = answerTo(lines, 'Is my FTP still right?');
  assert.match(a, /183 W/);
  assert.match(a, /only if you went all out/);
  assert.match(a, /^Not confirmed: 200 W is the app's starting value/, 'the first words answer the question (hsum: a starting value is never "keep")');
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
  const none = baselineCheck({ ftp: 200, rides: [], now: 0 });
  assert.equal(none.ftp.answer, "Can't tell, and 200 W is the app's starting value, not yours: no ride in the last 6 weeks had a hard 20 minutes or hour to check it against.");
  assert.equal(baselineCheck({ ftp: 200, ftpAt: 0, rides: [], now: 0 }).ftp.answer, "Can't tell yet: no ride in the last 6 weeks had a hard 20 minutes or hour to check 200 W against.");
  // 95% of 190 W is 180.5: 181 W, more than 3% under 200 W, so the lower verdict
  const low = baselineCheck({ ftp: 200, rides: [{ at: 0, bests: [{ sec: 1200, w: 190 }] }], now: 0 });
  assert.equal(low.ftp.answer, "Not confirmed: 200 W is the app's starting value, not yours. Your hardest 20 minutes in the last 6 weeks points to 181 W, which is your FTP only if you went all out.");
  assert.equal(baselineCheck({ ftp: 200, ftpAt: 0, rides: [{ at: 0, bests: [{ sec: 1200, w: 190 }] }], now: 0 }).ftp.answer, "Don't lower it yet: your hardest 20 minutes in the last 6 weeks points to 181 W, which means FTP has dropped only if you went all out.");
  assert.match(low.ftp.detail, /proves nothing unless the effort was all-out/);
  // a tie between the hour and 95% of the 20 minutes (190 W each) names the hour
  const tie = baselineCheck({ ftp: 220, rides: [{ at: 0, bests: [{ sec: 1200, w: 200 }, { sec: 3600, w: 190 }] }], now: 0 });
  assert.match(tie.ftp.answer, /^Don't lower it yet, but 220 W has no date recorded\. Your hardest hour in the last 6 weeks points to 190 W/);
  assert.match(tie.ftp.text, /Your hardest hour in the last 6 weeks points to 190 W/);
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
