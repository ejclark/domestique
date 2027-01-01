/**
 * Ballpark FTP and max heart rate from past rides.
 *
 * - FTP: from the best 20 minutes and the best hour in any ride, by the
 *   same sum as the summary's check (baseline.js ftpFrom). Rides are put on
 *   a one-second grid first; a gap over 5 s counts as zero watts so a stop
 *   can't stretch an effort.
 * - Max heart rate: the highest 10-second average heart rate seen, so a
 *   strap spike can't set it. It's a floor: your real max is at least this.
 * - The head unit's own settings (FTP and max heart rate in the FIT file)
 *   are shown beside the estimates.
 *
 * The suggestion takes the rider's FTP on intervals.icu first (Garmin is the
 * source of truth), then the estimate, then the head unit's; and the higher
 * of seen and set for max heart rate.
 */
import { ftpFrom } from './baseline.js';

const GAP_S = 5;

/**
 * Values on a one-second grid, carrying each sample forward up to GAP_S.
 * @param {{t: number}[]} records time in seconds
 * @param {string} key
 * @returns {number[]} nulls where there was no recent sample
 */
export function perSecond(records, key) {
  const pts = records.filter((r) => r[key] !== null && r[key] !== undefined);
  if (!pts.length) return [];
  const t0 = pts[0].t;
  const out = new Array(pts[pts.length - 1].t - t0 + 1).fill(null);
  for (let i = 0; i < pts.length; i++) {
    const next = i + 1 < pts.length ? pts[i + 1].t : pts[i].t + 1;
    const stop = Math.min(next, pts[i].t + GAP_S);
    for (let t = pts[i].t; t < stop; t++) out[t - t0] = pts[i][key];
  }
  return out;
}

/**
 * Best average over any window of `secs` seconds (missing seconds count as
 * zero), or null if the ride is shorter than the window.
 * @param {(number|null)[]} series
 * @param {number} secs
 */
export function bestAverage(series, secs) {
  if (series.length < secs) return null;
  let sum = 0;
  for (let i = 0; i < secs; i++) sum += series[i] ?? 0;
  let best = sum;
  for (let i = secs; i < series.length; i++) {
    sum += (series[i] ?? 0) - (series[i - secs] ?? 0);
    if (sum > best) best = sum;
  }
  return best / secs;
}

/**
 * Highest average over `secs` seconds, counting only seconds with data.
 * @param {(number|null)[]} series
 * @param {number} secs
 */
function peakAverage(series, secs) {
  let best = null;
  for (let i = 0; i + secs <= series.length; i++) {
    let sum = 0;
    let n = 0;
    for (let j = i; j < i + secs; j++) if (series[j] !== null) (sum += series[j]), n++;
    if (n >= secs * 0.8 && (best === null || sum / n > best)) best = sum / n;
  }
  return best;
}

/**
 * Baselines from one or more parsed rides.
 * @param {number|null} [icuFtp] the FTP on intervals.icu, as last read
 * @param {{records: object[], settings: {ftp: number|null, maxHr: number|null}, start: number|null}[]} rides
 * @returns {{rides: number, best20: number|null, best60: number|null, icuFtp: number|null, ftp: number|null, maxHrSeen: number|null,
 *   set: {ftp: number|null, maxHr: number|null}, suggest: {ftp: number|null, maxHr: number|null}}}
 */
export function baselines(rides, icuFtp = null) {
  let best20 = null;
  let best60 = null;
  let maxHrSeen = null;
  const set = { ftp: null, maxHr: null };
  let latest = -Infinity;
  for (const ride of rides) {
    const watts = perSecond(ride.records, 'watts');
    const b = bestAverage(watts, 1200);
    if (b !== null && (best20 === null || b > best20)) best20 = b;
    const h = bestAverage(watts, 3600);
    if (h !== null && (best60 === null || h > best60)) best60 = h;
    const hr = peakAverage(perSecond(ride.records, 'hr'), 10);
    if (hr !== null && (maxHrSeen === null || hr > maxHrSeen)) maxHrSeen = hr;
    // the newest ride's head-unit settings win
    if ((ride.start ?? 0) >= latest && (ride.settings.ftp || ride.settings.maxHr)) {
      latest = ride.start ?? 0;
      set.ftp = ride.settings.ftp ?? set.ftp;
      set.maxHr = ride.settings.maxHr ?? set.maxHr;
    }
  }
  const ftp = ftpFrom({ twenty: best20, hour: best60 });
  maxHrSeen = maxHrSeen === null ? null : Math.round(maxHrSeen);
  const highest = Math.max(maxHrSeen ?? 0, set.maxHr ?? 0);
  return {
    rides: rides.length,
    best20: best20 === null ? null : Math.round(best20),
    best60: best60 === null ? null : Math.round(best60),
    icuFtp,
    ftp,
    maxHrSeen,
    set,
    suggest: { ftp: icuFtp ?? ftp ?? set.ftp, maxHr: highest || null },
  };
}

/**
 * One plain sentence or two about what the rides say.
 * @param {ReturnType<typeof baselines>} b
 */
export function baselineText(b) {
  const parts = [];
  const n = `${b.rides} ride${b.rides === 1 ? '' : 's'}`;
  if (b.ftp !== null) parts.push(`${b.best60 === b.ftp ? `Best hour in ${n}: ${b.best60}` : `Best 20 minutes in ${n}: ${b.best20}`} W, so FTP about ${b.ftp} W.`);
  else parts.push(`No 20-minute stretch of power in ${n}.`);
  if (b.maxHrSeen !== null) parts.push(`Highest heart rate seen: ${b.maxHrSeen}.`);
  const set = [b.set.ftp && `FTP ${b.set.ftp} W`, b.set.maxHr && `max heart rate ${b.set.maxHr}`].filter(Boolean);
  if (set.length) parts.push(`Your Garmin is set to ${set.join(' and ')}.`);
  if (b.icuFtp && b.icuFtp !== b.ftp) parts.push(`intervals.icu has your FTP at ${b.icuFtp} W, and that one goes first.`);
  return parts.join(' ');
}
