/** After-ride summary: sourced effort and recovery words, zones, best efforts and records. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effortWord, recoveryLine, meanMax, zoneSeconds, compareBests, rideSummary, summaryHtml, saveBests, loadBests, takeaways, steadyRide, saveSteady, loadSteady } from '../src/summary.js';
import { SOURCES } from '../src/sources.js';
import { POWER_ZONES } from '../src/zones.js';

test('effort follows intensity factor in TrainingPeaks ranges', () => {
  assert.equal(effortWord(0.7), 'Easy ride');
  assert.equal(effortWord(0.8), 'Moderate ride');
  assert.equal(effortWord(0.9), 'Hard ride');
  assert.equal(effortWord(1.0), 'Very hard ride');
  assert.equal(effortWord(1.1), 'Very hard ride');
  assert.equal(effortWord(null), null);
});

test('recovery follows training stress score in TrainingPeaks ranges', () => {
  assert.match(recoveryLine(120), /by tomorrow/);
  assert.match(recoveryLine(150), /2 days/);
  assert.match(recoveryLine(320), /past 2 days/);
  assert.match(recoveryLine(500), /several days/);
});

test('best efforts are the best rolling average, and ignore glitches', () => {
  const w = [...Array(30).fill(100), ...Array(60).fill(300), ...Array(30).fill(100)];
  assert.equal(meanMax(w, 60), 300);
  assert.equal(meanMax(w, 300), null); // ride shorter than the window
  const spike = [...Array(59).fill(200), 9999];
  assert.equal(meanMax(spike, 60), Math.round((59 * 200) / 60));
});

test('zone seconds count each sample in its zone', () => {
  const s = zoneSeconds([100, 230, 230, null, 400], 200, POWER_ZONES);
  assert.equal(s[0], 1); // 50% FTP
  assert.equal(s[4], 2); // 115% FTP
  assert.equal(s[6], 1); // 200%
});

test('records: a first ride sets them, a better effort beats them', () => {
  assert.deepEqual(compareBests({ 60: 300, 300: null, 1200: null }, {}), [{ sec: 60, w: 300, was: null, best: true }]);
  assert.deepEqual(compareBests({ 60: 280 }, { 60: 300 }), [{ sec: 60, w: 280, was: 300, best: false }]);
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  saveBests(storage, [{ sec: 60, w: 300 }]);
  saveBests(storage, [{ sec: 60, w: 250 }, { sec: 300, w: 240 }]);
  assert.deepEqual(loadBests(storage), { 60: 300, 300: 240 });
});

test('a hard 25-minute ride reads as hard, with time in Z5 and a best minute', () => {
  const samples = [...Array(300).fill({ watts: 130, hr: 120 }), ...Array(600).fill({ watts: 235, hr: 175 }), ...Array(600).fill({ watts: 150, hr: 140 })];
  const s = rideSummary({ samples, np: 195, movingMs: 1500000, ftp: 200, maxHr: 190 });
  // F-20, F-39: VO2 max feels 6–7 of 10 (Coggan), the same word TrainingPeaks gives its share of FTP (97%)
  assert.equal(s.effort, 'Very hard ride, short intervals for top-end fitness');
  assert.deepEqual(s.verdict, { word: 'Very hard ride', basis: 'feels 6–7 of 10', what: 'short intervals for top-end fitness', zone: '10 min in Z5, VO2 max', label: 'Very hard ride, short intervals for top-end fitness', by: 'trained' });
  assert.equal(effortWord(0.975), 'Very hard ride');
  assert.equal(s.hardSec, 600);
  assert.equal(s.topHrSec, 600); // 175 of 190 is 92%: Z5
  const html = summaryHtml(s);
  assert.match(html, /Trained, by power zones: VO2 max, 10 min in Z5\./); // the trained line says it; the Z5-or-higher line would repeat it
  assert.match(html, /Your first bests are saved/); // a first ride's bests are a start, not records
  assert.match(html, /load \d+ \(an hour at FTP is 100\)/);
  assert.match(html, /Most likely: most riders recover by tomorrow after a load like this one \(TrainingPeaks' scale\)\./);
  assert.match(html, /<b>235<\/b> W<span class="sm-k">max power/);
});

test('takeaways tie the rider numbers to a named source', () => {
  const samples = [...Array(600).fill({ watts: 230, hr: 175 }), ...Array(30).fill({ watts: 320, hr: 180 })];
  const s = rideSummary({ samples, np: 220, movingMs: 630000, ftp: 200, maxHr: 190 });
  const t = takeaways(s);
  assert.equal(t.length, 2);
  assert.match(s.trained.text, /10 min in Z5/); // the trained line names the Z5 time
  assert.match(t[0].text, /30 to 40 minutes of VO2 max work/); // so the takeaway doesn't repeat it
  assert.match(takeaways({ ...s, trained: null })[0].text, /10 min in Z5/); // without that line it does say it
  for (const x of t) assert.ok(SOURCES[x.source], x.source);
  assert.deepEqual(takeaways(rideSummary({ samples: Array(600).fill({ watts: 120 }), np: 120, movingMs: 600000, ftp: 200, maxHr: 190 })), []);
});

test('the power curve covers Garmin lengths, and Simulate sets no records', () => {
  const samples = Array.from({ length: 700 }, (_, i) => ({ watts: i < 10 ? 600 : 220, hr: 160, rpm: 90 }));
  const s = rideSummary({ samples, np: 230, movingMs: 700000, ftp: 200, maxHr: 190, saved: { 10: 650, 60: 200 } });
  assert.deepEqual(s.bests.map((b) => b.sec), [10, 30, 60, 180, 600]);
  assert.equal(s.bests[0].best, false); // 600 under the saved 650
  assert.equal(s.bests[2].best, true); // beats 200
  assert.equal(s.maxW, 600);
  assert.equal(s.avgRpm, 90);
  assert.match(summaryHtml(s), /1 min \d+ W \(was 200\)/);
  const sim = rideSummary({ samples, np: 230, movingMs: 700000, ftp: 200, maxHr: 190, practice: true });
  assert.ok(sim.bests.every((b) => !b.best));
  assert.match(summaryHtml(sim), /Practice and sample rides don’t set records/);
});

test('distance, average speed and total time join the summary, marked when estimated from power', () => {
  const samples = Array.from({ length: 1800 }, () => ({ watts: 200, hr: 150, rpm: 90 }));
  const s = rideSummary({ samples, np: 200, movingMs: 1800000, elapsedMs: 1980000, ftp: 200, maxHr: 190, miles: 9.6, speedEst: true });
  assert.equal(s.miles, '9.6');
  assert.equal(s.avgMph, '19.2');
  assert.equal(s.total, '33:00');
  const html = summaryHtml(s);
  assert.match(html, /30:00 moving · 33:00 in all/);
  assert.match(html, /<p class="sm-totals"><b>About 9\.6 miles · about 360 calories<\/b> \(both estimated from your power; miles as if on a flat road\)/); // F-44: on the top, said once
  assert.doesNotMatch(html, /distance, est\./);
  assert.match(html, /<b>19\.2<\/b> mph<span class="sm-k">avg speed, est\./);
});

const mem = () => { const m        = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
const min = (n) => n * 60000;

test('a steady free ride is found; an interval ride or a short one is not', () => {
  const steady = { power: [0, 0, 1800, 3300, 300, 0, 0], heart: [0, 60, 300, 4800, 240], movingMs: min(90), driftPct: 8.24 };
  assert.deepEqual(steadyRide(steady), { zone: 4, drift: 8.2, minutes: 90 });
  assert.equal(steadyRide({ ...steady, power: [600, 900, 300, 900, 1200, 600, 300] }), null); // intervals spread over zones
  assert.equal(steadyRide({ ...steady, movingMs: min(15) }), null);
  assert.equal(steadyRide({ ...steady, driftPct: null }), null);
});

test('drift takeaway: the 5% mark only for easy aerobic rides, and the last like ride', () => {
  const above = takeaways({ power: [0, 0, 0, 0, 0, 0, 0], steady: { zone: 4, drift: 8.2, minutes: 90, prev: { zone: 4, drift: 9.6, minutes: 85 } } });
  assert.equal(above[0].source, 'decoupling');
  assert.match(above[0].text, /rose 8.2%/);
  assert.match(above[0].text, /5% mark doesn't apply/);
  assert.match(above[0].text, /last steady Z4 ride: 9.6% over 85 min/);
  const easy = takeaways({ power: [0, 0, 0, 0, 0, 0, 0], steady: { zone: 2, drift: 3.1, minutes: 120, prev: null } });
  assert.match(easy[0].text, /under 5% as strong aerobic endurance/);
  const fell = takeaways({ power: [0, 0, 0, 0, 0, 0, 0], steady: { zone: 2, drift: -1.5, minutes: 40, prev: null } });
  assert.match(fell[0].text, /fell 1.5%/);
});

test('steady rides are kept, the last 20', () => {
  const st = mem();
  for (let i = 0; i < 22; i++) saveSteady(st, { zone: 4, drift: i, minutes: 60 }, `2026-12-${String(i + 1).padStart(2, '0')}`);
  const list = loadSteady(st);
  assert.equal(list.length, 20);
  assert.equal(list.at(-1).drift, 21);
});
