/**
 * Are the baselines right? (Eric, Dec 19: power zones off FTP measure a
 * workout well "as long as your baseline capabilities are known and
 * accurate"; FTP rises with training and falls with detraining.)
 *
 * Each threshold shows the day it was set. FTP is checked against your own
 * rides of the last 6 weeks by TrainingPeaks' rule (sources.js ftp-estimate):
 * best recent 20 minutes x 95%, or best 45 to 60 minutes. A higher estimate
 * says FTP may be set low; a lower one proves nothing unless the effort was
 * all-out, and the line says so rather than guess.
 */
import { RECENT_DAYS } from './power-curve.js';

const DAY = 86400000;
/** Within 3% either way, the rides fit FTP: our own margin, so day-to-day noise does not flag a change. */
const FIT = 0.03;

const dateOf = (at, timeZone) => new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone });
const setWords = (at, timeZone) => (Number.isFinite(at) ? `set ${dateOf(at, timeZone)}` : 'date not recorded');

/** The best watts at one length among the rides, with its day. */
function bestAt(rides, sec) {
  let out = null;
  for (const r of rides) for (const b of r.bests ?? []) if (b.sec === sec && Number.isFinite(b.w) && b.w > 0 && (!out || b.w > out.w)) out = { w: b.w, at: r.at };
  return out;
}

/**
 * @param {{ftp: number, ftpAt?: number|null, lthr?: number|null, lthrAt?: number|null, rides: {at: number, bests?: {sec: number, w: number}[]}[], now: number, timeZone?: string}} p
 *   rides: kept rides, today's included
 * @returns {{ftp: {text: string, problem: boolean, estimate: number|null}, lthr: {text: string}|null}}
 */
export function baselineCheck({ ftp, ftpAt = null, lthr = null, lthrAt = null, rides, now, timeZone }) {
  const recent = (rides ?? []).filter((r) => r.at <= now && now - r.at <= RECENT_DAYS * DAY);
  const twenty = bestAt(recent, 1200);
  const hour = bestAt(recent, 3600);
  const fromTwenty = twenty ? Math.round(twenty.w * 0.95) : 0;
  const fromHour = hour ? hour.w : 0;
  const estimate = Math.max(fromTwenty, fromHour) || null;
  const set = setWords(ftpAt, timeZone);
  let text;
  let problem = false;
  if (!estimate) {
    text = `FTP ${ftp} W (${set}); no hard 20-minute or hour effort in the last 6 weeks to check it against.`;
  } else if (estimate >= ftp * (1 + FIT)) {
    problem = true;
    text = fromHour >= fromTwenty
      ? `Your FTP may be set low: you held ${hour.w} W for an hour on ${dateOf(hour.at, timeZone)}, above your FTP of ${ftp} W (${set}).`
      : `Your FTP may be set low: you held ${twenty.w} W for 20 min on ${dateOf(twenty.at, timeZone)}, and 95% of that is ${fromTwenty} W, above your FTP of ${ftp} W (${set}).`;
  } else {
    const how = fromHour >= fromTwenty ? `your best hour in 6 weeks is ${fromHour} W` : `95% of your best 20 min in 6 weeks is ${fromTwenty} W`;
    text = estimate >= ftp * (1 - FIT)
      ? `FTP ${ftp} W (${set}) fits your rides: ${how}.`
      : `FTP ${ftp} W (${set}): your hardest ${fromHour >= fromTwenty ? 'hour' : '20 min'} in 6 weeks gives ${estimate} W, which shows FTP has dropped only if that was all-out.`;
  }
  const hr = lthr > 0 ? { text: `Threshold heart rate ${lthr} bpm (${setWords(lthrAt, timeZone)}).` } : null;
  return { ftp: { text, problem, estimate }, lthr: hr };
}

/**
 * Record the day FTP or threshold heart rate was changed (max heart rate is
 * not a threshold the rides check). @param {Record<string, number>} at @param {string} key @param {number} now
 */
export function stampAnchor(at, key, now) {
  if (key === 'power' || key === 'lthr') at[key] = now;
  return at;
}
