/**
 * Laps: a ride in pieces, each heard as it closes and listed after the ride
 * (and in the FIT file for Garmin), as every bike computer does (a must-have
 * from the research backlog, T1). The rider can also mark one by hand.
 * Only moving seconds count, so a stop at the light doesn't drag a lap down.
 *
 * Eric, Dec 21: a tap that laps at once with no way back "feels wrong", and
 * laps feel like a setting, "the distance per lap (default is 5 miles on
 * Garmin)". So a lap marked by hand can be undone (unmark), and laps close by
 * themselves every so many miles or minutes (lap-rule.ts; 5 miles by default),
 * as Garmin's Auto Lap does. A mark still laps at once: nothing is delayed.
 */
import { gone } from './kit/time/clock.ts';
import { NONE } from './kit/read/reading.ts';
import { DEFAULT_RULE } from './lap-rule.ts';

const blank = () => ({ ms: 0, w: 0, wn: 0, h: 0, hn: 0, maxW: 0, mi: 0 });

/** Seconds a lap marked by hand shows its Undo. */
export const UNDO_SEC = 8;

export class Laps {
  declare done: any[]; declare cur: any; declare raw: any[]; declare rule: any; declare from: number;
  /** @param rule when a lap closes by itself (lap-rule.ts) */
  constructor(rule: {every?: number, unit?: string} = DEFAULT_RULE) {
    this.done = [];
    this.cur = blank();
    this.raw = []; // each closed lap's sums, so an undo can join it back
    this.follow(rule);
  }

  /**
   * Close laps by this rule from here on. A lap already longer than that isn't cut short on the spot: it
   * ends one full length from now, so asking for ten minutes at minute twelve is never answered with a lap at once.
   * */
  follow(rule: {every?: number, unit?: string}) {
    this.rule = rule;
    this.from = this.size() >= rule.every ? this.size() : 0;
  }

  /** What a page coming back needs to go on with the same laps (ride-log.ts keeps it as JSON). */
  keep() {
    return { done: this.done, raw: this.raw, cur: this.cur, from: this.from };
  }

  /** @param was kept by keep(), maybe by another version of this app: one that doesn't fit is left */
  back(was?: {done?: unknown[], raw?: unknown[], cur?: {ms: number}, from?: number}|null) {
    if (![was?.done, was?.raw].every(Array.isArray) || was.done.length !== was.raw.length || !Number.isFinite(was.cur?.ms)) return;
    Object.assign(this, { done: was.done, raw: was.raw, cur: { ...blank(), ...was.cur }, from: was.from || 0 });
  }

  /** How much of the lap being ridden counts, in the rule's own unit: moving minutes, or miles. */
  size() {
    return this.rule.unit === 'min' ? this.cur.ms / 60000 : this.cur.mi;
  }

  /**
   * One moving second (or dt ms) of riding; returns the lap it closed by itself, if any.
   * */
  add(live: {watts?: number|null, hr?: number|null, mph?: number|null}, dt: number = 1000): ReturnType<typeof summarize>|null {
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
    if (this.rule.every > 0 && this.size() - this.from >= this.rule.every - 1e-9) return this.mark(true);
    return null;
  }

  /** The lap being ridden, so far. */
  current() {
    return summarize(this.cur, this.done.length + 1);
  }

  /** Close the lap being ridden; returns it, or null when nothing was ridden yet. @param auto closed by the rule */
  mark(auto: boolean = false) {
    if (this.cur.ms < 1000) return null;
    const lap: ReturnType<typeof summarize> & {auto?: string} = summarize(this.cur, this.done.length + 1);
    if (auto) lap.auto = this.rule.unit; // closed by itself, by minutes or miles (absent on one marked by hand)
    this.done.push(lap);
    this.raw.push(this.cur);
    this.cur = blank();
    this.from = 0;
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
    this.follow(this.rule);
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
  return `Lap ${lap.n}: ${gone(lap.ms)}${w}${h}.`;
}

/** The after-ride lap table, only when the rider marked a lap. */
export function lapsHtml(laps: ReturnType<Laps['all']>) {
  if (laps.length < 2) return '';
  const best = Math.max(...laps.map((l) => l.watts ?? 0));
  const rows = laps
    .map((l) => `<tr${l.watts === best && best > 0 ? ' data-best="true"' : ''}><td>${l.n}</td><td>${gone(l.ms)}</td><td>${l.watts ?? NONE} W</td><td>${l.hr ?? NONE} bpm</td><td>${l.maxW ?? NONE} W</td></tr>`)
    .join('');
  return `<div class="sm-laps"><span class="sm-k">Laps · highest average lit</span><table><thead><tr><th>Lap</th><th>Time</th><th>Avg</th><th>Heart</th><th>Max</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
