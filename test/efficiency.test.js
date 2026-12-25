/** The self-running efficiency audit (F-68, ADR 0023): numbers, budgets, ratchet, filing. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { compute, check, worst, ratchet, sparksFor, summary, record, median, percentile, breachKey, load as loadEff, withRatchets, HINT } from '../tools/metrics/efficiency.mjs';
import { top, overlap, FOLD } from '../tools/loop/sparks.mjs';
import { efficiencyLine, lap, text } from '../tools/loop/next.mjs';

const NOW = new Date('2026-12-20T03:00:00Z');
const SINCE = '2026-12-13T03:00:00.000Z';
const ci = (sha, at, over = {}) => ({ run_id: sha, sha, kind: 'push', pushed_at: at, push_to_live_s: 40, conclusion: 'success', red_minutes: 0, smoke: 'pass', reverted: false, step_s: { Gate: 15, Smoke: 3 }, ...over });

/** A week of fixture ledgers with one of everything the audit reads. */
function fixture() {
  return {
    ci: [
      ci('a1', '2026-12-19T10:00:00Z', { push_to_live_s: 30 }),
      ci('a2', '2026-12-19T10:05:00Z', { push_to_live_s: 50, step_s: { Gate: 25, 'npm test': 4 } }),
      ci('a3', '2026-12-19T10:10:00Z', { push_to_live_s: 100, red_minutes: 2.5, conclusion: 'failure', smoke: 'none' }),
      ci('d1', '2026-12-19T11:00:00Z', { kind: 'drill', smoke: 'fail', reverted: true, push_to_live_s: null }),
      ci('a4', '2026-12-19T12:00:00Z', { smoke: 'fail', reverted: true, push_to_live_s: 60 }),
      ci('old', '2026-12-01T10:00:00Z', { push_to_live_s: 999, red_minutes: 9 }),
    ],
    incidents: [
      { at: '2026-12-19T12:00:10Z', kind: 'live-broken', caught_by: 'smoke', cause: 'blank page after deploy', guard: 'x' },
      { at: '2026-12-19T11:00:10Z', kind: 'live-broken', caught_by: 'drill', cause: 'revert drill', guard: 'x' },
    ],
    reviews: [
      { at: '2026-12-19T09:00:00Z', lens: 'architect', verdict: 'changes', raised: ['F-2'] },
      ...Array.from({ length: 6 }, (_, i) => ({ at: `2026-12-19T09:0${i}:30Z`, lens: 'quiet', verdict: 'pass', raised: [], independent: true })),
      ...Array.from({ length: 6 }, (_, i) => ({ at: `2026-12-19T09:0${i}:40Z`, lens: 'selfwalked', verdict: 'pass', raised: [], independent: false })),
      ...Array.from({ length: 6 }, (_, i) => ({ at: `2026-12-18T09:0${i}:30Z`, lens: 'mended', verdict: 'pass', raised: [], independent: true })),
      { at: '2026-12-19T09:30:00Z', lens: 'mended', verdict: 'pass', raised: [], independent: true },
    ],
    evals: [{ at: '2026-12-19T08:00:00Z', sha: 'e1', id: 'V-1', rate: 1 }, { at: '2026-12-19T08:00:00Z', sha: 'e1', id: 'V-2', rate: 0.5 }],
    findings: [
      { id: 'F-1', at: '2026-12-18', severity: 3, status: 'open' },
      { id: 'F-1', at: '2026-12-18', status: 'fixed' },
      { id: 'F-1', at: '2026-12-19', status: 'open' },
      { id: 'F-2', at: '2026-12-19', severity: 2, status: 'open', reviewer: 'architect', source: 'review' },
      { id: 'F-2', at: '2026-12-19', status: 'fixed' },
      { id: 'F-3', at: '2026-12-19', severity: 3, status: 'open', source: 'eval' },
      { id: 'F-3', at: '2026-12-19', status: 'fixed' },
      { id: 'P-1', kind: 'opportunity', at: '2026-12-18', where: 'one', status: 'open' },
      { id: 'P-1', status: 'taken' },
      { id: 'P-2', kind: 'opportunity', at: '2026-12-18', where: 'two', status: 'open' },
      { id: 'P-3', kind: 'opportunity', at: '2026-12-01', where: 'three, older than the window', status: 'open' },
      { id: 'P-4', kind: 'opportunity', at: '2026-12-19', where: 'four', status: 'open' },
      { id: 'P-4', status: 'expired', expired_at: '2026-12-19' },
    ],
    cost: [
      { at: '2026-12-19T20:00:00Z', round: '2026-12-19|c1|blind', part: 'tuned', agents: 4, agent_tokens: 600000 },
      { at: '2026-12-19T20:00:01Z', round: '2026-12-19|c1|blind|heldout-v3', part: 'heldout', agents: 2, agent_tokens: 400000 },
      { at: '2026-12-19T20:00:02Z', round: 'projected|x', part: 'other', agents: 99, projected: true },
    ],
  };
}

const budgets = () => ({
  ratchet: { runs: 3, margin: 0.1, step: 0.5 },
  zero_catch_min_runs: 5,
  metrics: {
    push_to_live_median_s: { dir: 'max', budget: 45, baseline: 42 },
    red_mains: { dir: 'max', budget: 1, integer: true, floor: 0 },
    tokens_per_agent: { dir: 'max', budget: 150000, integer: true },
    sparks_acted_ratio: { dir: 'min', budget: 0.03 },
    reopen_rate: { dir: 'max', budget: 0.1, floor: 0 },
  },
  layers: { 'lens:mended': { corrected: '2026-12-19T00:00:00Z', how: 'path-only' } },
});

test('median and nearest-rank p90', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([1, 2, 3, 4]), 2.5);
  assert.equal(median([]), null);
  assert.equal(percentile([10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 0.9), 90);
  assert.equal(percentile([5], 0.9), 5);
});

test('compute: ship, smoke, layers, sparks, reopen and tokens over the window only', () => {
  const r = compute(fixture(), { since: SINCE, now: NOW, budgets: budgets() });
  const v = r.values;
  assert.equal(v.deploys, 4, 'push rows with a push-to-live; drill and the old row out');
  assert.equal(v.push_to_live_median_s, 55);
  assert.equal(v.push_to_live_p90_s, 100);
  assert.equal(v.gate_median_s, 15);
  assert.equal(v.test_step_median_s, 4);
  assert.deepEqual([v.red_mains, v.red_minutes, v.red_latest], [1, 2.5, '2026-12-19T10:10:00Z']);
  assert.deepEqual([v.smoke_pass, v.smoke_fail, v.smoke_fail_drill, v.smoke_real_catches, v.smoke_false_alarms], [2, 2, 1, 1, 0]);
  assert.deepEqual([v.auto_reverts, v.auto_reverts_drill], [1, 1]);
  assert.deepEqual([v.eval_runs, v.eval_cases, v.eval_catches], [1, 2, 1]);
  assert.deepEqual([v.sparks_logged, v.sparks_acted, v.sparks_expired, v.sparks_acted_ratio], [3, 1, 1, 0.333]);
  assert.deepEqual([v.fixes, v.fixes_reopened, v.reopen_rate], [3, 1, 0.333]);
  assert.deepEqual([v.agents_per_round, v.tokens_per_round, v.tokens_per_agent], [6, 1000000, 166667], 'projections never count');
  const arch = r.lenses.find((x) => x.lens === 'architect');
  assert.deepEqual([arch.reviews, arch.raised, arch.became_finding, arch.real], [1, 1, 1, 1]);
});

test('a layer with zero catches over enough runs is flagged; a corrected one is judged afresh', () => {
  const r = compute(fixture(), { since: SINCE, now: NOW, budgets: budgets() });
  const layer = (id) => r.layers.find((l) => l.layer === id);
  assert.equal(layer('lens:quiet').zero, true, '6 reviews, nothing raised');
  assert.equal(layer('lens:selfwalked').zero, false, 'six looks by the builder are no case against a lens');
  assert.equal(layer('lens:architect').zero, false);
  assert.equal(r.lenses.find((x) => x.lens === 'mended').reviews, 7, 'all reviews still counted in the totals');
  assert.deepEqual([layer('lens:mended').runs, layer('lens:mended').zero], [1, false], 'only the review after its correction counts');
  assert.equal(layer('smoke').zero, false, 'smoke caught one live break');
  const kept = budgets(); kept.layers['lens:quiet'] = { keep: 'insurance' };
  const k = compute(fixture(), { since: SINCE, now: NOW, budgets: kept }).layers.find((l) => l.layer === 'lens:quiet');
  assert.equal(k.kept, 'insurance');
});

test('check: max and min budgets, beat by the margin, worst breach by share over', () => {
  const c = check({ push_to_live_median_s: 55, red_mains: 0, tokens_per_agent: 166667, sparks_acted_ratio: 0.333, reopen_rate: null }, budgets());
  const by = Object.fromEntries(c.map((x) => [x.metric, x]));
  assert.deepEqual([by.push_to_live_median_s.ok, by.push_to_live_median_s.over], [false, 0.222]);
  assert.deepEqual([by.red_mains.ok, by.red_mains.beat], [true, true]);
  assert.deepEqual([by.sparks_acted_ratio.ok, by.sparks_acted_ratio.beat], [true, true]);
  assert.equal(by.reopen_rate.ok, null, 'no data is neither pass nor breach');
  assert.equal(worst(c).metric, 'push_to_live_median_s');
  assert.equal(check({ push_to_live_median_s: 45 }, budgets())[0].ok, true, 'at the budget passes');
  assert.equal(check({ push_to_live_median_s: 40.5 }, budgets())[0].beat, true, 'beat at exactly 10% under');
  assert.equal(check({ push_to_live_median_s: 40.6 }, budgets())[0].beat, false);
});

test('ratchet: three non-overlapping windows beating the budget tighten it toward the least good value, never looser', () => {
  // each run reads the 7 days before it: runs a week apart are three separate weeks of data (review ab0f8b9)
  const wk = (d, v) => ({ at: `2026-12-${String(d).padStart(2, '0')}T10:00:00Z`, since: new Date(Date.parse(`2026-12-${String(d).padStart(2, '0')}T10:00:00Z`) - 7 * 864e5).toISOString(), values: v });
  const b = budgets();
  const hist = [wk(5, { push_to_live_median_s: 30, red_mains: 0, sparks_acted_ratio: 0.05 }), wk(10, { push_to_live_median_s: 20, red_mains: 0, sparks_acted_ratio: 0.09 }), wk(12, { push_to_live_median_s: 34, red_mains: 0, sparks_acted_ratio: 0.04 })];
  const { budgets: nb, changes } = ratchet(b, hist, wk(19, { push_to_live_median_s: 32, red_mains: 0, sparks_acted_ratio: 0.06 }));
  const by = Object.fromEntries(changes.map((c) => [c.metric, c]));
  assert.deepEqual(by.push_to_live_median_s, { metric: 'push_to_live_median_s', from: 45, to: 39.5 }, 'windows ending 19, 12, 5 (the 10th overlaps the 12th\'s week): 32, 34, 30; halfway from 45 to 34');
  assert.deepEqual(by.red_mains, { metric: 'red_mains', from: 1, to: 0 }, 'integer, toward the value, floor 0');
  assert.deepEqual(by.sparks_acted_ratio, { metric: 'sparks_acted_ratio', from: 0.03, to: 0.035 }, 'min: up toward the least good, 0.04');
  assert.equal(nb.metrics.push_to_live_median_s.budget, 39.5);
  assert.equal(b.metrics.push_to_live_median_s.budget, 45, 'input untouched');
  assert.equal(nb.ratchets.length, 3);
  const day = (d, v) => ({ at: `2026-12-${d}T10:00:00Z`, since: `2026-12-${d - 7}T10:00:00Z`, values: v });
  assert.equal(ratchet(b, [day(17, { push_to_live_median_s: 30 }), day(18, { push_to_live_median_s: 30 })], day(19, { push_to_live_median_s: 30 })).changes.length, 0, 'three days running is one week of data, not a streak');
  assert.equal(ratchet(b, hist.slice(0, 1), wk(19, { push_to_live_median_s: 32 })).changes.length, 0, 'two windows is not a streak');
  assert.equal(ratchet(b, hist, wk(19, { push_to_live_median_s: 44 })).changes.some((c) => c.metric === 'push_to_live_median_s'), false, 'one window inside the margin breaks it');
  const again = ratchet(nb, [wk(5, { red_mains: 0 }), wk(12, { red_mains: 0 })], wk(19, { red_mains: 0 }));
  assert.equal(again.changes.some((c) => c.metric === 'red_mains'), false, 'at the floor it stays');
  for (const c of [...changes, ...again.changes]) assert.ok(b.metrics[c.metric].dir === 'max' ? c.to < c.from : c.to > c.from, `never looser: ${c.metric}`);
});

test('ratchet: a round metric needs three separate rounds, however many runs read the same one', () => {
  const b = budgets();
  const run = (d, round, v) => ({ at: `2026-12-${String(d).padStart(2, '0')}T10:00:00Z`, since: `2026-11-${String(d).padStart(2, '0')}T10:00:00Z`, last_round: round, values: { tokens_per_agent: v } });
  const same = [run(1, 'r1', 100000), run(8, 'r1', 100000)];
  assert.equal(ratchet(b, same, run(15, 'r1', 100000)).changes.length, 0, 'one round read three times');
  const three = ratchet(b, [run(1, 'r1', 100000), run(2, 'r2', 120000)], run(3, 'r3', 110000));
  assert.deepEqual(three.changes, [{ metric: 'tokens_per_agent', from: 150000, to: 135000 }], 'three rounds, even on three days');
  assert.equal(ratchet(b, [run(2, 'r2', 120000)], run(3, null, 110000)).changes.length, 0, 'a run with no round costed adds no round');
});

test('sparksFor files each breach and zero-catch layer once, with evidence, ranked into the top 10', () => {
  const f = fixture();
  const res = compute(f, { since: SINCE, now: NOW, budgets: budgets() });
  res.checks = check(res.values, budgets());
  const loud = Array.from({ length: 12 }, (_, i) => ({ id: `P-${100 + i}`, kind: 'opportunity', at: '2026-12-19', where: `rider wish number ${i} about a different screen part`, source: 'rider', status: 'open' }));
  const rows = sparksFor(res, [...f.findings, ...loud], { from: 'abc1234', now: NOW, budgets: budgets() });
  assert.deepEqual(rows.map((r) => r.breach).sort(), ['efficiency:lens:quiet', 'efficiency:push_to_live_median_s', 'efficiency:reopen_rate', 'efficiency:tokens_per_agent']);
  const p = rows.find((r) => r.breach === 'efficiency:push_to_live_median_s');
  assert.match(p.where, /^push_to_live_median_s over budget: 55, budget ≤ 45 \(4 deploys, p90 100 s/);
  for (const a of rows) for (const b of rows) if (a !== b) assert.ok(overlap(a.where, b.where) < FOLD, `${a.breach} and ${b.breach} read as one spark`);
  assert.deepEqual([p.kind, p.type, p.source, p.stream, p.from, p.cost, p.status], ['opportunity', 'opportunity', 'data', 'kit', 'abc1234', 'S', 'open']);
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length, 'fresh ids');
  const ranked = top([...f.findings, ...loud, ...rows], NOW).map((r) => r.id);
  for (const r of rows) assert.ok(ranked.includes(r.id), `${r.id} in the top 10`);
  assert.equal(sparksFor(res, [...f.findings, ...rows], { now: NOW, budgets: budgets() }).length, 0, 'no refile while open');
  const closed = rows.map((r) => ({ id: r.id, status: 'expired' }));
  assert.equal(sparksFor(res, [...f.findings, ...rows, ...closed], { now: NOW, budgets: budgets() }).length, rows.length, 'refiled once the old one closed');
  assert.equal(breachKey({ layer: 'smoke' }), 'efficiency:smoke');
});

test('summary: budgets, breaches, zero-catch layers, and an analogy only for what moved', () => {
  const res = compute(fixture(), { since: SINCE, now: NOW, budgets: budgets() });
  res.checks = check(res.values, budgets());
  const t = summary(res, { budgets: budgets(), filed: ['P-9'] });
  assert.match(t, /budgets passing 2\/5; worst breach reopen_rate 0.333 vs 0.1 \(233% over\)/);
  assert.match(t, /path-only or remove \(zero catches\): lens:quiet \(6 runs\)/);
  assert.match(t, /filed: P-9/);
  assert.match(t, /pit stop: the typical one now takes 55 s \(was 42 at the audit\)/);
  const same = summary(res, { prev: { values: res.values }, budgets: budgets() });
  assert.match(same, /nothing moved since the last run/);
});

test('record --file --ratchet on fixture ledgers: appends sparks and one row, dedupes, appends tighter budgets', () => {
  const dir = mkdtempSync(join(tmpdir(), 'eff-'));
  mkdirSync(join(dir, 'metrics'));
  const f = fixture();
  const w = (name, rows) => writeFileSync(join(dir, 'metrics', name), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  w('ci.jsonl', f.ci); w('incidents.jsonl', f.incidents); w('reviews.jsonl', f.reviews); w('evals.jsonl', f.evals); w('findings.jsonl', f.findings); w('round-cost.jsonl', f.cost);
  const b = budgets(); b.metrics.red_mains.budget = 3; // beaten by margin (1 <= 2.7) in two earlier separate weeks and this one
  writeFileSync(join(dir, 'metrics', 'budgets.json'), JSON.stringify(b));
  w('efficiency.jsonl', [{ at: '2026-12-06T01:00:00Z', since: '2026-11-29T01:00:00Z', values: { red_mains: 1 } }, { at: '2026-12-13T01:00:00Z', since: '2026-12-06T01:00:00Z', values: { red_mains: 0 } }]);
  const root = pathToFileURL(dir + '/');
  const out = record({ root, now: NOW, file: true, doRatchet: true, sha: 'abc1234' });
  assert.ok(out.row.filed.length >= 2, out.text);
  assert.deepEqual(out.row.ratcheted, [{ metric: 'red_mains', from: 3, to: 2 }]);
  assert.equal(JSON.parse(readFileSync(join(dir, 'metrics', 'budgets.json'), 'utf8')).metrics.red_mains.budget, 3, 'budgets.json is never rewritten');
  const rat = readFileSync(join(dir, 'metrics', 'budget-ratchets.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(rat.map((x) => [x.metric, x.from, x.to]), [['red_mains', 3, 2]], 'the ratchet is one appended row');
  assert.equal(loadEff(root).budgets.metrics.red_mains.budget, 2, 'load applies the ratchet rows');
  const effRows = readFileSync(join(dir, 'metrics', 'efficiency.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(effRows.length, 3);
  assert.equal(effRows[2].sha, 'abc1234');
  const second = record({ root, now: new Date(NOW.getTime() + 60000), file: true, doRatchet: true });
  assert.deepEqual(second.row.filed, [], 'same breaches, still open: nothing new');
  assert.deepEqual(second.row.ratcheted, [], 'a new streak needs three windows after the last ratchet');
  assert.equal(readFileSync(join(dir, 'metrics', 'efficiency.jsonl'), 'utf8').trim().split('\n').length, 3, 'an identical run the same day adds no row');
  const card = efficiencyLine(effRows[2]);
  assert.match(card, /^Efficiency: budgets passing \d+\/\d+; worst breach /);
  assert.match(card, /zero catches \(path-only or remove\): lens:quiet/);
});

test('the lap card shows the Efficiency line from the last run', () => {
  const s = { scores: [], eyesOff: [], strength: [], bar: { rungs: [{ id: 'r', name: 'R', criteria: [] }] }, findings: [], incidents: [], variants: [], reviews: [], ideas: '', signals: [], hasPrivate: true, commits7d: 1, efficiency: { at: '2026-12-20T03:00:00Z', passing: 9, budgets: 11, worst: { metric: 'red_mains', value: 5, budget: 1 }, zero_catch: ['smoke'] } };
  assert.match(text(lap(s)), /Efficiency: budgets passing 9\/11; worst breach red_mains 5 vs 1; zero catches \(path-only or remove\): smoke/);
  assert.equal(efficiencyLine(null), null);
});

test('metrics/budgets.json and efficiency.jsonl: budgets have a direction and a number; rows parse with their key fields', () => {
  const b = JSON.parse(readFileSync(new URL('../metrics/budgets.json', import.meta.url), 'utf8'));
  assert.ok(Object.keys(b.metrics).length >= 8);
  for (const [k, m] of Object.entries(b.metrics)) {
    assert.ok(['max', 'min'].includes(m.dir), k);
    assert.equal(typeof m.budget, 'number', k);
  }
  assert.ok(b.ratchet.runs >= 2 && b.ratchet.margin > 0 && b.ratchet.step > 0 && b.ratchet.step <= 1);
  const rows = readFileSync(new URL('../metrics/efficiency.jsonl', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  assert.ok(rows.length > 0);
  for (const r of rows) {
    assert.ok(r.at && r.values && Number.isInteger(r.passing) && Number.isInteger(r.budgets) && Array.isArray(r.filed) && Array.isArray(r.zero_catch), JSON.stringify(r).slice(0, 80));
  }
});

test('withRatchets: the tightest ratchet row per metric wins, whatever order union merge left them in; unknown metrics are ignored', () => {
  const b = { metrics: { red_mains: { dir: 'max', budget: 3 }, sparks_acted_ratio: { dir: 'min', budget: 0.03 } }, ratchets: [] };
  const out = withRatchets(b, [{ at: '2026-12-20', metric: 'red_mains', from: 3, to: 1 }, { at: '2026-12-20', metric: 'red_mains', from: 3, to: 2 }, { at: '2026-12-23', metric: 'gone', from: 1, to: 0 }, { at: '2026-12-20', metric: 'sparks_acted_ratio', from: 0.03, to: 0.05 }, { at: '2026-12-21', metric: 'sparks_acted_ratio', from: 0.03, to: 0.04 }]);
  assert.equal(out.metrics.red_mains.budget, 1, 'max budget: the lowest row, though a looser one came last');
  assert.equal(out.metrics.sparks_acted_ratio.budget, 0.05, 'min budget: the highest row');
  assert.equal(out.ratchets.length, 4);
  assert.equal(b.metrics.red_mains.budget, 3, 'input untouched');
  assert.equal(withRatchets({ metrics: { red_mains: { dir: 'max', budget: 1 } } }, [{ metric: 'red_mains', from: 3, to: 2 }]).metrics.red_mains.budget, 1, 'a row never loosens past budgets.json');
});
