/** Answer key for the trust block: every edge on both sides, worst first, three lines at most. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trustLines, trustHtml, SPIKE_W, GAP_SHARE, ABOUT_HOUR_S } from '../src/trust.js';

const secs = (n, s) => Array.from({ length: n }, () => ({ ...s }));
const kinds = (r) => trustLines(r).map((l) => l.kind);

test('trust: the edges are 2500 W, 2% and 63 minutes', () => {
  assert.equal(SPIKE_W, 2500);
  assert.equal(GAP_SHARE, 0.02);
  assert.equal(ABOUT_HOUR_S, 3780);
});

test('trust: threshold heart rate is flagged only past 63 minutes at or above it', () => {
  const at = (n) => [...secs(n, { hr: 173, watts: 200 }), ...secs(100, { hr: 150, watts: 200 })];
  assert.deepEqual(kinds({ samples: at(3780), np: 190, movingMs: 3880000, ftp: 200, lthr: 173 }), ['clean']);
  assert.deepEqual(kinds({ samples: at(3781), np: 190, movingMs: 3881000, ftp: 200, lthr: 173 }), ['lthr']);
  assert.deepEqual(kinds({ samples: at(3781), np: 190, movingMs: 3881000, ftp: 200, lthr: null }), ['clean']);
});

test('trust: FTP is flagged when normalized power reaches it over more than 63 minutes', () => {
  const s = secs(10, { hr: 150, watts: 200 });
  assert.deepEqual(kinds({ samples: s, np: 200, movingMs: 3780001, ftp: 200 }), ['ftp']);
  assert.deepEqual(kinds({ samples: s, np: 200, movingMs: 3780000, ftp: 200 }), ['clean']);
  assert.deepEqual(kinds({ samples: s, np: 199.9, movingMs: 5000000, ftp: 200 }), ['clean']);
  assert.match(trustLines({ samples: s, np: 204.6, movingMs: 5000000, ftp: 200 })[0].text, /normalized power \(205 W\) matched or beat your FTP \(200 W\)/);
});

test('trust: a dropout needs more than 2% of the ridden seconds, and only for a sensor that was there', () => {
  const ride = (gaps, key = 'hr') => {
    const s = secs(1000, { hr: 150, watts: 200 });
    for (let i = 0; i < gaps; i++) s[i * 10] = { ...s[i * 10], [key]: null };
    return s;
  };
  assert.deepEqual(kinds({ samples: ride(20), np: 200, movingMs: 1e6, ftp: 200 }), ['clean']); // exactly 2%
  assert.deepEqual(kinds({ samples: ride(21), np: 200, movingMs: 1e6, ftp: 200 }), ['gap-hr']);
  assert.deepEqual(kinds({ samples: ride(21, 'watts'), np: 200, movingMs: 1e6, ftp: 200 }), ['gap-power']);
  assert.deepEqual(kinds({ samples: secs(100, { hr: null, watts: 200 }), np: 200, movingMs: 1e5, ftp: 200 }), ['clean']); // no strap at all
});

test('trust: the dropout names the minute with most missing seconds, the earliest on a tie', () => {
  const s = secs(600, { hr: 150 });
  for (let i = 0; i < 10; i++) {
    s[250 + i] = { hr: null }; // minute 4
    s[130 + i] = { hr: null }; // minute 2: same count, earlier
  }
  assert.equal(trustLines({ samples: s, np: null, movingMs: 6e5, ftp: 200 })[0].text, 'Heart rate dropped out for 0:20 (3% of the ride), mostly around 2 min in.');
  const t = secs(100, { hr: 150 });
  for (let i = 70; i < 75; i++) t[i] = { hr: null };
  assert.equal(trustLines({ samples: t, np: null, movingMs: 1e5, ftp: 200 })[0].text, 'Heart rate dropped out for 0:05 (5% of the ride), mostly around 1 min in.');
});

test('trust: spikes count from 2500 W, with plurals', () => {
  const s = secs(100, { watts: 200 });
  s[1] = { watts: 2499 };
  assert.deepEqual(kinds({ samples: s, np: 200, movingMs: 1e5, ftp: 200 }), ['clean']);
  s[2] = { watts: 2500 };
  s[3] = { watts: 4000 };
  assert.equal(trustLines({ samples: s, np: 200, movingMs: 1e5, ftp: 200 })[0].text, '2 power spikes over 2500 W were left out.');
});

test('trust: worst first, three lines at most; a clean ride still says what was estimated', () => {
  const s = secs(5000, { hr: 175, watts: 200 });
  for (let i = 0; i < 200; i++) s[i * 20] = { ...s[i * 20], hr: null };
  s[7] = { ...s[7], watts: 3000 };
  assert.deepEqual(kinds({ samples: s, np: 210, movingMs: 5e6, ftp: 200, lthr: 173, speedEst: true }), ['lthr', 'ftp', 'gap-hr']);
  assert.deepEqual(kinds({ samples: secs(10, { watts: 200 }), np: 200, movingMs: 1e4, ftp: 200, speedEst: true }), ['clean', 'estimated']);
  assert.deepEqual(kinds({ samples: [], np: null, movingMs: 0, ftp: 200 }), ['clean']);
});

test('trust: the block is a heading and one item per line, or nothing', () => {
  assert.equal(trustHtml([]), '');
  assert.equal(trustHtml(null), '');
  assert.equal(trustHtml([{ kind: 'clean', text: 'Fine.' }]), '<div class="sm-trust"><p class="sm-trust-h">Can you trust these numbers?</p><ul><li data-kind="clean">Fine.</li></ul></div>');
});

test('trust: the dropout share rounds to the nearest percent', () => {
  const s = secs(1000, { hr: 150 });
  for (let i = 0; i < 35; i++) s[i] = { hr: null };
  assert.match(trustLines({ samples: s, np: null, movingMs: 1e6, ftp: 200 })[0].text, /\(4% of the ride\)/);
});

// H8: heart rate and power two zones apart (hsum)
import { zoneDisagreement, overMax, BLOCK_S, READ_S, MIN_BLOCKS, MOST, MAX_HOLD_S } from '../src/trust.js';

/** Five-minute blocks, each [watts, hr]. */
const blocksOf = (list) => list.flatMap(([watts, hr]) => secs(BLOCK_S, { watts, hr }));

test('zones: the edges are 5-minute stretches read over their last minute, 4 of them, two thirds apart; 5 s over max', () => {
  assert.deepEqual([BLOCK_S, READ_S, MIN_BLOCKS, MOST, MAX_HOLD_S], [300, 60, 4, 2 / 3, 5]);
});

test('zones: with a threshold, two levels apart is a disagreement; one is not', () => {
  // threshold 173: 150 bpm is level 3 (84 to 95%), 140 level 2; 100 W of 200 is level 1
  const base = { ftp: 200, maxHr: 190, lthr: 173 };
  assert.deepEqual(zoneDisagreement({ ...base, samples: blocksOf(Array(5).fill([100, 150])) }), { dir: 'hr-high', hrZone: 3, powerZone: 1, minutes: 20, of: 20, byThreshold: true });
  assert.equal(zoneDisagreement({ ...base, samples: blocksOf(Array(5).fill([100, 140])) }), null);
  // heart rate low: 190 W (95%, level 4) at 120 bpm (69%, level 2)
  assert.equal(zoneDisagreement({ ...base, samples: blocksOf(Array(5).fill([190, 120])) }).dir, 'hr-low');
  // a 3-minute tail is no stretch
  assert.equal(zoneDisagreement({ ...base, samples: [...blocksOf(Array(4).fill([100, 150])), ...secs(180, { watts: 100, hr: 150 })] }), null);
});

test('zones: without a threshold it takes three zones, by % of max', () => {
  const base = { ftp: 200, maxHr: 190 };
  // 155 bpm is 82% of 190 (Z4), 100 W Z1: three apart; 145 bpm (76%, Z3) only two
  assert.equal(zoneDisagreement({ ...base, samples: blocksOf(Array(5).fill([100, 155])) }).byThreshold, false);
  assert.equal(zoneDisagreement({ ...base, samples: blocksOf(Array(5).fill([100, 145])) }), null);
  // a threshold at or over max is not used (zones.js rule)
  assert.equal(zoneDisagreement({ ...base, lthr: 190, samples: blocksOf(Array(5).fill([100, 145])) }), null);
});

test('zones: only settled stretches count, at least 4, and two thirds of them apart', () => {
  const base = { ftp: 200, maxHr: 190, lthr: 173 };
  // the first stretch never counts: 4 blocks give 3 settled
  assert.equal(zoneDisagreement({ ...base, samples: blocksOf(Array(4).fill([100, 150])) }), null);
  // a stretch after a change of power level doesn't count: alternating levels leave nothing settled
  assert.equal(zoneDisagreement({ ...base, samples: blocksOf([[100, 150], [190, 150], [100, 150], [190, 150], [100, 150], [190, 150]]) }), null);
  // 4 of 6 settled apart is two thirds: flagged; 3 of 6 is not
  const mix = (n) => blocksOf([[100, 140], ...Array(6).fill(0).map((_, i) => [100, i < n ? 150 : 140])]);
  assert.equal(zoneDisagreement({ ...base, samples: mix(4) })?.minutes, 20);
  assert.equal(zoneDisagreement({ ...base, samples: mix(3) }), null);
});

test('zones: a stretch needs 80% of its seconds pedalled and half its last minute with heart rate', () => {
  const base = { ftp: 200, maxHr: 190, lthr: 173 };
  const coast = blocksOf(Array(5).fill([100, 150]));
  for (let b = 0; b < 5; b++) for (let i = 0; i < 61; i++) coast[b * BLOCK_S + i].watts = 0; // 239 of 300 pedalled
  assert.equal(zoneDisagreement({ ...base, samples: coast }), null);
  const ok = blocksOf(Array(5).fill([100, 150]));
  for (let b = 0; b < 5; b++) for (let i = 0; i < 60; i++) ok[b * BLOCK_S + i].watts = 0; // 240 pedalled
  assert.ok(zoneDisagreement({ ...base, samples: ok }));
  const noHr = blocksOf(Array(5).fill([100, 150]));
  for (let b = 0; b < 5; b++) for (let i = BLOCK_S - 31; i < BLOCK_S; i++) noHr[b * BLOCK_S + i].hr = null; // 29 of 60
  assert.equal(zoneDisagreement({ ...base, samples: noHr }), null);
  assert.equal(zoneDisagreement({ ...base, ftp: 0, samples: blocksOf(Array(5).fill([100, 150])) }), null);
});

test('zones: power above level 5 counts as 5 and is said so; the line names both settings and their dates', () => {
  // 300 W of 200 is level 6, counted as 5; 120 bpm is level 2 by threshold: three apart, heart rate low
  const z = zoneDisagreement({ ftp: 200, maxHr: 190, lthr: 173, samples: blocksOf(Array(5).fill([300, 120])) });
  assert.equal(z.powerZone, 5);
  const l = trustLines({ samples: blocksOf(Array(5).fill([300, 120])), np: 300, movingMs: 1.5e6, ftp: 200, maxHr: 190, lthr: 173, when: { ftp: 'set Dec 3', lthr: 'no date recorded' } })[0];
  assert.equal(l.kind, 'zones-disagree');
  assert.equal(l.text, "Heart rate and power disagree: for 20 of 20 steady minutes, heart rate sat in Z2 while power sat in Z5 or higher. Coggan's levels pair the two by your threshold, so your FTP (200 W, set Dec 3) may be set low, or your threshold heart rate (173, no date recorded) high.");
  const m = trustLines({ samples: blocksOf(Array(5).fill([100, 155])), np: 100, movingMs: 1.5e6, ftp: 200, maxHr: 190 })[0];
  assert.match(m.text, /Without a threshold heart rate the two line up only roughly, but three zones apart is more than that, so your FTP \(200 W\) may be set high, or your max heart rate \(190\) low\. Heat and dehydration raise heart rate too\.$/);
});

test('over max: held 5 seconds, over and not at the max', () => {
  const s = secs(60, { hr: 150 });
  for (let i = 10; i < 15; i++) s[i] = { hr: 191 };
  assert.equal(overMax(s, 190), 191);
  assert.equal(overMax(s, 191), null);
  s[12] = { hr: null };
  assert.equal(overMax(s, 190), null); // a gap breaks the hold
  const t = secs(60, { hr: 150 });
  for (let i = 10; i < 14; i++) t[i] = { hr: 200 };
  assert.equal(overMax(t, 190), null); // 4 s is a blip
  for (let i = 55; i < 60; i++) t[i] = { hr: 195 };
  assert.equal(overMax(t, 190), 195); // the last seconds count
  assert.equal(overMax(t, 0), null);
  assert.equal(overMax(secs(3, { hr: 200 }), 190), null);
  assert.equal(trustLines({ samples: t, np: null, movingMs: 6e4, ftp: 200, maxHr: 190, when: { hr: 'set Dec 3' } })[0].text, 'Heart rate held 195 for 5 seconds or more, over your max of 190 (set Dec 3). Max heart rate is the highest your heart reaches, so yours is at least 195: raise it in Settings so your heart-rate numbers fit.');
});
