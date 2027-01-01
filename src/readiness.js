/**
 * Today's readiness from Garmin's overnight data, read through intervals.icu
 * (Eric, Dec 19: sleep and HRV as a readiness signal, to suggest a recovery
 * day vs a hard one; "Garmin curates a lot of data, we should leverage it";
 * goals: build muscle, lean out, make it fun, make the most of his time).
 *
 * Method, sourced (sources.js):
 * - 'hrv-ais': Australian Institute of Sport best-practice guide (2023):
 *   compare the 7-day rolling average of ln rMSSD (at least 3 readings in
 *   the 7 days) with the rolling 60-day average; a change is meaningful when
 *   it leaves the 60-day average plus or minus the smallest worthwhile change,
 *   0.5 x the within-athlete CV. (0.5 x CV x mean is 0.5 x SD.)
 * - 'hrv-guided': Kiviniemi et al. 2007: in an HRV-guided group, an increase
 *   or no change in HRV meant high-intensity training that day; a clear
 *   decrease meant low intensity or rest.
 * The 14-reading floor for a 60-day baseline is our own, and says so.
 * Pure: wellness days in, numbers and words out.
 */
import { daysAgo } from './day.js';
import { hoursMinutes, isoDayLabel } from './format.js';

const MIN_BASELINE = 14; // our own floor: fewer readings than this and there is no "normal" yet
const MIN_WEEK = 3; // AIS: at least 3 readings in the 7 days
const PAIR_FLOOR = 10; // our own floor before readiness is compared with how rides went

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
/** The rider's last n calendar days (today included, future rows ignored) that carry this field. */
export const within = (days, field, n, now) => days.filter((d) => { const ago = daysAgo(d.day, now); return d[field] && ago >= 0 && ago < n; });

/**
 * Wellness rows as intervals.icu sends them (field names confirmed by the live check, Dec 19).
 * @returns {{day: string, hrv: number|null, rhr: number|null, sleepSecs: number|null, sleepScore: number|null}[]}
 */
export function parseWellness(json) {
  const num = (v) => (Number.isFinite(v) && v > 0 ? v : null);
  return (Array.isArray(json) ? json : [])
    .filter((d) => typeof d?.id === 'string' && /^\d{4}-\d\d-\d\d$/.test(d.id))
    .map((d) => ({ day: d.id, hrv: num(d.hrv), rhr: num(d.restingHR), sleepSecs: num(d.sleepSecs), sleepScore: num(d.sleepScore) }))
    .sort((a, b) => a.day.localeCompare(b.day));
}

/**
 * Where this week's HRV sits against your normal range.
 * @param {ReturnType<typeof parseWellness>} days @param {number} now the moment itself; its day is the rider's own
 * @returns {{state: 'below'|'normal'|'above'|'thin', week: number|null, usual: number|null, low: number|null, high: number|null, readings: number}}
 */
export function hrvState(days, now) {
  const week = within(days, 'hrv', 7, now);
  const base = within(days, 'hrv', 60, now);
  if (week.length < MIN_WEEK || base.length < MIN_BASELINE) return { state: 'thin', week: null, usual: null, low: null, high: null, readings: base.length };
  const lnWeek = mean(week.map((d) => Math.log(d.hrv)));
  const lnBase = base.map((d) => Math.log(d.hrv));
  const m = mean(lnBase);
  const swc = 0.5 * sd(lnBase);
  const EPS = 1e-9; // a flat baseline has no spread: only a real difference leaves it
  const state = lnWeek < m - swc - EPS ? 'below' : lnWeek > m + swc + EPS ? 'above' : 'normal';
  const ms = (x) => Math.round(Math.exp(x));
  return { state, week: ms(lnWeek), usual: ms(m), low: ms(m - swc), high: ms(m + swc), readings: base.length };
}

const hm = hoursMinutes;

const SHORT_ABS = 6 * 3600; // our own floor: a full hour under the 7 h line Walsh 2021 uses for sleep problems
const SHORT_REL = 3600; // our own: an hour under your usual counts as short too (Walsh 2021: individualise)

/**
 * Last night's sleep against your own usual (30-day median). Source 'sleep-athlete' (sources.js).
 * @returns {{secs: number, score: number|null, usual: number|null, short: boolean}|null} null without a reading last night
 */
export function sleepLastNight(days, now) {
  const [last] = within(days, 'sleepSecs', 1, now);
  if (!last) return null;
  const prior = within(days, 'sleepSecs', 30, now).filter((d) => d !== last).map((d) => d.sleepSecs).sort((a, b) => a - b);
  const usual = prior.length >= MIN_BASELINE ? prior[Math.floor(prior.length / 2)] : null;
  const short = last.sleepSecs < SHORT_ABS || (usual !== null && last.sleepSecs <= usual - SHORT_REL);
  return { secs: last.sleepSecs, score: last.sleepScore, usual, short };
}

/**
 * The day's call from HRV and last night's sleep (P-115, Dec 19: four blind riders doubted "hard
 * session is fine" after 5 h 40 min of sleep). Low HRV means easy or rest whatever the sleep; HRV in
 * range with short sleep means moderate.
 * @returns {{call: 'easy'|'moderate'|'hard', words: string, state: 'under'|'on'}|null} null without a normal HRV range
 */
export function dayCall(days, now) {
  const h = hrvState(days, now);
  if (h.state === 'thin') return null;
  if (h.state === 'below') return { call: 'easy', words: 'Easy ride or rest', state: 'under' };
  if (sleepLastNight(days, now)?.short) return { call: 'moderate', words: 'Moderate session', state: 'under' };
  return { call: 'hard', words: 'Hard session is fine', state: 'on' };
}

/**
 * The readiness lines for the screen.
 * @param {ReturnType<typeof parseWellness>} days @param {number} now @param {number} ridesWithPower rides with power in the same 90 days
 * @returns {{head: string, lines: string[], state: string}|null} null when there is no wellness data at all
 */
export function readinessView(days, now, ridesWithPower = 0) {
  if (!days.length) return null;
  const h = hrvState(days, now);
  // Blind round Dec 19 (variants A sentence, B verdict first; 4 riders, 16/16 right): B's verdict headline
  // made "hard or easy" a glance; A's range-next-to-value read faster. Both stumbled on "our own floor".
  let head;
  const hrvLine = [];
  const call = dayCall(days, now);
  const sl = sleepLastNight(days, now);
  if (h.state === 'thin') head = `No suggestion yet: Domestique needs ${MIN_BASELINE} HRV readings in 60 days to learn your normal range (a minimum we set), and has ${h.readings}.`;
  else if (h.state === 'below') {
    head = 'Suggested today: an easy ride or rest.';
    hrvLine.push(`HRV: your last 7 days average ${h.week} ms, below your normal range of ${h.low} to ${h.high}. In an HRV-guided training study, a drop like this meant an easy day or rest.`);
  } else {
    // Blind round Dec 19 (A moderate vs B "hard but short"; 4 riders, all right): "hard is fine" beside
    // 5 h 40 min read as a contradiction, and "a hard session was on" under a moderate headline did too.
    head = call.call === 'moderate' ? `Suggested today: a moderate session (steady, no hard intervals), since you slept ${hm(sl.secs)}.`
      : sl ? 'Suggested today: a hard session is fine.' : "Suggested today: a hard session is fine by your HRV. Last night's sleep hasn't come in yet, so it isn't counted.";
    hrvLine.push(call.call === 'moderate'
      ? `HRV: your last 7 days average ${h.week} ms, ${h.state === 'above' ? 'above' : 'in'} your normal range of ${h.low} to ${h.high}. On its own that would allow a hard session; last night's short sleep is why today is moderate.`
      : `HRV: your last 7 days average ${h.week} ms, ${h.state === 'above' ? 'above' : 'in'} your normal range of ${h.low} to ${h.high}. In an HRV-guided training study, that meant a hard session was on.`);
  }
  const lines = [...hrvLine];
  const last = [...days].reverse().find((d) => d.sleepSecs && daysAgo(d.day, now) >= 0);
  if (last) lines.push(`Sleep ${sl ? 'last night' : `on ${isoDayLabel(last.day)}`}: ${hm(last.sleepSecs)}${last.sleepScore ? `, score ${last.sleepScore}` : ''}${sl?.usual ? `; your usual is ${hm(sl.usual)}` : ''}.${sl || call?.call === 'hard' ? '' : " Last night's hasn't come in yet."}`); // a hard day's headline has said so
  const rhrWeek = within(days, 'rhr', 7, now).map((d) => d.rhr);
  const rhrBase = within(days, 'rhr', 60, now).map((d) => d.rhr);
  if (rhrWeek.length >= MIN_WEEK && rhrBase.length >= MIN_BASELINE) lines.push(`Resting heart rate: your last 7 days average ${Math.round(mean(rhrWeek))} bpm, usual ${Math.round(mean(rhrBase))}.`);
  lines.push(ridesWithPower >= PAIR_FLOOR
    ? `Compared with how your rides went: coming next, with ${ridesWithPower} rides with power to learn from.`
    : `Not yet compared with how your rides went: that needs ${PAIR_FLOOR} rides with power (a minimum we set), and there are ${ridesWithPower} in the last 90 days.`);
  // Start screen (placement round Dec 19, variant D won 6.5): the verdict plus HRV and sleep on one closed line,
  // the HRV, sleep and resting HR lines one tap away. No line when there is no normal range yet: that isn't a daily answer.
  let glance = null;
  if (h.state !== 'thin') {
    const slept = !sl ? "last night's sleep not in yet" : call.call === 'moderate' ? `short sleep ${hm(sl.secs)}` : `slept ${hm(sl.secs)}`;
    glance = { summary: `${call.words} · HRV ${{ below: 'low', normal: 'normal', above: 'high' }[h.state]}, ${slept}`, lines: lines.filter((l) => !/rides with power/.test(l)) };
  }
  return { head, lines, state: h.state, glance };
}
