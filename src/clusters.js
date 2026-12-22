/**
 * Clusters: one kind of information each, with a lead number when folded
 * and its detail when open; a view is a choice of clusters (Eric, Dec 21:
 * "zooming in on all the metrics around" one number, "organize same
 * information type", so clusters can fold "more organic/easier" and be
 * lifted into a screen of power, heart rate, speed and cadence).
 *
 * This file is the data side only: a Ride record that takes one reading a
 * second and keeps what each cluster needs (time in zones, averages, best
 * efforts, the last minutes of heart rate, the reserve above FTP), and the
 * cluster models built from it. Drawing is cluster-draw.js, so the look can
 * be restyled without touching the numbers.
 */
import { POWER_ZONES, HR_ZONES, zoneIndex, Reserve } from './zones.js';
import { sustain, Smooth } from './power-view.js';

/** Best-effort windows, in seconds: a sprint, a minute, five minutes (the usual power-curve marks). */
export const BEST_WINDOWS = [5, 60, 300];
const TRACE_SEC = 120;

/** One ride's running record, fed once a second. */
export class Ride {
  /** @param {{ftp: number, maxHr: number, smoothSec?: number}} anchors smoothSec: 3 for raw watts; the app's watts are already 3 s power, so it passes 1 */
  constructor({ ftp, maxHr, smoothSec = 3 }) {
    this.ftp = ftp;
    this.maxHr = maxHr;
    this.sec = 0;
    this.reserve = new Reserve(ftp);
    this.smooth = new Smooth(smoothSec); // about Garmin's 3 s power: steady enough to read, quick enough to follow
    this.powerMs = new Array(POWER_ZONES.length).fill(0);
    this.hrMs = new Array(HR_ZONES.length).fill(0);
    this.watts = [];
    this.pedalSec = 0;
    this.wattSum = 0;
    this.hrSum = 0;
    this.hrSec = 0;
    this.hrPeak = 0;
    this.best = Object.fromEntries(BEST_WINDOWS.map((w) => [w, null]));
    this.hrTrace = [];
    this.last = { watts: null, hr: null, rpm: null, mph: null };
  }

  /** @param {{watts?: number|null, hr?: number|null, rpm?: number|null, mph?: number|null}} r one second's reading */
  add(r) {
    this.sec += 1;
    this.last = { watts: r.watts ?? null, hr: r.hr ?? null, rpm: r.rpm ?? null, mph: r.mph ?? null };
    const w = Number.isFinite(r.watts) ? r.watts : 0;
    this.reserve.tick(w, 1);
    this.smooth.add(w, 1);
    this.watts.push(w);
    if (this.watts.length > Math.max(...BEST_WINDOWS)) this.watts.shift();
    if (w > 0) {
      this.pedalSec += 1;
      this.wattSum += w;
      const z = zoneIndex(w, this.ftp, POWER_ZONES);
      if (z >= 0) this.powerMs[z] += 1000;
    }
    for (const win of BEST_WINDOWS) {
      if (this.watts.length < win) continue;
      const tail = this.watts.slice(-win);
      const avg = tail.reduce((a, b) => a + b, 0) / win;
      if (this.best[win] === null || avg > this.best[win]) this.best[win] = Math.round(avg);
    }
    if (Number.isFinite(r.hr) && r.hr > 0) {
      this.hrSum += r.hr;  // averages use the raw reading; the peak is rounded when shown
      this.hrSec += 1;
      this.hrPeak = Math.max(this.hrPeak, r.hr);
      const z = zoneIndex(r.hr, this.maxHr, HR_ZONES);
      if (z >= 0) this.hrMs[z] += 1000;
      this.hrTrace.push(r.hr);
    } else this.hrTrace.push(null);
    if (this.hrTrace.length > TRACE_SEC) this.hrTrace.shift();
  }
}

/** The power cluster: lead number, zone, how long it holds; detail: zones, time in zones, averages, best efforts. */
/** @param {Ride} ride @param {number} [aim] the zone index the step asks for, or -1 (a free ride) */
export function powerCluster(ride, aim = -1) {
  // one source for the number, its zone and every marker (coordinator review, Dec 22: a marker on smoothed watts
  // beside a zone lit by live watts sent mixed signals), so the big number is the smoothed watts too
  const raw = ride.last.watts;
  const w = raw === null ? null : Math.round(ride.smooth.v ?? raw);
  const zone = w ? zoneIndex(w, ride.ftp, POWER_ZONES) : -1;
  return {
    kind: 'power',
    value: w,
    raw: raw === null ? null : Math.round(raw),
    smooth: w,
    // how far through its zone the power is, 0 at the floor to 1 at the ceiling (the top zone runs to 160% of FTP)
    zoneFrac: zone >= 0 ? Math.min(1, Math.max(0, (w / ride.ftp - POWER_ZONES[zone].lo) / (Math.min(POWER_ZONES[zone].hi, 1.6) - POWER_ZONES[zone].lo))) : 0,
    zone,
    zoneName: zone >= 0 ? POWER_ZONES[zone].name : '',
    aim,
    pct: w ? Math.round((w / ride.ftp) * 100) : null,
    hold: sustain(w, ride.ftp, ride.reserve),
    tank: ride.reserve.left / ride.reserve.max,
    avg: ride.pedalSec ? Math.round(ride.wattSum / ride.pedalSec) : null,
    best: BEST_WINDOWS.map((s) => ({ s, w: ride.best[s] })),
    zonesMs: [...ride.powerMs],
    ftp: ride.ftp,
  };
}

/** The heart rate cluster: lead number, zone, share of max; detail: the last two minutes, average, peak, time in zones, the near-max line. */
/** @param {Ride} ride @param {number} [aim] the zone index the step asks for, or -1 */
export function hrCluster(ride, aim = -1) {
  const hr = ride.last.hr === null ? null : Math.round(ride.last.hr);
  const zone = hr ? zoneIndex(hr, ride.maxHr, HR_ZONES) : -1;
  const pctMax = hr ? Math.round((hr / ride.maxHr) * 100) : null;
  return {
    kind: 'hr',
    value: hr,
    zone,
    zoneName: zone >= 0 ? HR_ZONES[zone].name : '',
    aim,
    pctMax,
    // near max: the last zone (90% of max and up, Garmin's default), where the old Focus warned and Bars doesn't (F-76)
    nearMax: pctMax !== null && pctMax >= 90,
    // how far through its zone the heart is, 0 at the zone's floor to 1 at its ceiling (the strip's accent);
    // the open-ended zones are drawn from 50% of max and up to 100%
    zoneFrac: zone >= 0 ? Math.min(1, Math.max(0, (hr / ride.maxHr - Math.max(0.5, HR_ZONES[zone].lo)) / (Math.min(1, HR_ZONES[zone].hi) - Math.max(0.5, HR_ZONES[zone].lo)))) : 0,
    avg: ride.hrSec ? Math.round(ride.hrSum / ride.hrSec) : null,
    peak: ride.hrPeak ? Math.round(ride.hrPeak) : null,
    trace: [...ride.hrTrace], // kept for the after-ride read (Eric, Dec 21: a line over time is for later, not mid-ride)
    zonesMs: [...ride.hrMs],
    maxHr: ride.maxHr,
  };
}

/**
 * The four core numbers for a real ride (Eric: "power, heart rate, speed, and cadence"). A missing sensor
 * says so in words, because an indoor bike may send no speed: "no sensor", never a made-up 0.
 */
export function coreStrip(ride) {
  const v = (x, unit, digits = 0) => (Number.isFinite(x) && x > 0 ? { text: x.toFixed(digits), unit } : null);
  return [
    { key: 'power', label: 'power', ...(v(ride.last.watts === null ? null : ride.smooth.v, 'W') ?? { text: '--', unit: 'W' }) },
    { key: 'hr', label: 'heart', ...(v(ride.last.hr, 'bpm') ?? { text: '--', unit: 'bpm', missing: 'no strap' }) },
    { key: 'rpm', label: 'cadence', ...(v(ride.last.rpm, 'rpm') ?? { text: '--', unit: 'rpm', missing: ride.last.rpm === null ? 'no sensor' : undefined }) },
    { key: 'mph', label: 'speed', ...(v(ride.last.mph, 'mph', 1) ?? { text: '--', unit: 'mph', missing: ride.last.mph === null ? 'no sensor' : undefined }) },
  ];
}
