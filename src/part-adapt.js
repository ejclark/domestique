/**
 * Adapters: real app data in, parts data out (src/parts.js DATA), so a
 * screen can draw a part from what it already has. Pure; each is tested
 * against the shapes its source module documents.
 *
 *   recoveryData  readiness.js wellness days -> recovery.* (HRV 7-day
 *                 average and range, resting heart rate, last night's sleep,
 *                 the day's verdict from the HRV-guided rule)
 *   strengthData  a strength session view (session.js view()) -> strength.*
 *   setCheckHtml  the rest screen's "how did that set land" gauge, or ''
 *   mountReady    the start screen's readiness panel: three gauges and the why
 */
import { hrvState, readinessView } from './readiness.js';
import { draw, CATALOG } from './part-catalog.js';
import { load as loadPicks } from './part-picks.js';

const DAY = 86400000;
const at = (day) => Date.parse(`${day}T00:00:00Z`);
const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

/**
 * recovery.* from readiness.js parseWellness days.
 * @param {{day: string, hrv: number|null, rhr: number|null, sleepSecs: number|null}[]} days
 * @param {number} now ms
 */
export function recoveryData(days, now) {
  const h = hrvState(days, now);
  const today = new Date(now).toISOString().slice(0, 10);
  const week = days.filter((d) => now - at(d.day) <= 7 * DAY && Number.isFinite(d.rhr));
  const slept = days.find((d) => d.day === today && Number.isFinite(d.sleepSecs));
  const verdict = h.state === 'thin' ? null : h.state === 'below' ? { state: 'under', words: 'Easy ride or rest' } : { state: 'on', words: 'Hard session is fine' };
  const rhr = mean(week.map((d) => d.rhr));
  const base = days.filter((d) => now - at(d.day) <= 60 * DAY && Number.isFinite(d.rhr));
  const usual = base.length >= 14 ? Math.round(mean(base.map((d) => d.rhr))) : null; // readiness.js's 60-day mean and 14-reading floor
  return {
    recovery: {
      hrv: h.week,
      hrvNormal: h.low != null ? [h.low, h.high] : null,
      restingHr: rhr == null ? null : Math.round(rhr),
      restingNormal: null, // readiness.js keeps a mean, not a band (docs/parts-inventory.md)
      restingUsual: usual,
      sleep: slept ? slept.sleepSecs / 3600 : null, // unrounded: the gauge shows h:mm, and must match the summary's "7 h 25 min"
      sleepNeed: [7, 9],
      source: days.length ? 'Garmin' : null,
      verdict,
    },
  };
}

/**
 * strength.* from a strength session view.
 * @param {{step: object, asking?: object|null, restLeftSec?: number, setsDone?: number}} v
 */
export function strengthData(v) {
  const s = v.step ?? {};
  const a = v.asking ?? null;
  const range = Number.isFinite(s.low) && Number.isFinite(s.high) && (!a || a.ex === s.ex) ? [s.low, s.high] : null;
  return {
    strength: {
      lift: s.name ?? null,
      set: Number.isFinite(s.set) ? [s.set, s.of] : null,
      load: Number.isFinite(s.weight) && s.weight > 0 ? s.weight : null,
      reps: a && Number.isFinite(a.reps) ? a.reps : null,
      repTarget: range,
      restLeft: Number.isFinite(v.restLeftSec) ? v.restLeftSec : null,
      restTarget: Number.isFinite(s.restSec) ? s.restSec : null,
    },
  };
}

/**
 * The logged work set against its rep range, as the rider's picked reps
 * gauge (small), or '' when there's nothing to judge (a warm-up, no range).
 * @param {object} v strength session view @param {Record<string, string>} [picks]
 */
export function setCheckHtml(v, picks = {}) {
  if (!v.asking || v.asking.kind !== 'work') return '';
  const d = strengthData(v);
  if (!d.strength.repTarget || d.strength.reps == null) return '';
  return draw('gauge.reps', d, { picks, opts: { size: 'small' } });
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
  box.innerHTML = `<div class="pt-grid pt-ready">${draw('gauge.hrv', d, { picks })}${draw('gauge.resting-hr', d, small)}${draw('gauge.sleep', d, small)}</div>${why ? `<p class="pt-why">Why: ${why.replace(/[<>&]/g, '')}</p>` : ''}`;
  lines.hidden = true;
}

/** The rider's gallery picks from this phone, for mounting parts on an app screen. @param {Storage|undefined} storage */
export const storedPicks = (storage) => (storage ? loadPicks(storage, CATALOG) : {});
