// Round 14 open item (severity 3): an easy ride paced by heart rate was
// credited "60 min in Z2" by power zones, hiding that heart rate ran over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rideSummary, summaryParts } from '../src/summary.js';

test('a heart-rate-paced ride is credited by heart rate; a power ride says its zones are power zones', () => {
  const samples = Array.from({ length: 3600 }, (_, i) => ({ t: i * 1000, watts: 135, hr: i < 1800 ? 125 : 145, rpm: 88 }));
  const base = { samples, np: 135, movingMs: 3600000, ftp: 200, maxHr: 190, free: true, practice: true };
  const hr = summaryParts(rideSummary({ ...base, aim: { mode: 'hr', low: 105, high: 133, inBandMs: 1800000, belowMs: 0, aboveMs: 1800000, activeMs: 3600000 } })).top;
  assert.match(hr, /<p class="sm-trained">Heart rate zones: mostly Z\d \(\d+–\d+ bpm\), \d+ of 60 min\.<\/p>/);
  assert.doesNotMatch(hr, /by power zones/);
  const pw = summaryParts(rideSummary({ ...base, aim: { mode: 'power', low: 110, high: 150, inBandMs: 3600000, belowMs: 0, aboveMs: 0, activeMs: 3600000 } })).top;
  assert.match(pw, /Trained, by power zones: endurance, 60 min in Z2\./);
  // the word key sits folded at the top for a new rider
  assert.match(pw, /<details class="sm-key"><summary>What FTP, load and the zones mean<\/summary>/);
});
