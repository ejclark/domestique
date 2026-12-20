/** Product-line focus (metrics/focus.json): demoted-line items rank below the lead line until it expires. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { active, demoted, weight, line, loadFocus } from '../tools/loop/focus.mjs';
import { rank } from '../tools/loop/sparks.mjs';
import { queue } from '../tools/loop/next.mjs';

const focus = { lead: 'cycling', demote: 'strength', until: '2026-12-22T04:00:00Z', why: 't', factor: 0.25 };
const BEFORE = '2026-12-21', AFTER = '2026-12-23';

test('the repo focus file demotes strength and expires after the Monday reset', () => {
  const f = loadFocus();
  assert.equal(f.lead, 'cycling');
  assert.equal(f.demote, 'strength');
  assert.equal(f.until, '2026-12-22T04:00:00Z');
  assert.ok(f.why);
});

test('focus is in force until `until`, then ends by itself', () => {
  assert.equal(active(focus, BEFORE), true);
  assert.equal(active(focus, new Date('2026-12-22T03:59:00Z')), true);
  assert.equal(active(focus, new Date('2026-12-22T04:00:00Z')), false);
  assert.equal(active(focus, AFTER), false);
  assert.equal(active(null, BEFORE), false);
});

test('a strength item is matched by stream or by words naming lifts and strength pages', () => {
  for (const s of ['strength', 'st', 'legs', 'lift']) assert.ok(demoted({ stream: s, where: 'x' }, focus), s);
  for (const w of ['Bench press cue', 'between sets the coach', '3 reps left', 'dumbbell picker', 'goblet squat', 'EZ curl', 'strength.html header', 'src/strength/plan.js']) assert.ok(demoted({ where: w }, focus), w);
  for (const w of ['Zone answer smaller than watts', 'cool-down time left', 'pressure of a deadline', 'red_mains over budget']) assert.ok(!demoted({ where: w, stream: 'W2' }, focus), w);
  assert.ok(!demoted({ where: 'Time to first pedal stroke (new, returning, strength first set)', stream: 'W3' }, focus), 'a cycling stream item that mentions strength stays cycling');
  assert.ok(demoted({ where: 'header overlaps on strength.html', stream: 'parts' }, focus), 'another stream naming a strength page is demoted');
  assert.ok(!demoted({ where: 'Pressure of a deadline' }, focus));
});

test('weight is the factor only while in force', () => {
  const s = { stream: 'strength', where: 'x' };
  assert.equal(weight(s, focus, BEFORE), 0.25);
  assert.equal(weight(s, focus, AFTER), 1);
  assert.equal(weight({ where: 'live ride' }, focus, BEFORE), 1);
});

test('the lap card line names the lead, the date and the demoted line, and disappears after', () => {
  assert.match(line(focus, BEFORE), /^Focus: cycling leads until Mon, Dec 21, 10 PM Central; strength ranked below$/);
  assert.equal(line(focus, AFTER), null);
});

const spark = (id, where, o = {}) => ({ id, kind: 'opportunity', where, at: '2026-12-20', source: 'byproduct', moves: 4, confidence: 0.5, cost: 'S', ...o });

test('sparks: a demoted spark ranks below a weaker cycling spark until the focus ends', () => {
  const sparks = [spark('P-1', 'Pictures round for the bench press', { moves: 8 }), spark('P-2', 'Voice says time left in cool-down')];
  assert.deepEqual(rank(sparks, BEFORE, focus).map((r) => r.id), ['P-2', 'P-1']);
  assert.deepEqual(rank(sparks, AFTER, focus).map((r) => r.id), ['P-1', 'P-2']);
  assert.deepEqual(rank(sparks, BEFORE, null).map((r) => r.id), ['P-1', 'P-2'], 'no focus, no change');
});

const bar = { rungs: [] };
const st = (findings) => ({ findings, incidents: [], signals: [], ideas: '', now: BEFORE, focus });

test('next: demoted fix items move after the rest; demoted grow items rank below', () => {
  const findings = [
    { id: 'F-1', where: 'Strength page: sets counter unreadable', severity: 4, status: 'open', stream: 'st' },
    { id: 'F-2', where: 'Zone answer smaller than watts', severity: 3, status: 'open', stream: 'W2' },
    spark('P-1', 'Lifters task success number', { stream: 'strength', moves: 8 }),
    spark('P-2', 'Time to first pedal stroke'),
  ];
  const q = queue(st(findings), {}, { checks: [] });
  assert.deepEqual(q.fix.map((x) => x.what.split(' ')[0]), ['F-2', 'F-1']);
  assert.deepEqual(q.grow.map((x) => x.what.split(' ')[0]), ['P-2', 'P-1']);
  const after = queue({ ...st(findings), now: AFTER }, {}, { checks: [] });
  assert.deepEqual(after.fix.map((x) => x.what.split(' ')[0]), ['F-1', 'F-2']);
  assert.deepEqual(after.grow.map((x) => x.what.split(' ')[0]), ['P-1', 'P-2']);
  void bar;
});
