#!/usr/bin/env node
/**
 * Rank the open sparks (P-n opportunity rows in metrics/findings.jsonl) and
 * expire the ones nobody picked up. Builders keep logging 1-3 sparks per
 * piece of work (spark.mjs: work queues up work), but only the top 10 are
 * ever read: the lap card (next.mjs) shows these ten and the grow lane takes
 * sparks from them alone. Dec 20 process audit: 274 sparks logged, 9 acted
 * on (3%), so reading all of them cost more than it returned.
 *
 *   node tools/loop/sparks.mjs                 the top 10, one a line
 *   node tools/loop/sparks.mjs --json          the same, as JSON
 *   node tools/loop/sparks.mjs --expire [--dry]  append an expired row for each spark
 *                                              7+ days old that never reached the top 10
 *                                              and was never acted on
 *
 * Score = value x source weight x recency x (1 + 0.5 per folded duplicate).
 * value: moves x confidence / cost when the spark carries them (next.mjs
 * oppRank), else 1. Source: rider, owner and bright spots 3; expert and data
 * 2.5; research and review 2; ours 1.5; byproduct 1. Recency: 1 / (1 + days
 * old / 7). Near-identical sparks (word overlap 0.6+, FOLD) fold into the best one.
 * "Reached the top 10" is replayed from the ledger's dates, day by day, so it
 * needs no extra ledger, and ignores the focus (below), so a line demoted for
 * a few days never expires for it. Focus (metrics/focus.json, focus.mjs):
 * while in force, a demoted-line spark's score is multiplied by its factor
 * (0.25), so it ranks below the lead line; it ends by itself. Expiry appends {"id", "status": "expired",
 * "expired_at", "by", "note"} (append-only: rows are never rewritten; the
 * spark's own `at` stays its logging date). Dependency-free.
 */
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { jsonl, latestById, oppRank } from './next.mjs';
import { loadFocus, weight } from './focus.mjs';

const FILE = new URL('../../metrics/findings.jsonl', import.meta.url);
export const TOP = 10;
export const EXPIRE_DAYS = 7;
/** Word overlap at which two sparks count as one (Dec 20 ledger: the only pair at 0.5+ was a true duplicate, at 0.71). */
export const FOLD = 0.6;
/** Statuses that count as acted on: a spark in any of them never expires. */
export const ACTED = ['queued', 'shaped', 'taken', 'fixed', 'verified', 'shipped', 'dropped'];
export const SOURCE_WEIGHT = { rider: 3, owner: 3, 'bright-spot': 3, expert: 2.5, data: 2.5, research: 2, review: 2, ours: 1.5, byproduct: 1 };

const day = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));
const daysBetween = (a, b) => Math.round((Date.parse(day(b)) - Date.parse(day(a))) / 864e5);
const words = (t = '') => new Set(String(t).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 2));

/** Word-set overlap (Jaccard), 0-1. */
export function overlap(a, b) {
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return 0;
  let both = 0;
  for (const w of A) if (B.has(w)) both++;
  return both / (A.size + B.size - both);
}

/** One spark's score on a day, before duplicates fold in. */
export function score(o, on) {
  const value = oppRank(o) ?? 1;
  const w = SOURCE_WEIGHT[o.source] ?? 1;
  const age = Math.max(0, daysBetween(o.at || day(on), on));
  return value * w / (1 + age / 7);
}

/** Opportunity rows folded to their latest state. */
export const sparksOf = (findings) => latestById(findings).filter((f) => f.kind === 'opportunity');
const isOpen = (o) => (o.status || 'open') === 'open';

/**
 * Rank open sparks on a day: score, fold near-duplicates into the best one,
 * best first.
 * @param {object[]} sparks opportunity rows (latest state)
 * @param {Date|string} on the day to rank on
 * @param {object|null} focus product-line focus (focus.mjs); default none, so unit callers stay pure and undated
 * @returns {Array<{id: string, score: number, where: string, source: string, at: string, type: string, dupes: string[]}>}
 */
export function rank(sparks, on = new Date(), focus = null) {
  const scored = sparks.filter(isOpen).map((o) => ({ o, s: score(o, on) * weight(o, focus, on) }))
    .sort((a, b) => b.s - a.s || num(b.o.id) - num(a.o.id));
  const kept = [];
  for (const x of scored) {
    const home = kept.find((k) => overlap(k.o.where, x.o.where) >= FOLD);
    if (home) home.dupes.push(x.o.id);
    else kept.push({ ...x, dupes: [] });
  }
  return kept.map((k) => ({ id: k.o.id, score: Math.round(k.s * (1 + 0.5 * k.dupes.length) * 100) / 100, where: k.o.where, source: k.o.source || 'byproduct', at: k.o.at || null, type: k.o.type || 'opportunity', stream: k.o.stream || null, dupes: k.dupes }))
    .sort((a, b) => b.score - a.score || num(b.id) - num(a.id));
}
const num = (id) => Number(String(id).replace(/\D/g, '')) || 0;

/** The top n open sparks today. */
export const top = (findings, on = new Date(), n = TOP, focus = null) => rank(sparksOf(findings), on, focus).slice(0, n);

/**
 * Every spark id that sat in the top n on any day from the first spark to
 * `on`, replayed from the ledger: on each day the pool is the sparks logged
 * by then and not yet expired by then (acted-on sparks leave the pool).
 */
export function everTop(findings, on = new Date(), n = TOP) {
  const all = sparksOf(findings);
  const first = all.map((o) => o.at).filter(Boolean).sort()[0];
  const seen = new Set();
  if (!first) return seen;
  for (let d = Date.parse(first); d <= Date.parse(day(on)); d += 864e5) {
    const today = day(new Date(d));
    const pool = all.filter((o) => o.at && o.at <= today && !ACTED.includes(o.status) && !(o.status === 'expired' && o.expired_at && o.expired_at <= today))
      .map((o) => ({ ...o, status: 'open' }));
    for (const r of rank(pool, today, null).slice(0, n)) { seen.add(r.id); r.dupes.forEach((id) => seen.add(id)); }
  }
  return seen;
}

/**
 * Expiry rows to append: open sparks at least EXPIRE_DAYS old that never sat
 * in the top n (a folded duplicate of a top spark counts as in it) and were
 * never acted on.
 */
export function expire(findings, on = new Date(), n = TOP) {
  const reached = everTop(findings, on, n);
  return sparksOf(findings).filter((o) => isOpen(o) && o.at && daysBetween(o.at, on) >= EXPIRE_DAYS && !reached.has(o.id))
    .map((o) => ({ id: o.id, status: 'expired', expired_at: day(on), by: 'sparks.mjs', note: `open ${daysBetween(o.at, on)} days, never in the top ${n}, not acted on` }));
}

/** Plain text: one spark a line, best first. */
export function text(list, open) {
  const out = [`Sparks: top ${list.length} of ${open} open (only these are read; untouched sparks expire after ${EXPIRE_DAYS} days: node tools/loop/sparks.mjs --expire)`];
  list.forEach((r, i) => out.push(`  ${i + 1}. ${r.id} [${r.source}, ${r.score}${r.dupes.length ? `, +${r.dupes.length} alike: ${r.dupes.slice(0, 3).join(',')}` : ''}] ${r.where}`));
  return out.join('\n');
}

function main(argv) {
  const rows = jsonl(existsSync(FILE) ? readFileSync(FILE, 'utf8') : '');
  if (argv.includes('--expire')) {
    const fresh = expire(rows);
    if (!argv.includes('--dry') && fresh.length) appendFileSync(FILE, fresh.map((r) => JSON.stringify(r)).join('\n') + '\n');
    console.log(`${argv.includes('--dry') ? 'Would expire' : 'Expired'} ${fresh.length} spark${fresh.length === 1 ? '' : 's'}${fresh.length ? `: ${fresh.map((r) => r.id).join(', ')}` : ''}`);
    return;
  }
  const list = top(rows, new Date(), TOP, loadFocus());
  const open = sparksOf(rows).filter(isOpen).length;
  console.log(argv.includes('--json') ? JSON.stringify({ open, top: list }, null, 2) : text(list, open));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));
