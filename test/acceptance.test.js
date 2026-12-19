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

test('Q: After two rides, can I find both, newest first, and reopen the first one\'s story?', async () => {
  const { History, memoryBackend, listLine } = await import('../src/history.js');
  const h = new History(memoryBackend());
  const tues = rideSummary({ samples: ride(3600, { hr: 150, watts: 160 }), np: 160, movingMs: 3600000, ftp: 200, maxHr: 190 });
  const thurs = rideSummary({ samples: ride(1800, { hr: 172, watts: 210 }), np: 210, movingMs: 1800000, ftp: 200, maxHr: 190 });
  await h.save({ startedAt: Date.UTC(2026, 11, 22, 23, 0), sum: tues, samples: [] });
  await h.save({ startedAt: Date.UTC(2026, 11, 24, 23, 0), sum: thurs, samples: [] });
  const list = await h.list();
  assert.equal(list.length, 2);
  assert.ok(list[0].id > list[1].id); // newest first
  assert.match(listLine(list[1], 'America/Chicago'), /^Tue, Dec 22 · 60:00 · Load 64 · Endurance ride/);
  const first = await h.get(list[1].id);
  assert.match(summaryHtml(first.sum), /Load 64/);
  assert.equal((await h.get(12345)), null);
});

test('Q: A simulated ride never lands in my history', async () => {
  const { shouldKeep } = await import('../src/history.js');
  assert.equal(shouldKeep({ demo: true, movingMs: 3600000 }), false);
  assert.equal(shouldKeep({ demo: false, movingMs: 30000 }), false); // under a minute: a test press, not a ride
  assert.equal(shouldKeep({ demo: false, movingMs: 600000 }), true);
});
