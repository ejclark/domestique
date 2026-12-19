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
 * zones, with FTP, say how long efforts there last. Each list cites its
 * source in sources.js (SOURCED below); heart rate as a share of max only
 * roughly tracks lactate, so the words say "likely".
 */
export const ENGINE = ['easy, recovering', 'aerobic, all day', 'aerobic, steady', 'hard, lactate likely building', 'very hard, near your max'];
export const HOLD = ['active recovery', 'all-day pace', 'tempo, steady', '10–30 min efforts', '3–8 min efforts', '30 s–3 min efforts', 'very short, all out'];
/** Which source in sources.js backs each list of words. */
export const SOURCED = { ENGINE: 'hr-engine', HOLD: 'power-levels', PLAIN_HR: 'hr-engine', DRIFT_BANDS: 'decoupling', DRIFT_WHY: 'heat-thirst' };

/**
 * The plain-words line under a zone. Heart rate that creeps up at the same
 * power (drift, often heat or thirst) takes over the heart-rate line, because
 * heart-rate control drives everything else (Eric, Dec 19). It says what is
 * happening, against what, and the one thing to do: drift is Pw:HR decoupling,
 * this ride's second half against its first (metrics.js), and its likely
 * cause is thirst (heat-thirst in sources.js), so "drink". "up 7% at same
 * power" left riders asking "up on what?" and "so what?" (live-09). It must
 * fit the zone-bars line (x 172 to 400) at two digits; the voice says the
 * whole sentence (spotlight.js).
 * @param {'power'|'hr'} m
 * @param {number} i zone index
 * @param {number|null} [drift] heart rate drift in percent, null under 10 minutes
 */
export function meaningOf(m, i, drift = null) {
  if (m === 'hr' && Number.isFinite(drift) && drift >= 5) return `same power, +${Math.round(drift)}% vs 1st half: drink`;
  return (m === 'power' ? HOLD[i] : ENGINE[i]) ?? '';
}

/**
 * Focus's one-zone screen (round 5 B): the row that isn't coached shows its
 * number and a plain word, never a zone name, so only one "Z5" is on screen
 * (two zone tags on 1-5 and 1-7 scales read as two answers, live-10). Heart
 * rate's words are ENGINE's, trimmed to a glance (same source); power's are HOLD.
 */
const PLAIN_HR = ['easy', 'aerobic, all day', 'aerobic, steady', 'hard', 'very hard, near max'];
/** @param {'power'|'hr'} m @param {number} i zone index */
export function plainWord(m, i) {
  return (m === 'power' ? HOLD[i] : PLAIN_HR[i]) ?? '';
}

/** Drift at or over this share is worth acting on (decoupling: under 5% good). */
export const DRIFT_ACT = 5;

/**
 * Drift as the action first, then what and against what: "Drink: heart rate
 * +7% at the same power". The bare "+7% vs 1st half" left riders guessing why,
 * whether it was bad and what to do (live-09, ease 4); the why is driftWhy,
 * one tap away on Focus, and spoken (spotlight.js). Fits the panel width.
 * @param {number|null} drift percent, second half against first (metrics.js)
 * @returns {string|null}
 */
export function driftLine(drift) {
  return Number.isFinite(drift) && drift >= DRIFT_ACT ? `Drink: heart rate +${Math.round(drift)}% at the same power` : null;
}

/**
 * The reason behind the drift line, in plain words, inside each source's scope:
 * against what (metrics.js), why (heat-thirst: heart rate rose in step with
 * dehydration), how much (decoupling's bands) and what to do.
 * @param {number} drift percent
 */
export function driftWhy(drift) {
  const pct = Math.round(drift);
  const band = drift > 10 ? 'over 10% is a lot' : '5–10% is some drift, over 10% a lot';
  return `Your heart rate is ${pct}% higher than in the first half of this ride, at the same power. It is not a harder effort: as you heat up and lose fluid, your heart works harder for the same watts. Under 5% is good; ${band}. Drinking slows it.`;
}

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
 * Zones for a lane, calm: a thin coloured scale at the lane's edge (every zone,
 * in order) and only the zone you're in lit faintly across the lane. Full
 * rainbow stripes read as noise and sat behind the labels (round 8 review).
 * @param {'power'|'hr'} m
 * @param {number} anchor
 * @param {[number, number]} scale lane value range
 * @param {(v: number) => number} y value to pixel y
 * @param {number} x0
 * @param {number} x1
 * @param {number} [lit] index of the zone you're in
 * @param {number} [barX] x of the zone scale (defaults to the lane's right edge)
 * @returns {string} SVG
 */
export function zoneStripes(m, anchor, [lo, hi], y, x0, x1, lit = -1, barX = x1 + 1) {
  return ZONES[m].map((z, i) => {
    const a = Math.max(lo, z.lo * anchor);
    const b = Math.min(hi, Number.isFinite(z.hi) ? z.hi * anchor : hi);
    if (b <= a) return '';
    const top = y(b).toFixed(1);
    const h = (y(a) - y(b)).toFixed(1);
    const bar = `<rect class="zscale" data-m="${m}" data-z="${i + 1}" x="${barX.toFixed(1)}" y="${top}" width="4" height="${h}"/>`;
    const band = i === lit ? `<rect class="zs" data-m="${m}" data-z="${i + 1}" data-lit="true" x="${x0.toFixed(1)}" y="${top}" width="${(x1 - x0).toFixed(1)}" height="${h}"/>` : '';
    return band + bar;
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
