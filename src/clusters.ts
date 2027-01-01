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
 * cluster models built from it. Drawing is cluster-draw.ts, so the look can
 * be restyled without touching the numbers.
 */
import { POWER_ZONES, HR_ZONES, zoneIndex, Reserve } from './zones.ts';
import { sustain, Smooth } from './power-view.ts';

/** Best-effort windows, in seconds: a sprint, a minute, five minutes (the usual power-curve marks). */
export const BEST_WINDOWS = [5, 60, 300];
const TRACE_SEC = 120;
/** Where the open-ended zones are drawn to: power to 160% of FTP, heart rate from 50% to 100% of max. */
const POWER_SPAN = [0, 1.6];
const HR_SPAN = [0.5, 1];
/** Heart rate counts as close to Z5 from this far under its floor, as a share of max (about 6 bpm). */
const NEAR_Z5 = 0.03;

/**
 * Where a value sits on a strip of equal zones: the zone's index plus how far through it (2.5 is the middle of Z3),
 * so a number, its marker and a target's edges all use one ruler.
 * */
export function placeOf(v: number, anchor: number, zones: Array<{lo: number, hi: number}>, [from, to]: [number, number]) {
  const x = Math.min(to, Math.max(from, v / anchor));
  const i = Math.max(0, zoneIndex(x * anchor, anchor, zones));
  const lo = Math.max(from, zones[i].lo);
  const hi = Math.min(to, zones[i].hi);
  return i + Math.min(1, Math.max(0, (x - lo) / Math.max(1e-6, hi - lo)));
}

/** Out by more than this and the screen turns amber; closer, it still says so, but quietly (pedalling wobbles). */
const CLOSE = { W: 5, bpm: 3 };

/**
 * The number against what is asked, as the act it calls for, in the coach's own watts or beats, never by zone: 185 W
 * is in Z4, but with 190 to 210 asked it needs 5 more (riders, Dec 22: a screen that said "on aim" there told them to
 * hold; "5 W short" was understood but left the act to work out).
 * @returns far: worth a colour
 */
export function askOf(v: number|null, band: {lo: number, hi: number}|null, unit: 'W'|'bpm'): {state: 'on'|'under'|'over', words: string, far: boolean}|null {
  if (!band || !v) return null;
  const by = v < band.lo ? Math.round(band.lo - v) : v > band.hi ? Math.round(v - band.hi) : 0;
  if (!by) return { state: 'on', words: 'on target', far: false };
  return v < band.lo ? { state: 'under', words: `push +${by} ${unit}`, far: by > CLOSE[unit] } : { state: 'over', words: `ease -${by} ${unit}`, far: by > CLOSE[unit] };
}

/** The stretch to light on the zone ruler: the asked band's own edges, or the whole zone when only a zone is asked. */
const tabOf = (band, aim, anchor, zones, span) => (band ? [placeOf(band.lo, anchor, zones, span), placeOf(band.hi, anchor, zones, span)] : aim >= 0 ? [aim, aim + 1] : null);
const midZone = (band, anchor, zones) => zoneIndex((Math.max(band.lo, 1) + band.hi) / 2, anchor, zones);

/** One ride's running record, fed once a second. */
export class Ride {
  declare ftp: number; declare maxHr: number; declare sec: number; declare reserve: any; declare smooth: any; declare powerMs: any[];
  declare hrMs: any[]; declare watts: any[]; declare pedalSec: number; declare wattSum: number; declare hrSum: number;
  declare hrSec: number; declare hrPeak: number; declare best: any; declare hrTrace: any[]; declare last: any;
  declare seen: any; declare turned: boolean; declare powered: boolean; declare effortPeak: number; declare kind: string;
  /** @param anchors smoothSec: 3 for raw watts; the app's watts are already 3 s power, so it passes 1 */
  constructor({ ftp, maxHr, smoothSec = 3 }: {ftp: number, maxHr: number, smoothSec?: number}) {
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
    this.seen = { hr: null, at: 0 }; // the last heart rate that arrived and when, for a strap that goes quiet
    this.turned = false; // has a cadence ever been read, and has power: a number no sensor gives takes no room on Overview
    this.powered = false;
    this.effortPeak = 0; // the highest heart rate of the last hard step, so a rest can say how far it has come down
  }

  /** Tell the record which kind of step this is (plan.ts kinds). */
  step(kind: string|null) {
    if (kind === 'work' && this.kind !== 'work') this.effortPeak = 0;
    this.kind = kind;
    if (kind === 'work' && this.last.hr) this.effortPeak = Math.max(this.effortPeak, this.last.hr);
  }

  /**
   * One second's reading.
   * @param held paused: the numbers stay live and the reserve refills, but averages, zones and bests wait
   */
  add(r: {watts?: number|null, hr?: number|null, rpm?: number|null, mph?: number|null}, held: boolean = false) {
    this.sec += 1;
    this.last = { watts: r.watts ?? null, hr: r.hr ?? null, rpm: r.rpm ?? null, mph: r.mph ?? null };
    const w = Number.isFinite(r.watts) ? r.watts : 0;
    this.reserve.tick(w, 1);
    if (Number.isFinite(r.watts)) this.smooth.add(w, 1);
    else this.smooth.v = null; // silent pedals: the first number back stands as it is, not dragged up from zero
    if (r.rpm > 0) this.turned = true;
    if (w > 0) this.powered = true;
    if (Number.isFinite(r.hr) && r.hr > 0) this.seen = { hr: Math.round(r.hr), at: this.sec };
    if (!held) this.count(r, w);
  }

  /** What a ridden second adds; also called for held seconds that turn out to have been ridden (auto-resume.ts). */
  count(r, w = Number.isFinite(r.watts) ? r.watts : 0) {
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
/**
 * @param aim the zone index asked for, or -1
 * @param band the watts asked for this second (it sets the aim zone too)
 */
export function powerCluster(ride: Ride, aim: number = -1, band: {lo: number, hi: number}|null = null) {
  if (band) aim = midZone(band, ride.ftp, POWER_ZONES);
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
    band,
    ask: askOf(w, band, 'W'),
    tab: tabOf(band, aim, ride.ftp, POWER_ZONES, POWER_SPAN),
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
/**
 * @param aim the zone index asked for, or -1
 * @param o band: the beats asked for this second;
 *   hard: the step asks for Z5 power or more, so a heart in Z5 is the plan and no warning (Eric, Dec 21)
 */
export function hrCluster(ride: Ride, aim: number = -1, { band = null, hard = false }: {band?: {lo: number, hi: number}|null, hard?: boolean} = {}) {
  if (band) aim = midZone(band, ride.maxHr, HR_ZONES);
  const lastZone = HR_ZONES.length - 1;
  const calm = hard || aim === lastZone;
  const hr = ride.last.hr === null ? null : Math.round(ride.last.hr);
  const zone = hr ? zoneIndex(hr, ride.maxHr, HR_ZONES) : -1;
  const pctMax = hr ? Math.round((hr / ride.maxHr) * 100) : null;
  return {
    kind: 'hr',
    value: hr,
    zone,
    zoneName: zone >= 0 ? HR_ZONES[zone].name : '',
    aim,
    band,
    ask: askOf(hr, band, 'bpm'),
    tab: tabOf(band, aim, ride.maxHr, HR_ZONES, HR_SPAN),
    pctMax,
    // near max: in the last zone, wherever the rider's zones put it (90% of max by default, Garmin's; higher when they
    // follow threshold heart rate), so a heart that is on target in Z4 is never amber (F-76, riders Dec 22)
    nearMax: zone === lastZone,
    warn: zone === lastZone && !calm,
    hot: hr !== null && !calm && hr / ride.maxHr >= HR_ZONES[lastZone].lo - NEAR_Z5,
    toMax: hr === null ? null : Math.max(0, ride.maxHr - hr), // beats left before flat out
    lost: hr === null ? { last: ride.seen.hr, sec: ride.seen.hr === null ? null : ride.sec - ride.seen.at } : null,
    dropped: hr !== null && ride.kind === 'rest' && ride.effortPeak ? Math.max(0, Math.round(ride.effortPeak - hr)) : null,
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
