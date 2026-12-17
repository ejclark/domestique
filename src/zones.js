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

/** Power zones, as fractions of FTP. @type {Zone[]} */
export const POWER_ZONES = [
  { key: 'z1', name: 'Recovery', lo: 0, hi: 0.56 },
  { key: 'z2', name: 'Endurance', lo: 0.56, hi: 0.76 },
  { key: 'z3', name: 'Tempo', lo: 0.76, hi: 0.91 },
  { key: 'z4', name: 'Threshold', lo: 0.91, hi: 1.06 },
  { key: 'z5', name: 'VO2 max', lo: 1.06, hi: 1.21 },
  { key: 'z6', name: 'Anaerobic', lo: 1.21, hi: 1.51 },
  { key: 'z7', name: 'Sprint', lo: 1.51, hi: Infinity },
];

/** Roughly how long each power zone can be held, fresh. */
const POWER_HOLD = ['hours', 'hours', '1–3 h', '20–60 min', '3–8 min', '< 2 min', 'seconds'];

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
  if (secs === null) return POWER_HOLD[zoneIndex(watts, ftp, POWER_ZONES)];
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

/** Plain words for training load so far, from light to a big day. */
const LOAD_WORDS = [[20, 'light'], [50, 'moderate'], [100, 'solid'], [150, 'hard']];

/**
 * Plain word for a training load (TSS) so riders don't need the jargon.
 * 100 is an hour flat out at FTP.
 * @param {number|null} tss
 * @returns {string} light, moderate, solid, hard or big day; '' when unknown
 */
export function loadWord(tss) {
  if (tss === null || tss === undefined) return '';
  const hit = LOAD_WORDS.find(([max]) => tss < max);
  return hit ? hit[1] : 'big day';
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
