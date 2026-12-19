/** After-ride summary: sourced effort and recovery words, zones, best efforts and records. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effortWord, recoveryLine, meanMax, zoneSeconds, compareBests, rideSummary, summaryHtml, saveBests, loadBests, takeaways } from '../src/summary.js';
import { SOURCES } from '../src/sources.js';
import { POWER_ZONES } from '../src/zones.js';

test('effort follows intensity factor in TrainingPeaks ranges', () => {
  assert.equal(effortWord(0.7), 'Easy ride, recovery pace');
  assert.equal(effortWord(0.8), 'Endurance ride');
  assert.equal(effortWord(0.9), 'Hard ride, tempo to intervals');
  assert.equal(effortWord(1.0), 'Very hard ride, threshold effort');
  assert.equal(effortWord(1.1), 'All-out ride, harder than threshold');
  assert.equal(effortWord(null), null);
});

test('recovery follows training stress score in TrainingPeaks ranges', () => {
  assert.match(recoveryLine(120), /^low/);
  assert.match(recoveryLine(150), /^medium/);
  assert.match(recoveryLine(320), /^high/);
  assert.match(recoveryLine(500), /^very high/);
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
  assert.equal(s.effort, 'Very hard ride, threshold effort');
  assert.equal(s.hardSec, 600);
  assert.equal(s.topHrSec, 600); // 175 of 190 is 92%: Z5
  const html = summaryHtml(s);
  assert.match(html, /10 min<\/b> in Z5 power or higher/);
  assert.match(html, /best 1 min<\/span><b>235 W<\/b><em>first record/);
  assert.match(html, /Load \d+<\/b> low: usually recovered by tomorrow/);
});

test('takeaways tie the rider numbers to a named source', () => {
  const samples = [...Array(600).fill({ watts: 230, hr: 175 }), ...Array(30).fill({ watts: 320, hr: 180 })];
  const s = rideSummary({ samples, np: 220, movingMs: 630000, ftp: 200, maxHr: 190 });
  const t = takeaways(s);
  assert.equal(t.length, 2);
  assert.match(t[0].text, /10 min in Z5/);
  for (const x of t) assert.ok(SOURCES[x.source], x.source);
  assert.deepEqual(takeaways(rideSummary({ samples: Array(600).fill({ watts: 120 }), np: 120, movingMs: 600000, ftp: 200, maxHr: 190 })), []);
});
