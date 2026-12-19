/**
 * Training zones, how long you can hold an effort, and training stress.
 *
 * - Heart rate zones: five, as a share of max heart rate.
 * - Power zones: seven, as a share of FTP (the classic Coggan levels).
 * - Reserve: the work you can do above FTP before you must ease off
 *   (W' balance, Skiba's model). It drains above FTP and refills below.
 *   FTP stands in for critical power; W' defaults to 20 kJ, a typical
 *   value, so the minutes it gives are an estimate.
 * - Stress: TSS from normalized power, the usual "100 is an hour all out
 *   at FTP" score, and intensity factor (NP over FTP).
 * - ZoneClock: time spent in each zone this ride.
 */

/** @typedef {{key: string, name: string, lo: number, hi: number}} Zone */

/** Heart rate zones, as fractions of max heart rate. @type {Zone[]} */
export const HR_ZONES = [
  { key: 'z1', name: 'Recovery', lo: 0, hi: 0.6 },
  { key: 'z2', name: 'Endurance', lo: 0.6, hi: 0.7 },
  { key: 'z3', name: 'Tempo', lo: 0.7, hi: 0.8 },
  { key: 'z4', name: 'Threshold', lo: 0.8, hi: 0.9 },
  { key: 'z5', name: 'Max', lo: 0.9, hi: Infinity },
];

/** Heart-rate zones as % of max: Garmin's default (sources.js hr-zones). */
const HR_BY_MAX = HR_ZONES.map((z) => ({ ...z }));
/** Coggan's heart-rate levels as shares of threshold heart rate: level 1 under 68%, 2 to 83%, 3 to 94%, 4 to 105% (sources.js power-levels). */
export const HR_BY_THRESHOLD = [0.68, 0.84, 0.95, 1.06];

/**
 * Anchor heart-rate zones on threshold heart rate when the rider knows it
 * (Eric, Dec 19: 173 bpm held for 90 minutes read as "near your max" on the
 * %-of-max zones). The zones stay fractions of max heart rate, so every view
 * that draws them keeps working; only their edges move. With no threshold,
 * the %-of-max zones come back.
 * @param {number|null|undefined} lthr threshold heart rate, bpm
 * @param {number} maxHr
 */
export function applyHrThreshold(lthr, maxHr) {
  const use = Number(lthr) >= 80 && Number(maxHr) > Number(lthr);
  const edges = use ? HR_BY_THRESHOLD.map((f) => Math.min(0.99, (f * lthr) / maxHr)) : HR_BY_MAX.slice(0, -1).map((z) => z.hi);
  HR_ZONES.forEach((z, i) => {
    z.lo = i === 0 ? 0 : edges[i - 1];
    z.hi = i === HR_ZONES.length - 1 ? Infinity : edges[i];
  });
  byThreshold = use;
  return use;
}

let byThreshold = false;

/**
 * The highest a workout's heart-rate guide reaches: with threshold zones,
 * the start of Z5, so no guide asks a rider into the range above it (Eric
 * pulls back at 180 to 185; heart rate is no guide in the hardest, shortest
 * efforts anyway, per Coggan). No cap on %-of-max zones.
 */
export const hrGuideCap = () => (byThreshold ? HR_ZONES[HR_ZONES.length - 1].lo : Infinity);

/**
 * Move a heart-rate share written against %-of-max zones to the same place
 * in the zones in force, so a workout's heart-rate guide ("upper Z4") stays
 * upper Z4 when the zones follow threshold heart rate. Identity otherwise.
 * @param {number} f fraction of max heart rate, as the plans write it
 */
export function hrShare(f) {
  const edges = (zs) => [0.5, ...zs.slice(0, -1).map((z) => z.hi), 1.05];
  const from = edges(HR_BY_MAX);
  const to = edges(HR_ZONES);
  for (let i = 0; i < from.length - 1; i++) {
    if (f <= from[i + 1] || i === from.length - 2) {
      const p = (f - from[i]) / (from[i + 1] - from[i]);
      return to[i] + p * (to[i + 1] - to[i]);
    }
  }
  return f;
}

/** Power zones, as fractions of FTP. @type {Zone[]} */
export const POWER_ZONES = [
  { key: 'z1', name: 'Recovery', lo: 0, hi: 0.55 },
  { key: 'z2', name: 'Endurance', lo: 0.55, hi: 0.76 },
  { key: 'z3', name: 'Tempo', lo: 0.76, hi: 0.91 },
  { key: 'z4', name: 'Threshold', lo: 0.91, hi: 1.06 },
  { key: 'z5', name: 'VO2 max', lo: 1.06, hi: 1.21 },
  { key: 'z6', name: 'Anaerobic', lo: 1.21, hi: 1.51 },
  { key: 'z7', name: 'Sprint', lo: 1.51, hi: Infinity },
];

/**
 * How each power level feels, on a 10-point perceived-exertion scale, one
 * entry per POWER_ZONES level: Coggan's levels table (sources.js
 * power-levels, TrainingPeaks) gives L1 <2, L2 2-3, L3 3-4, L4 4-5, L5 6-7,
 * L6 >7, L7 maximal. Heart-rate coaching steers intervals by this, since
 * heart rate lags the effort (instructions.js effortWords).
 */
export const POWER_RPE = ['under 2', '2–3', '3–4', '4–5', '6–7', 'over 7', 'maximal'];

/**
 * Index of the zone a value falls in.
 * @param {number|null} value
 * @param {number} anchor max HR or FTP
 * @param {Zone[]} zones
 * @returns {number} zone index, or -1 when there's no value
 */
export function zoneIndex(value, anchor, zones) {
  if (!value || !anchor) return -1;
  const f = value / anchor;
  const i = zones.findIndex((z) => f < z.hi);
  return i === -1 ? zones.length - 1 : i;
}

/**
 * Reserve above FTP, in joules (W' balance). Call tick() once a second
 * with the current power.
 */
export class Reserve {
  /** @param {number} ftp @param {number} wPrime joules */
  constructor(ftp, wPrime = 20000) {
    this.ftp = ftp;
    this.max = wPrime;
    this.left = wPrime;
  }

  /** @param {number|null} watts @param {number} dtSec */
  tick(watts, dtSec) {
    const p = watts ?? 0;
    if (dtSec <= 0) return;
    if (p > this.ftp) {
      this.left = Math.max(0, this.left - (p - this.ftp) * dtSec);
    } else {
      const tau = 546 * Math.exp(-0.01 * (this.ftp - p)) + 316;
      this.left += (this.max - this.left) * (1 - Math.exp(-dtSec / tau));
    }
  }

  /** Share left, 0 to 100. */
  pct() {
    return (this.left / this.max) * 100;
  }

  /** Seconds until the reserve runs out at this power, or null below FTP. @param {number|null} watts */
  secondsLeft(watts) {
    if (!watts || watts <= this.ftp) return null;
    return this.left / (watts - this.ftp);
  }

  reset() {
    this.left = this.max;
  }
}

/**
 * "Hold about 8 min" style text for the current power.
 * @param {number|null} watts
 * @param {number} ftp
 * @param {Reserve} reserve
 */
export function holdText(watts, ftp, reserve) {
  if (!watts) return '--';
  const secs = reserve.secondsLeft(watts);
  // At or under FTP the reserve doesn't drain; FTP is the power held for about an hour
  // (Coggan), so under it, an hour or more. (Effort lengths per zone are how long to train
  // there, not how long you could hold it: the Dec 19 summary mixed the two up.)
  if (secs === null) return watts <= ftp ? 'an hour or more' : '--';
  if (secs < 60) return `${Math.max(0, Math.round(secs))} s`;
  return `${Math.round(secs / 60)} min`;
}

/**
 * Training stress so far (TSS) and intensity factor.
 * @param {number|null} np normalized power
 * @param {number} ftp
 * @param {number} movingMs
 * @returns {{tss: number|null, ifactor: number|null}}
 */
export function stress(np, ftp, movingMs) {
  if (!np || !ftp) return { tss: null, ifactor: null };
  const ifactor = np / ftp;
  return { tss: ((movingMs / 1000) * np * ifactor) / (ftp * 3600) * 100, ifactor };
}

/** Time in each zone this ride. */
export class ZoneClock {
  /** @param {number} n zones */
  constructor(n) {
    this.ms = new Array(n).fill(0);
  }

  /** @param {number} zone index, -1 to skip @param {number} dtMs */
  add(zone, dtMs) {
    if (zone >= 0 && dtMs > 0) this.ms[zone] += dtMs;
  }

  /** Share of counted time in each zone, 0 to 100. */
  shares() {
    const total = this.ms.reduce((a, b) => a + b, 0);
    return this.ms.map((m) => (total ? (m / total) * 100 : 0));
  }

  reset() {
    this.ms.fill(0);
  }
}

/**
 * Time doing the work that builds VO2 max: power at 106% of FTP or more
 * (zones 5 to 7), or, on a ride with no power, heart rate at 90% of max
 * or more (heart rate zone 5).
 * @param {number[]} powerMs time per power zone
 * @param {number[]} hrMs time per heart rate zone
 * @returns {number} milliseconds
 */
export function vo2Time(powerMs, hrMs) {
  const withPower = powerMs.some((m) => m > 0);
  return withPower ? powerMs.slice(4).reduce((a, b) => a + b, 0) : hrMs[4] ?? 0;
}

/** "6:12" from milliseconds. @param {number} ms */
export function clock(ms) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
