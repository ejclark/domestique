/** Answer key for efforts found on a free ride: every edge on both sides. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findEfforts, effortsStory, effortsHtml, HARD_SHARE, MIN_EFFORT_S, MAX_DIP_S, RECOVERY_S } from '../src/efforts.ts';
import { madeUp } from '../tools/types/made-up.mts';

const build = (parts) => {
  const out = [];
  for (const [n, watts, hr = 150] of parts) for (let i = 0; i < n; i++) out.push({ watts, hr });
  return out;
};
const secs = (parts, ftp = 200) => findEfforts(build(parts), ftp).map((e) => e.sec);

test('efforts: the edges are 91% of FTP, 20 s, a 15 s dip and a minute for recovery', () => {
  assert.equal(HARD_SHARE, 0.91);
  assert.equal(MIN_EFFORT_S, 20);
  assert.equal(MAX_DIP_S, 15);
  assert.equal(RECOVERY_S, 60);
});

test('efforts: hard starts at exactly 91% of FTP', () => {
  assert.deepEqual(secs([[30, 100], [30, 182], [30, 100]]), [30]);
  assert.deepEqual(secs([[30, 100], [30, 181], [30, 100]]), []);
});

test('efforts: 20 s counts, 19 s is a surge', () => {
  assert.deepEqual(secs([[30, 100], [20, 250], [30, 100]]), [20]);
  assert.deepEqual(secs([[30, 100], [19, 250], [30, 100]]), []);
});

test('efforts: a 15 s dip joins the effort, 16 s splits it; a stop inside always splits', () => {
  assert.deepEqual(secs([[30, 100], [30, 250], [15, 120], [30, 250], [30, 100]]), [75]);
  assert.deepEqual(secs([[30, 100], [30, 250], [16, 120], [30, 250], [30, 100]]), [30, 30]);
  assert.deepEqual(secs([[30, 100], [30, 250], [1, 14], [30, 250], [30, 100]]), [30, 30]);
  assert.deepEqual(secs([[30, 100], [30, 250], [1, 15], [30, 250], [30, 100]]), [61]); // 15 W is soft pedalling, not a stop
  assert.deepEqual(secs([[30, 100], [30, 250], [3, null], [30, 250], [30, 100]]), [63]); // a dropout is not a stop
});

test('efforts: no FTP, no efforts; an effort at the very start or end still counts', () => {
  assert.deepEqual(findEfforts(build([[40, 250]]), 0), []);
  assert.deepEqual(secs([[40, 250]]), [40]);
});

test('efforts: each effort carries its average, zone, heart rate and the fall a minute after', () => {
  const s = build([[10, 100, 120], [30, 250, 160], [59, 100, 150], [1, 100, 130], [5, 100, 128]]);
  s[25].hr = 175;
  const [e] = findEfforts(s, 200);
  assert.deepEqual(e, { start: 10, sec: 30, watts: 250, zone: 6, hr: 161, peakHr: 175, hrDrop: 30 });
  const short = findEfforts(build([[30, 250, 160], [10, 100, 150]]), 200)[0];
  assert.equal(short.hrDrop, null); // the ride ended before a minute passed
  const noHr = findEfforts(build([[30, 250, null], [70, 100, null]]), 200)[0];
  assert.deepEqual([noHr.hr, noHr.peakHr, noHr.hrDrop], [null, null, null]);
  const spike = build([[30, 250]]);
  spike[3] = { watts: 3000, hr: 150 };
  assert.equal(findEfforts(spike, 200)[0].watts, 342); // the raw average; the summary's spike filter applies elsewhere
});

test('efforts: the story counts, sizes, fades and recovers in plain words', () => {
  const e = (sec, watts, zone, hrDrop = null) => ({ sec, watts, zone, hrDrop });
  assert.equal(effortsStory([]), '');
  assert.equal(effortsStory(madeUp([e(45, 300, 6, 20)])), '1 hard effort, 45 s, Z6. Heart rate came down 20 bpm in the minute after it.');
  assert.equal(effortsStory(madeUp([e(240, 240, 5), e(216, 240, 5)])), '2 hard efforts, 4 min each, mostly Z5. They held steady, first to last.'); // within 10%
  assert.equal(effortsStory(madeUp([e(240, 240, 5), e(215, 240, 5)])), '2 hard efforts, 4 min each, mostly Z5. They held steady, first to last.'); // both round to 4 min
  assert.equal(effortsStory(madeUp([e(240, 240, 5), e(170, 240, 5)])), '2 hard efforts, 3 min to 4 min, mostly Z5. They held steady, first to last.');
  assert.equal(effortsStory(madeUp([e(60, 200, 4), e(600, 194, 4)])), '2 hard efforts, 1 min to 10 min, mostly Z4. The last was 3% under the first.');
  assert.equal(effortsStory(madeUp([e(60, 200, 4), e(60, 195, 4)])), '2 hard efforts, 1 min each, mostly Z4. They held steady, first to last.');
  assert.equal(effortsStory(madeUp([e(60, 200, 4), e(60, 206, 4)])), '2 hard efforts, 1 min each, mostly Z4. The last was 3% over the first.');
  assert.equal(effortsStory(madeUp([e(60, 200, 4, 10), e(60, 205, 5, 21), e(60, 210, 5)])).endsWith('Heart rate came down 16 bpm in the minute after each, on average.'), true);
  assert.match(effortsStory(madeUp([e(60, 200, 4), e(60, 200, 5)])), /mostly Z5/); // a tie: the harder zone
});

test('efforts: the block shows the story and up to 10 rows', () => {
  const many = Array.from({ length: 12 }, () => ({ sec: 65, watts: 250, zone: 6, peakHr: 170, hrDrop: 20 }));
  const html = effortsHtml(many);
  assert.equal(html.match(/<li>/g).length, 10);
  assert.match(html, /<li><b>1<\/b> 250 W · heart rate down 20 after<\/li>/); // length, zone and peak are the same in every row
  assert.match(html, /Heart rate peaked at 170 in each\./);
  assert.match(effortsHtml([{ sec: 30, watts: 250, zone: 6, peakHr: null, hrDrop: null }]), /<li><b>1<\/b> 0:30 · 250 W · Z6<\/li>/);
  assert.equal(effortsHtml([]), '');
});

test('efforts: edge cases of the words and the heart-rate reads', () => {
  const e = (sec, zone = 5) => ({ sec, watts: 250, zone, hrDrop: null });
  assert.match(effortsStory(madeUp([e(90)])), /1 hard effort, 2 min, Z5/);
  assert.match(effortsStory(madeUp([e(60)])), /1 hard effort, 1 min, Z5/);
  assert.match(effortsStory(madeUp([e(45), e(50)])), /48 s each/); // exactly 10% apart
  assert.match(effortsStory(madeUp([e(44), e(50)])), /44 s to 50 s/);
  assert.match(effortsStory(madeUp([e(60, 4), e(60, 4), e(60, 5)])), /mostly Z4/); // the most common wins over the harder
  assert.match(effortsHtml([{ sec: 60, watts: 250, zone: 6, peakHr: null, hrDrop: null }]), /1:00 · 250 W/);
  // a strap reading 0 (off the skin) is no reading: left out of the effort and of the recovery
  const s = [];
  for (let i = 0; i < 30; i++) s.push({ watts: 250, hr: i < 10 ? 0 : 160 });
  for (let i = 0; i < 70; i++) s.push({ watts: 100, hr: i === 59 ? 0 : 140 });
  const [x] = findEfforts(s, 200);
  assert.equal(x.hr, 160);
  assert.equal(x.hrDrop, null);
  const t = [];
  for (let i = 0; i < 30; i++) t.push({ watts: 250, hr: 160 });
  t[29].hr = 0;
  for (let i = 0; i < 70; i++) t.push({ watts: 100, hr: 140 });
  assert.equal(findEfforts(t, 200)[0].hrDrop, null);
});
