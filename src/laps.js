/**
 * Laps: the rider taps Lap to close one and start the next, as every bike
 * computer does (a must-have from the research backlog, T1). Eric's free
 * rides are free-form efforts; laps let him mark each one, hear how it went
 * and find it again after the ride (and later in a FIT file for Garmin).
 * Only moving seconds count, so a stop at the light doesn't drag a lap down.
 */
import { clock } from './zones.js';

const blank = () => ({ ms: 0, w: 0, wn: 0, h: 0, hn: 0, maxW: 0 });

export class Laps {
  constructor() {
    this.done = [];
    this.cur = blank();
  }

  /** One moving second (or dt ms) of riding. @param {{watts?: number|null, hr?: number|null}} live @param {number} [dt] */
  add(live, dt = 1000) {
    const c = this.cur;
    c.ms += dt;
    if (Number.isFinite(live.watts) && live.watts >= 0 && live.watts < 2500) {
      c.w += live.watts;
      c.wn += 1;
      c.maxW = Math.max(c.maxW, live.watts);
    }
    if (Number.isFinite(live.hr) && live.hr > 0) {
      c.h += live.hr;
      c.hn += 1;
    }
  }

  /** The lap being ridden, so far. */
  current() {
    return summarize(this.cur, this.done.length + 1);
  }

  /** Close the lap being ridden; returns it, or null when nothing was ridden yet. */
  mark() {
    if (this.cur.ms < 1000) return null;
    const lap = summarize(this.cur, this.done.length + 1);
    this.done.push(lap);
    this.cur = blank();
    return lap;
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
