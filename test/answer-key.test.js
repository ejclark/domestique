/**
 * Answer key: every number the app takes from a source, pinned at both
 * sides of each edge. Written after the mutation check (tools/mutate) showed
 * a zone edge could move by a tenth of FTP and every test still passed.
 * Each block names its source; when a source changes, this file changes
 * first, then the code.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POWER_ZONES, HR_ZONES, zoneIndex, applyHrThreshold, hrGuideCap } from '../src/zones.js';
import { effortWord, recoveryLine, BEST_WINDOWS, meanMax, hrLoad, steadyRide, compareBests, rideSummary, summaryHtml, takeaways, saveBests, loadBests } from '../src/summary.js';
import { LIVE_WINDOWS, RecordWatch, SIM_BESTS } from '../src/records.js';
import { Laps } from '../src/laps.js';
import { bandsNext, NEXT_LEAD_S } from '../src/trace.js';

const zoneOfPct = (pct, zones) => zoneIndex(pct * 10, 1000, zones) + 1; // percent of the anchor, 1000 so 0.1% steps are exact

test('power zones: Coggan levels (TrainingPeaks power-training-levels)', () => {
  // Z1 under 55, Z2 56-75, Z3 76-90, Z4 91-105, Z5 106-120, Z6 121-150, Z7 over 150, % of FTP
  const key = [[54.9, 1], [55.1, 2], [75.9, 2], [76.1, 3], [90.9, 3], [91.1, 4], [105.9, 4], [106.1, 5], [120.9, 5], [121.1, 6], [150.9, 6], [151.1, 7], [400, 7]];
  for (const [pct, z] of key) assert.equal(zoneOfPct(pct, POWER_ZONES), z, `${pct}% of FTP`);
  assert.equal(zoneIndex(0, 200, POWER_ZONES), -1); // no power, no zone
});

test('heart rate zones by max heart rate (60/70/80/90%)', () => {
  applyHrThreshold(0, 190);
  const key = [[59.9, 1], [60.1, 2], [69.9, 2], [70.1, 3], [79.9, 3], [80.1, 4], [89.9, 4], [90.1, 5]];
  for (const [pct, z] of key) assert.equal(zoneOfPct(pct, HR_ZONES), z, `${pct}% of max`);
  assert.equal(hrGuideCap(), Infinity);
});

test('heart rate zones by threshold heart rate: Coggan (68/84/95/106% of threshold), capped under max', () => {
  applyHrThreshold(100, 200); // threshold 100, max 200: edges at 68, 84, 95, 106 bpm
  const key = [[67, 1], [68.5, 2], [83, 2], [84.5, 3], [94, 3], [95.5, 4], [105, 4], [106.5, 5]];
  for (const [bpm, z] of key) assert.equal(zoneIndex(bpm, 200, HR_ZONES) + 1, z, `${bpm} bpm`);
  assert.equal(hrGuideCap(), 0.53); // the VO2 guide stops at the Z5 start
  applyHrThreshold(173, 190); // Eric: 1.06 x 173 = 183.4, under 0.99 x 190
  assert.equal(zoneIndex(183, 190, HR_ZONES) + 1, 4);
  assert.equal(zoneIndex(184, 190, HR_ZONES) + 1, 5);
  applyHrThreshold(185, 190); // 1.06 x 185 = 196, past max: capped at 99% of max (188.1)
  assert.equal(zoneIndex(188, 190, HR_ZONES) + 1, 4);
  assert.equal(zoneIndex(189, 190, HR_ZONES) + 1, 5);
  applyHrThreshold(79, 190); // under 80 is not a threshold heart rate: zones fall back to max
  assert.equal(hrGuideCap(), Infinity);
  applyHrThreshold(190, 190); // threshold must be under max
  assert.equal(hrGuideCap(), Infinity);
  applyHrThreshold(80, 190); // 80 counts
  assert.notEqual(hrGuideCap(), Infinity);
  applyHrThreshold(0, 190);
});

test('effort word: TrainingPeaks intensity factor ranges, said on one plain scale (F-39)', () => {
  const key = [[0.749, 'Easy ride'], [0.75, 'Moderate ride'], [0.849, 'Moderate ride'], [0.85, 'Hard ride'], [0.949, 'Hard ride'], [0.95, 'Very hard ride'], [1.049, 'Very hard ride'], [1.05, 'Very hard ride']];
  for (const [f, w] of key) assert.equal(effortWord(f), w, `IF ${f}`);
  assert.equal(effortWord(null), null);
});

test('recovery line: TrainingPeaks TSS ranges (150 / 300 / 450)', () => {
  // said as what to expect, not as low / medium / high, which argued with "hard ride"
  assert.equal(recoveryLine(149), 'most riders recover by tomorrow');
  assert.equal(recoveryLine(150), 'some tiredness tomorrow, gone in 2 days');
  assert.equal(recoveryLine(299), 'some tiredness tomorrow, gone in 2 days');
  assert.equal(recoveryLine(300), 'tiredness may last past 2 days');
  assert.equal(recoveryLine(449), 'tiredness may last past 2 days');
  assert.equal(recoveryLine(450), 'tiredness for several days is likely');
  assert.equal(recoveryLine(null), null);
});

test('best efforts: Garmin power curve lengths, mean-maximal power, glitches dropped', () => {
  assert.deepEqual(BEST_WINDOWS, [10, 30, 60, 180, 600, 1200, 1800, 3600]); // 20 min added: the FTP estimate's length (TrainingPeaks help)
  assert.equal(meanMax([100, 300, 300, 100], 2), 300);
  assert.equal(meanMax([101, 100, 100], 2), 101); // rounds, not floors: (101 + 100) / 2 = 100.5
  assert.equal(meanMax([100], 2), null);
  assert.equal(meanMax([2499, 2499], 2), 2499); // just under the glitch line counts
  assert.equal(meanMax([2500, 0], 2), 0); // 2500 W and up is a glitch
  assert.equal(meanMax([-5, 10], 2), 5); // negatives count as zero
  const cmp = compareBests({ 10: 300, 30: 250 }, { 10: 300, 30: 240 });
  assert.deepEqual(cmp.map((b) => b.best), [false, true]); // equal is not a record
  assert.deepEqual(compareBests({ 10: 300 }, {}, true).map((b) => b.best), [false]); // Simulate sets none
});

test('load from heart rate: Friel zones x TrainingPeaks TSS an hour, at both sides of each edge', () => {
  const hour = (bpm) => hrLoad(Array(3600).fill(bpm), 100).value; // threshold 100, so bpm = % of threshold
  const key = [[80.9, 30], [81, 50], [84.9, 50], [85, 60], [89.9, 60], [90, 70], [93.9, 70], [94, 80], [99.9, 80], [100, 100], [102.9, 100], [103, 120], [106.9, 120], [107, 140]];
  for (const [bpm, tss] of key) assert.equal(hour(bpm), tss, `${bpm}% of threshold`);
  assert.equal(hrLoad(Array(59).fill(150), 173), null); // under a minute of heart rate: no load
  assert.equal(hrLoad(Array(60).fill(150), 173).value, 1);
  assert.equal(hrLoad(Array(3600).fill(150), 0), null);
  assert.equal(hrLoad(Array(3600).fill(0), 173), null);
});

test('steady ride: 20 moving minutes, 70% in two neighbouring power zones', () => {
  const base = { power: [0, 0, 700, 300, 0, 0, 0], heart: [0, 0, 0, 900, 100], driftPct: 4.04 };
  assert.equal(steadyRide({ ...base, movingMs: 20 * 60000 - 1 }), null);
  assert.deepEqual(steadyRide({ ...base, movingMs: 20 * 60000 }), { zone: 4, drift: 4, minutes: 20 });
  assert.notEqual(steadyRide({ ...base, power: [0, 300, 400, 0, 300, 0, 0], movingMs: 1800000 }), null); // exactly 70% counts
  assert.equal(steadyRide({ ...base, power: [0, 299, 400, 0, 301, 0, 0], movingMs: 1800000 }), null); // 69.9% does not
  assert.equal(steadyRide({ ...base, power: [0, 300, 0, 400, 0, 300, 0], movingMs: 1800000 }), null); // 30, 40 and 30% apart, no two neighbours
  assert.equal(steadyRide({ ...base, power: [0, 0, 0, 0, 0, 0, 0], movingMs: 1800000 }), null);
});

test('record callouts: lengths of a minute or more, a 30 s gap, glitches dropped', () => {
  assert.deepEqual(LIVE_WINDOWS, [60, 180, 600, 1200, 3600]);
  assert.deepEqual(SIM_BESTS, { 60: 250, 180: 185, 600: 160, 1200: 158 });
  const r = new RecordWatch({ 60: 100, 180: 100 });
  for (let i = 0; i < 180; i++) r.push(200);
  r.commit(r.check(0), 0);
  assert.equal(r.check(29999), null);
  assert.equal(r.check(30000).sec, 180);
  const g = new RecordWatch({ 60: 100 });
  for (let i = 0; i < 60; i++) g.push(2499);
  assert.equal(g.check(0).w, 2499);
  const h = new RecordWatch({ 60: 100 });
  for (let i = 0; i < 60; i++) h.push(2500);
  assert.equal(h.check(0), null);
  const e = new RecordWatch({ 60: 200 });
  for (let i = 0; i < 60; i++) e.push(200);
  assert.equal(e.check(0), null); // equalling a best is not a new one
});

test('laps: a second or more to count, glitches and empty heart rate dropped, averages rounded', () => {
  const l = new Laps();
  l.add({ watts: 100 }, 999);
  assert.equal(l.mark(), null);
  assert.deepEqual(l.all(), []);
  l.add({ watts: 100 }, 1);
  assert.equal(l.all().length, 1);
  const m = new Laps();
  m.add({ watts: 0, hr: 0 });
  m.add({ watts: 2499, hr: 150 });
  m.add({ watts: 2500, hr: null });
  assert.deepEqual(m.current(), { n: 1, ms: 3000, watts: 1250, hr: 150, maxW: 2499 });
  const n = new Laps();
  n.add({ watts: 101, hr: 151 });
  n.add({ watts: 100, hr: 150 });
  assert.equal(n.current().watts, 101); // 100.5 rounds up
  assert.equal(n.current().hr, 151);
  const k = new Laps();
  k.add({ watts: 100.6 });
  assert.equal(k.current().maxW, 101);
});

test('where to be next: the last 15 s of a step', () => {
  assert.equal(NEXT_LEAD_S, 15);
  const at = (left) => bandsNext({ power: [{ s0: 0, s1: left, lo: 1, hi: 2 }, { s0: left, s1: 60, lo: 3, hi: 4 }] });
  assert.deepEqual(at(15), { power: [3, 4] });
  assert.equal(at(15.1), null);
});

test('zone tables are one continuous scale: each zone starts where the last one ends', async () => {
  const { hrShare } = await import('../src/zones.js');
  for (const [name, zs] of [['power', POWER_ZONES], ['heart rate', HR_ZONES]]) {
    assert.equal(zs[0].lo, 0, `${name} starts at 0`);
    assert.equal(zs.at(-1).hi, Infinity, `${name} is open at the top`);
    for (let i = 1; i < zs.length; i++) assert.equal(zs[i].lo, zs[i - 1].hi, `${name} zone ${i + 1}`);
  }
  applyHrThreshold(173, 190);
  for (let i = 1; i < HR_ZONES.length; i++) assert.equal(HR_ZONES[i].lo, HR_ZONES[i - 1].hi);
  assert.equal(HR_ZONES[0].lo, 0);
  // a plan's heart rate guide keeps its place in the zones: halfway up Z2 by max stays halfway up Z2 by threshold
  const mid = (HR_ZONES[1].lo + HR_ZONES[1].hi) / 2;
  assert.ok(Math.abs(hrShare(0.65) - mid) < 1e-9);
  assert.ok(Math.abs(hrShare(0.7) - HR_ZONES[1].hi) < 1e-9); // an edge maps to the edge
  assert.ok(Math.abs(hrShare(0.5) - 0.5) < 1e-9); // the scale's ends stay put
  assert.ok(Math.abs(hrShare(1.05) - 1.05) < 1e-9);
  assert.ok(Math.abs(hrShare(0.95) - (HR_ZONES[4].lo + (1 / 3) * (1.05 - HR_ZONES[4].lo))) < 1e-9); // a third up the top zone, which runs 90 to 105% by max
  applyHrThreshold(0, 190);
  assert.equal(hrShare(0.83), 0.83); // by max, nothing moves
  assert.equal(hrShare(0.55), 0.55);
});

test('reserve above FTP: Skiba W-prime balance, 20 kJ, drains above FTP and refills below', async () => {
  const { Reserve, holdText } = await import('../src/zones.js');
  const r = new Reserve(200);
  assert.equal(r.max, 20000);
  r.tick(300, 10); // 100 W over FTP for 10 s: 1000 J gone
  assert.equal(r.left, 19000);
  assert.equal(r.pct(), 95);
  r.tick(200, 0); // no time, no change
  assert.equal(r.left, 19000);
  r.tick(150, 1); // refill with tau = 546 e^(-0.01 x 50) + 316
  const tau = 546 * Math.exp(-0.5) + 316;
  assert.ok(Math.abs(r.left - (19000 + 1000 * (1 - Math.exp(-1 / tau)))) < 1e-6);
  r.tick(200, 1); // at FTP it refills, it doesn't drain
  assert.ok(r.left > 19000);
  r.tick(5000, 100); // can't go below empty
  assert.equal(r.left, 0);
  r.reset();
  assert.equal(r.secondsLeft(300), 200); // 20000 J / 100 W
  assert.equal(r.secondsLeft(200), null);
  assert.equal(holdText(200, 200, r), 'an hour or more');
  assert.equal(holdText(1200, 200, r), '20 s'); // 20000 / 1000
  assert.equal(holdText(533, 200, r), '60 s'.replace('60 s', '1 min')); // 60.06 s is a minute
  assert.equal(holdText(534, 200, r), '60 s'); // 59.88 s rounds to 60 s, still under a minute
  assert.equal(holdText(null, 200, r), '--');
});

test('time in zones and VO2 time count only real time in a real zone', async () => {
  const { ZoneClock, vo2Time, stress } = await import('../src/zones.js');
  const c = new ZoneClock(3);
  c.add(1, 1000);
  c.add(-1, 1000);
  c.add(2, 0);
  c.add(0, -5);
  assert.deepEqual(c.ms, [0, 1000, 0]);
  assert.deepEqual(c.shares(), [0, 100, 0]);
  c.reset();
  assert.deepEqual(c.shares(), [0, 0, 0]);
  assert.equal(vo2Time([0, 0, 0, 0, 5, 6, 7], [0, 0, 0, 0, 99]), 18); // power zones 5 to 7
  assert.equal(vo2Time([0, 0, 0, 1, 0, 0, 0], [0, 0, 0, 0, 99]), 0); // power present: heart rate not used
  assert.equal(vo2Time([0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 99]), 99); // no power: heart rate zone 5
  assert.deepEqual(stress(200, 200, 3600000), { tss: 100, ifactor: 1 }); // an hour at FTP is 100
  assert.equal(stress(null, 200, 3600000).tss, null);
});

test('summary numbers: pedalling-only averages, glitches out, rounded, totals only when they add something', () => {
  const samples = [
    { hr: 150, watts: 101, rpm: 91 }, { hr: 151, watts: 100, rpm: 90 }, { hr: 0, watts: 0, rpm: 0 },
    { hr: null, watts: 2499, rpm: 249 }, { hr: null, watts: 2500, rpm: 250 }, { hr: null, watts: -1, rpm: -1 },
  ];
  const s = rideSummary({ samples, np: 150, movingMs: 120000, ftp: 200, maxHr: 190, elapsedMs: 180000, miles: 0.05 });
  assert.equal(s.avgW, Math.round((101 + 100 + 2499) / 3)); // zeros, negatives and 2500 W glitches left out
  assert.equal(s.maxW, 2499);
  assert.equal(s.avgRpm, Math.round((91 + 90 + 249) / 3)); // 250 rpm and up is a glitch
  assert.equal(s.maxRpm, 249);
  assert.equal(s.total, '3:00'); // a minute or more stopped: show the total
  assert.equal(rideSummary({ samples, np: 150, movingMs: 120000, ftp: 200, maxHr: 190, elapsedMs: 179999 }).total, null);
  assert.equal(s.miles, '0.1'); // 0.05 mi counts
  assert.equal(rideSummary({ samples, np: 150, movingMs: 120000, ftp: 200, maxHr: 190, miles: 0.049 }).miles, null);
  assert.equal(s.avgMph, (0.05 / (120000 / 3600000)).toFixed(1));
  assert.equal(rideSummary({ samples, np: 150, movingMs: 60000, ftp: 200, maxHr: 190, miles: 1 }).avgMph, null); // a minute or less: no average speed
  assert.equal(rideSummary({ samples, np: 150, movingMs: 60001, ftp: 200, maxHr: 190, miles: 1 }).avgMph, '60.0');
  assert.equal(s.hasHr, true);
  assert.equal(rideSummary({ samples: [{ hr: 0 }, { hr: null }], np: null, movingMs: 2000, ftp: 200, maxHr: 190 }).hasHr, false);
  assert.equal(rideSummary({ samples, np: 141.4, movingMs: 3600000, ftp: 200, maxHr: 190 }).tss, 50); // 49.98 rounds, not floors
});

test('takeaways: VO2 note from a minute in Z5, burst note from 10 s in Z6+, two at most', () => {
  const base = { power: [0, 0, 0, 0, 0, 0, 0], steady: null, ftp: 200, bests: [{ sec: 30, w: 242 }] }; // a real 30-second burst in Z6
  const t = (power) => takeaways({ ...base, power });
  assert.equal(t([0, 0, 0, 0, 59, 0, 0]).length, 0);
  assert.equal(t([0, 0, 0, 0, 60, 0, 0])[0].source, 'power-levels');
  assert.equal(t([0, 0, 0, 0, 0, 5, 4]).length, 0); // 9 s of bursts
  assert.equal(t([0, 0, 0, 0, 0, 5, 5])[0].source, 'hr-engine'); // 10 s, Z6 and Z7 together
  assert.match(t([0, 0, 0, 0, 0, 0, 10])[0].text, /Z6 and up, 10 s/);
  // seconds over Z6 with no 30 seconds that reach it are scattered spikes, not a burst
  assert.equal(takeaways({ ...base, bests: [{ sec: 30, w: 241 }], power: [0, 0, 0, 0, 0, 0, 30] }).length, 0);
  assert.equal(takeaways({ ...base, bests: [], power: [0, 0, 0, 0, 0, 0, 30] }).length, 0);
  const three = takeaways({ ...base, power: [0, 0, 0, 0, 60, 5, 5], steady: { zone: 4, drift: 3, minutes: 30, prev: null } });
  assert.equal(three.length, 2);
  assert.equal(three[0].source, 'decoupling'); // the free ride's own line first
  assert.match(t([0, 0, 0, 0, 3600, 0, 0])[0].text, /1 h 0 min in Z5/);
  assert.match(t([0, 0, 0, 0, 3599, 0, 0])[0].text, /60 min in Z5/);
});

test('drift takeaway bands: the 5% mark only up to Z2, and 5 and 10% at their edges', () => {
  const line = (zone, drift, prev = null) => takeaways({ power: [0, 0, 0, 0, 0, 0, 0], steady: { zone, drift, minutes: 40, prev } })[0].text;
  assert.match(line(2, 4.9), /under 5% as strong aerobic endurance/);
  assert.match(line(2, 5), /5 to 10% as some fatigue/);
  assert.match(line(2, 10), /5 to 10% as some fatigue/);
  assert.match(line(2, 10.1), /over 10%/);
  assert.match(line(3, 4), /5% mark doesn't apply/);
  assert.match(line(1, 4), /under 5%/);
  assert.match(line(4, 6, { zone: 4, drift: 7.5, minutes: 85 }), /last steady Z4 ride: 7.5% over 85 min/);
});

test('steady rides compare with the last one in the same heart rate zone only', () => {
  const steadyRun = (zoneSecs) => rideSummary({
    samples: Array.from({ length: 1500 }, () => ({ hr: zoneSecs, watts: 160 })), np: 160, movingMs: 1500000, ftp: 200, maxHr: 190, driftPct: 3,
    steadyBefore: [{ zone: 4, drift: 9, minutes: 60 }, { zone: 2, drift: 2, minutes: 70 }, { zone: 4, drift: 6, minutes: 50 }],
  }).steady;
  applyHrThreshold(0, 190);
  const z4 = steadyRun(160); // 160/190 = 84%: zone 4 by max
  assert.equal(z4.zone, 4);
  assert.deepEqual(z4.prev, { zone: 4, drift: 6, minutes: 50 }); // the newest zone 4 ride, not the zone 2 one
  const z3 = steadyRun(140); // 74%: zone 3, none before
  assert.equal(z3.prev, null);
});

test('load from heart rate: the "threshold may be set low" note needs over an hour at 100 an hour or more', () => {
  const html = (bpm, secs) => summaryHtml(rideSummary({ samples: Array(secs).fill({ hr: bpm, watts: null }), np: null, movingMs: secs * 1000, ftp: 200, maxHr: 190, lthr: 100 }));
  assert.match(html(100, 3800), /set low/); // 1.06 h at 100 an hour
  assert.doesNotMatch(html(100, 3780), /set low/); // 1.05 h: within an hour's slack
  assert.doesNotMatch(html(99, 7200), /set low/); // two hours at 80 an hour is fine
});

test('saved bests keep the higher value; a tie leaves it', () => {
  const m = {};
  const st = { getItem: (k) => m[k] ?? null, setItem: (k, v) => (m[k] = v) };
  saveBests(st, [{ sec: 60, w: 300 }]);
  saveBests(st, [{ sec: 60, w: 300 }, { sec: 10, w: 500 }]);
  saveBests(st, [{ sec: 60, w: 299 }]);
  assert.deepEqual(loadBests(st), { 60: 300, 10: 500 });
  st.setItem('domestique:bests', 'null');
  assert.deepEqual(loadBests(st), {});
  st.setItem('domestique:bests', '{oops');
  assert.deepEqual(loadBests(st), {});
});

test('answer key: a ride is kept from its first moving second, never a demo; under 10 minutes it is a test', async () => {
  const { shouldKeep } = await import('../src/history.js');
  const { guessKind } = await import('../src/ride-kind.js');
  assert.equal(shouldKeep({ demo: false, movingMs: 0 }), false);
  assert.equal(shouldKeep({ demo: false, movingMs: 1000 }), true);
  assert.equal(guessKind(599999), 'test');
  assert.equal(guessKind(600000), 'ride');
  assert.equal(shouldKeep({ demo: true, movingMs: 3600000 }), false);
});
