/**
 * Readiness, drawn with gauges: the wellness days of readiness.js in, HTML
 * out. Pure.
 *
 *   recoveryData  HRV 7-day average and range, resting heart rate, last
 *                 night's sleep, the day's verdict from the HRV-guided rule
 *   mountReady    the start screen's readiness panel: three gauges and the why
 */
import { hrvState, readinessView, dayCall, sleepLastNight, within } from './readiness.js';
import { draw } from './parts.js';
import { HRV, RESTING_HR, SLEEP } from './part-gauges.js';

const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

/**
 * recovery.* from readiness.js parseWellness days.
 * @param {{day: string, hrv: number|null, rhr: number|null, sleepSecs: number|null}[]} days
 * @param {number} now ms
 */
export function recoveryData(days, now) {
  const h = hrvState(days, now);
  const week = within(days, 'rhr', 7, now);
  const slept = sleepLastNight(days, now);
  const c = dayCall(days, now); // HRV and last night's sleep (readiness.js, P-115)
  const verdict = c ? { state: c.state, words: c.words } : null;
  const rhr = mean(week.map((d) => d.rhr));
  const base = within(days, 'rhr', 60, now);
  const usual = base.length >= 14 ? Math.round(mean(base.map((d) => d.rhr))) : null; // readiness.js's 60-day mean and 14-reading floor
  return {
    recovery: {
      hrv: h.week,
      hrvNormal: h.low != null ? [h.low, h.high] : null,
      restingHr: rhr == null ? null : Math.round(rhr),
      restingUsual: usual,
      sleep: slept ? slept.secs / 3600 : null, // unrounded: the gauge shows h:mm, and must match the summary's "7 h 25 min"
      sleepNeed: [7, 9],
      verdict,
    },
  };
}

/**
 * The start screen's readiness panel, opened: HRV (wide), resting heart rate
 * and sleep as gauges, then the one sentence on why, in place of the three
 * text lines. Blind round 3 (Dec 19, 4 riders): all 4 preferred it, ease 5.7
 * vs 4.5, and only the gauges let riders judge sleep against an aim. With no
 * verdict yet (too few HRV readings) it draws nothing and the lines stay.
 * @param {{innerHTML: string}} box mount point @param {{hidden: boolean}} lines the text list it replaces
 * @param {Parameters<typeof recoveryData>[0]} days @param {number} now @param {object} [picks]
 */
export function mountReady(box, lines, days, now, picks = {}) {
  const d = recoveryData(days, now);
  const g = d.recovery.verdict ? readinessView(days, now)?.glance : null;
  if (!g) {
    box.innerHTML = '';
    lines.hidden = false;
    return;
  }
  const first = g.lines[0] ?? '';
  const why = first.includes('In an HRV') ? first.slice(first.indexOf('In an HRV')) : '';
  const small = { picks, opts: { size: 'small' } };
  box.innerHTML = `<div class="pt-grid pt-ready">${draw(HRV, d, { picks })}${draw(RESTING_HR, d, small)}${draw(SLEEP, d, small)}</div>${why ? `<p class="pt-why">Why: ${why.replace(/[<>&]/g, '')}</p>` : ''}`;
  lines.hidden = true;
}
