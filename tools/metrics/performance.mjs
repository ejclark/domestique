#!/usr/bin/env node
/**
 * Performance as a North Star (owner, Dec 20): how fast and how cheaply we
 * turn work into validated changes, measured, not guessed, and read in
 * training-science terms (the owner rides; the kit trains).
 *
 * Headline numbers (also in efficiency.mjs, with ratcheting budgets):
 * - iterations per minute = validated changes / active minutes, over the
 *   window. A validated change is a work push (ci.jsonl kind push) whose run
 *   passed the gate and was not reverted: conclusion success, or a batched
 *   push a later green run shipped (live_at set); docs-only pushes count,
 *   since the gate tested them. Active minutes are the union of the 30
 *   minutes before each work push, overlaps counted once (a minute is active
 *   when a push lands within the next 30): the simplest honest measure of
 *   time spent working that the ledgers hold. Failed pushes add active
 *   minutes but no change, so red runs cost throughput.
 * - tokens per validated change = agent-cost.jsonl tokens / validated
 *   changes, both counted from the later of the window start and the cost
 *   ledger's first row (so a young ledger isn't divided by a week of pushes).
 *   Every agent kind counts: riders and judges are what validation costs.
 *
 * Training terms (lap card, tools/loop/next.mjs; a line we can't compute is
 * left out):
 * - power-duration curve: best validated changes in any 15 min, 1 h, 4 h, last 28 days
 * - FTP: sustainable validated changes per hour = the best 1-hour window
 * - load vs fitness: ATL = mean tokens/day over 7 days, CTL = over 28 days
 *   (simple means, not the exponential ones), form = CTL - ATL (negative:
 *   carrying fatigue); the weekly usage reset is the recovery day, counted
 *   down when USAGE_RESET_UTC ("Tue 04:00") is set
 * - aerobic decoupling: tokens per change, second half vs first half of the
 *   latest session of 2 h or more (needs cost rows with times)
 * - progressive overload: budgets tightened in the last 7 days (budget-ratchets.jsonl)
 * - personal records: best day's tokens per validated change; fastest push to live
 *
 *   node tools/metrics/performance.mjs [--json]
 * Dependency-free; every function but load() and main() is pure.
 */
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../../', import.meta.url);
export const ACTIVE_MIN = 30;
export const CURVE_MIN = [15, 60, 240];
const MIN = 60000, DAY = 864e5;
const r3 = (x) => Math.round(x * 1000) / 1000;
const jsonl = (t = '') => t.split('\n').filter((l) => l.trim()).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
const k = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));
/** A cost row's time: its `at` (a date-only row reads as that day's start). */
const costTime = (r) => Date.parse(String(r.at).length === 10 ? `${r.at}T00:00:00Z` : r.at);

/** A work push whose run passed the gate and stayed live (or was shipped by a later green run). */
export const isValidated = (r) => r.kind === 'push' && !r.reverted && (r.conclusion === 'success' || (!!r.batched && !!r.live_at));

/** Minutes covered by the `window` minutes before each time (ms), overlaps once. */
export function activeMinutes(times, window = ACTIVE_MIN) {
  const xs = [...times].sort((a, b) => a - b);
  let total = 0, end = -Infinity;
  for (const t of xs) { const start = Math.max(t - window * MIN, end); if (t > start) total += t - start; end = Math.max(end, t); }
  return Math.round(total / MIN);
}

/** Most times inside any [t, t + minutes) span. */
export function bestWindow(times, minutes) {
  const xs = [...times].sort((a, b) => a - b);
  let best = 0;
  for (let i = 0, j = 0; i < xs.length; i++) { while (xs[j] < xs[i] - minutes * MIN + 1) j++; best = Math.max(best, i - j + 1); }
  return best;
}

/** Times split into sessions where the gap is over `gap` minutes. */
export function sessions(times, gap = ACTIVE_MIN) {
  const out = [];
  for (const t of [...times].sort((a, b) => a - b)) { const s = out.at(-1); if (s && t - s.at(-1) <= gap * MIN) s.push(t); else out.push([t]); }
  return out;
}

const pushTimes = (ci, from, to) => ci.filter((r) => r.kind === 'push' && r.pushed_at).map((r) => Date.parse(r.pushed_at)).filter((t) => t >= from && t <= to);
const validTimes = (ci, from, to) => ci.filter(isValidated).map((r) => Date.parse(r.pushed_at)).filter((t) => t >= from && t <= to);
const tokensIn = (cost, from, to) => cost.filter((r) => { const t = costTime(r); return t >= from && t <= to; }).reduce((a, r) => a + r.tokens, 0);

/**
 * The two headline numbers over a window.
 * @param {{ci: object[], cost: object[], since: string, now?: Date}} s
 */
export function headline({ ci = [], cost = [], since, now = new Date() }) {
  const from = Date.parse(since), to = now.getTime();
  const pushes = pushTimes(ci, from, to), valid = validTimes(ci, from, to);
  const active = activeMinutes(pushes);
  const first = cost.length ? Math.min(...cost.map(costTime)) : null;
  const costFrom = first === null ? null : Math.max(from, first);
  const costed = costFrom === null ? 0 : valid.filter((t) => t >= costFrom).length;
  const tokens = costFrom === null ? 0 : tokensIn(cost, costFrom, to);
  return {
    pushes: pushes.length, validated: valid.length, active_min: active,
    iterations_per_min: active ? r3(valid.length / active) : null,
    cost_since: costFrom === null ? null : costFrom === first ? String(cost.find((r) => costTime(r) === first).at) : new Date(costFrom).toISOString(),
    validated_costed: costed, tokens,
    tokens_per_validated_change: costed && tokens ? Math.round(tokens / costed) : null,
  };
}

/** Next weekly reset after now, from "Ddd HH:MM" in UTC, or null. */
export function nextReset(spec, now = new Date()) {
  const m = /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat)\w* (\d\d?):(\d\d)$/.exec(String(spec || '').trim());
  if (!m) return null;
  const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(m[1]);
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), Number(m[2]), Number(m[3])));
  d.setUTCDate(d.getUTCDate() + ((dow - d.getUTCDay() + 7) % 7));
  if (d <= now) d.setUTCDate(d.getUTCDate() + 7);
  return d;
}

/** Tokens per change, second half vs first, of the latest session of 2 h+ (timed cost rows only), or null. */
function decoupling(ci, cost, to) {
  const timed = cost.filter((r) => String(r.at).length > 10);
  const long = sessions(pushTimes(ci, 0, to)).filter((s) => s.at(-1) - s[0] >= 120 * MIN).at(-1);
  if (!long || !timed.length) return null;
  const [a, z] = [long[0], long.at(-1)], mid = a + (z - a) / 2;
  const valid = validTimes(ci, a, z);
  const half = (lo, hi, last) => { const n = valid.filter((t) => t >= lo && (last ? t <= hi : t < hi)).length; const tk = timed.filter((r) => { const t = costTime(r); return t >= lo && (last ? t <= hi : t < hi); }).reduce((s, r) => s + r.tokens, 0); return n && tk ? tk / n : null; };
  const one = half(a, mid, false), two = half(mid, z, true);
  return one && two ? r3((two - one) / one) : null;
}

/**
 * Everything the lap card's Performance section prints.
 * @param {{ci: object[], cost: object[], ratchets: object[], now?: Date, reset?: string|null}} s
 */
export function training({ ci = [], cost = [], ratchets = [], now = new Date(), reset = null }) {
  const to = now.getTime();
  const recent = validTimes(ci, to - 28 * DAY, to);
  const curve = Object.fromEntries(CURVE_MIN.map((m) => [String(m), bestWindow(recent, m)]));
  const atl = Math.round(tokensIn(cost, to - 7 * DAY, to) / 7), ctl = Math.round(tokensIn(cost, to - 28 * DAY, to) / 28);
  const week = ratchets.filter((x) => x.at && Date.parse(String(x.at).length === 10 ? `${x.at}T00:00:00Z` : x.at) >= to - 7 * DAY);
  // personal records: best UTC day's tokens per validated change, fastest push to live
  const days = [...new Set(cost.map((r) => String(r.at).slice(0, 10)))].map((day) => {
    const lo = Date.parse(`${day}T00:00:00Z`), n = validTimes(ci, lo, lo + DAY - 1).length, tk = tokensIn(cost, lo, lo + DAY - 1);
    return n && tk ? { value: Math.round(tk / n), day } : null;
  }).filter(Boolean).sort((x, y) => x.value - y.value);
  const fast = ci.filter((r) => isValidated(r) && !r.batched && typeof r.push_to_live_s === 'number').sort((x, y) => x.push_to_live_s - y.push_to_live_s)[0];
  const rs = nextReset(reset, now);
  return {
    headline: headline({ ci, cost, since: new Date(to - 7 * DAY).toISOString(), now }),
    curve, ftp: curve['60'], atl, ctl, form: ctl - atl,
    cost_since: cost.length ? String(cost.map((r) => r.at).sort()[0]) : null,
    ledger_days: cost.length ? Math.max(1, Math.ceil((to - Math.min(...cost.map(costTime))) / DAY)) : 0,
    reset_h: rs ? Math.round((rs - now) / 36e5) : null,
    decoupling: decoupling(ci, cost, to),
    overload: { count: week.length, metrics: week.map((x) => `${x.metric} ${x.from} → ${x.to}`) },
    pr: { tokens_per_change: days[0] || null, push_to_live: fast ? { s: fast.push_to_live_s, sha: fast.sha } : null },
  };
}

/** The lap card's Performance lines (one per measure we can compute). */
export function lines(p) {
  const h = p.headline || {};
  const out = [];
  if (h.iterations_per_min !== null && h.iterations_per_min !== undefined) out.push(`headline: iterations per minute ${h.iterations_per_min} (${h.validated} validated changes in ${h.active_min} active min, 7 days; ${Math.round(h.iterations_per_min * 600) / 10} per active hour)${h.tokens_per_validated_change ? `; tokens per validated change ${k(h.tokens_per_validated_change)} (${k(h.tokens)} tokens over ${h.validated_costed} changes since ${String(h.cost_since).slice(0, 10)})` : '; tokens per validated change unknown (no agent-cost rows yet)'}`);
  if (Object.values(p.curve).some((n) => n)) out.push(`power-duration curve (best validated changes in a window, 28 days): 15 min ${p.curve['15']}, 1 h ${p.curve['60']}, 4 h ${p.curve['240']}`);
  if (p.ftp) out.push(`FTP (sustainable validated changes per hour: the best 1-hour window): ${p.ftp}`);
  if (p.ctl || p.atl) out.push(`training load: ATL (7-day) ${k(p.atl)} tokens/day vs CTL (28-day) ${k(p.ctl)}/day, form ${p.form < 0 ? '-' : '+'}${k(Math.abs(p.form))} (CTL - ATL; negative = carrying fatigue)${p.ledger_days && p.ledger_days < 28 ? `; CTL fills over 28 days of ledger, ${p.ledger_days} so far` : ''}; recovery: ${p.reset_h === null ? 'the weekly usage reset (set USAGE_RESET_UTC to count down)' : `weekly usage reset in ${p.reset_h} h`}`);
  if (p.decoupling !== null) out.push(`aerobic decoupling (tokens per change, 2nd half vs 1st of the last 2 h+ session): ${p.decoupling >= 0 ? '+' : ''}${Math.round(p.decoupling * 100)}%`);
  out.push(`progressive overload: ${p.overload.count} budget${p.overload.count === 1 ? '' : 's'} tightened this week${p.overload.count ? ` (${p.overload.metrics.join(', ')})` : ''}`);
  const pr = [p.pr.tokens_per_change && `best tokens per validated change ${k(p.pr.tokens_per_change.value)} (${p.pr.tokens_per_change.day})`, p.pr.push_to_live && `fastest push to live ${p.pr.push_to_live.s} s (${p.pr.push_to_live.sha})`].filter(Boolean);
  if (pr.length) out.push(`personal records: ${pr.join('; ')}`);
  return out;
}

/** The ledgers this reads; missing files read as empty. */
export function load(root = ROOT) {
  const r = (p) => (existsSync(new URL(p, root)) ? readFileSync(new URL(p, root), 'utf8') : '');
  return { ci: jsonl(r('metrics/ci.jsonl')), cost: jsonl(r('metrics/agent-cost.jsonl')), ratchets: jsonl(r('metrics/budget-ratchets.jsonl')) };
}

function main(argv) {
  const p = training({ ...load(), reset: process.env.USAGE_RESET_UTC || null });
  console.log(argv.includes('--json') ? JSON.stringify(p, null, 2) : ['Performance (training terms; tools/metrics/performance.mjs):', ...lines(p).map((l) => `  ${l}`)].join('\n'));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));
