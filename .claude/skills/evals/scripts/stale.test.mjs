/** stale.mjs: each flag fires on its fault and stays quiet without it. Run: node --test .claude/skills/evals/scripts/stale.test.mjs */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLog, stale, neverFailed, toGraduate, resampled } from './stale.mjs';

const CSV = 'date,commit,task,persona,pass,ease,method\n';
const csv = (task, n, commits, pass = 1) => Array.from({ length: n }, (_, i) => `2026-12-19,c${i % commits},${task},new,${pass},6,blind`).join('\n') + '\n';
const row = (id, at, kind, rate) => JSON.stringify({ at, sha: 'a', id, kind, rate }) + '\n';
const world = (o = {}) => ({ logs: {}, exists: () => true, live: new Set(), everRows: [], changedSince: () => 0, ...o });
const ok = { id: 'x', status: 'active', why: 'F-1', guards: ['a.js'], cost: 0, log: null };
const flags = (evals, w) => stale(evals, world(w)).map((f) => f.flag);

test('a sound eval raises nothing', () => assert.deepEqual(flags([ok]), []));
test('gone, no-reason and no-note are broken', () => {
  assert.deepEqual(flags([ok], { exists: () => false }), ['gone']);
  assert.deepEqual(flags([{ ...ok, why: '' }]), ['no-reason']);
  assert.deepEqual(flags([{ ...ok, guards: [] }]), ['no-reason']);
  assert.deepEqual(flags([{ id: 'r', status: 'retired', why: 'x' }]), ['no-note']);
  assert.deepEqual(flags([{ id: 'r', status: 'parked', why: 'x', note: 'Dec 1: y' }]), []);
});
test('overdue: never scored, or its files changed since', () => {
  const e = { ...ok, log: { file: 'l.jsonl', rows: '"id":"V-' } };
  assert.deepEqual(flags([e], { logs: { 'l.jsonl': [] } }), ['overdue']);
  const logs = { 'l.jsonl': parseLog('l.jsonl', row('V-1', '2026-12-19T00:00:00Z', 'regression', 1)) };
  assert.deepEqual(flags([e], { logs }), []);
  assert.deepEqual(flags([e], { logs, changedSince: (p, at) => (at.startsWith('2026-12-19') ? 2 : 0) }), ['overdue']);
});
test('too-easy needs 9 clean tries over 3 commits, and only for evals that cost tokens', () => {
  const never = (s) => neverFailed(parseLog('s.csv', CSV + s)).ids;
  assert.deepEqual(never(csv('t-1', 9, 3)), ['t-1']);
  assert.deepEqual(never(csv('t-1', 8, 3)), []);
  assert.deepEqual(never(csv('t-1', 9, 2)), []);
  assert.deepEqual(never(csv('t-1', 9, 3) + csv('t-1', 1, 1, 0)), []);
  const logs = { 's.csv': parseLog('s.csv', CSV + csv('t-1', 9, 3)) }, e = { ...ok, log: { file: 's.csv', task: '^t-' } };
  assert.deepEqual(flags([{ ...e, cost: 5 }], { logs }), ['too-easy']);
  assert.deepEqual(flags([e], { logs }), []);
});
test('graduate: a capability case perfect in its last two runs, never a regression case', () => {
  const g = (...r) => toGraduate(parseLog('l.jsonl', r.join('')));
  assert.deepEqual(g(row('V-5', '1', 'capability', 1), row('V-5', '2', 'capability', 1)), ['V-5']);
  assert.deepEqual(g(row('V-5', '1', 'capability', 1)), []);
  assert.deepEqual(g(row('V-5', '1', 'capability', 1), row('V-5', '2', 'capability', 0.9)), []);
  assert.deepEqual(g(row('V-1', '1', 'regression', 1), row('V-1', '2', 'regression', 1)), []);
});
test('one re-tested task leaves the rest of the bank overdue, and its easy tasks flagged as old', () => {
  const logs = { 's.csv': parseLog('s.csv', CSV + csv('t-1', 9, 3) + csv('t-2', 9, 3) + '2026-12-22,z,t-2,new,1,6,blind\n') };
  const e = { ...ok, cost: 5, log: { file: 's.csv', task: '^t-' } };
  const found = stale([e], world({ logs, changedSince: (p, at) => (at < '2026-12-21' ? 3 : 0) }));
  assert.deepEqual(found.map((f) => f.flag), ['overdue', 'too-easy']);
  assert.match(found[1].say, /\(1 last scored before/);
});
test('resampled: only the last two runs, and never for a case whose samples only grow', () => {
  const run = (at, n) => JSON.stringify({ at, id: 'V-3', kind: 'capability', rate: 0.9, n }) + '\n';
  const rows = (...n) => parseLog('l.jsonl', n.map((x, i) => run(String(i), x)).join(''));
  assert.deepEqual(resampled(rows(84, 168)), ['V-3 84 to 168']);
  assert.deepEqual(resampled(rows(84, 168, 168)), []);
  const e = { ...ok, log: { file: 'l.jsonl', rows: '"id":"V-' } }, logs = { 'l.jsonl': rows(84, 168) };
  assert.deepEqual(flags([e], { logs }), ['resampled']);
  assert.deepEqual(flags([{ ...e, grows: true }], { logs }), []);
});
test('rotate: a held-out bank ridden on two commits', () => {
  const e = { ...ok, heldout: true, log: { file: 's.csv', task: '^h-' } };
  assert.deepEqual(flags([e], { logs: { 's.csv': parseLog('s.csv', CSV + csv('h-1', 2, 2)) } }), ['rotate']);
  assert.deepEqual(flags([e], { logs: { 's.csv': parseLog('s.csv', CSV + csv('h-1', 2, 1)) } }), []);
});
test('lost: a scored case that no longer runs, a deleted row, a task no row covers', () => {
  const logs = { 'l.jsonl': parseLog('l.jsonl', row('C-2', '2026-12-19', 'capability', 0)) };
  const e = { ...ok, cases: true, log: { file: 'l.jsonl', rows: '"id":"C-' } };
  assert.deepEqual(flags([e], { logs, live: new Set(['C-2']) }), []);
  assert.deepEqual(flags([e], { logs, live: new Set(['C-20']) }), ['lost']);
  assert.deepEqual(flags([{ ...e, dropped: { 'C-2': 'Dec 23: fixed in the app, F-9 guards it' } }], { logs }), []);
  assert.deepEqual(flags([ok], { everRows: ['x', 'y'] }), ['lost']);
  assert.deepEqual(flags([ok], { everRows: ['x'] }), []);
  assert.deepEqual(flags([ok, { id: 'a', status: 'active', why: 'x', guards: ['a.js'], log: { file: 'docs/s.csv', task: '^live-' } }], { logs: { 'docs/s.csv': parseLog('s.csv', CSV + csv('live-1', 1, 1) + csv('zz-1', 1, 1)) } }), ['lost']);
});
