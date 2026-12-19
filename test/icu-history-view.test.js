// The winning words for "How your bests changed" (blind round, Dec 19).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { historyView } from '../src/icu-history-view.js';

const NOW = Date.UTC(2026, 11, 19, 16);
const history = [
  { label: 'Jan–Mar 2026', bests: { 60: 300, 600: null, 1200: 200, 3600: null } },
  { label: 'Apr–Jun', bests: { 60: 340, 600: 240, 1200: 214, 3600: 186 } },
  { label: 'Jul–Sep', bests: { 60: 320, 600: 230, 1200: 205, 3600: null } },
  { label: 'Oct–Dec', bests: { 60: null, 600: null, 1200: null, 3600: null } },
];
const eftp = [{ day: '2026-03-21', w: 170 }, { day: '2026-04-12', w: 186 }, { day: '2026-09-11', w: 172 }];

test('one sentence per length, the empty quarter explained, and what to do with the FTP gap', () => {
  const v = historyView({ ok: true, ftp: 200, history, eftp }, NOW);
  assert.equal(v.head, 'Estimated FTP peaked at 186 W on Apr 12 and was 172 W after your last ride with power, on Sep 11. Your FTP setting is 200 W, 28 W above that estimate.');
  assert.deepEqual(v.lines, [
    '1 min: best 340 W in Apr–Jun, then 320 W in Jul–Sep (20 W lower).',
    '10 min: best 240 W in Apr–Jun, then 230 W in Jul–Sep (10 W lower).',
    '20 min: best 214 W in Apr–Jun, then 205 W in Jul–Sep (9 W lower).',
    '1 hour: 186 W in Apr–Jun, the only quarter with an effort that long.',
    'No rides with power since Sep 11, so Oct–Dec has no bests yet.',
  ]);
  assert.equal(v.action, 'To match it, set FTP to 172 W in Settings, or test again first: your last ride with power was 3 months ago.');
});

test('a rising best, a setting that matches, a recent ride, and nothing at all', () => {
  const up = [{ label: 'A', bests: { 60: 300, 600: null, 1200: null, 3600: null } }, { label: 'B', bests: { 60: 320, 600: null, 1200: null, 3600: null } }];
  const v = historyView({ ok: true, ftp: 172, history: up, eftp: [{ day: '2026-12-10', w: 174 }] }, NOW);
  assert.deepEqual(v.lines, ['1 min: best 320 W, in B, the latest quarter with one.']);
  assert.equal(v.action, '');
  const recent = historyView({ ok: true, ftp: 220, history: up, eftp: [{ day: '2026-12-10', w: 174 }] }, NOW);
  assert.equal(recent.action, 'To match it, set FTP to 174 W in Settings.');
  assert.equal(historyView({ ok: true, ftp: 200, history: [], eftp: [] }, NOW), null);
  assert.equal(historyView({ ok: false }, NOW), null);
  assert.equal(historyView(null, NOW), null);
});
