/**
 * Acceptance tests: each one is a rider's question with its answer key,
 * written before the build (outside-in, as Eric's mentor's lousy-agents
 * and lousy-list recommend). The unit tests beside them pin the parts;
 * these pin what the rider sees.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rideSummary, summaryHtml } from '../src/summary.js';

const ride = (secs, s) => Array.from({ length: secs }, (_, i) => ({ t: i * 1000, ...s }));

test('Q: I rode 90 minutes at 174 bpm with no power meter (threshold 173). What load did that carry?', () => {
  // TrainingPeaks (Friel): 174 is 100.6% of 173, zone 5a, 100 TSS an hour, so 90 min is about 150
  const s = rideSummary({ samples: ride(5400, { hr: 174, watts: null }), np: null, movingMs: 5400000, ftp: 200, maxHr: 190, lthr: 173 });
  assert.equal(s.tss, null); // no power, no power load
  assert.deepEqual(s.hrLoad, { value: 150, from: 'hr' });
  const html = summaryHtml(s);
  assert.match(html, /Load 150<\/b> from heart rate/);
  // and the answer key's catch: over an hour at threshold can't be, so the threshold may be set low (Friel)
  assert.match(html, /threshold heart rate may be set low/);
});

test('Q: Same ride, but I never set a threshold heart rate. Does it make a load up?', () => {
  const s = rideSummary({ samples: ride(5400, { hr: 174, watts: null }), np: null, movingMs: 5400000, ftp: 200, maxHr: 190 });
  assert.equal(s.hrLoad, null);
  assert.match(summaryHtml(s), /Set your threshold heart rate to get a load from heart rate/);
});

test('Q: An easy hour at 130 bpm (threshold 173), no power. Is the load low?', () => {
  // 130 / 173 = 75%, zone 1, 30 an hour
  const s = rideSummary({ samples: ride(3600, { hr: 130, watts: null }), np: null, movingMs: 3600000, ftp: 200, maxHr: 190, lthr: 173 });
  assert.equal(s.hrLoad.value, 30);
  assert.doesNotMatch(summaryHtml(s), /set low/);
});

test('Q: With power I still get the power load, not the heart rate one', () => {
  const s = rideSummary({ samples: ride(3600, { hr: 174, watts: 200 }), np: 200, movingMs: 3600000, ftp: 200, maxHr: 190, lthr: 173 });
  assert.equal(s.tss, 100);
  assert.doesNotMatch(summaryHtml(s), /from heart rate/);
});
