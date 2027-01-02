/**
 * Adapters from real app data to the parts (src/ready-parts.ts, src/strength/set-check.ts): the
 * recovery gauges must say what the readiness screen says, and the strength
 * rest screen's set check must judge the logged set against its own range.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recoveryData, mountReady } from '../../src/ready-parts.ts';
import { setCheckHtml } from '../../src/strength/set-check.ts';
import { readinessView } from '../../src/readiness.ts';
import { draw } from '../../src/parts.ts';
import { RESTING_HR, SLEEP } from '../../src/part-gauges.ts';

const DAY = 86400000;
const now = Date.UTC(2026, 11, 19, 15);
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
/** 60 days of wellness: HRV around 55 ms, the last week at `week` ms; resting HR 50, this week `rhr`. */
const days = (week, rhr = 50) => Array.from({ length: 60 }, (_, i) => {
  const t = now - (59 - i) * DAY;
  const last = i >= 53;
  return { day: iso(t), hrv: last ? week : 55 + ((i * 7) % 9) - 4, rhr: last ? rhr : 50, sleepSecs: i === 59 ? 7.5 * 3600 : 7 * 3600, sleepScore: null };
});

test('"Hard day or easy?" The recovery part gives the same verdict as the readiness screen, in both directions', () => {
  for (const [week, want] of [[42, 'Easy ride or rest'], [56, 'Hard session is fine']] as const) {
    const d = days(week);
    const glance = readinessView(d, now).glance.summary;
    assert.ok(glance.startsWith(want), glance);
    assert.equal(recoveryData(d, now).recovery.verdict.words, want);
  }
});

test('recovery data: HRV is the 7-day average with its usual range, sleep is last night\'s, resting heart rate this week\'s; no range is claimed for it', () => {
  const r = recoveryData(days(42, 58), now).recovery;
  assert.equal(r.hrv, 42);
  assert.ok(r.hrvNormal[0] < 55 && r.hrvNormal[1] > 50);
  assert.equal(r.sleep, 7.5);
  assert.equal(r.restingHr, 58);
});

test('too few readings: no verdict, never a made-up answer', () => {
  assert.equal(recoveryData(days(42).slice(-5), now).recovery.verdict, null);
});

const step = { kind: 'work', ex: 'press', name: 'Dumbbell bench press', set: 2, of: 3, low: 8, high: 12, reps: 10, weight: 40, restSec: 90 };
const view = (reps, over = {}) => ({ step, asking: { kind: 'work', ex: 'press', name: step.name, reps, weight: 40 }, restLeftSec: 60, ...over });

test('"Did that set count?" The rest screen judges the logged set against its range: 6 short, 10 in, 14 past (add weight)', () => {
  assert.match(setCheckHtml(view(6)), /data-state="under">2 reps short of the range</);
  assert.match(setCheckHtml(view(10)), /data-state="on">in the range</);
  assert.match(setCheckHtml(view(14)), /past the range: add weight next set/);
  assert.match(setCheckHtml(view(10)), /pt-small/);
});

test('no set check for a warm-up, a set with no range, or nothing logged', () => {
  assert.equal(setCheckHtml(view(10, { asking: { kind: 'warmup', ex: 'press', reps: 8 } })), '');
  assert.equal(setCheckHtml(view(10, { step: { ...step, low: undefined } })), '');
  assert.equal(setCheckHtml({ step, asking: null }), '');
  assert.equal(setCheckHtml(view(10, { asking: { kind: 'work', ex: 'row', reps: 10 } })), '', 'a range from another lift is never used');
});

test('the set check follows the rider\'s saved pick', () => {
  assert.match(setCheckHtml(view(10), { 'gauge.reps': 'ring' }), /pt-gauge pt-ring/);
});

test('resting heart rate shows its usual, the same number the readiness line gives, and draws no bar that compares against nothing', () => {
  const d = days(42, 58);
  const r = recoveryData(d, now).recovery;
  const line = readinessView(d, now).lines.find((l) => l.startsWith('Resting heart rate'));
  assert.match(line, new RegExp(`usual ${r.restingUsual}\\b`));
  const html = draw(RESTING_HR, { recovery: r }, {});
  assert.match(html, /usual 51 bpm/);
  assert.match(html, /class="pt-usual"/);
  assert.doesNotMatch(html, /class="pt-fill"/);
  assert.equal(recoveryData(d.slice(-10), now).recovery.restingUsual, null, 'under 14 readings there is no usual, as in readiness.js');
});

test('blind round 3 fixes: sleep reads in hours and minutes like the summary line, resting heart rate says it is a 7-day average and is not drawn in the alarm-looking heart colour', () => {
  const r = { sleep: 5 + 40 / 60, sleepNeed: [7, 9], restingHr: 58, restingUsual: 55 };
  const sleep = draw(SLEEP, { recovery: r }, {});
  assert.match(sleep, /<b>5:40<\/b>/);
  assert.match(sleep, /1 h 20 min short of your aim/);
  const rhr = draw(RESTING_HR, { recovery: r }, {});
  assert.match(rhr, /Resting heart rate, 7-day average/);
  assert.match(rhr, /data-m="plain"/);
  assert.match(rhr, /3 bpm above your usual/);
});

test('readiness panel mount (won blind round 3, 4 of 4 riders): gauges plus the why line, and the old lines are hidden; nothing when there is no verdict yet', () => {
  const box = { innerHTML: '' };
  const lines = { hidden: false };
  mountReady(box, lines, days(42, 58), now);
  assert.match(box.innerHTML, /data-part="gauge.hrv"/);
  assert.match(box.innerHTML, /data-part="gauge.resting-hr"/);
  assert.match(box.innerHTML, /data-part="gauge.sleep"/);
  assert.match(box.innerHTML, /Why: In an HRV-guided training study/);
  assert.equal(lines.hidden, true);
  mountReady(box, lines, days(42).slice(-5), now);
  assert.equal(box.innerHTML, '');
  assert.equal(lines.hidden, false);
});

test('the sleep gauge shows the same minutes as the readiness summary (no rounding to tenths of an hour)', () => {
  const d = days(56).map((x, i, a) => (i === a.length - 1 ? { ...x, sleepSecs: 7 * 3600 + 25 * 60 } : x));
  assert.match(readinessView(d, now).glance.summary, /7 h 25 min/);
  const box = { innerHTML: '' };
  mountReady(box, { hidden: false }, d, now);
  assert.match(box.innerHTML, /<b>7:25<\/b>/);
});
