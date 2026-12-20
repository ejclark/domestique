/** Performance as a North Star (tools/metrics/performance.mjs): headline numbers and the lap card's training-science section. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isValidated, activeMinutes, bestWindow, headline, training, lines, nextReset, sessions } from '../tools/metrics/performance.mjs';
import { compute } from '../tools/metrics/efficiency.mjs';
import { lap, text } from '../tools/loop/next.mjs';

const NOW = new Date('2026-12-20T12:00:00Z');
const push = (sha, at, over = {}) => ({ sha, kind: 'push', pushed_at: at, conclusion: 'success', reverted: false, push_to_live_s: 40, live_at: at, ...over });
const CI = [
  push('a1', '2026-12-20T10:00:00Z'),
  push('a2', '2026-12-20T10:10:00Z', { push_to_live_s: 25 }),
  push('a3', '2026-12-20T10:20:00Z', { conclusion: 'failure', live_at: null, push_to_live_s: null }),
  push('a4', '2026-12-20T10:25:00Z', { conclusion: 'cancelled', batched: true, push_to_live_s: 300 }),
  push('a5', '2026-12-20T11:50:00Z', { reverted: true, conclusion: 'failure' }),
  push('d1', '2026-12-20T11:55:00Z', { docs_only: true, push_to_live_s: null, live_at: null }),
  { sha: 'r1', kind: 'drill', pushed_at: '2026-12-20T11:00:00Z', conclusion: 'success' },
  push('old', '2026-12-01T10:00:00Z', { push_to_live_s: 10 }),
];
const COST = [
  { at: '2026-12-20', kind: 'builder', agents: 1, tokens: 300000 },
  { at: '2026-12-20', kind: 'rider', agents: 3, tokens: 600000 },
];

test('a validated change is a push whose run passed the gate (a batched push counts once a later run shipped it)', () => {
  assert.deepEqual(CI.filter(isValidated).map((r) => r.sha), ['a1', 'a2', 'a4', 'd1', 'old']);
});

test('active minutes: the 30 minutes before each push, overlaps counted once', () => {
  const t = (s) => Date.parse(`2026-12-20T${s}:00Z`);
  assert.equal(activeMinutes([t('10:00'), t('10:10'), t('12:00')]), 70);
  assert.equal(activeMinutes([]), 0);
  assert.equal(activeMinutes([t('10:00')], 15), 15);
});

test('best window: the most changes inside any span of that length', () => {
  const t = (s) => Date.parse(`2026-12-20T${s}:00Z`);
  const xs = [t('10:00'), t('10:10'), t('10:14'), t('11:30')];
  assert.equal(bestWindow(xs, 15), 3);
  assert.equal(bestWindow(xs, 10), 2, 'a window is [t, t + w): 10:10 and 10:14, not 10:00');
  assert.equal(bestWindow([], 60), 0);
});

test('headline: iterations per active minute, and tokens per validated change since the cost ledger began', () => {
  const h = headline({ ci: CI, cost: COST, since: '2026-12-13T12:00:00.000Z', now: NOW });
  assert.equal(h.pushes, 6, 'drills and rollbacks are not work pushes');
  assert.equal(h.validated, 4, 'the Dec 1 push is outside the window');
  // pushes 10:00 10:10 10:20 10:25 11:50 11:55 (+ old Dec 1 outside): [9:30-10:25] 55 + [11:20-11:55] 35 = 90
  assert.equal(h.active_min, 90);
  assert.equal(h.iterations_per_min, Math.round((4 / 90) * 1000) / 1000);
  assert.equal(h.cost_since, '2026-12-20');
  assert.equal(h.validated_costed, 4);
  assert.equal(h.tokens, 900000);
  assert.equal(h.tokens_per_validated_change, 225000);
  const none = headline({ ci: CI, cost: [], since: '2026-12-13T12:00:00.000Z', now: NOW });
  assert.equal(none.tokens_per_validated_change, null, 'no cost ledger reads as unknown, not zero');
});

test('sessions split where pushes stop for more than 30 minutes', () => {
  const t = (s) => Date.parse(`2026-12-20T${s}:00Z`);
  assert.deepEqual(sessions([t('10:00'), t('10:20'), t('11:00'), t('11:10')]).map((s) => s.length), [2, 2]);
});

test('training: power-duration, FTP, load vs fitness, overload and personal records, in their own terms', () => {
  const p = training({ ci: CI, cost: COST, ratchets: [{ at: '2026-12-19', metric: 'gate_median_s', from: 20, to: 18 }, { at: '2026-12-01', metric: 'red_mains', from: 2, to: 1 }], now: NOW });
  assert.deepEqual(p.curve, { '15': 2, '60': 3, '240': 4 }, 'over 28 days: the Dec 1 push is alone in its windows');
  assert.equal(p.ftp, 3);
  assert.equal(p.atl, Math.round(900000 / 7));
  assert.equal(p.ctl, Math.round(900000 / 28));
  assert.equal(p.form, p.ctl - p.atl);
  assert.equal(p.decoupling, null, 'date-only cost rows cannot be split by half: unknown');
  assert.deepEqual(p.overload, { count: 1, metrics: ['gate_median_s 20 → 18'] });
  assert.deepEqual(p.pr.tokens_per_change, { value: 225000, day: '2026-12-20' });
  assert.deepEqual(p.pr.push_to_live, { s: 10, sha: 'old' });
  const out = lines(p).join('\n');
  for (const want of [/power-duration/i, /FTP/, /ATL/, /CTL/, /form/i, /overload/i, /personal records/i]) assert.match(out, want);
  assert.doesNotMatch(out, /decoupling/i, 'a line we cannot compute is left out');
  assert.match(out, /CTL fills over 28 days of ledger, 1 so far/, 'a young ledger says why fitness reads low');
});

test('aerobic decoupling: tokens per change, second half of a long session against the first', () => {
  const ci = [];
  for (let m = 0; m <= 180; m += 15) ci.push(push(`s${m}`, new Date(Date.parse('2026-12-20T08:00:00Z') + m * 60000).toISOString()));
  const cost = [
    { at: '2026-12-20T08:30:00Z', kind: 'builder', agents: 1, tokens: 600000 },
    { at: '2026-12-20T10:30:00Z', kind: 'builder', agents: 1, tokens: 1050000 },
  ];
  const p = training({ ci, cost, ratchets: [], now: NOW });
  // 13 pushes 08:00-11:00, split at 09:30: 6 before (100k each), 7 from it (150k each)
  assert.equal(p.decoupling, 0.5);
  assert.match(lines(p).join('\n'), /decoupling.*\+50%/i);
});

test('the weekly usage reset is the recovery day: counted down only when its time is given', () => {
  assert.equal(nextReset(null, NOW), null);
  assert.equal(nextReset('Tue 04:00', NOW).toISOString(), '2026-12-22T04:00:00.000Z');
  assert.equal(nextReset('Sun 13:00', NOW).toISOString(), '2026-12-20T13:00:00.000Z');
  const p = training({ ci: CI, cost: COST, ratchets: [], now: NOW, reset: 'Tue 04:00' });
  assert.match(lines(p).join('\n'), /recovery: weekly usage reset in 40 h/);
});

test('efficiency carries both headline numbers, and budgets ratchet them (iterations up, tokens down)', () => {
  const res = compute({ ci: CI, agentCost: COST }, { since: '2026-12-13T12:00:00.000Z', now: NOW });
  assert.equal(res.values.iterations_per_min, 0.044);
  assert.equal(res.values.tokens_per_validated_change, 225000);
  const b = JSON.parse(readFileSync(new URL('../metrics/budgets.json', import.meta.url), 'utf8')).metrics;
  assert.equal(b.iterations_per_min.dir, 'min');
  assert.equal(b.tokens_per_validated_change.dir, 'max');
});

test('the lap card prints a Performance section from the ledgers', () => {
  const s = { scores: [], eyesOff: [], strength: [], bar: { rungs: [] }, findings: [], incidents: [], variants: [], reviews: [], signals: [], hasPrivate: true, ideas: '', rounds: [], now: NOW, perf: { ci: CI, cost: COST, ratchets: [] } };
  const out = text(lap(s));
  assert.match(out, /^Performance \(the North Star/m);
  assert.match(out, /iterations per minute 0\.044/);
  assert.match(out, /tokens per validated change 225k/);
});

test('the performance loop runs on tokens per validated change, and its lessons bank a delta', async () => {
  const { values } = await import('../tools/loop/loops.mjs');
  const reg = JSON.parse(readFileSync(new URL('../metrics/loops.json', import.meta.url), 'utf8'));
  const l = reg.loops.find((x) => x.id === 'performance');
  assert.deepEqual([l.measure, l.better, l.status], ['perf.tokensPerChange', 'down', 'running']);
  const v = values({ scores: [], eyesOff: [], strength: [], findings: [], signals: [], variants: [], ci: [], rounds: [], now: NOW, perf: { ci: CI, cost: COST, ratchets: [] } });
  assert.equal(v['perf.tokensPerChange'], 225000);
  assert.match(readFileSync(new URL('../docs/loop.md', import.meta.url), 'utf8'), /^\| performance \| agent tokens per validated change/m);
});
