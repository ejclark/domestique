/**
 * Trace and plan: the main panel of the Focus and All views (Eric's pick, Dec 18).
 *
 * Top row: now's numbers, each in its line's colour and named, standing
 * apart from any trend or average. On the coached metric an arrow says
 * which way to go (amber) or a check says you're in it (lime). Heart rate
 * lags power, so an interval's heart rate band shows as a guide with no
 * arrow when power is coached.
 *
 * Below: one lane per metric on a shared clock. Left of the dashed "now"
 * line is your last 90 s, as on Trends; right of it the workout's targets
 * come in for the next 60 s. Each lane carries its name, its own scale on
 * the right, and its target band in its own colour, labelled at "now".
 * Lanes, not one shared plot, so a low line never means "other scale".
 *
 * Pure: traceModel works out what to draw, traceSvg draws it to a string
 * (and a geometry spec that layouts.ts mappingChecks can read). TraceView
 * keeps the 90 s of history and puts the SVG on the page.
 */

import { bandOf, hrGuided, easierOk } from './plan.ts';
import { redraw } from './kit/open/open.ts';
import { textBox } from './layouts.ts';
import { corridorPath } from './corridor.ts';
import { zoneOf, zoneStripes, meaningOf } from './zone-style.ts';
import { zoneBarsSvg, heading } from './zone-bars.ts';
import { pillWords, REBUILD } from './state-words.ts';
import { NONE, sits, whole } from './kit/read/reading.ts';
import { ran } from './kit/time/clock.ts';
import type { Live } from './kit/read/reading.ts';

export const W = 400;
export const H = 376;
export const PAST_S = 90;
export const AHEAD_S = 60;
// Each metric names its theme.css token (sand power, orchid heart rate, grey cadence),
// so day mode darkens it and no metric borrows a status or zone hue (H1). trace.css
// paints the same tokens by class, in case a browser ignores var() in an attribute.
export const COLOR = { power: 'var(--power)', hr: 'var(--hr)', rpm: 'var(--cadence)' };
const NAME = { power: 'POWER', hr: 'HEART RATE', rpm: 'CADENCE' };
const UNIT = { power: 'W', hr: 'bpm', rpm: 'rpm' };
const KEY = { power: 'watts', hr: 'hr', rpm: 'rpm' };
const PLOT = { x0: 12, x1: 342, label: 390 };
// The header has rows for name, number, push cue, zone and meaning; lanes start under them.
// Sized by the page audit (tools/audit/page.mts): the push cue and zone read at a glance from 60 cm.
export const LANES = { power: [154, 242], hr: [252, 308], rpm: [318, 348] };

/** x for a time offset in seconds (negative = past). */
export function xAt(s: number) {
  const span = PLOT.x1 - PLOT.x0;
  return PLOT.x0 + ((Math.max(-PAST_S, Math.min(AHEAD_S, s)) + PAST_S) / (PAST_S + AHEAD_S)) * span;
}

/**
 * Each lane's value range: power from 0 to above FTP, its target and what
 * you rode; heart rate from half of max to max; cadence 40 to 120.
 * */
export function laneScales({ ftp, maxHr, history = [], bands = {} }: {ftp: number, maxHr: number, history?: Loose[], bands?: Loose}): Record<'power'|'hr'|'rpm', [number, number]> {
  const seen = Math.max(0, ...history.map((s) => s.watts ?? 0));
  const tops = [ftp * 1.5, seen * 1.1, ...(bands.power ?? []).map((b) => b.hi * 1.15)];
  return {
    power: [0, Math.ceil(Math.max(...tops) / 50) * 50],
    hr: [Math.round(maxHr * 0.5), maxHr],
    rpm: [40, 120],
  };
}

/** y for a value in a lane. */
export function yAt(m, v, scale) {
  const [top, bottom] = LANES[m];
  const [lo, hi] = scale;
  const f = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return bottom - f * (bottom - top);
}

/**
 * The target bands ahead: the current band from the coach (it carries the
 * rider's effort setting), then the plan's steps for the next 60 s. With no
 * plan, the coach's band runs flat, in the coached metric only.
 * */
export function bandsAhead({ plan, coach }: {plan?: Loose|null, coach: Loose}): {power?: {s0: number, s1: number, lo: number, hi: number}[], hr?: Loose[]} {
  const out: Loose = {};
  const anchor = { power: coach.anchors.power, hr: coach.anchors.hr };
  if (!plan || plan.done || !plan.steps?.length) {
    if (coach.low != null && coach.high != null) out[coach.mode] = [{ s0: 0, s1: AHEAD_S, lo: coach.low, hi: coach.high }];
    return out;
  }
  for (const m of ['power', 'hr'] as const) {
    const list = [];
    let s = 0;
    for (let i = plan.idx; i < plan.steps.length && s < AHEAD_S; i++) {
      const step = plan.steps[i];
      const len = (i === plan.idx ? plan.left() : step.ms) / 1000;
      // a step too short for heart rate to settle gets no guide (plan.ts hrGuided): its time passes, unmarked
      if (m === 'hr' && !hrGuided(step, coach.mode)) {
        s += len;
        continue;
      }
      let [lo, hi] = bandOf(step, m, anchor[m]);
      if (i === plan.idx && m === coach.mode && coach.low != null) [lo, hi] = [coach.low, coach.high];
      list.push({ s0: s, s1: Math.min(AHEAD_S, s + len), lo, hi });
      s += len;
    }
    out[m] = list;
  }
  return out;
}

/**
 * Where heart rate is heading, drawn as an arrow on its bar, only when heart
 * rate is what's coached. With power leading, round 11's testers read the
 * unlabelled arrow as "raise your heart rate" (three of four readings), which
 * fights the power target; power riders get the zone and its words instead.
 * */
export function headingShown(mode: 'hr'|'power', history: Parameters<typeof heading>[0]) {
  return mode === 'hr' ? heading(history) : null;
}

/** Seconds before a step change that Focus shows where to be next. */
export const NEXT_LEAD_S = 15;

/** The next step's bands, only in the last NEXT_LEAD_S of a step. */
export function bandsNext(ahead: ReturnType<typeof bandsAhead>): {power?: [number, number], hr?: [number, number]}|null {
  const out: Loose = {};
  for (const [m, list] of Object.entries(ahead)) {
    if (list.length > 1 && list[0].s0 === 0 && list[0].s1 <= NEXT_LEAD_S) out[m] = [list[1].lo, list[1].hi];
  }
  return Object.keys(out).length ? out : null;
}

/** The bands in force right now, for history and arrows. */
export function bandsNow(ahead): {power?: [number, number], hr?: [number, number]} {
  const now: Loose = {};
  for (const m of ['power', 'hr']) if (ahead[m]?.[0] && ahead[m][0].s0 === 0) now[m] = [ahead[m][0].lo, ahead[m][0].hi];
  return now;
}

/** Which way to go: 'up', 'down', 'ok', or null with no target or reading. */
export function direction(v, band) {
  return { under: 'up', over: 'down', on: 'ok' }[sits(v, band).at] ?? null;
}

/** Merge per-second samples into runs of the same band, for the past target blocks. */
export function pastBands(history, m, now) {
  const runs = [];
  for (const s of history) {
    const b = s.band?.[m];
    const at = (s.t - now) / 1000;
    if (at < -PAST_S) continue;
    const last = runs[runs.length - 1];
    if (b && last && last.lo === b[0] && last.hi === b[1] && at - last.s1 <= 2) last.s1 = at;
    else if (b) runs.push({ s0: at, s1: at, lo: b[0], hi: b[1] });
  }
  return runs;
}

const f1 = (n) => n.toFixed(1);

/**
 * Draw the panel.
 * */
export function traceSvg({ live, history, now, ftp, maxHr, ahead, lead = 'power', drift = null, ghost = null, held = false, lost = [], fallback = null, hot = null, capped = false, stepKind = null }: {live: Loose, history: {t: number, watts?: number, hr?: number, rpm?: number, band?: Loose}[],   now: number, ftp: number, maxHr: number, ahead: Loose, lead?: 'power'|'hr'; drift?: any; ghost?: any; held?: boolean; lost?: any; fallback?: any; hot?: any; capped?: boolean; stepKind?: any }): {svg: string, spec: {values: Loose[], labels: Loose[], graphics: Loose[]}} {
  const spec = { values: [], labels: [], graphics: [] };
  const parts = [];
  if (lost.includes('hr') || lost.includes('power')) drift = null; // heart rate against power: stale once either is gone (ho-08)
  const text = (role, m, x, y, size, str, { anchor = 'start', cls = '', color }: { anchor?: string; cls?: string; color?: any } = {}) => {
    const box = textBox(x, y, size, str, anchor);
    (role === 'value' ? spec.values : spec.labels).push({ m, size, text: String(str), color, ...box });
    const fill = color ? ` fill="${color}"` : '';
    parts.push(`<text class="${cls}" data-m="${m}" data-role="${role}" x="${f1(x)}" y="${f1(y)}" font-size="${size}" text-anchor="${anchor}"${fill}>${str}</text>`);
    return box;
  };
  const scales = laneScales({ ftp, maxHr, history, bands: ahead });
  const nowBand = bandsNow(ahead);

  // Now's numbers, apart from the trend.
  const cols = { power: [12, 46], hr: [146, 40], rpm: [282, 36] };
  for (const m of ['power', 'hr', 'rpm'] as const) {
    const [x, size] = cols[m];
    const v = whole(live[KEY[m]]);
    const shown = String(v ?? NONE);
    text('label', m, x, 22, 14.5, NAME[m], { cls: 'tr-name', color: COLOR[m] });
    // The zone you're in, on its own row under the number, in that zone's colour (zones are the shared language)
    const z = m !== 'rpm' && zoneOf(m, v, m === 'power' ? ftp : maxHr);
    if (z) {
      parts.push(`<text class="tr-zone" data-m="${m}" data-z="${z.i + 1}" x="${x}" y="121" font-size="17">${z.key} ${z.name}</text>`);
      // what the zone means: which engine (heart rate), how long it can be held (power)
      const drifting = m === 'hr' && Number.isFinite(drift) && drift >= 5;
      parts.push(`<text class="tr-mean" data-m="${m}"${drifting ? ' data-drift="true"' : ''} x="${x}" y="141" font-size="14.5">${meaningOf(m, z.i, drift)}</text>`);
    }
    const box = text('value', m, x, 72, size, shown, { cls: 'tr-num', color: COLOR[m] });
    const ub = text('label', m, box.x + box.w + 5, 72, 15, UNIT[m], { cls: 'tr-unit' });
    // State under the number (Eric, Dec 19: the shouting PUSH pill worked but felt primitive).
    // Now one calm line that says which way and how far ("▲ 12 W more"), short enough to read
    // at a glance from 60 cm at 17 units (page audit),
    // coloured by state, and an arrow in the lane from your line to the corridor. Voice says the words.
    // stopped: the workout waits; say so where the instruction sits, in the plan's cyan (live-11)
    if (held && m === lead) parts.push(`<text class="tr-next" data-m="${m}" data-hold="true" x="${x}" y="99" font-size="17">On hold</text>`);
    // the coached sensor gone: what to ride by now in the instruction's place, and no row "follows" it
    // (held-out ho-08, ho-09; the watch line gives the whole sentence, zone-bars.ts the Focus rows)
    const leadLost = lost.includes(lead) && live[KEY[lead]] == null;
    if (leadLost && (m === lead || (fallback?.by === m && v != null))) {
      const short = { power: 'power', hr: 'HR', feel: 'feel' }[fallback?.by ?? 'feel'];
      const word = m === lead ? `${lead === 'power' ? 'keep' : 'ride'} by ${short}` : 'use this now';
      parts.push(`<text class="tr-state" data-m="${m}" data-dir="lost" data-coached="${m === lead}" x="${x}" y="99" font-size="17"><title>${m === lead ? `no ${NAME[m].toLowerCase()} signal, ${word}` : word}</title>${word}</text>`);
    }
    const way = held || leadLost ? null : direction(v, nowBand[m]);
    const dir = way === 'up' && m === lead && easierOk(stepKind) ? 'ok' : way; // easier than easy is right, as the other views say (ADR 0148)
    const hotHere = Boolean(hot && v != null && !held && !leadLost && ((m === 'hr' && (hot.kind === 'ease' || m !== lead)) || (m === 'power' && m === lead && hot.kind === 'ease' && dir !== 'down')));
    if ((dir || hotHere) && (m === 'power' || m === 'hr')) {
      const coached = m === lead;
      const b = nowBand[m];
      const gap = sits(v, b).by;
      const u = m === 'power' ? 'W' : 'bpm';
      let word = coached
        ? (dir === 'ok' ? '\u2713 on target' : pillWords(dir, gap, u))
        : { up: 'below guide', down: 'above guide', ok: 'in guide' }[dir];
      let said = coached ? { up: 'go up', down: 'ease off', ok: 'on target' }[dir] : `${NAME[m].toLowerCase()} ${word}`;
      // heart rate came down from near max at this band: the coach asks no push, nor does the pill (P-210)
      const rebuild = coached && dir === 'up' && capped;
      if (rebuild) [word, said] = [REBUILD.short, REBUILD.screen(m === 'hr').toLowerCase()];
      // heart rate near max (heart-guard.ts): ease off on a steady effort, expected in a hard interval (F-21)
      if (hotHere) {
        // near max, the power cue names where to ease to (heart-guard.ts easeTarget, F-35)
        word = m === 'power' ? hot.to?.pill ?? 'ease off' : { ease: 'ease off', spike: 'normal now', easing: 'let it drop' }[hot.kind];
        said = m === 'power' ? 'ease off, heart rate near max' : { ease: 'heart rate near max, ease off', spike: 'heart rate near max, normal in a hard interval', easing: 'heart rate near max, let it come down' }[hot.kind];
      }
      parts.push(`<text class="tr-state" data-m="${m}" data-dir="${rebuild ? 'ok' : dir ?? 'none'}" data-coached="${coached}" x="${x}" y="99" font-size="17"><title>${said}</title>${word}</text>`);
    }
  }

  // Lanes: background, name, scale, target bands, line.
  const xNow = xAt(0);
  for (const m of ['power', 'hr', 'rpm'] as const) {
    const [top, bottom] = LANES[m];
    const sc = scales[m];
    parts.push(`<rect class="tr-lane" x="${PLOT.x0}" y="${top}" width="${PLOT.x1 - PLOT.x0}" height="${bottom - top}" rx="3"/>`);
    // Zone stripes behind the lane, the zone you're in lit
    if (m !== 'rpm') {
      const anchor = m === 'power' ? ftp : maxHr;
      parts.push(zoneStripes(m, anchor, sc, (v) => yAt(m, v, sc), PLOT.x0, PLOT.x1, zoneOf(m, live[KEY[m]], anchor)?.i ?? -1));
    }
    // Targets as flowing corridors: past and ahead, each eased between steps
    const seg = (b, past) => ({ x0: xAt(b.s0), x1: xAt(b.s1 + (past ? 1 : 0)), top: yAt(m, b.hi, sc), bottom: Math.max(yAt(m, b.hi, sc) + 2, yAt(m, b.lo, sc)) });
    const past = pastBands(history, m, now).map((b) => seg(b, true));
    const next = (ahead[m] ?? []).map((b) => seg(b, false));
    if (past.length) parts.push(`<path class="tr-band tr-past" data-m="${m}" d="${corridorPath(past)}" fill="${COLOR[m]}"/>`);
    if (next.length) parts.push(`<path class="tr-band" data-m="${m}" d="${corridorPath(next)}" fill="${COLOR[m]}"/>`);
    // the lane's name is painted after its line (below), so the trace never strikes through it (UI audit Dec 20)
    const nameAt = parts.length;
    text('label', m, PLOT.x0 + 6, top + 13, 11, NAME[m], { cls: 'tr-lname', color: COLOR[m] });
    const laneName = parts.splice(nameAt, 1)[0];
    // Its own scale on the right: top and bottom of the lane, and FTP.
    const ticks = m === 'power' ? [sc[1], ftp, sc[0]] : [sc[1], sc[0]];
    for (const v of ticks) {
      const y = yAt(m, v, sc);
      text('label', m, PLOT.label, Math.min(bottom, Math.max(top + 9, y + 4)), 11, m === 'power' && v === ftp ? `FTP ${v}` : v, { cls: 'tr-scale', anchor: 'end' });
      if (m === 'power' && v === ftp) parts.push(`<line class="tr-ftp" x1="${PLOT.x0}" x2="${PLOT.x1}" y1="${f1(y)}" y2="${f1(y)}"/>`);
    }
    const first = ahead[m]?.[0]?.s0 === 0 ? ahead[m][0] : null;
    // near max, the power label at "now" names the easy number, never the interval's band (F-35)
    const easeTo = hot?.kind === 'ease' && m === 'power' && hot.to?.by === 'power' ? hot.to.watts : null;
    if (first) {
      const ly = Math.max(top + 11, yAt(m, first.hi, sc) - 4);
      text('label', m, xNow + 5, ly, 11, easeTo ? `ease to ${easeTo}` : `${m === lead ? 'target' : 'guide'} ${Math.round(first.lo)}–${Math.round(first.hi)}`, { cls: 'tr-target', color: COLOR[m] });
    }
    // Lab, ghost of your last interval: its power behind yours, aligned to the step's start
    if (m === 'power' && ghost?.pts?.length) {
      const gp = ghost.pts.filter((p) => p[1] != null).map((p) => [xAt((p[0] - ghost.at) / 1000), yAt('power', p[1], sc)]).filter(([gx]) => gx > PLOT.x0 && gx < PLOT.x1);
      if (gp.length > 1) parts.push(`<polyline class="tr-ghost" points="${gp.map(([gx, gy]) => `${f1(gx)},${f1(gy)}`).join(' ')}"/><text class="tr-ghost-k" x="${f1(gp[gp.length - 1][0] + 3)}" y="${f1(Math.max(top + 10, gp[gp.length - 1][1] - 3))}" font-size="10">last interval</text>`);
    }
    const pts = history
      .filter((s) => s[KEY[m]] != null && (s.t - now) / 1000 >= -PAST_S)
      .map((s) => [xAt((s.t - now) / 1000), yAt(m, s[KEY[m]], sc)]);
    if (pts.length) {
      spec.graphics.push({ m, kind: 'line', pts, color: COLOR[m] });
      parts.push(`<polyline class="tr-line" data-m="${m}" data-role="graphic" points="${pts.map(([x, y]) => `${f1(x)},${f1(y)}`).join(' ')}" stroke="${COLOR[m]}"/>`);
      const [lx, ly] = pts[pts.length - 1];
      parts.push(`<circle class="tr-tip" data-m="${m}" cx="${f1(lx)}" cy="${f1(ly)}" r="3.5" fill="${COLOR[m]}"/>`);
      const band = nowBand[m];
      const v = live[KEY[m]];
      const d = m === lead && !held ? direction(v, band) : null;
      if (d === 'up' || d === 'down') {
        // the way to go, drawn where the eye already is: from you toward the corridor's near edge
        const ey = yAt(m, d === 'up' ? band[0] : band[1], sc);
        if (Math.abs(ey - ly) > 6) {
          const tip = d === 'up' ? ey + 2 : ey - 2;
          const s1 = d === 'up' ? 1 : -1;
          parts.push(`<g class="tr-nudge" data-dir="${d}"><line x1="${f1(lx + 9)}" x2="${f1(lx + 9)}" y1="${f1(ly)}" y2="${f1(tip + s1 * 4)}"/><path d="M${f1(lx + 5)},${f1(tip + s1 * 6)} L${f1(lx + 9)},${f1(tip)} L${f1(lx + 13)},${f1(tip + s1 * 6)}"/></g>`);
        }
      }
    }
    parts.push(laneName);
  }

  parts.push(`<line class="tr-now" x1="${f1(xNow)}" x2="${f1(xNow)}" y1="${LANES.power[0] - 6}" y2="${LANES.rpm[1] + 4}"/>`);
  parts.push(`<text class="tr-time" x="${PLOT.x0}" y="368" font-size="14.5">90 s ago</text>`);
  parts.push(`<text class="tr-time" x="${f1(xNow)}" y="368" font-size="14.5" text-anchor="middle">now</text>`);
  parts.push(`<text class="tr-time" x="${PLOT.x1}" y="368" font-size="14.5" text-anchor="end">next 60 s</text>`);

  const said = ['power', 'hr', 'rpm'].map((m) => `${NAME[m].toLowerCase()} ${whole(live[KEY[m]]) ?? 'no reading'} ${UNIT[m]}`).join(', ');
  const svg = `<svg class="trace-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${said}" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`;
  return { svg, spec };
}

/** Keeps 90 s of history and draws the panel once a second. */
export class TraceView {
  declare el: any; declare history: any[]; declare zoneMs: any; declare whyWired: boolean; declare whyOpen: any;
  declare why: any; declare lastT: number;
  constructor(el: HTMLElement|null) {
    this.el = el;
    this.history = [];
    this.zoneMs = { power: new Array(7).fill(0), hr: new Array(5).fill(0) };
  }

  /**
   * A tap on the drift line opens its "Why drink?" too. Listens once, on the panel itself: Focus redraws once a second.
   */
  watchWhy() {
    if (this.whyWired || !this.el?.addEventListener) return;
    this.whyWired = true;
    this.el.addEventListener('click', (e) => {
      if (!e.target?.closest?.('[data-drift], .zb-drift-box')) return;
      const d = this.el.querySelector('.zb-why');
      if (d) d.open = !d.open;
    });
  }

  /** The fold under the drawing is left alone while it says the same: what is open, where the place is and what a screen reader reads aloud all last longer than a second. */
  put({ svg, html }) {
    const why = html.slice(svg.length), fold = this.el.querySelector?.('.zb-why');
    if (fold) this.whyOpen = fold.open; // remembered, for when the line comes and goes
    if (fold && why === this.why) return void (this.el.querySelector('svg').outerHTML = svg);
    redraw(this.el, html);
    const now = (this.why = why) && this.el.querySelector?.('.zb-why');
    if (now) now.open = Boolean(this.whyOpen);
  }

  clear() {
    this.history = [];
    this.zoneMs = { power: new Array(7).fill(0), hr: new Array(5).fill(0) };
    if (this.el) this.el.innerHTML = '';
  }

  /** The seconds ridden before this page opened, for a ride that goes on. @param samples one a second */
  catchUp(samples: Loose[], anchors) {
    for (const s of samples.filter((x) => !x.held)) {
      for (const [m, v] of [['power', s.watts], ['hr', s.hr]]) {
        const z = zoneOf(m, v, anchors[m]);
        if (z) this.zoneMs[m][z.i] += 1000;
      }
    }
  }

  update({ live, coach, plan, now = Date.now(), drift = null, ghost = null, bars = false, lost = [], fallback = null }: {live: Live, coach: Loose, plan?: Loose|null, now?: number; drift?: any; ghost?: any; bars?: boolean; lost?: any; fallback?: any }) {
    const ahead = bandsAhead({ plan, coach });
    // a redraw for the same second (switching views) adds no history
    if (this.history[this.history.length - 1]?.t !== now) this.history.push({ t: now, watts: live.watts, hr: live.hr, rpm: live.rpm, band: bandsNow(ahead) });
    while (this.history.length && now - this.history[0].t > (PAST_S + 2) * 1000) this.history.shift();
    const dt = ran(now, this.lastT);
    this.lastT = now;
    for (const [m, v, anchor] of [['power', live.watts, coach.anchors.power], ['hr', live.hr, coach.anchors.hr]]) {
      const z = zoneOf(m, v, anchor);
      if (z && dt) this.zoneMs[m][z.i] += dt;
    }
    if (!this.el) return;
    // the coach's stop (a light, or Pause) holds the workout; the screen says so instead of an arrow
    const held = coach.phase === 'stopped';
    const stepKind = plan && !plan.done ? (plan.current?.() ?? plan.steps?.[plan.idx])?.kind ?? null : null;
    // Lab: zones in one dimension in place of the time lanes (zone-bars.ts), to test against this view
    if (bars) {
      this.watchWhy();
      this.put(zoneBarsSvg({ live, ftp: coach.anchors.power, maxHr: coach.anchors.hr, band: bandsNow(ahead), lead: coach.mode, hrHeading: headingShown(coach.mode, this.history), zoneMs: this.zoneMs, drift, next: bandsNext(ahead), nextIn: ahead[coach.mode]?.[0]?.s1 ?? null, held, leftMs: plan && !plan.done && plan.current?.() ? plan.left() : null, lost, fallback, hot: coach.hot ?? null, capped: Boolean(coach.pushHeld), inBandMs: coach.totals?.inBandMs ?? null, nextKind: plan && !plan.done ? (plan.next?.() ?? plan.steps?.[plan.idx + 1])?.kind ?? null : null, stepKind }));
      return;
    }
    const { svg } = traceSvg({ live, history: this.history, now, ftp: coach.anchors.power, maxHr: coach.anchors.hr, ahead, lead: coach.mode, drift, ghost, held, lost, fallback, hot: coach.hot ?? null, capped: Boolean(coach.pushHeld), stepKind });
    this.el.innerHTML = svg;
  }
}
