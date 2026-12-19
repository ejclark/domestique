/**
 * The ride's story, interval by interval: the Data view's own job
 * (Focus is now and next at a glance; Data is how each step went).
 *
 * One row per step of the plan. A finished step shows its average power,
 * its average heart rate and a verdict against its target. The step being
 * ridden shows the same numbers so far, marked "now". Steps still to come
 * show only their target and length, dimmed.
 *
 * Every row's bar uses the same scale (40% to 140% of FTP), so reading
 * down the column shows how the ride went: targets as boxes, the average
 * as a dot, FTP as a tick.
 */

import { bandOf, stepName } from './plan.js';
import { clock } from './zones.js';

const LO = 0.4; // share of FTP at the left of every bar
const HI = 1.4; // and at the right

/**
 * How a step went, from its average against its target.
 * A rest only has a ceiling: easy enough, or too hard.
 * @param {string} kind step kind
 * @param {number|null} avg average watts (or bpm)
 * @param {[number, number]} band target range, same unit
 * @returns {'ok'|'under'|'over'|'hot'|null}
 */
export function stepVerdict(kind, avg, [lo, hi]) {
  if (avg === null || !Number.isFinite(avg)) return null;
  if (kind === 'rest') return avg > hi * 1.05 ? 'hot' : 'ok';
  if (avg < lo * 0.97) return 'under';
  if (avg > hi * 1.03) return 'over';
  return 'ok';
}

/** What a verdict says on screen: final once a step is done, provisional while it's ridden. */
export const VERDICT = { ok: '\u2713 ON TARGET', under: '\u25BC UNDER', over: '\u25B2 OVER', hot: '\u25B2 TOO HARD' };
export const SO_FAR = { ok: 'ON TRACK', under: 'UNDER SO FAR', over: 'OVER SO FAR', hot: 'TOO HARD SO FAR' };

/** Sums per step, kept by the workout once a second. */
export class StepLog {
  constructor() {
    /** @type {Map<number, {w: number, wn: number, h: number, hn: number, inn: number, n: number}>} */
    this.steps = new Map();
  }

  /**
   * Add one second of riding to a step.
   * @param {number} idx step index
   * @param {{watts?: number|null, hr?: number|null}} live
   * @param {[number, number]} band the step's power target in watts
   * @param {string} kind
   */
  add(idx, live, band, kind) {
    const s = this.steps.get(idx) ?? { w: 0, wn: 0, h: 0, hn: 0, inn: 0, n: 0 };
    s.n += 1;
    if (Number.isFinite(live.watts)) {
      s.w += live.watts;
      s.wn += 1;
      const ok = kind === 'rest' ? live.watts <= band[1] : live.watts >= band[0] && live.watts <= band[1];
      if (ok) s.inn += 1;
    }
    if (Number.isFinite(live.hr)) {
      s.h += live.hr;
      s.hn += 1;
    }
    this.steps.set(idx, s);
  }

  /** @param {number} idx */
  avg(idx) {
    const s = this.steps.get(idx);
    if (!s) return { watts: null, hr: null, inPct: null };
    return {
      watts: s.wn ? s.w / s.wn : null,
      hr: s.hn ? s.h / s.hn : null,
      inPct: s.wn ? s.inn / s.wn : null,
    };
  }
}

/**
 * The rows to draw, from the plan and the log.
 * @param {import('./plan.js').Plan} plan
 * @param {StepLog} log
 * @param {number} ftp
 * @param {number} [maxHr] for each step's heart-rate guide
 * @returns {{name: string, state: 'done'|'now'|'next', kind: string, band: [number, number], hrBand: [number, number]|null, lift: number, ms: number, left: number, watts: number|null, hr: number|null, inPct: number|null, verdict: string|null, hrVerdict: string|null}[]}
 */
export function storyRows(plan, log, ftp, maxHr = 0) {
  return plan.steps.map((step, i) => {
    const state = i < plan.idx || plan.done ? 'done' : i === plan.idx ? 'now' : 'next';
    const band = bandOf(step, 'power', ftp);
    const hrBand = maxHr ? bandOf(step, 'hr', maxHr) : null;
    const { watts, hr, inPct } = state === 'next' ? { watts: null, hr: null, inPct: null } : log.avg(i);
    return {
      name: stepName(step, plan.reps()), state, kind: step.kind, band, hrBand, lift: step.lift ?? 1, ms: step.ms,
      left: state === 'now' ? plan.left() : 0,
      watts, hr, inPct, verdict: state === 'next' ? null : stepVerdict(step.kind, watts, band),
      hrVerdict: state === 'next' || !hrBand ? null : stepVerdict(step.kind, hr, hrBand),
    };
  });
}

/**
 * One line for the card's head: "2 of 3 intervals on target".
 * @param {ReturnType<typeof storyRows>} rows
 */
export function storyHead(rows) {
  const work = rows.filter((r) => r.kind === 'work');
  const done = work.filter((r) => r.state === 'done');
  if (!done.length) return `${work.length} interval${work.length === 1 ? '' : 's'} planned`;
  const ok = done.filter((r) => r.verdict === 'ok').length;
  const left = work.length - done.length;
  return `${ok} of ${done.length} finished on target${left ? ` \u00b7 ${left} to go` : ''}`;
}

/** Position on the shared bar, 0 to 100. @param {number} w @param {number} ftp */
export const barPct = (w, ftp) => Math.max(0, Math.min(100, ((w / ftp - LO) / (HI - LO)) * 100));

const round = (v) => (v === null ? '--' : String(Math.round(v)));

/**
 * The card's markup.
 * @param {ReturnType<typeof storyRows>} rows
 * @param {number} ftp
 */
export function storyHtml(rows, ftp) {
  const ftpAt = barPct(ftp, ftp).toFixed(1);
  const row = (r) => {
    const lo = barPct(r.band[0], ftp);
    const hi = barPct(r.band[1], ftp);
    const box = r.kind === 'rest' ? `left:0;width:${hi.toFixed(1)}%` : `left:${lo.toFixed(1)}%;width:${(hi - lo).toFixed(1)}%`;
    // a target the coach moved says so, in its own row (Q9: why did the target change?)
    const moved = r.kind === 'work' && Math.round((r.lift - 1) * 100);
    const by = moved ? ` \u00b7 coach ${moved > 0 ? 'raised' : 'eased'} ${Math.abs(moved)}%` : '';
    const target = r.kind === 'rest' ? `under ${r.band[1]} W` : `${r.band[0]}\u2013${r.band[1]} W${by}`;
    const dot = r.watts === null ? '' : `<i class="st-dot" style="left:${barPct(r.watts, ftp).toFixed(1)}%"></i>`;
    const when = r.state === 'now' ? `now \u00b7 ${clock(r.left)} left` : clock(r.ms);
    const words = r.state === 'now' ? SO_FAR : VERDICT;
    const chip = r.verdict ? `<span class="st-chip" data-v="${r.verdict}" data-final="${r.state === 'done'}">${words[r.verdict]}</span>` : '';
    const avg = r.state === 'now' ? 'avg so far' : 'avg';
    const guide = r.hrBand ? (r.kind === 'rest' ? `guide under ${r.hrBand[1]}` : `guide ${r.hrBand[0]}\u2013${r.hrBand[1]}`) : '';
    const hr = `<span class="st-hr" data-v="${r.hrVerdict ?? ''}"><b>${round(r.hr)}</b> bpm<small>${guide}</small></span>`;
    const nums = r.state === 'next' ? '' : `<span class="st-nums"><span class="st-w"><b>${round(r.watts)}</b> W ${avg}</span>${hr}</span>`;
    return `<li class="st-row" data-state="${r.state}" data-kind="${r.kind}"><span class="st-name">${r.name}</span><span class="st-when">${when}</span>${chip}`
      + `<span class="st-bar"><i class="st-band" style="${box}"></i><i class="st-ftp" style="left:${ftpAt}%"></i>${dot}</span>`
      + `<span class="st-target">target ${target}</span>${nums}</li>`;
  };
  return `<header class="st-head"><span class="st-title">Interval by interval</span><span class="st-sum">${storyHead(rows)}</span></header>`
    + `<ol class="st-list">${rows.map(row).join('')}</ol>`
    + `<p class="st-key"><span><i class="st-band-k"></i>target</span><span><i class="st-dot-k"></i>your average</span><span><i class="st-ftp-k"></i>FTP ${ftp} W, the power you can hold for an hour</span></p>`;
}
