#!/usr/bin/env node
/**
 * The process-cost audit as a script (F-68, ADR 0023): how fast and how
 * cheaply the kit turns a push into a live, checked change, and which layers
 * earn their keep. Reads the ledgers, checks each number against its budget
 * in metrics/budgets.json, and corrects itself with no human step: a breach
 * or a layer with zero catches files a top-ranked spark (tools/loop/spark.mjs),
 * and a budget beaten in 3 separate windows (or rounds) ratchets tighter (never looser).
 *
 *   node tools/metrics/efficiency.mjs                     human summary, last 7 days
 *   node tools/metrics/efficiency.mjs --json              raw JSON for agents
 *   node tools/metrics/efficiency.mjs --since 2026-12-18  another window start
 *   node tools/metrics/efficiency.mjs --file --ratchet    what `npm run loop -- --write` runs
 *        (the coordinator or a nightly, never every builder's lap):
 *        append a row to metrics/efficiency.jsonl, file breaches as sparks
 *        (deduped while open), append tightened budgets to
 *        metrics/budget-ratchets.jsonl (budgets.json is never rewritten)
 *
 * Sources: metrics/ci.jsonl, incidents.jsonl, reviews.jsonl, evals.jsonl,
 * findings.jsonl, round-cost.jsonl, agent-cost.jsonl (schemas: metrics/README.md), and the
 * bytes each agent role loads at start (context.mjs measure(), passed in as
 * `context`: always_loaded_bytes_<role>). Repeated
 * agent steps are omitted until a ledger records them (F-67).
 * Dependency-free; every function is pure except load(), record() and main().
 */
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { totals } from './round-cost.mjs';
import { spark } from '../loop/spark.mjs';
import { ACTED } from '../loop/sparks.mjs';
import { values as contextValues } from './context.mjs';
import { headline } from './performance.mjs';

const ROOT = new URL('../../', import.meta.url);
export const WINDOW_DAYS = 7;
/** Statuses that keep a filed breach spark alive (no refile while one of these). */
const LIVE = ['open', 'queued', 'shaped', 'taken'];

const jsonl = (t = '') => t.split('\n').filter((l) => l.trim()).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
const day = (d) => (d instanceof Date ? d.toISOString() : String(d)).slice(0, 10);
const r1 = (x) => (x === null ? null : Math.round(x * 10) / 10);
const r3 = (x) => (x === null ? null : Math.round(x * 1000) / 1000);

/** Median of numbers, or null. */
export function median(xs) {
  const v = xs.filter((x) => typeof x === 'number' && !Number.isNaN(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Nearest-rank percentile (p 0-1) of numbers, or null. */
export function percentile(xs, p) {
  const v = xs.filter((x) => typeof x === 'number' && !Number.isNaN(x)).sort((a, b) => a - b);
  return v.length ? v[Math.max(0, Math.ceil(p * v.length) - 1)] : null;
}

/** Findings rows per id in file order, with the date each status was first reached. */
function timelines(findings) {
  const m = new Map();
  for (const r of findings) {
    if (!r.id) continue;
    const t = m.get(r.id) || { id: r.id, first: r, latest: {}, steps: [] };
    t.latest = { ...t.latest, ...r };
    if (r.status) t.steps.push({ status: r.status, at: r.at || r.expired_at || t.first.at || null });
    m.set(r.id, t);
  }
  return [...m.values()];
}

const REAL = (f) => ['fixed', 'verified'].includes(f.status) || (f.status === 'open' && f.confirmed_by);

/**
 * Every number the audit tracks, over a window.
 * @param {object} s ledgers from load()
 * @param {{since: string, now?: Date, budgets?: object}} o since: ISO date or time
 * @returns {{window: object, values: Record<string, number|null>, lenses: object[], layers: object[]}}
 */
export function compute(s, { since, now = new Date(), budgets = {} } = {}) {
  const until = now.toISOString();
  const inWin = (t) => !!t && String(t) >= since && String(t) <= until;
  const inDay = (t) => !!t && String(t).slice(0, 10) >= since.slice(0, 10) && String(t).slice(0, 10) <= until.slice(0, 10);
  const ci = (s.ci || []).filter((r) => inWin(r.pushed_at));
  const steps = (name) => ci.map((r) => r.step_s?.[name]).filter((x) => typeof x === 'number');
  const live = ci.filter((r) => r.kind === 'push' && typeof r.push_to_live_s === 'number').map((r) => r.push_to_live_s);
  const red = ci.filter((r) => r.red_minutes > 0);
  // time to first failure: how long a failing run holds the pages queue before it says so (Dec 20: 6 min each)
  const failS = ci.filter((r) => r.conclusion === 'failure' && r.step_s).map((r) => Object.values(r.step_s).reduce((a, x) => a + (typeof x === 'number' ? x : 0), 0));

  // smoke: a fail is a real catch only when an incident says smoke caught a live break that wasn't a drill
  const incidents = (s.incidents || []).filter((i) => inWin(i.at));
  const caught = incidents.filter((i) => i.caught_by === 'smoke' && i.kind === 'live-broken' && !/drill/i.test(`${i.cause || ''}`));
  const smokeRan = ci.filter((r) => ['pass', 'fail'].includes(r.smoke));
  const smokeFail = smokeRan.filter((r) => r.smoke === 'fail');
  const drillFail = smokeFail.filter((r) => r.kind === 'drill').length;

  // review lenses: reviews walked, findings raised, and how many became real findings
  const tl = timelines(s.findings || []);
  const byId = new Map(tl.map((t) => [t.id, t.latest]));
  const problem = (f) => f && f.kind !== 'opportunity';
  const lensMap = new Map();
  const lens = (id) => lensMap.get(id) || lensMap.set(id, { lens: id, reviews: 0, raised: new Set(), runsSince: 0, changesSince: 0, raisedSince: new Set() }).get(id);
  const corrected = (layer) => budgets.layers?.[layer]?.corrected || null;
  // a layer changed since (budgets.json layers.corrected) is judged afresh from then: runsSince, raisedSince
  const after = (lensId, at) => { const c = corrected(`lens:${lensId}`); return !c || String(at) >= (String(at).length > 10 ? c : c.slice(0, 10)); };
  for (const r of (s.reviews || []).filter((x) => x.lens && inWin(x.at))) {
    const x = lens(r.lens);
    x.reviews++;
    for (const id of r.raised || []) x.raised.add(id);
    if (!after(r.lens, r.at)) continue;
    if (r.independent) x.runsSince++; // a builder's own look that found nothing says little (ADR 0017)
    if (r.verdict === 'changes') x.changesSince++;
    for (const id of r.raised || []) x.raisedSince.add(id);
  }
  for (const t of tl.filter((t) => problem(t.latest) && t.latest.reviewer && inDay(t.first.at))) {
    const x = lens(t.latest.reviewer);
    x.raised.add(t.id);
    if (after(t.latest.reviewer, t.first.at)) x.raisedSince.add(t.id);
  }
  const lenses = [...lensMap.values()].map((x) => {
    const ids = [...x.raised];
    const became = ids.filter((id) => problem(byId.get(id)) && !['wontfix', 'dropped'].includes(byId.get(id).status)).length;
    const real = ids.filter((id) => problem(byId.get(id)) && REAL(byId.get(id))).length;
    return { lens: x.lens, reviews: x.reviews, raised: ids.length, became_finding: became, real, runs_since_change: x.runsSince, changes_since_change: x.changesSince, raised_since_change: x.raisedSince.size };
  }).sort((a, b) => a.lens.localeCompare(b.lens));

  // evals: record runs (one per timestamp and commit), cases, and findings they caught
  const evals = (s.evals || []).filter((e) => inWin(e.at));
  const evalRuns = new Set(evals.map((e) => `${e.at}|${e.sha}`)).size;
  const evalFound = tl.filter((t) => problem(t.latest) && t.latest.source === 'eval' && inDay(t.first.at));

  // sparks: logged in the window, then acted on or expired (latest state); the audit's own breach sparks don't count
  const sparksIn = tl.filter((t) => t.first.kind === 'opportunity' && !t.first.breach && inDay(t.first.at));
  const acted = sparksIn.filter((t) => ACTED.includes(t.latest.status)).length;
  const expired = sparksIn.filter((t) => t.latest.status === 'expired').length;

  // fixes reopened: a problem that reached fixed in the window and later went back to open
  const fixes = tl.filter((t) => problem(t.latest)).map((t) => {
    const i = t.steps.findIndex((x) => x.status === 'fixed');
    return i < 0 ? null : { at: t.steps[i].at, reopened: t.steps.slice(i + 1).some((x) => x.status === 'open') };
  }).filter((f) => f && inDay(f.at));

  // tokens: the latest round costed in the window (projections never count)
  const rounds = totals((s.cost || []).filter((r) => !r.projected && inWin(r.at)));
  const last = rounds.at(-1) || null;

  const values = {
    deploys: live.length,
    push_to_live_median_s: median(live),
    push_to_live_p90_s: percentile(live, 0.9),
    gate_median_s: median(steps('Gate')),
    test_step_median_s: median(steps('npm test')),
    smoke_step_median_s: median(steps('Smoke')),
    time_to_fail_median_s: median(failS),
    failed_runs: failS.length,
    red_mains: red.length,
    red_minutes: r1(red.reduce((a, r) => a + r.red_minutes, 0)),
    red_latest: red.map((r) => r.pushed_at).sort().at(-1) || null,
    smoke_pass: smokeRan.length - smokeFail.length,
    smoke_fail: smokeFail.length,
    smoke_fail_drill: drillFail,
    smoke_real_catches: caught.length,
    smoke_false_alarms: Math.max(0, smokeFail.length - drillFail - caught.length),
    auto_reverts: ci.filter((r) => r.reverted && r.kind !== 'drill').length,
    auto_reverts_drill: ci.filter((r) => r.reverted && r.kind === 'drill').length,
    reviews: lenses.reduce((a, x) => a + x.reviews, 0),
    review_raised: lenses.reduce((a, x) => a + x.raised, 0),
    review_became_finding: lenses.reduce((a, x) => a + x.became_finding, 0),
    eval_runs: evalRuns,
    eval_cases: evals.length,
    eval_catches: evalFound.filter((t) => REAL(t.latest)).length,
    eval_pending: evalFound.filter((t) => !REAL(t.latest) && !['wontfix', 'dropped'].includes(t.latest.status)).length,
    sparks_logged: sparksIn.length,
    sparks_acted: acted,
    sparks_expired: expired,
    sparks_acted_ratio: sparksIn.length ? r3(acted / sparksIn.length) : null,
    fixes: fixes.length,
    fixes_reopened: fixes.filter((f) => f.reopened).length,
    reopen_rate: fixes.length ? r3(fixes.filter((f) => f.reopened).length / fixes.length) : null,
    rounds_costed: rounds.length,
    agents_per_round: last ? last.agents : null,
    tokens_per_round: last ? last.agent_tokens : null,
    tokens_per_agent: last ? Math.round(last.agent_tokens / last.agents) : null,
    ...contextValues(s.context),
    // the North Star pair (performance.mjs): validated changes per active minute, agent tokens per validated change
    ...(({ iterations_per_min, tokens_per_validated_change }) => ({ iterations_per_min, tokens_per_validated_change }))(headline({ ci: s.ci || [], cost: s.agentCost || [], since, now })),
  };

  // layers that catch: each lens, smoke, evals; zero catches over enough runs is flagged
  const min = budgets.zero_catch_min_runs ?? 5;
  const smokeRuns = budgets.layers?.smoke?.corrected ? smokeRan.filter((r) => r.pushed_at >= budgets.layers.smoke.corrected).length : smokeRan.length;
  const layers = [
    ...lenses.map((x) => ({ layer: `lens:${x.lens}`, runs: x.runs_since_change, catches: Math.max(x.raised_since_change, x.changes_since_change) })),
    { layer: 'smoke', runs: smokeRuns, catches: caught.length },
    { layer: 'evals', runs: evalRuns, catches: values.eval_catches + values.eval_pending },
  ].map((l) => ({ ...l, zero: l.runs >= min && l.catches === 0, kept: budgets.layers?.[l.layer]?.keep || null, corrected: corrected(l.layer) }));
  return { window: { since, until, days: Math.round((Date.parse(until) - Date.parse(since)) / 864e5 * 10) / 10 }, values, last_round: last ? last.round : null, lenses, layers };
}

/**
 * Each budget against its value. beat: better than the budget by the ratchet
 * margin (the streak the ratchet counts).
 * @returns {Array<{metric, value, budget, dir, ok, beat, over}>} over: share past the budget (breaches only)
 */
export function check(values, budgets) {
  const margin = budgets.ratchet?.margin ?? 0.1;
  return Object.entries(budgets.metrics || {}).map(([metric, b]) => {
    const value = values[metric] ?? null;
    if (value === null) return { metric, value, budget: b.budget, dir: b.dir, ok: null, beat: false, over: null };
    const ok = b.dir === 'max' ? value <= b.budget : value >= b.budget;
    const beat = b.dir === 'max' ? value <= b.budget * (1 - margin) : value >= b.budget * (1 + margin);
    const over = ok ? 0 : b.dir === 'max' ? (value - b.budget) / Math.max(Math.abs(b.budget), 1e-9) : (b.budget - value) / Math.max(Math.abs(b.budget), 1e-9);
    return { metric, value, budget: b.budget, dir: b.dir, ok, beat, over: r3(over) };
  });
}

/** The worst breach (largest share past its budget), or null. */
export const worst = (checks) => checks.filter((c) => c.ok === false).sort((a, b) => b.over - a.over)[0] || null;

/** Metrics read from the latest costed round, not the window: their streak counts rounds. */
export const ROUND_METRICS = ['agents_per_round', 'tokens_per_round', 'tokens_per_agent'];

/** A run's window start: its `since`, else the default window before its `at`. */
const startOf = (r) => r.since || new Date(Date.parse(r.at) - WINDOW_DAYS * 864e5).toISOString();

/**
 * The runs a streak may count, newest first, each with data no other shares
 * (review ab0f8b9: three 7-day windows a day apart are one week of data).
 * Window metrics: from the newest run back, the next run counted is the
 * newest that ended at or before the counted one's window began. Round
 * metrics: one run per distinct `last_round` (the newest reading it). Only
 * runs whose data starts after `after` (the metric's last ratchet day) count.
 * @param {object[]} runs efficiency rows, oldest first ({at, since?, last_round?, values})
 * @param {{round?: boolean, after?: string}} o
 */
export function separateRuns(runs, { round = false, after = '' } = {}) {
  const t = (x) => Date.parse(x);
  const newest = [...runs].filter((r) => r?.at && r.values).sort((a, b) => t(b.at) - t(a.at));
  if (round) {
    const seen = new Set(), out = [];
    for (const r of newest) if (r.last_round && !seen.has(r.last_round) && day(r.at) > after) { seen.add(r.last_round); out.push(r); }
    return out;
  }
  const out = [];
  for (const r of newest) {
    if (day(startOf(r)) <= after) break; // its window reaches back to (or before) the last ratchet
    if (!out.length || t(r.at) <= t(startOf(out.at(-1)))) out.push(r);
  }
  return out;
}

/**
 * Tighten budgets a streak has beaten: the newest `runs` separate readings
 * (separateRuns: non-overlapping windows, or separate rounds for
 * ROUND_METRICS), this run included and all after that metric's last ratchet
 * (so it tightens at most once per streak), each better than the current
 * budget by the margin. The budget moves `step` of the way toward the least
 * good value of the streak, rounded toward it for integer metrics, never past
 * `floor` (max) or `ceil` (min), and never looser.
 * @param {object} budgets metrics/budgets.json
 * @param {object[]} history earlier efficiency.jsonl rows
 * @param {object} current this run's row ({at, since, last_round, values})
 * @returns {{budgets: object, changes: Array<{metric, from, to}>}}
 */
export function ratchet(budgets, history, current) {
  const { runs = 3, margin = 0.1, step = 0.5 } = budgets.ratchet || {};
  const all = [...history, current];
  const out = structuredClone(budgets);
  const changes = [];
  for (const [metric, b] of Object.entries(out.metrics || {})) {
    // a streak starts over after each ratchet of this metric: only data after the last one counts
    const last = (out.ratchets || []).filter((x) => x.metric === metric).map((x) => x.at).sort().at(-1) || '';
    const counted = separateRuns(all, { round: ROUND_METRICS.includes(metric), after: last });
    if (counted[0] !== current) continue; // this run must be one of the readings
    const streak = counted.slice(0, runs);
    if (streak.length < runs) continue;
    const vals = streak.map((r) => r.values[metric]);
    if (vals.some((v) => typeof v !== 'number')) continue;
    const max = b.dir === 'max';
    if (!vals.every((v) => (max ? v <= b.budget * (1 - margin) : v >= b.budget * (1 + margin)))) continue;
    const least = max ? Math.max(...vals) : Math.min(...vals);
    let to = b.budget + (least - b.budget) * step;
    to = b.integer ? (max ? Math.floor(to) : Math.ceil(to)) : Number(to.toPrecision(3));
    if (max && b.floor !== undefined) to = Math.max(to, b.floor);
    if (!max && b.ceil !== undefined) to = Math.min(to, b.ceil);
    if (max ? to >= b.budget : to <= b.budget) continue; // never loosen, skip no-ops
    changes.push({ metric, from: b.budget, to });
    b.budget = to;
  }
  if (changes.length) out.ratchets = [...(out.ratchets || []), ...changes.map((c) => ({ at: day(current.at), ...c }))];
  return { budgets: out, changes };
}

/** Where to look first for each breach: distinct words also keep sparks.mjs from folding two breaches into one. */
export const HINT = {
  push_to_live_median_s: 'read step_s in ci.jsonl for the slowest ship step (queue, gate, deploy) and trim it',
  push_to_live_p90_s: 'look at the slowest tenth of pushes: queueing behind the pages lock, batched runs, Pages lag',
  gate_median_s: 'profile the test suite and split or speed its slowest files',
  test_step_median_s: 'profile the test suite and split or speed its slowest files',
  time_to_fail_median_s: 'a failing run should stop as soon as tests end: check the gate reads the test summary (never --test-force-exit: it drops tests silently, P-319)',
  red_mains: 'read incidents.jsonl for each red push and give it a guard in tools/ci/push.mjs',
  red_minutes: 'shorten how long main stays red: revert sooner, alert the pusher',
  smoke_false_alarms: 'make smoke wait out Pages propagation before it fails',
  tokens_per_round: 'spawn fewer agents per round: bigger rider batches, held-out slices',
  tokens_per_agent: 'cut each rider brief and its fixed context',
  always_loaded_bytes_builder: 'node tools/metrics/context.mjs names the parts; trim the biggest (CLAUDE.md, the LESSONS Rules index, builder.md, brief.mjs)',
  rider_bytes_per_task: 'node tools/metrics/context.mjs names the parts; per-task text dominates: hoist lines every task repeats into the batch head, trim blind-rider.md and the panel prompt',
  always_loaded_bytes_reviewer: 'node tools/metrics/context.mjs names the parts; trim lenses.md and the review skill',
  sparks_acted_ratio: 'act on the top ten sparks or let them expire; log fewer, better sparks',
  reopen_rate: 're-test each fix with the check that found it before calling it fixed',
  iterations_per_min: 'cut failed pushes and wait time between pushes: read the red runs and the slowest gate steps in ci.jsonl',
  tokens_per_validated_change: 'node tools/metrics/agent-cost.mjs --show names the kind that costs most; trim its brief or batch it',
};

/** What a breach or a zero-catch layer is called, so one stays filed once. */
export const breachKey = (x) => `efficiency:${x.metric || x.layer}`;

/**
 * Spark rows to append for breaches and zero-catch layers, skipping any whose
 * breach still has a live spark. Ranked to land in the top 10 (sparks.mjs):
 * source data, cost S, high moves and confidence.
 * @param {object} res compute() result plus checks
 * @param {object[]} findings ledger rows (for ids and dedupe)
 */
export function sparksFor(res, findings, { from = null, now = new Date(), budgets = {} } = {}) {
  const live = new Set(timelines(findings).filter((t) => t.latest.breach && LIVE.includes(t.latest.status || 'open')).map((t) => t.latest.breach));
  const win = `${res.window.since.slice(0, 10)} to ${res.window.until.slice(0, 10)}`;
  const v = res.values;
  const evidence = { push_to_live_median_s: `${v.deploys} deploys, p90 ${v.push_to_live_p90_s} s, gate median ${v.gate_median_s} s`, push_to_live_p90_s: `${v.deploys} deploys, median ${v.push_to_live_median_s} s`, gate_median_s: `tests step ${v.test_step_median_s ?? '-'} s`, time_to_fail_median_s: `${v.failed_runs} failed runs`, red_mains: `${v.red_minutes} red minutes, latest at ${v.red_latest}`, red_minutes: `${v.red_mains} red mains, latest at ${v.red_latest}`, smoke_false_alarms: `${v.smoke_fail} smoke fails, ${v.smoke_fail_drill} drills, ${v.smoke_real_catches} real catches`, tokens_per_round: `${v.agents_per_round} agents, ${v.tokens_per_agent} tokens each`, tokens_per_agent: `${v.agents_per_round} agents, ${v.tokens_per_round} tokens in the round`, sparks_acted_ratio: `${v.sparks_acted} of ${v.sparks_logged} sparks acted on, ${v.sparks_expired} expired`, reopen_rate: `${v.fixes_reopened} of ${v.fixes} fixes reopened` };
  const todo = [];
  for (const c of res.checks.filter((c) => c.ok === false)) {
    const unit = budgets.metrics?.[c.metric]?.unit || '';
    todo.push({ key: breachKey(c), moves: 10, confidence: 0.8, text: `${c.metric} over budget: ${c.value}${unit}, budget ${c.dir === 'max' ? '≤' : '≥'} ${c.budget}${unit} (${evidence[c.metric] || 'efficiency.mjs --json'}; ${win}). Next: ${HINT[c.metric] || 'find what moved it and fix the process'}; or change the budget in metrics/budgets.json with a reason` });
  }
  for (const l of res.layers.filter((l) => l.zero && !l.kept)) {
    todo.push({ key: breachKey(l), moves: 6, confidence: 0.7, text: `Zero catches: ${l.layer} ran ${l.runs} times and caught nothing (${win}${l.corrected ? `, counted since its change ${l.corrected.slice(0, 10)}` : ''}). Make it path-only or remove it; to keep it, record why under layers in metrics/budgets.json` });
  }
  const rows = [];
  for (const t of todo.filter((t) => !live.has(t.key))) {
    const row = spark(t.text, { type: 'opportunity', source: 'data', from, stream: 'kit', moves: t.moves, confidence: t.confidence, cost: 'S' }, [...findings, ...rows], now);
    rows.push({ ...row, breach: t.key });
  }
  return rows;
}

/** One ledger row for metrics/efficiency.jsonl. */
export function row(res, { now = new Date(), sha = null, filed = [], ratcheted = [] } = {}) {
  const w = worst(res.checks);
  return {
    at: now.toISOString(), sha, since: res.window.since, last_round: res.last_round ?? null, values: res.values,
    passing: res.checks.filter((c) => c.ok === true).length, budgets: res.checks.filter((c) => c.ok !== null).length,
    breaches: res.checks.filter((c) => c.ok === false).map((c) => c.metric),
    worst: w ? { metric: w.metric, value: w.value, budget: w.budget, over: w.over } : null,
    zero_catch: res.layers.filter((l) => l.zero && !l.kept).map((l) => l.layer),
    filed, ratcheted,
  };
}

const ANALOGY = {
  push_to_live_median_s: (v) => `push to live is a pit stop: the typical one now takes ${v} s`,
  push_to_live_p90_s: (v) => `the slow pit stops (1 in 10) take ${v} s`,
  gate_median_s: (v) => `the gate is the start-line bike check: ${v} s`,
  test_step_median_s: (v) => `the test step is the warm-up: ${v} s`,
  time_to_fail_median_s: (v) => `a flat takes ${v} s to notice: the whole bunch waits behind it`,
  red_mains: (v) => `main went red ${v} time${v === 1 ? '' : 's'}: crashes in the bunch`,
  red_minutes: (v) => `the road was blocked ${v} min in all`,
  smoke_false_alarms: (v) => `the smoke alarm went off ${v} time${v === 1 ? '' : 's'} with no fire`,
  tokens_per_round: (v) => `a test round burns ${(v / 1e6).toFixed(2)}M tokens: fuel for one stage`,
  tokens_per_agent: (v) => `each test rider carries ${Math.round(v / 1000)}k tokens before the first pedal stroke`,
  sparks_acted_ratio: (v) => `of 100 attacks off the front, ${Math.round(v * 100)} stick`,
  reopen_rate: (v) => `${Math.round(v * 100)} of 100 fixed flats went soft again`,
  iterations_per_min: (v) => `cadence: ${Math.round(v * 600) / 10} validated changes per active hour`,
  tokens_per_validated_change: (v) => `each validated change burns ${Math.round(v / 1000)}k tokens of fuel`,
};

/** Did a metric move since the last run (or the audit baseline)? 5% or a whole count. */
const moved = (a, b) => typeof a === 'number' && typeof b === 'number' && (Math.abs(a - b) >= 1 || Math.abs(a - b) > Math.abs(b) * 0.05) && a !== b;

/**
 * A short summary for people: the budgets, the worst breach, layers to cut,
 * what was filed and ratcheted, and one analogy line per metric that moved.
 * @param {object} res compute() result plus checks
 * @param {object|null} prev the last efficiency.jsonl row (else budgets' baselines)
 */
export function summary(res, { prev = null, budgets = {}, filed = [], ratcheted = [] } = {}) {
  const v = res.values;
  const checks = res.checks.filter((c) => c.ok !== null);
  const w = worst(res.checks);
  const out = [`Efficiency, ${res.window.since.slice(0, 10)} to ${res.window.until.slice(0, 10)}: budgets passing ${checks.filter((c) => c.ok).length}/${checks.length}${w ? `; worst breach ${w.metric} ${w.value} vs ${w.budget} (${Math.round(w.over * 100)}% over)` : ''}`];
  out.push(`  ship: ${v.deploys} deploys, push to live median ${v.push_to_live_median_s} s, p90 ${v.push_to_live_p90_s} s; gate ${v.gate_median_s} s, tests ${v.test_step_median_s ?? '-'} s, smoke ${v.smoke_step_median_s ?? '-'} s; red mains ${v.red_mains} (${v.red_minutes} min); auto-reverts ${v.auto_reverts} (+${v.auto_reverts_drill} drills)`);
  out.push(`  smoke: ${v.smoke_pass} pass, ${v.smoke_fail} fail (${v.smoke_fail_drill} drills, ${v.smoke_false_alarms} false alarms, ${v.smoke_real_catches} real catches)`);
  out.push(`  reviews: ${v.reviews} walked, ${v.review_raised} raised, ${v.review_became_finding} became findings; evals: ${v.eval_runs} runs, ${v.eval_cases} cases, ${v.eval_catches} real catches (${v.eval_pending} pending)`);
  if (v.always_loaded_bytes_builder != null) out.push(`  context at start: builder ${v.always_loaded_bytes_builder} B, rider ${v.always_loaded_bytes_rider} B (${v.rider_bytes_per_task ?? '-'} B per task), reviewer ${v.always_loaded_bytes_reviewer} B (tools/metrics/context.mjs)`);
  out.push(`  sparks: ${v.sparks_logged} logged, ${v.sparks_acted} acted on, ${v.sparks_expired} expired; fixes reopened ${v.fixes_reopened} of ${v.fixes}; last round ${v.agents_per_round ?? '-'} agents, ${v.tokens_per_round ?? '-'} tokens (${v.tokens_per_agent ?? '-'} per agent)`);
  for (const c of res.checks.filter((c) => c.ok === false)) out.push(`  ✗ ${c.metric} ${c.value} (budget ${c.dir === 'max' ? '≤' : '≥'} ${c.budget})`);
  const zero = res.layers.filter((l) => l.zero);
  if (zero.length) out.push(`  path-only or remove (zero catches): ${zero.map((l) => `${l.layer} (${l.runs} runs${l.kept ? `, kept: ${l.kept}` : ''})`).join(', ')}`);
  if (filed.length) out.push(`  filed: ${filed.join(', ')}`);
  if (ratcheted.length) out.push(`  ratcheted: ${ratcheted.map((c) => `${c.metric} ${c.from} → ${c.to}`).join(', ')}`);
  const before = (m) => (prev?.values ? prev.values[m] : budgets.metrics?.[m]?.baseline);
  const show = (m, x) => (/_(ratio|rate)$/.test(m) ? `${Math.round(x * 1000) / 10}%` : x);
  const lines = Object.keys(ANALOGY).filter((m) => moved(v[m], before(m))).map((m) => `  ~ ${ANALOGY[m](v[m])} (was ${show(m, before(m))}${prev ? '' : ' at the audit'})`);
  out.push(...(lines.length ? lines : ['  ~ nothing moved since the last run']));
  return out.join('\n');
}

/**
 * Budgets as they stand: budgets.json (hand-seeded) with the append-only
 * ratchet rows ({at, metric, from, to}, metrics/budget-ratchets.jsonl) on
 * top. Union merge keeps both sides of a rebase and may leave a looser row
 * last, so file order means nothing (review ab0f8b9): each metric takes the
 * tightest of its seed and its rows (min for a max budget, max for a min
 * budget); a row for an unknown metric is ignored. Only an ADR loosens.
 */
export function withRatchets(budgets, rows = []) {
  const out = structuredClone(budgets);
  for (const x of rows) {
    const m = out.metrics?.[x.metric];
    if (!m || typeof x.to !== 'number') continue;
    m.budget = m.dir === 'min' ? Math.max(m.budget, x.to) : Math.min(m.budget, x.to);
  }
  out.ratchets = [...(out.ratchets || []), ...rows.filter((x) => out.metrics?.[x.metric])];
  return out;
}

/** Read the ledgers and budgets; missing files read as empty. */
export function load(root = ROOT) {
  const r = (p) => (existsSync(new URL(p, root)) ? readFileSync(new URL(p, root), 'utf8') : '');
  return {
    ci: jsonl(r('metrics/ci.jsonl')), incidents: jsonl(r('metrics/incidents.jsonl')), reviews: jsonl(r('metrics/reviews.jsonl')),
    evals: jsonl(r('metrics/evals.jsonl')), findings: jsonl(r('metrics/findings.jsonl')), cost: jsonl(r('metrics/round-cost.jsonl')), agentCost: jsonl(r('metrics/agent-cost.jsonl')),
    history: jsonl(r('metrics/efficiency.jsonl')),
    budgets: withRatchets(JSON.parse(r('metrics/budgets.json') || '{"metrics":{}}'), jsonl(r('metrics/budget-ratchets.jsonl'))),
  };
}

/**
 * One audit run. With file, appends sparks and the ledger row (skipping a row
 * that repeats the last one the same day); with doRatchet, appends tightened
 * budgets to metrics/budget-ratchets.jsonl (never rewrites budgets.json).
 */
export function record({ root = ROOT, now = new Date(), since = null, file = false, doRatchet = false, sha = null, context = null } = {}) {
  const s = { ...load(root), context };
  const from = since || new Date(now.getTime() - WINDOW_DAYS * 864e5).toISOString();
  const res = compute(s, { since: from, now, budgets: s.budgets });
  res.checks = check(res.values, s.budgets);
  const prev = s.history.at(-1) || null;
  let filed = [], ratcheted = [];
  if (doRatchet) {
    const r = ratchet(s.budgets, s.history, { at: now.toISOString(), since: from, last_round: res.last_round ?? null, values: res.values });
    ratcheted = r.changes;
    if (ratcheted.length) {
      const at = day(now);
      appendFileSync(new URL('metrics/budget-ratchets.jsonl', root), ratcheted.map((c) => JSON.stringify({ at, ...c, by: 'efficiency.mjs' })).join('\n') + '\n');
      s.budgets = r.budgets;
      res.checks = check(res.values, s.budgets);
    }
  }
  if (file) {
    const rows = sparksFor(res, s.findings, { from: sha, now, budgets: s.budgets });
    if (rows.length) appendFileSync(new URL('metrics/findings.jsonl', root), rows.map((x) => JSON.stringify(x)).join('\n') + '\n');
    filed = rows.map((x) => x.id);
    const line = row(res, { now, sha, filed, ratcheted });
    const same = prev && day(prev.at) === day(line.at) && JSON.stringify(prev.values) === JSON.stringify(line.values) && !filed.length && !ratcheted.length;
    if (!same) appendFileSync(new URL('metrics/efficiency.jsonl', root), JSON.stringify(line) + '\n');
  }
  return { res, row: row(res, { now, sha, filed, ratcheted }), text: summary(res, { prev, budgets: s.budgets, filed, ratcheted }) };
}

/** HEAD's short sha, or null where git can't say. */
export function headSha(root = ROOT) {
  try { return execSync('git rev-parse --short=7 HEAD', { cwd: new URL(root).pathname, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return null; }
}

async function main(argv) {
  const has = (f) => argv.includes(f);
  const since = has('--since') ? argv[argv.indexOf('--since') + 1] : null;
  const { measure } = await import('./context.mjs');
  const out = record({ since, file: has('--file'), doRatchet: has('--ratchet'), sha: headSha(), context: await measure().catch(() => null) });
  console.log(has('--json') ? JSON.stringify({ ...out.res, row: out.row }, null, 2) : out.text);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exitCode = 1; });
}
