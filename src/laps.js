/**
 * Laps: the rider taps Lap to close one and start the next, as every bike
 * computer does (a must-have from the research backlog, T1). Eric's free
 * rides are free-form efforts; laps let him mark each one, hear how it went
 * and find it again after the ride (and later in a FIT file for Garmin).
 * Only moving seconds count, so a stop at the light doesn't drag a lap down.
 *
 * Eric, Dec 21: a tap that laps at once with no way back "feels wrong", and
 * laps feel like a setting, "the distance per lap (default is 5 miles on
 * Garmin)". So a tapped lap can be undone (unmark) for a few seconds, and
 * laps close by themselves every autoMi miles (5 by default; 0 turns it off),
 * as Garmin's Auto Lap does. The tap still laps at once: nothing is delayed.
 */
import { clock } from './zones.js';

const blank = () => ({ ms: 0, w: 0, wn: 0, h: 0, hn: 0, maxW: 0, mi: 0 });

/** Garmin's Auto Lap default distance, in miles. */
export const AUTO_LAP_MI = 5;
/** Seconds a tapped lap can be undone. */
export const UNDO_SEC = 8;

export class Laps {
  /** @param {{autoMi?: number}} [o] autoMi: close a lap every this many miles (0 = off) */
  constructor({ autoMi = AUTO_LAP_MI } = {}) {
    this.done = [];
    this.cur = blank();
    this.autoMi = autoMi;
    this.raw = []; // each closed lap's sums, so an undo can join it back
  }

  /**
   * One moving second (or dt ms) of riding; returns the lap it closed by distance, if any.
   * @param {{watts?: number|null, hr?: number|null, mph?: number|null}} live @param {number} [dt]
   * @returns {ReturnType<typeof summarize>|null}
   */
  add(live, dt = 1000) {
    const c = this.cur;
    c.ms += dt;
    if (Number.isFinite(live.mph) && live.mph > 0 && live.mph < 80) c.mi += (live.mph * dt) / 3600000;
    if (Number.isFinite(live.watts) && live.watts >= 0 && live.watts < 2500) {
      c.w += live.watts;
      c.wn += 1;
      c.maxW = Math.max(c.maxW, live.watts);
    }
    if (Number.isFinite(live.hr) && live.hr > 0) {
      c.h += live.hr;
      c.hn += 1;
    }
    if (this.autoMi > 0 && c.mi >= this.autoMi) return this.mark(true);
    return null;
  }

  /** The lap being ridden, so far. */
  current() {
    return summarize(this.cur, this.done.length + 1);
  }

  /** Close the lap being ridden; returns it, or null when nothing was ridden yet. @param {boolean} [auto] closed by distance */
  mark(auto = false) {
    if (this.cur.ms < 1000) return null;
    const lap = summarize(this.cur, this.done.length + 1);
    if (auto) lap.auto = true; // closed by distance (absent on a tapped lap)
    this.done.push(lap);
    this.raw.push(this.cur);
    this.cur = blank();
    return lap;
  }

  /**
   * Take back the last lap closed: it and the lap begun since become one again,
   * as if never split. Returns the lap now being ridden, or null with nothing to undo.
   */
  unmark() {
    if (!this.done.length) return null;
    this.done.pop();
    const a = this.raw.pop();
    const b = this.cur;
    this.cur = { ms: a.ms + b.ms, w: a.w + b.w, wn: a.wn + b.wn, h: a.h + b.h, hn: a.hn + b.hn, maxW: Math.max(a.maxW, b.maxW), mi: a.mi + b.mi };
    return this.current();
  }

  /** Every lap: the closed ones, and the last one ridden if any (the ride's end closes it). */
  all() {
    return this.cur.ms >= 1000 ? [...this.done, this.current()] : [...this.done];
  }
}

function summarize(c, n) {
  return {
    n,
    ms: c.ms,
    watts: c.wn ? Math.round(c.w / c.wn) : null,
    hr: c.hn ? Math.round(c.h / c.hn) : null,
    maxW: c.wn ? Math.round(c.maxW) : null,
    ...(c.mi ? { miles: Math.round(c.mi * 100) / 100 } : {}), // only when a speed was read
  };
}

/** What the coach says when a lap closes: "Lap 2: 4:12 at 182 watts, heart rate 168." */
export function lapLine(lap) {
  const w = lap.watts === null ? '' : ` at ${lap.watts} watts`;
  const h = lap.hr === null ? '' : `, heart rate ${lap.hr}`;
  return `Lap ${lap.n}: ${clock(lap.ms)}${w}${h}.`;
}

/** The after-ride lap table, only when the rider marked a lap. @param {ReturnType<Laps['all']>} laps */
export function lapsHtml(laps) {
  if (laps.length < 2) return '';
  const best = Math.max(...laps.map((l) => l.watts ?? 0));
  const rows = laps
    .map((l) => `<tr${l.watts === best && best > 0 ? ' data-best="true"' : ''}><td>${l.n}</td><td>${clock(l.ms)}</td><td>${l.watts ?? '--'} W</td><td>${l.hr ?? '--'} bpm</td><td>${l.maxW ?? '--'} W</td></tr>`)
    .join('');
  return `<div class="sm-laps"><span class="sm-k">Laps · highest average lit</span><table><thead><tr><th>Lap</th><th>Time</th><th>Avg</th><th>Heart</th><th>Max</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
