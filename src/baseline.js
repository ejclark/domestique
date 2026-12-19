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

/** The app's starting values until the rider sets their own (coach-ui.js DEFAULT_ANCHORS; LESSONS: a guess shown as a fact). */
export const GUESS = { power: 200, hr: 190 };

const dateOf = (at, timeZone) => new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone });
const setWords = (at, timeZone) => (Number.isFinite(at) ? `set ${dateOf(at, timeZone)}` : 'date not recorded');

/**
 * When a setting was last changed, in words: "set Dec 3", "the app's starting
 * value, no change recorded" (the default value, with no edit stamped; a rider
 * who typed the same number before dates were kept reads the same), or "no
 * date recorded".
 * @param {number} value @param {number|null} at @param {number|null} guess the default, if any @param {string} [timeZone]
 */
export function anchorWhen(value, at, guess, timeZone) {
  if (Number.isFinite(at)) return `set ${dateOf(at, timeZone)}`;
  return value === guess ? "the app's starting value, no change recorded" : 'no date recorded';
}

/** The best watts at one length among the rides, with its day. */
function bestAt(rides, sec) {
  let out = null;
  for (const r of rides) for (const b of r.bests ?? []) if (b.sec === sec && Number.isFinite(b.w) && b.w > 0 && (!out || b.w > out.w)) out = { w: b.w, at: r.at };
  return out;
}

/**
 * @param {{ftp: number, ftpAt?: number|null, lthr?: number|null, lthrAt?: number|null, rides: {at: number, bests?: {sec: number, w: number}[]}[], now: number, timeZone?: string}} p
 *   rides: kept rides, today's included
 * @returns {{ftp: {text: string, answer: string, detail: string, problem: boolean, estimate: number|null, status: 'fits'|'low'|'unconfirmed'|'unknown', doubt: string|null}, lthr: {text: string}|null}}
 *   status: what the rides say; doubt: why the setting itself may be wrong (a guess, out of date, undated, or low), in words, or null
 */
export function baselineCheck({ ftp, ftpAt = null, lthr = null, lthrAt = null, rides, now, timeZone }) {
  const recent = (rides ?? []).filter((r) => r.at <= now && now - r.at <= RECENT_DAYS * DAY);
  const twenty = bestAt(recent, 1200);
  const hour = bestAt(recent, 3600);
  const fromTwenty = twenty ? Math.round(twenty.w * 0.95) : 0;
  const fromHour = hour ? hour.w : 0;
  const estimate = Math.max(fromTwenty, fromHour) || null;
  const set = setWords(ftpAt, timeZone);
  // A new rider has never heard of FTP, so every line says what it is the first time (blind test, Dec 19: the bare word read as "the data is broken").
  const yours = `Your FTP, the power you can hold for about an hour, is ${ftp} W (${set})`;
  let text;
  let answer; // the summary's "Is my FTP still right?" in one line, its first words the verdict
  let problem = false;
  // the rule and the next step, said under the answer (sources.js ftp-estimate)
  const rule = `FTP is the power you can hold for about an hour; yours is ${ftp} W (${set}). It is checked against your rides of the last 6 weeks by TrainingPeaks' rule: 95% of your best 20 minutes, or your best hour.`;
  let detail = rule;
  let status;
  // Is the setting itself in doubt, whatever this ride says? A guess, a setting over 6 weeks old, or one with no date
  const guess = !Number.isFinite(ftpAt) && ftp === GUESS.power;
  // FTP set more than 6 weeks ago may be out of date: the same 6 weeks TrainingPeaks' rule reads "recent" rides from (sources.js ftp-estimate)
  const old = Number.isFinite(ftpAt) && now - ftpAt > RECENT_DAYS * DAY;
  const age = guess ? `${ftp} W is the app's starting value, not yours` : old ? `it may be out of date: ${ftp} W was set ${dateOf(ftpAt, timeZone)}, over 6 weeks ago` : !Number.isFinite(ftpAt) ? `${ftp} W has no date recorded` : null;
  let doubt = guess ? "the app's starting value, no change recorded" : old ? `set ${dateOf(ftpAt, timeZone)}, over 6 weeks ago` : !Number.isFinite(ftpAt) ? 'no date recorded' : null;
  // the way to a real number (sources.js ftp-estimate: best recent 20 minutes x 95%, from a test)
  const test = 'A 20-minute all-out test settles it: 95% of its average is your FTP (TrainingPeaks).';
  if (!estimate) {
    status = 'unknown';
    text = `${yours}, and your zones are set from it. No ride in the last 6 weeks had a hard 20 minutes or hour to check it against.`;
    answer = age
      ? `Can't tell, and ${age}: no ride in the last 6 weeks had a hard 20 minutes or hour to check it against.`
      : `Can't tell yet: no ride in the last 6 weeks had a hard 20 minutes or hour to check ${ftp} W against.`;
    detail = `${rule} ${test}`;
  } else if (estimate >= ftp * (1 + FIT)) {
    problem = true;
    status = 'low';
    doubt = 'which looks low';
    const held = fromHour >= fromTwenty
      ? `you held ${hour.w} W for a whole hour on ${dateOf(hour.at, timeZone)}.`
      : `you held ${twenty.w} W for 20 minutes on ${dateOf(twenty.at, timeZone)}, which puts it nearer ${fromTwenty} W.`;
    text = `${yours} and looks low: ${held} Your zones and how hard a ride counts come from FTP, so rides now read harder than they were. You can raise it in Settings.`;
    answer = `${ftp} W looks low: ${held}`;
    detail = `${rule} Your zones and how hard a ride counts come from FTP, so rides now read harder than they were. You can raise it in Settings.`;
  } else if (estimate >= ftp * (1 - FIT)) {
    const how = fromHour >= fromTwenty ? `your best hour in the last 6 weeks is ${fromHour} W` : `95% of your best 20 minutes in the last 6 weeks is ${fromTwenty} W`;
    status = 'fits';
    doubt = null; // the rides just checked it, whatever its age
    text = `${yours} and fits your rides, so your zones should be right: ${how}.`;
    answer = `Yes, ${ftp} W fits your rides: ${how}.`;
  } else {
    const hardest = `your hardest ${fromHour >= fromTwenty ? 'hour' : '20 minutes'} in the last 6 weeks points to ${estimate} W, which means FTP has dropped only if you went all out.`;
    text = `${yours}. Your hardest ${fromHour >= fromTwenty ? 'hour' : '20 minutes'} in the last 6 weeks points to ${estimate} W, which means FTP has dropped only if you went all out. If you did, lower it in Settings so your zones fit.`;
    // H8: never "keep" on a ride that can't confirm it; don't lower it from one ride either (review overrule), so say both
    status = 'unconfirmed';
    answer = guess ? `Not confirmed: ${age}. Your hardest ${fromHour >= fromTwenty ? 'hour' : '20 minutes'} in the last 6 weeks points to ${estimate} W, which is your FTP only if you went all out.` : age ? `Don't lower it yet, but ${age}. ${hardest[0].toUpperCase()}${hardest.slice(1)}` : `Don't lower it yet: ${hardest}`;
    detail = `${rule} A lower number proves nothing unless the effort was all-out. If yours was, lower FTP in Settings so your zones fit. ${test}`;
  }
  const hr = lthr > 0 ? { text: `Threshold heart rate, the heart rate you can hold for about an hour, is ${lthr} bpm (${setWords(lthrAt, timeZone)}).` } : null;
  return { ftp: { text, answer, detail, problem, estimate, status, doubt }, lthr: hr };
}

/**
 * Record the day FTP, threshold heart rate or max heart rate was changed, so
 * the summary can say how old the number behind it is.
 * @param {Record<string, number>} at @param {string} key @param {number} now
 */
export function stampAnchor(at, key, now) {
  if (key === 'power' || key === 'lthr' || key === 'hr') at[key] = now;
  return at;
}
