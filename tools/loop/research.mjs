#!/usr/bin/env node
/**
 * The research ledger's two missing joins (docs/ux-research-audit.md):
 * a finding's trace from found to fixed to re-tested, and whether expert
 * reviewers raise problems that turn out real. Reads metrics/findings.jsonl
 * and metrics/reviews.jsonl; next.mjs prints both on the lap card.
 *
 *   node tools/loop/research.mjs              trace and reviewer yield (text)
 *   node tools/loop/research.mjs --json       the same, as JSON
 *   node tools/loop/research.mjs --verify F-4 --by "round 9, 3 of 3 passed" [--sha abc1234]
 *                                             append a verified row (riders passed it after the fix)
 *   node tools/loop/research.mjs --reopen F-4 --by "round 9, 1 of 3 passed"
 *                                             the fix didn't hold: append status open
 *
 * A fix is a claim; only a re-test on the same task (blind riders, the
 * owner, or a rider-free check that measures the same thing) makes it a
 * result. Dependency-free; pure functions plus a small CLI.
 */
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../../', import.meta.url);

/** Parse JSON lines, skipping blanks and broken lines. */
const jsonl = (text = '') => text.split('\n').filter((l) => l.trim()).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });

/** Latest row per id wins; also keeps every status the id passed through. */
export function history(rows) {
  const m = new Map();
  for (const r of rows) {
    if (!r.id) continue;
    const prev = m.get(r.id) || { statuses: [] };
    m.set(r.id, { ...prev, ...r, statuses: [...prev.statuses, r.status].filter(Boolean) });
  }
  return [...m.values()];
}

const isProblem = (f) => f.kind !== 'opportunity';
const isHeldOutTask = (t) => /^(ho|hv\d+)-/.test(String(t || ''));

/**
 * Found → fixed → re-tested, over problem findings.
 * closure: verified / (fixed + verified), null with nothing fixed yet.
 * retest: fixed findings awaiting a re-test, split by bank so the next round
 * can name their task ids; noTask: fixed findings no bank task measures
 * (re-test them with the check that found them, or give them a task).
 * @param {object[]} rows findings ledger rows
 */
export function trace(rows) {
  const all = history(rows).filter(isProblem);
  const fixed = all.filter((f) => f.status === 'fixed');
  const verified = all.filter((f) => f.status === 'verified');
  const reopened = all.filter((f) => f.status === 'open' && f.statuses.includes('fixed'));
  const ids = (xs) => [...new Set(xs.map((f) => f.task))];
  const withTask = fixed.filter((f) => f.task);
  return {
    found: all.length,
    fixed: fixed.length,
    verified: verified.length,
    reopened: reopened.length,
    closure: fixed.length + verified.length ? verified.length / (fixed.length + verified.length) : null,
    retest: {
      tuned: ids(withTask.filter((f) => !isHeldOutTask(f.task))),
      heldout: ids(withTask.filter((f) => isHeldOutTask(f.task))),
      worst: [...fixed].sort((a, b) => (b.severity ?? 0) - (a.severity ?? 0)).slice(0, 5).map((f) => ({ id: f.id, severity: f.severity ?? null, task: f.task || null })),
    },
    noTask: fixed.filter((f) => !f.task).map((f) => f.id),
  };
}

/**
 * Does each expert reviewer catch real problems? Per lens: reviews run
 * (metrics/reviews.jsonl), problems raised (findings with `reviewer`), and
 * how they ended: real (later fixed or verified, or confirmed open by
 * someone else), noise (wontfix or dropped), pending (still candidate or
 * open unconfirmed). precision = real / (real + noise); yield = raised / reviews.
 * @param {object[]} findingRows
 * @param {object[]} reviewRows
 */
export function reviewerStats(findingRows, reviewRows = []) {
  const by = new Map();
  const row = (lens) => by.get(lens) || by.set(lens, { lens, reviews: 0, raised: 0, real: 0, noise: 0, pending: 0, passes: 0 }).get(lens);
  for (const r of reviewRows) {
    if (!r.lens) continue;
    const x = row(r.lens);
    x.reviews++;
    if (r.verdict === 'pass' && !(r.raised || []).length) x.passes++;
  }
  for (const f of history(findingRows).filter((f) => isProblem(f) && f.reviewer)) {
    const x = row(f.reviewer);
    x.raised++;
    if (['fixed', 'verified'].includes(f.status) || (f.status === 'open' && f.confirmed_by)) x.real++;
    else if (['wontfix', 'dropped'].includes(f.status)) x.noise++;
    else x.pending++;
  }
  return [...by.values()].map((x) => ({
    ...x,
    precision: x.real + x.noise ? x.real / (x.real + x.noise) : null,
    yield: x.reviews ? x.raised / x.reviews : null,
  })).sort((a, b) => b.raised - a.raised || a.lens.localeCompare(b.lens));
}

/**
 * How many changes came back with something to fix, read by a fresh reader or by whoever built them (ADR 0017). Counted per
 * change, not per lens: one reader logs every lens, clean ones too. Watch the first: if under about a third of 20
 * changes needed anything, the triggers call for a reader where nothing is wrong.
 * @param {object[]} reviewRows
 */
export function secondReads(reviewRows = []) {
  const of = (fresh, latest = Infinity) => {
    const by = new Map();
    for (const x of reviewRows) if (x.lens && Boolean(x.independent) === fresh) { const k = x.sha?.slice(0, 7) ?? x.at; by.set(k, by.get(k) || x.verdict === 'changes'); }
    const reads = [...by.values()].slice(-latest);
    return { n: reads.length, changes: reads.filter(Boolean).length };
  };
  return { fresh: of(true), self: of(false), recent: of(true, 20) };
}

const pc = (v) => (v === null || v === undefined ? '-' : `${Math.round(v * 100)}%`);

/** Two lines for the lap card (and this CLI). */
export function text(t, stats, reads = null) {
  const out = [`Trace: ${t.found} problems found, ${t.fixed} fixed awaiting a re-test, ${t.verified} verified (closure ${pc(t.closure)})${t.reopened ? `, ${t.reopened} reopened after a fix` : ''}`];
  if (t.retest.tuned.length) out.push(`  re-test next round: node tools/ux-eval/render.mjs --ids ${t.retest.tuned.join(',')}`);
  const banks = Object.groupBy ? Object.groupBy(t.retest.heldout, (id) => id.split('-')[0]) : { heldout: t.retest.heldout };
  for (const [bank, ids] of Object.entries(banks)) out.push(`  re-test held-out ${bank} (private bank, render.mjs --bank): --ids ${ids.join(',')}`);
  if (t.noTask.length) out.push(`  fixed with no task to re-test: ${t.noTask.length} (${t.noTask.slice(0, 6).join(', ')}${t.noTask.length > 6 ? ', ...' : ''})`);
  if (!stats.length) out.push('Reviewers: no reviews logged yet (tools/loop/reviewers.mjs --log)');
  else {
    out.push('Reviewers (per lens: raised / reviews, real, noise, precision):');
    for (const s of stats) out.push(`  ${s.lens}: ${s.raised}/${s.reviews}, ${s.real} real, ${s.noise} noise, precision ${pc(s.precision)}`);
    if (reads) out.push(`  changes sent back: ${reads.fresh.changes} of ${reads.fresh.n} by a fresh reader (last ${reads.recent.n}: ${reads.recent.changes}${reads.recent.n === 20 && reads.recent.changes < 7 ? '; under a third, so narrow the triggers, ADR 0017' : ''}), ${reads.self.changes} of ${reads.self.n} by their own builder`);
  }
  return out.join('\n');
}

/** Read both ledgers; missing files read as empty. */
export function load(root = ROOT) {
  const r = (p) => (existsSync(new URL(p, root)) ? readFileSync(new URL(p, root), 'utf8') : '');
  return { findings: jsonl(r('metrics/findings.jsonl')), reviews: jsonl(r('metrics/reviews.jsonl')) };
}

/**
 * A status row that closes or reopens a fixed finding.
 * @param {object[]} rows findings ledger
 * @param {'verified'|'open'} status
 * @param {{id: string, by: string, sha?: string}} f
 */
export function statusRow(rows, status, { id, by, sha = null }, now = new Date()) {
  const f = history(rows).find((x) => x.id === id);
  if (!f) throw new Error(`no finding ${id}`);
  if (!by) throw new Error('--by says what re-test showed it (round, riders, result)');
  if (status === 'verified' && f.status !== 'fixed') throw new Error(`${id} is ${f.status}; only a fixed finding can be verified`);
  return { id, at: now.toISOString().slice(0, 10), status, retest: by, ...(sha ? { sha } : {}) };
}

function main(argv) {
  const opt = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : undefined);
  const s = load();
  const change = opt('verify') ? 'verified' : opt('reopen') ? 'open' : null;
  if (change) {
    const r = statusRow(s.findings, change, { id: opt('verify') || opt('reopen'), by: opt('by'), sha: opt('sha') });
    appendFileSync(new URL('metrics/findings.jsonl', ROOT), JSON.stringify(r) + '\n');
    console.log(`${r.id} ${r.status}`);
    return;
  }
  const t = trace(s.findings);
  const stats = reviewerStats(s.findings, s.reviews);
  console.log(argv.includes('--json') ? JSON.stringify({ trace: t, reviewers: stats, reads: secondReads(s.reviews) }, null, 2) : text(t, stats, secondReads(s.reviews)));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
