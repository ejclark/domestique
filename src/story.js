/**
 * The ride's story, interval by interval: the Data view's own job
 * (Focus is now and next at a glance; Data is how each step went).
 *
 * One row per step of the plan. A finished step shows its average power,
 * its average heart rate and a verdict against its target. The step being
 * ridden shows the same numbers so far, marked "now". Steps still to come
 * show only their target and length, dimmed.
 *
 * One ride chart on top, in Focus's language: power and heart-rate lanes
 * striped by zone, the workout as a flowing corridor, your ride as a line,
 * now as a dashed mark. Under it, one compact row per step: its target zone,
 * your average and the zone it sat in, time in the target zone, a verdict.
 * Zones are the backbone (Eric, Dec 19).
 */

import { missJudge, missNext } from './missed.js';
import { bandOf, stepName, hrGuided, easierOk } from './plan.js';
import { gone, left } from './kit/time/clock.js';
import { corridorPath } from './corridor.js';
import { zoneOf, zoneStripes, shareIn, ZONES, ENGINE } from './zone-style.js';
import { NONE, sits, whole } from './kit/read/reading.js';

const LO = 0.4; // share of FTP at the left of every bar
const HI = 1.4; // and at the right

/**
 * How a step went, from its average against its target.
 * A rest only has a ceiling: easy enough, or too hard.
 * "ok" (on target) means inside the band, edges included, and nothing else:
 * 188 W against 190-210 W once read "on target" through an unsourced 3%
 * grace (live-12). The grace stays, as its own words: up to 3% outside a
 * work band (5% over a rest's ceiling) is "low"/"high", said "just under" /
 * "just over", so the rider learns it was close without being told it hit.
 * @param {string} kind step kind
 * @param {number|null} avg average watts (or bpm)
 * @param {[number, number]} band target range, same unit
 * @returns {'ok'|'low'|'high'|'under'|'over'|'hot'|null}
 */
/** A verdict as a parts chip state (parts.css .pt-chip): one chip style on every screen. */
const CHIP_STATE = { ok: 'on', under: 'under', over: 'over', hot: 'over' };

export function stepVerdict(kind, avg, [lo, hi]) {
  if (avg === null || !Number.isFinite(avg)) return null;
  if (kind === 'rest') return avg > hi * 1.05 ? 'hot' : avg > hi ? 'high' : 'ok';
  if (avg < lo && easierOk(kind)) return 'ok'; // a cool-down: easier is fine
  if (avg < lo * 0.97) return 'under';
  if (avg > hi * 1.03) return 'over';
  if (avg < lo) return 'low';
  if (avg > hi) return 'high';
  return 'ok';
}

/**
 * A rest is judged on how it was ridden once the rider has eased off, not on
 * the seconds coming down from the interval (heuristic review H5: the rest
 * average held the first seconds at 190 W, so the row read "too hard so far"
 * beside a live "on target" at 94 W). The first 30 s are the ease-down: the
 * coach's own longest wait before calling a reading out of band
 * (coach.js outAfterMs.hr, 30 s), so this row never judges a rest before the
 * coach would. The last 15 s before an interval are for spinning up, as in
 * workout.js's rest call-out, so they aren't judged either. Both scale with
 * the plan's pace (the quick demo runs at a fifth).
 */
export const REST_EASE_MS = 30000;
export const REST_SPIN_MS = 15000;

/**
 * Average watts over the judged part of a rest, or null while there is none yet.
 * @param {[number, number|null, number|null][]} pts [ms into step, watts, bpm]
 * @param {number} ms the rest's length
 * @param {number} [pace] the plan's pace (1, or the quick demo's)
 * @param {boolean} [spinUp] an interval follows, so its last seconds are for spinning up
 */
export function restAvg(pts, ms, pace = 1, spinUp = true) {
  const from = REST_EASE_MS * pace;
  const to = spinUp ? ms - REST_SPIN_MS * pace : Infinity;
  const w = pts.filter((p) => p[0] >= from && p[0] < to && Number.isFinite(p[1])).map((p) => p[1]);
  return w.length ? w.reduce((a, b) => a + b, 0) / w.length : null;
}

/** What a verdict says on screen: final once a step is done, provisional while it's ridden. */
export const VERDICT = { ok: '\u2713 ON TARGET', low: '\u25BC JUST UNDER', high: '\u25B2 JUST OVER', under: '\u25BC UNDER', over: '\u25B2 OVER', hot: '\u25B2 TOO HARD' };
export const SO_FAR = { ok: 'ON TARGET SO FAR', low: 'JUST UNDER SO FAR', high: 'JUST OVER SO FAR', under: 'UNDER SO FAR', over: 'OVER SO FAR', hot: 'TOO HARD SO FAR' };
/** The words for a near miss, in the head and the voice. */
export const NEAR = { low: 'just under', high: 'just over' };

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
      const where = sits(live.watts, band).at;
      if (where === 'on' || (easierOk(kind) && where === 'under')) s.inn += 1;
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
  let t0 = 0;
  return plan.steps.map((step, i) => {
    const start = t0;
    t0 += step.ms;
    const state = i < plan.idx || plan.done ? 'done' : i === plan.idx ? 'now' : 'next';
    const band = bandOf(step, 'power', ftp);
    const hrBand = maxHr && hrGuided(step) ? bandOf(step, 'hr', maxHr) : null;
    const { watts, hr, inPct } = state === 'next' ? { watts: null, hr: null, inPct: null } : log.avg(i);
    // one verdict per moment: a rest is judged after the ease-down (restAvg), and its heart rate
    // not at all, since it is still falling through a rest (Buchheit 2014: heart rate takes 3 to 4
    // minutes to settle); the row's detail says how far it came down instead (H5)
    const rest = step.kind === 'rest';
    const judged = rest && state !== 'next' ? restAvg(log.points(i), step.ms, plan.pace ?? 1, plan.steps[i + 1]?.kind === 'work') : watts;
    return {
      name: stepName(step, plan.reps()), state, kind: step.kind, band, hrBand, lift: step.lift ?? 1, ms: step.ms, t0: start,
      left: state === 'now' ? plan.left() : 0,
      pts: state === 'next' ? [] : log.points(i),
      now: state === 'now' && live ? { watts: Number.isFinite(live.watts) ? live.watts : null, hr: Number.isFinite(live.hr) ? live.hr : null } : null,
      watts, hr, inPct, verdict: state === 'next' ? null : stepVerdict(step.kind, judged, band),
      hrVerdict: state === 'next' || !hrBand || rest ? null : stepVerdict(step.kind, hr, hrBand),
    };
  });
}

/** A finished interval's verdict in the head's words. */
export const HEAD_WORD = { ok: 'on target', low: 'just under', high: 'just over', under: 'under target', over: 'over target', hot: 'too hard' };

/** "1", "1 and 2", "1, 2 and 3". @param {string[]} a */
const andList = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
/** An interval's number from its name ("Interval 2 of 3"), or its place among the work steps. */
const repNo = (r, i) => r.name?.match(/^Interval (\d+)/)?.[1] ?? String(i + 1);

/**
 * One line for the card's head, said like a person (heuristic review H28:
 * "0 of 1 finished on target · 1 just under · 2 to go" read as machine
 * output, every round): each finished interval by how it went, grouped in
 * ride order, then how many are left. "Interval 1 just under; 2 to go",
 * "Intervals 1 and 3 on target, interval 2 just over". Past three in one
 * group it counts ("4 intervals on target"): a long list is read, not glanced.
 * Near misses keep their own words, never folded into "on target" (live-12).
 * @param {ReturnType<typeof storyRows>} rows
 */
export function storyHead(rows) {
  if (rows.length && rows[0].kind === 'free') {
    const last = rows[rows.length - 1];
    return `${gone(last.t0 + last.ms - last.left)} so far`;
  }
  const work = rows.filter((r) => r.kind === 'work');
  const done = work.filter((r) => r.state === 'done');
  if (!done.length) return `${work.length} interval${work.length === 1 ? '' : 's'} planned`;
  const groups = new Map();
  done.forEach((r) => {
    const w = HEAD_WORD[r.verdict] ?? 'done';
    groups.set(w, [...(groups.get(w) ?? []), repNo(r, work.indexOf(r))]);
  });
  const said = [...groups].map(([w, nos]) => (nos.length > 3 ? `${nos.length} intervals ${w}` : `${nos.length > 1 ? 'intervals' : 'interval'} ${andList(nos)} ${w}`)).join(', ');
  const left = work.length - done.length;
  return `${said[0].toUpperCase()}${said.slice(1)}${left ? `; ${left} to go` : ''}`;
}

/** The mark over each finished interval on the chart, by its verdict. */
const MARK = { ok: '\u2713', low: '\u25BC', high: '\u25B2', under: '!', over: '!', hot: '!' };

/**
 * The chart key's words for the marks over the chart (H28: "1 ! 2 3" with no
 * key): the interval numbers, then each mark the chart shows, in words.
 * "!" says which side when only one side is shown, else "well off target".
 * '' on a free ride (no intervals, no marks).
 * @param {ReturnType<typeof storyRows>} rows
 */
export function chartMarks(rows) {
  const work = rows.filter((r) => r.kind === 'work');
  if (!work.length) return '';
  const nos = work.map((r, i) => repNo(r, i)).join(' ');
  const vs = new Set(work.filter((r) => r.state === 'done' && r.verdict).map((r) => r.verdict));
  const far = ['under', 'over', 'hot'].filter((v) => vs.has(v));
  const keys = [
    vs.has('ok') && `${MARK.ok} on target`,
    vs.has('low') && `${MARK.low} just under`,
    vs.has('high') && `${MARK.high} just over`,
    far.length && `! ${far.length > 1 ? 'well off target' : HEAD_WORD[far[0]]}`,
  ].filter(Boolean);
  return [`${nos} on the chart: intervals`, ...keys].join(' \u00b7 ');
}

/** A free ride's story comes in ten-minute blocks. */
export const BLOCK_MS = 10 * 60 * 1000;

/**
 * Rows for a ride with no plan (how Eric rides: hard, by feel, for 90 min):
 * one per ten minutes so far, the last one "now".
 * @param {StepLog} log blocks by index, points by ms into the block
 * @param {number} elapsed ms ridden
 * @param {object|null} live
 */
export function freeRows(log, elapsed, live = null) {
  const n = Math.max(1, Math.ceil((elapsed + 1) / BLOCK_MS));
  return Array.from({ length: n }, (_, i) => {
    const state = i === n - 1 ? 'now' : 'done';
    const { watts, hr } = log.avg(i);
    const a = i * 10;
    return {
      name: `${a} to ${a + 10} min`, state, kind: 'free', band: null, hrBand: null, lift: 1, ms: BLOCK_MS, t0: i * BLOCK_MS,
      left: state === 'now' ? BLOCK_MS - (elapsed - i * BLOCK_MS) : 0, pts: log.points(i),
      now: state === 'now' && live ? { watts: Number.isFinite(live.watts) ? live.watts : null, hr: Number.isFinite(live.hr) ? live.hr : null } : null,
      watts, hr, inPct: null, verdict: null, hrVerdict: null,
    };
  });
}

/**
 * Which heart-rate engine a stretch mostly used, and how much of it: "mostly lactate building (64% in Z4)".
 * @param {number[]} hrs
 * @param {number} maxHr
 */
export function engineLine(hrs, maxHr) {
  const ok = hrs.filter((h) => Number.isFinite(h));
  if (!ok.length || !maxHr) return '';
  const counts = ZONES.hr.map((_, i) => shareIn(ok, 'hr', maxHr, i) ?? 0);
  const top = counts.indexOf(Math.max(...counts));
  return `heart rate mostly in Z${top + 1} (${Math.round(counts[top] * 100)}%): ${ENGINE[top]}`;
}

/** Position on the shared power scale, 0 to 100. @param {number} w @param {number} ftp */
export const barPct = (w, ftp) => Math.max(0, Math.min(100, ((w / ftp - LO) / (HI - LO)) * 100));

const round = (v) => String(whole(v) ?? NONE);
const CW = 360; // chart width, SVG units
const P = [6, 92]; // power lane top and bottom
const HRL = [104, 150]; // heart-rate lane
const P_SCALE = [0, 1.5]; // share of FTP, as in Focus
const H_SCALE = [0.5, 1]; // share of max heart rate
const f = (n) => n.toFixed(1);

/**
 * The whole ride as one chart: zone stripes, the workout corridor, your lines.
 * @param {ReturnType<typeof storyRows>} rows
 * @param {number} ftp
 * @param {number} maxHr
 */
export function rideSvg(rows, ftp, maxHr) {
  const total = rows.reduce((t, r) => t + r.ms, 0) || 1;
  const x = (ms) => (ms / total) * CW;
  const ly = ([top, bottom], [lo, hi], v) => bottom - Math.max(0, Math.min(1, (v - lo) / (hi - lo))) * (bottom - top);
  const py = (w) => ly(P, [P_SCALE[0] * ftp, P_SCALE[1] * ftp], w);
  const hy = (h) => ly(HRL, [H_SCALE[0] * maxHr, H_SCALE[1] * maxHr], h);
  const now = rows.find((r) => r.state === 'now');
  const live = now?.now ?? {};
  const parts = [
    zoneStripes('power', ftp, [P_SCALE[0] * ftp, P_SCALE[1] * ftp], py, 0, CW, zoneOf('power', live.watts, ftp)?.i ?? -1, CW - 4),
  ];
  if (maxHr) parts.push(zoneStripes('hr', maxHr, [H_SCALE[0] * maxHr, H_SCALE[1] * maxHr], hy, 0, CW, zoneOf('hr', live.hr, maxHr)?.i ?? -1, CW - 4));
  parts.push(`<line class="sl-ftp" x1="0" x2="${CW}" y1="${f(py(ftp))}" y2="${f(py(ftp))}"/>`);
  const segs = (key, y, lane) => rows.filter((r) => r[key]).map((r) => ({
    x0: x(r.t0), x1: x(r.t0 + r.ms), top: y(r[key][1]), bottom: Math.max(y(r[key][1]) + 2, y(r[key][0])), // a rest shows its own band too, so the shape flows
  }));
  parts.push(`<path class="sl-box" data-m="power" d="${corridorPath(segs('band', py, P), 4)}"/>`);
  if (maxHr) parts.push(`<path class="sl-box" data-m="hr" d="${corridorPath(segs('hrBand', hy, HRL), 4)}"/>`);
  const line = (k, y, m) => {
    const pts = rows.flatMap((r) => r.pts.filter((p) => p[k] !== null).map((p) => `${f(x(r.t0 + p[0]))},${f(y(p[k]))}`));
    return pts.length > 1 ? `<polyline class="sl-line" data-m="${m}" points="${pts.join(' ')}"/>` : '';
  };
  parts.push(line(1, py, 'power'));
  if (maxHr) parts.push(line(2, hy, 'hr'));
  // each interval's number over its stretch, with its verdict once it's done
  for (const r of rows.filter((q) => q.kind === 'work')) {
    const mark = r.state === 'done' && MARK[r.verdict] ? ` ${MARK[r.verdict]}` : '';
    parts.push(`<text class="sl-rep" data-v="${r.state === 'done' ? r.verdict : ''}" x="${f(x(r.t0 + r.ms / 2))}" y="${P[0] + 11}" text-anchor="middle">${r.name.replace(/Interval (\d+) of \d+/, '$1')}${mark}</text>`);
  }
  if (now) parts.push(`<line class="sl-now" x1="${f(x(now.t0 + now.ms - now.left))}" x2="${f(x(now.t0 + now.ms - now.left))}" y1="${P[0]}" y2="${HRL[1]}"/>`);
  parts.push(`<text class="sl-lname" data-m="power" x="3" y="${P[1] - 4}">POWER</text>`);
  if (maxHr) parts.push(`<text class="sl-lname" data-m="hr" x="3" y="${HRL[1] - 4}">HEART RATE</text>`);
  return `<svg class="sy-ride" viewBox="0 0 ${CW} ${HRL[1]}" preserveAspectRatio="none" aria-hidden="true">${parts.join('')}</svg>`;
}

/**
 * The card's markup: the ride chart, then one compact row per step.
 * @param {ReturnType<typeof storyRows>} rows
 * @param {number} ftp
 * @param {number} [maxHr]
 * @param {'hr'|'power'} [lead] the number the ride is coached by: on a free ride its reading is first in a row (a step's target is in watts, so there power is)
 * @param {boolean} [held] paused: the step under way gets no word on how it is going
 */
export function storyHtml(rows, ftp, maxHr = 0, lead = 'hr', held = false) {
  const zchip = (m, v, anchor) => {
    const z = zoneOf(m, v, anchor);
    return z ? `<span class="sy-z" data-m="${m}" data-z="${z.i + 1}">${z.key}</span>` : '';
  };
  const freeRow = (r) => {
    const w = r.state === 'now' && r.now?.watts != null ? r.now.watts : r.watts;
    const h = r.state === 'now' && r.now?.hr != null ? r.now.hr : r.hr;
    const when = r.state === 'now' ? `now \u00b7 ${gone(r.ms - r.left)} into it` : '';
    const inOrder = (hr, power, by) => (lead === 'power' ? [power, hr] : [hr, power]).join(by);
    const sub = r.state === 'now' ? `avg so far ${inOrder(`${round(r.hr)} bpm`, `${round(r.watts)} W`, ', ')}` : 'average';
    return `<li class="sy-row" data-state="${r.state}" data-kind="free"><span class="sy-name">${r.name}</span><span class="sy-when">${when}</span>`
      + `<span class="sy-nums">${inOrder(`<span class="sy-n" data-m="hr"><b>${round(h)}</b> bpm ${zchip('hr', h, maxHr)}</span>`, `<span class="sy-n" data-m="power"><b>${round(w)}</b> W ${zchip('power', w, ftp)}</span>`, '')}<small class="sy-sub">${sub}</small></span>`
      + `<span class="sy-target">${engineLine(r.pts.map((p) => p[2]), maxHr)}</span></li>`;
  };
  const row = (r) => {
    if (r.kind === 'free') return freeRow(r);
    const moved = r.kind === 'work' && Math.round((r.lift - 1) * 100);
    const by = moved ? ` \u00b7 coach ${moved > 0 ? 'raised' : 'eased'} ${Math.abs(moved)}%` : '';
    // a step's target, named by its zone first
    const tz = zoneOf('power', r.kind === 'rest' ? r.band[1] * 0.9 : (r.band[0] + r.band[1]) / 2, ftp);
    const zword = tz ? `${tz.key} ${tz.name}` : '';
    const target = r.kind === 'rest' ? `${zword}, under ${r.band[1]} W` : `${zword}, ${r.band[0]}\u2013${r.band[1]} W${by}`;
    const guide = r.hrBand ? (r.kind === 'rest' ? `guide under ${r.hrBand[1]}` : `guide ${r.hrBand[0]}\u2013${r.hrBand[1]}`) : '';
    const when = r.state === 'now' ? `now \u00b7 ${left(r.left)} left` : gone(r.ms);
    const words = r.state === 'now' ? SO_FAR : VERDICT;
    const chip = r.verdict && !(held && r.state === 'now') ? `<span class="sy-chip pt-state pt-chip" data-v="${r.verdict}" data-state="${CHIP_STATE[r.verdict] ?? 'none'}"${r.verdict === 'ok' ? ' data-weight="quiet"' : ''} data-final="${r.state === 'done'}">${words[r.verdict]}</span>` : ''; // the parts chip (parts.css)
    if (r.state === 'next') {
      return `<li class="sy-row" data-state="next" data-kind="${r.kind}"><span class="sy-name">${r.name}</span><span class="sy-when">${when}</span>`
        + `<span class="sy-target">target ${target}</span></li>`;
    }
    const w = r.state === 'now' && r.now?.watts != null ? r.now.watts : r.watts;
    const h = r.state === 'now' && r.now?.hr != null ? r.now.hr : r.hr;
    const inZ = tz ? shareIn(r.pts.map((p) => p[1]), 'power', ftp, tz.i) : null;
    const sub = r.state === 'now' ? `avg so far ${round(r.watts)} W, ${round(r.hr)} bpm` : 'average';
    const inWords = inZ === null || r.kind === 'rest' ? '' : ` \u00b7 power in ${tz.key} for ${Math.round(inZ * 100)}% of it`;
    return `<li class="sy-row" data-state="${r.state}" data-kind="${r.kind}"><span class="sy-name">${r.name}</span><span class="sy-when">${when}</span>${chip}`
      + `<span class="sy-nums"><span class="sy-n" data-m="power"><b>${round(w)}</b> W ${zchip('power', w, ftp)}</span>`
      + `<span class="sy-n" data-m="hr" data-v="${r.hrVerdict ?? ''}"><b>${round(h)}</b> bpm ${zchip('hr', h, maxHr)}</span><small class="sy-sub">${sub}${inWords}</small></span>`
      + `<span class="sy-target">target ${target} \u00b7 ${guide}</span>`
      + (r.state === 'done' && stepDetail(r) ? `<span class="sy-detail">${stepDetail(r)}</span>` : '') + missRow(r) + '</li>';
  };
  // F-27, F-42: an interval under its band says whether it still counts (missed.js); in the rest right after it, what to do next
  const missRow = (r) => {
    const m = r.kind === 'work' && r.state === 'done' && (r.verdict === 'low' || r.verdict === 'under') ? missJudge(r.watts, r.band, ftp) : null;
    if (!m) return '';
    const i = rows.indexOf(r);
    const after = rows[i + 1];
    const nextRep = Number(rows.slice(i + 1).find((x) => x.kind === 'work')?.name.match(/^Interval (\d+)/)?.[1]) || null;
    const next = after?.state === 'now' && after.kind === 'rest' ? ` \u00b7 now ${missNext({ restHi: after.band[1], nextRep })}` : '';
    return `<span class="sy-detail sy-miss">${m.words}${next}</span>`;
  };
  const free = rows[0]?.kind === 'free';
  return `<header class="sy-head"><span class="sy-title">${free ? 'Your ride, ten minutes at a time' : 'Interval by interval'}</span><span class="sy-sum">${storyHead(rows)}</span></header>`
    + rideSvg(rows, ftp, maxHr)
    + `<p class="sy-key">${free ? '' : '<span><i class="sy-box-k"></i>target</span>'}<span><i class="sy-line-k"></i>you</span><span><i class="sy-zone-k"></i>zones (the one you're in is lit)</span><span><i class="sy-ftp-k"></i>FTP ${ftp} W</span>${chartMarks(rows) ? `<span>${chartMarks(rows)}</span>` : ''}</p>`
    + `<ol class="sy-list">${feed(rows).map((r) => (r === DIVIDER ? '<li class="sy-div">Still to come</li>' : row(r))).join('')}</ol>`;
}

const DIVIDER = Symbol('still to come');

/**
 * More about a finished step, from its own samples (Eric, Dec 19: "if it
 * provided enhanced detail of the training"): for an interval, its best
 * 5-second power (the usual peak measure, which damps a one-second spike) and heart rate from start to
 * end; for a rest, how far heart rate came down. Facts only.
 * @param {{kind: string, pts: [number, number|null, number|null][]}} r
 */
export function stepDetail(r) {
  const hr = r.pts.map((p) => p[2]).filter(Number.isFinite);
  const ends = hr.length >= 10 ? [avg(hr.slice(0, 5)), avg(hr.slice(-5))].map(Math.round) : null;
  if (r.kind === 'rest') {
    if (!ends) return '';
    const fell = ends[0] - ends[1];
    return fell > 0 ? `heart rate fell ${fell} bpm, ${ends[0]} to ${ends[1]}` : `heart rate ${ends[0]} to ${ends[1]}, still climbing`;
  }
  const w = r.pts.map((p) => p[1]);
  let peak = null;
  for (let i = 4; i < w.length; i++) {
    const a = w.slice(i - 4, i + 1);
    if (a.every(Number.isFinite)) peak = Math.max(peak ?? 0, avg(a));
  }
  return [peak !== null ? `best 5 s ${Math.round(peak)} W` : '', ends ? `heart rate ${ends[0]} to ${ends[1]}` : ''].filter(Boolean).join(' \u00b7 ');
}

const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;

/**
 * The order the rows read in: like a feed, newest on top (Eric, Dec 19:
 * "most recent intervals are at the top of the stack"). The one under way,
 * then the finished ones newest first, then what's still to come, in order.
 * @param {object[]} rows in ride order
 */
export function feed(rows) {
  const now = rows.filter((r) => r.state === 'now');
  const done = rows.filter((r) => r.state === 'done').reverse();
  const next = rows.filter((r) => r.state === 'next');
  return [...now, ...done, ...(next.length ? [DIVIDER, ...next] : [])];
}
