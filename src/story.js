/**
 * The ride's story, interval by interval: the Data view's own job
 * (Focus is now and next at a glance; Data is how each step went).
 *
 * One row per step of the plan. A finished step shows its average power,
 * its average heart rate and a verdict against its target. The step being
 * ridden shows the same numbers so far, marked "now". Steps still to come
 * show only their target and length, dimmed.
 *
 * Each row is a small copy of Focus's trace, in the same visual language:
 * a power lane and a heart-rate lane, the target and guide as boxes, your
 * ride as a line across the step, each lane's number beside it. Every row
 * uses the same scales (power 40 to 140% of FTP, heart rate 50 to 100% of
 * max), so reading down the column compares steps (small multiples).
 * Steps still to come show only their boxes: the plan ahead.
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
    /** @type {Map<number, {w: number, wn: number, h: number, hn: number, inn: number, n: number, pts: [number, number|null, number|null][]}>} */
    this.steps = new Map();
  }

  /**
   * Add one second of riding to a step.
   * @param {number} idx step index
   * @param {{watts?: number|null, hr?: number|null}} live
   * @param {[number, number]} band the step's power target in watts
   * @param {string} kind
   * @param {number} [at] time into the step, ms (for the row's lines)
   */
  add(idx, live, band, kind, at = null) {
    const s = this.steps.get(idx) ?? { w: 0, wn: 0, h: 0, hn: 0, inn: 0, n: 0, pts: [] };
    s.n += 1;
    if (at !== null) s.pts.push([at, Number.isFinite(live.watts) ? live.watts : null, Number.isFinite(live.hr) ? live.hr : null]);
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

  /** The step's samples, [ms into step, watts, bpm]. @param {number} idx */
  points(idx) {
    return this.steps.get(idx)?.pts ?? [];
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
export function storyRows(plan, log, ftp, maxHr = 0, live = null) {
  return plan.steps.map((step, i) => {
    const state = i < plan.idx || plan.done ? 'done' : i === plan.idx ? 'now' : 'next';
    const band = bandOf(step, 'power', ftp);
    const hrBand = maxHr ? bandOf(step, 'hr', maxHr) : null;
    const { watts, hr, inPct } = state === 'next' ? { watts: null, hr: null, inPct: null } : log.avg(i);
    return {
      name: stepName(step, plan.reps()), state, kind: step.kind, band, hrBand, lift: step.lift ?? 1, ms: step.ms,
      left: state === 'now' ? plan.left() : 0,
      pts: state === 'next' ? [] : log.points(i),
      now: state === 'now' && live ? { watts: Number.isFinite(live.watts) ? live.watts : null, hr: Number.isFinite(live.hr) ? live.hr : null } : null,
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

/** Position on the shared power scale, 0 to 100. @param {number} w @param {number} ftp */
export const barPct = (w, ftp) => Math.max(0, Math.min(100, ((w / ftp - LO) / (HI - LO)) * 100));

const HR_LO = 0.5; // share of max heart rate at the bottom of every heart-rate lane
const round = (v) => (v === null || v === undefined ? '--' : String(Math.round(v)));
const W = 240; // lane width in SVG units
const PH = 26; // power lane height
const HH = 14; // heart-rate lane height
const GAP = 6;

/**
 * One step's two lanes, as SVG: boxes for the target and guide, lines for the ride.
 * @param {ReturnType<typeof storyRows>[number]} r
 * @param {number} ftp
 * @param {number} maxHr
 */
export function laneSvg(r, ftp, maxHr) {
  const py = (w) => PH - (barPct(w, ftp) / 100) * PH;
  const hy = (h) => PH + GAP + HH - Math.max(0, Math.min(1, (h / maxHr - HR_LO) / (1 - HR_LO))) * HH;
  const x = (ms) => Math.max(0, Math.min(W, (ms / (r.ms || 1)) * W));
  const f = (n) => n.toFixed(1);
  const pLo = r.kind === 'rest' ? PH : py(r.band[0]);
  const parts = [
    `<rect class="sl-lane" x="0" y="0" width="${W}" height="${PH}"/>`,
    `<rect class="sl-lane" x="0" y="${PH + GAP}" width="${W}" height="${HH}"/>`,
    `<rect class="sl-box" data-m="power" x="0" y="${f(py(r.band[1]))}" width="${W}" height="${f(pLo - py(r.band[1]))}"/>`,
    `<line class="sl-ftp" x1="0" x2="${W}" y1="${f(py(ftp))}" y2="${f(py(ftp))}"/>`,
  ];
  if (r.hrBand && maxHr) {
    const hLo = r.kind === 'rest' ? PH + GAP + HH : hy(r.hrBand[0]);
    parts.push(`<rect class="sl-box" data-m="hr" x="0" y="${f(hy(r.hrBand[1]))}" width="${W}" height="${f(hLo - hy(r.hrBand[1]))}"/>`);
  }
  const line = (k, y) => {
    const pts = r.pts.filter((p) => p[k] !== null).map((p) => `${f(x(p[0]))},${f(y(p[k]))}`);
    return pts.length > 1 ? `<polyline class="sl-line" data-m="${k === 1 ? 'power' : 'hr'}" points="${pts.join(' ')}"/>` : '';
  };
  if (r.pts.length) {
    parts.push(line(1, py));
    if (maxHr) parts.push(line(2, hy));
  }
  if (r.state === 'now') parts.push(`<line class="sl-now" x1="${f(x(r.ms - r.left))}" x2="${f(x(r.ms - r.left))}" y1="0" y2="${PH + GAP + HH}"/>`);
  return `<svg class="st-lanes" viewBox="0 0 ${W} ${PH + GAP + HH}" preserveAspectRatio="none" aria-hidden="true">${parts.join('')}</svg>`;
}

/**
 * The card's markup.
 * @param {ReturnType<typeof storyRows>} rows
 * @param {number} ftp
 * @param {number} [maxHr]
 */
export function storyHtml(rows, ftp, maxHr = 0) {
  const row = (r) => {
    const moved = r.kind === 'work' && Math.round((r.lift - 1) * 100);
    const by = moved ? ` \u00b7 coach ${moved > 0 ? 'raised' : 'eased'} ${Math.abs(moved)}%` : '';
    const target = r.kind === 'rest' ? `under ${r.band[1]} W` : `${r.band[0]}\u2013${r.band[1]} W${by}`;
    const guide = r.hrBand ? (r.kind === 'rest' ? `guide under ${r.hrBand[1]}` : `guide ${r.hrBand[0]}\u2013${r.hrBand[1]}`) : '';
    const when = r.state === 'now' ? `now \u00b7 ${clock(r.left)} left` : clock(r.ms);
    const words = r.state === 'now' ? SO_FAR : VERDICT;
    const chip = r.verdict ? `<span class="st-chip" data-v="${r.verdict}" data-final="${r.state === 'done'}">${words[r.verdict]}</span>` : '';
    // the step being ridden shows what you're doing now, with the average so far under it
    const big = (live, avg) => (r.state === 'now' && live !== null ? live : avg);
    const sub = (avg) => (r.state === 'now' ? `avg so far ${round(avg)}` : 'avg');
    const nums = r.state === 'next'
      ? `<span class="st-n" data-m="power"><small>${target}</small></span><span class="st-n" data-m="hr"><small>${guide}</small></span>`
      : `<span class="st-n" data-m="power"><b>${round(big(r.now?.watts ?? null, r.watts))}</b> W <small>${sub(r.watts)}</small></span>`
        + `<span class="st-n" data-m="hr" data-v="${r.hrVerdict ?? ''}"><b>${round(big(r.now?.hr ?? null, r.hr))}</b> bpm <small>${sub(r.hr)}</small></span>`;
    const notes = r.state === 'next' ? '' : `<span class="st-target">target ${target} \u00b7 ${guide}</span>`;
    return `<li class="st-row" data-state="${r.state}" data-kind="${r.kind}"><span class="st-name">${r.name}</span><span class="st-when">${when}</span>${chip}`
      + `${laneSvg(r, ftp, maxHr)}<span class="st-nums">${nums}</span>${notes}</li>`;
  };
  return `<header class="st-head"><span class="st-title">Interval by interval</span><span class="st-sum">${storyHead(rows)}</span></header>`
    + `<ol class="st-list">${rows.map(row).join('')}</ol>`
    + `<p class="st-key"><span><i class="st-box-k"></i>target or guide</span><span><i class="st-line-k"></i>you</span><span><i class="st-ftp-k"></i>FTP ${ftp} W, the power you can hold for an hour</span></p>`;
}
