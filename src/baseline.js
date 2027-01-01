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
import { POWER_ZONES } from './zones.js';
import { dayLabel } from './format.js';

const DAY = 86400000;
/** Within 3% either way, the rides fit FTP: our own margin, so day-to-day noise does not flag a change. */
const FIT = 0.03;

/** The app's starting values until the rider sets their own (coach-ui.js DEFAULT_ANCHORS; LESSONS: a guess shown as a fact). */
export const GUESS = { power: 200, hr: 190 };

const dateOf = (at, timeZone) => dayLabel(at, timeZone);
const setWords = (at, timeZone) => (Number.isFinite(at) ? `set ${dateOf(at, timeZone)}` : 'date not recorded');

/**
 * When a setting was last changed, in words: "set Dec 3" when Settings
 * stamped the change (coach-ui.js stampAnchor), else "no date recorded".
 * An unstamped value is never called the app's own (F-16): a rider who typed
 * a number before dates were kept, or typed the same number the app starts
 * at, has no stamp either, so the absence of one proves nothing.
 * @param {number} value @param {number|null} at @param {number|null} _guess unused, kept for callers @param {string} [timeZone]
 */
export function anchorWhen(value, at, _guess, timeZone) {
  return Number.isFinite(at) ? `set ${dateOf(at, timeZone)}` : 'no date recorded';
}

/** The best watts at one length among the rides, with its day. */
function bestAt(rides, sec) {
  let out = null;
  for (const r of rides) for (const b of r.bests ?? []) if (b.sec === sec && Number.isFinite(b.w) && b.w > 0 && (!out || b.w > out.w)) out = { w: b.w, at: r.at };
  return out;
}

/**
 * An all-out 20 minutes is about 105% of FTP (FTP is 95% of it), and Coggan's
 * threshold level starts at 91% of FTP (zones.js POWER_ZONES). An estimate
 * under 95% of that floor means the hardest stretch never reached threshold
 * for 20 minutes, so it was no all-out effort and can't speak to FTP (F-19).
 */
export const ALL_OUT_FLOOR = POWER_ZONES[3].lo * 0.95;
/** "About an hour": the trust check's own margin (trust.js ABOUT_HOUR_S, 63 min). */
const ABOUT_HOUR_MS = 3780 * 1000;
/** The next step when the rides can't confirm FTP (F-37): the test that does (sources.js ftp-estimate). */
const SETTLE = 'A 20-minute all-out test settles whether to lower it: 95% of its average is your FTP.';

/**
 * The FTP that rides show: 95% of the best 20 minutes or the best hour, whichever is higher (sources.js ftp-estimate). The one sum
 * for it (ADR 0150): kept rides and ride files both ask here. The rider's own value on intervals.icu, from Garmin, goes before it.
 * @param {{twenty?: number|null, hour?: number|null}} best average watts @returns {number|null}
 */
export const ftpFrom = ({ twenty, hour }) => Math.max(Math.round((twenty ?? 0) * 0.95), Math.round(hour ?? 0)) || null; // the one place

/**
 * @param {{ftp: number, ftpAt?: number|null, lthr?: number|null, lthrAt?: number|null, rides: {at: number, bests?: {sec: number, w: number}[]}[], now: number, timeZone?: string, today?: {np?: number|null, movingMs?: number}|null}} p
 *   rides: kept rides, today's included; today: this ride's normalized power and moving time, when there is one
 * @returns {{ftp: {text: string, answer: string, detail: string, problem: boolean, estimate: number|null, status: 'fits'|'low'|'unconfirmed'|'unknown', doubt: string|null}, lthr: {text: string}|null}}
 *   status: what the rides say; doubt: why the setting itself may be wrong (out of date, undated, or low), in words, or null
 */
export function baselineCheck({ ftp, ftpAt = null, lthr = null, lthrAt = null, rides, now, timeZone, today = null }) {
  const recent = (rides ?? []).filter((r) => r.at <= now && now - r.at <= RECENT_DAYS * DAY);
  const twenty = bestAt(recent, 1200);
  const hour = bestAt(recent, 3600);
  const fromTwenty = ftpFrom({ twenty: twenty?.w }) ?? 0;
  const fromHour = hour ? hour.w : 0;
  const estimate = ftpFrom({ twenty: twenty?.w, hour: hour?.w });
  const set = setWords(ftpAt, timeZone);
  // A new rider has never heard of FTP, so every line says what it is the first time (blind test, Dec 19: the bare word read as "the data is broken").
  const yours = `Your FTP, the power you can hold for about an hour, is ${ftp} W (${set})`;
  let text = null; // the whole line, for the accuracy list (summaries saved before the questions); else yours + answer
  let answer; // the summary's "Is my FTP still right?" in one line, its first words the verdict
  let problem = false;
  // the rule and the next step, said under the answer (sources.js ftp-estimate)
  const rule = `FTP is the power you can hold for about an hour; yours is ${ftp} W (${set}). It is checked against your rides of the last 6 weeks by TrainingPeaks' rule: 95% of your best 20 minutes, or your best hour.`;
  let detail = rule;
  let status;
  // FTP set more than 6 weeks ago may be out of date: the same 6 weeks TrainingPeaks' rule reads "recent" rides from (sources.js ftp-estimate)
  const old = Number.isFinite(ftpAt) && now - ftpAt > RECENT_DAYS * DAY;
  const undated = !Number.isFinite(ftpAt);
  // F-16: no stamp can't tell a rider's own 200 W from the app's, so say both plainly and claim neither
  const startsAt = undated && ftp === GUESS.power;
  const age = old
    ? ` ${ftp} W was set ${dateOf(ftpAt, timeZone)}, over 6 weeks ago, so it may be out of date.`
    : startsAt
      ? ` ${ftp} W has no date recorded and is also where the app starts: if you never set your FTP, a 20-minute all-out test gives your own.`
      : undated ? ` ${ftp} W has no date recorded.` : '';
  let doubt = old ? `set ${dateOf(ftpAt, timeZone)}, over 6 weeks ago` : undated ? 'no date recorded' : null;
  // the way to a real number (sources.js ftp-estimate: best recent 20 minutes x 95%, from a test)
  const test = 'A 20-minute all-out test settles it: 95% of its average is your FTP (TrainingPeaks).';
  // F-19: say which number it is, the best average or 95% of it
  const fromWhat = fromHour >= fromTwenty
    ? `your best hour in the last 6 weeks averaged ${fromHour} W`
    : `your best 20 minutes in the last 6 weeks averaged ${twenty?.w} W, and 95% of that is ${fromTwenty} W`;
  // the hardest stretch as ridden, with no FTP worked out of it, for a ride that can't speak to FTP
  const hardest = fromHour >= fromTwenty ? `Your hardest hour averaged ${fromHour} W` : `Your hardest 20 minutes averaged ${twenty?.w} W`;
  // this ride held more than the estimate for over an hour, so FTP is at least that (sources.js threshold-hour)
  const held = estimate && Number.isFinite(today?.np) && today.movingMs > ABOUT_HOUR_MS && Math.round(today.np) >= estimate ? Math.round(today.np) : null;
  if (!estimate) {
    status = 'unknown';
    answer = `Can't tell yet: no ride in the last 6 weeks had a hard 20 minutes or hour to check ${ftp} W against.${age}`;
    detail = `${rule} ${test}`;
  } else if (estimate >= ftp * (1 + FIT)) {
    problem = true;
    status = 'low';
    doubt = 'which looks low';
    const was = fromHour >= fromTwenty
      ? `you held ${hour.w} W for a whole hour on ${dateOf(hour.at, timeZone)}.`
      : `you held ${twenty.w} W for 20 minutes on ${dateOf(twenty.at, timeZone)}, which puts it nearer ${fromTwenty} W.`;
    text = `${yours} and looks low: ${was} Your zones and how hard a ride counts come from FTP, so rides now read harder than they were. You can raise it in Settings.`;
    answer = `${ftp} W looks low: ${was}`;
    detail = `${rule} Your zones and how hard a ride counts come from FTP, so rides now read harder than they were. You can raise it in Settings.`;
  } else if (estimate >= ftp * (1 - FIT)) {
    status = 'fits';
    doubt = null; // the rides just checked it, whatever its age
    answer = `Yes, ${ftp} W fits your rides: ${fromWhat}.`;
    text = `${yours} and fits your rides, so your zones should be right: ${fromWhat}.`;
  } else if (held && held >= ftp) {
    // F-19, F-37: the ride held the set FTP or more for over an hour, so FTP is at least that: the only case that
    // supports keeping it. Held 3% or more over it (FIT), the set value may itself be low
    status = 'unconfirmed';
    const over = held >= ftp * (1 + FIT);
    doubt = over ? 'which may be low' : null;
    answer = `Don't lower it: this ride held ${held} W for ${Math.round(today.movingMs / 60000)} minutes, weighted for surges, and FTP is about the most you can hold for an hour, so yours is at least ${held} W, ${held === ftp ? 'the same as' : 'above'} your ${ftp} W.${over ? ` ${ftp} W may even be set low. ${test}` : ''}`;
    detail = `${rule} A ride held longer than an hour shows FTP is at least what it held. ${test}`;
  } else if (held) {
    // F-37: a floor below the set FTP proves a floor, not the set value; say what it proves and how to settle it
    status = 'unconfirmed';
    doubt = 'not confirmed by your rides';
    const from = fromHour >= fromTwenty ? `Your best hour gives ${estimate} W` : `Your best 20 minutes gives ${estimate} W (95% of its ${twenty.w} W average)`;
    answer = `Can't confirm ${ftp} W: this ride held ${held} W for ${Math.round(today.movingMs / 60000)} minutes, weighted for surges, which proves your FTP is at least ${held} W, not that it is ${ftp} W. ${from}, which is your FTP only if you went all out. ${SETTLE}`;
    detail = `${rule} A ride held longer than an hour shows FTP is at least what it held. ${test}`;
  } else if (estimate < ftp * ALL_OUT_FLOOR) {
    // F-19: no all-out effort, so no lower number to offer
    status = 'unknown';
    answer = `Can't tell from your rides: none in the last 6 weeks had an all-out effort to check ${ftp} W against. ${hardest}, well under it.${age}`;
    detail = `${rule} An all-out 20 minutes is about 105% of FTP, so a best that never reached threshold can't move it. ${test}`;
  } else {
    // H8: never "keep" on a ride that can't confirm it; F-37: nor "don't lower it" on evidence under the set FTP,
    // so say what the rides show, that they can't confirm it, and how to settle it
    status = 'unconfirmed';
    doubt = 'not confirmed by your rides';
    answer = `Can't confirm ${ftp} W: ${fromWhat}, which is your FTP only if you went all out.${age}${startsAt ? '' : ` ${SETTLE}`}`;
    detail = `${rule} A lower number proves nothing unless the effort was all-out. If yours was, lower FTP in Settings so your zones fit. ${test}`;
  }
  text ??= `${yours}. ${answer}`;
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
