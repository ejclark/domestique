/**
 * Zones as the shared language of Focus and Data (Eric, Dec 19: "power
 * zones and heart rate zones feel completely missing and so vital").
 * One place for each zone's short and full name, and the stripes drawn
 * behind a lane, so every view speaks zones the same way. Colours come
 * from CSS (data-z), so day mode can darken them for contrast.
 */
import { POWER_ZONES, HR_ZONES, zoneIndex } from './zones.js';

/**
 * What each zone means to a rider, in plain words (Eric, Dec 19): heart-rate
 * zones say which engine is working and whether lactate is building; power
 * zones, with FTP, say how long the effort can be held.
 */
export const ENGINE = ['easy, recovering', 'aerobic, all day', 'aerobic, steady', 'lactate building', 'anaerobic, minutes'];
export const HOLD = ['hold for hours', 'hold for hours', 'hold 1 to 3 h', 'hold 20 to 60 min', 'hold 3 to 8 min', 'hold under 2 min', 'seconds only'];

/** The plain-words line under a zone. @param {'power'|'hr'} m @param {number} i */
export const meaningOf = (m, i) => (m === 'power' ? HOLD[i] : ENGINE[i]) ?? '';

/**
 * About how much training load a workout plans, as an hour flat out at FTP = 100,
 * so a rider can see the stress of a ride before starting it.
 * @param {{kind: string, sec: number, target?: number[]}[]} steps
 * @param {Record<string, {power: number[]}>} targets defaults per step kind
 */
export function plannedLoad(steps, targets) {
  const sum = steps.reduce((t, s) => {
    const [lo, hi] = s.target ?? targets[s.kind].power;
    const f = (lo + hi) / 2;
    return t + s.sec * f * f;
  }, 0);
  return Math.round((sum / 3600) * 100);
}

/** Zones per metric. */
export const ZONES = { power: POWER_ZONES, hr: HR_ZONES };

/**
 * The zone a value sits in: index, "Z5", "VO2 max".
 * @param {'power'|'hr'} m
 * @param {number|null} v
 * @param {number} anchor FTP or max heart rate
 * @returns {{i: number, key: string, name: string}|null}
 */
export function zoneOf(m, v, anchor) {
  if (!Number.isFinite(v) || !anchor) return null;
  const i = zoneIndex(v, anchor, ZONES[m]);
  if (i < 0) return null;
  return { i, key: `Z${i + 1}`, name: ZONES[m][i].name };
}

/**
 * Stripes for a lane: one per zone, clipped to the lane's value range.
 * @param {'power'|'hr'} m
 * @param {number} anchor
 * @param {[number, number]} scale lane value range
 * @param {(v: number) => number} y value to pixel y
 * @param {number} x0
 * @param {number} x1
 * @param {number} [lit] index of the zone to light (the one you're in)
 * @returns {string} SVG
 */
export function zoneStripes(m, anchor, [lo, hi], y, x0, x1, lit = -1) {
  return ZONES[m].map((z, i) => {
    const a = Math.max(lo, z.lo * anchor);
    const b = Math.min(hi, Number.isFinite(z.hi) ? z.hi * anchor : hi);
    if (b <= a) return '';
    const top = y(b);
    const h = y(a) - top;
    return `<rect class="zs" data-m="${m}" data-z="${i + 1}"${i === lit ? ' data-lit="true"' : ''} x="${x0.toFixed(1)}" y="${top.toFixed(1)}" width="${(x1 - x0).toFixed(1)}" height="${h.toFixed(1)}"/>`;
  }).join('');
}

/**
 * Share of a step's samples in a zone.
 * @param {number[]} values
 * @param {'power'|'hr'} m
 * @param {number} anchor
 * @param {number} i zone index
 */
export function shareIn(values, m, anchor, i) {
  const ok = values.filter((v) => Number.isFinite(v));
  if (!ok.length) return null;
  return ok.filter((v) => zoneIndex(v, anchor, ZONES[m]) === i).length / ok.length;
}
