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

export type Zone = {key: string, name: string, lo: number, hi: number};

/** Heart rate zones, as fractions of max heart rate. */
export const HR_ZONES: Zone[] = [
  { key: 'z1', name: 'Recovery', lo: 0, hi: 0.6 },
  { key: 'z2', name: 'Endurance', lo: 0.6, hi: 0.7 },
  { key: 'z3', name: 'Tempo', lo: 0.7, hi: 0.8 },
  { key: 'z4', name: 'Threshold', lo: 0.8, hi: 0.9 },
  { key: 'z5', name: 'Max', lo: 0.9, hi: Infinity },
];

/** Heart-rate zones as % of max: Garmin's default (sources.ts hr-zones). */
const HR_BY_MAX = HR_ZONES.map((z) => ({ ...z }));
/** Coggan's heart-rate levels as shares of threshold heart rate: level 1 under 68%, 2 to 83%, 3 to 94%, 4 to 105% (sources.ts power-levels). */
export const HR_BY_THRESHOLD = [0.68, 0.84, 0.95, 1.06];

/**
 * Anchor heart-rate zones on threshold heart rate when the rider knows it
 * (Dec 19: a long ride held at threshold read as "near your max" on the
 * %-of-max zones). The zones stay fractions of max heart rate, so every view
 * that draws them keeps working; only their edges move. With no threshold,
 * the %-of-max zones come back.
 * @param lthr threshold heart rate, bpm
 * */
export function applyHrThreshold(lthr: number|null|undefined, maxHr: number) {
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
 * @param f fraction of max heart rate, as the plans write it
 */
export function hrShare(f: number) {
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

/** Power zones, as fractions of FTP. */
export const POWER_ZONES: Zone[] = [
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
 * entry per POWER_ZONES level: Coggan's levels table (sources.ts
 * power-levels, TrainingPeaks) gives L1 <2, L2 2-3, L3 3-4, L4 4-5, L5 6-7,
 * L6 >7, L7 maximal. Heart-rate coaching steers intervals by this, since
 * heart rate lags the effort (instructions.ts effortWords).
 */
export const POWER_RPE = ['under 2', '2–3', '3–4', '4–5', '6–7', 'over 7', 'maximal'];

/**
 * Index of the zone a value falls in.
 * @param anchor max HR or FTP
 * @returns zone index, or -1 when there's no value
 */
export function zoneIndex(value: number|null, anchor: number, zones: Zone[]): number {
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
  declare ftp: number; declare max: number; declare left: number;
  /** @param wPrime joules */
  constructor(ftp: number, wPrime: number = 20000) {
    this.ftp = ftp;
    this.max = wPrime;
    this.left = wPrime;
  }

  tick(watts: number|null, dtSec: number) {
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

  /** Seconds until the reserve runs out at this power, or null below FTP. */
  secondsLeft(watts: number|null) {
    if (!watts || watts <= this.ftp) return null;
    return this.left / (watts - this.ftp);
  }

  reset() {
    this.left = this.max;
  }
}

/**
 * "Hold about 8 min" style text for the current power.
 * */
export function holdText(watts: number|null, ftp: number, reserve: Reserve) {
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
 * @param np normalized power
 * */
export function stress(np: number|null, ftp: number, movingMs: number): {tss: number|null, ifactor: number|null} {
  if (!np || !ftp) return { tss: null, ifactor: null };
  const ifactor = np / ftp;
  return { tss: ((movingMs / 1000) * np * ifactor) / (ftp * 3600) * 100, ifactor };
}

/** Time in each zone this ride. */
export class ZoneClock {
  declare ms: any[];
  /** @param n zones */
  constructor(n: number) {
    this.ms = new Array(n).fill(0);
  }

  /** @param zone index, -1 to skip */
  add(zone: number, dtMs: number) {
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
 * @param powerMs time per power zone
 * @param hrMs time per heart rate zone
 * @returns milliseconds
 */
export function vo2Time(powerMs: number[], hrMs: number[]): number {
  const withPower = powerMs.some((m) => m > 0);
  return withPower ? powerMs.slice(4).reduce((a, b) => a + b, 0) : hrMs[4] ?? 0;
}

/** "6:12" from milliseconds. */
export function clock(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
