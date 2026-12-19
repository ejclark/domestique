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

const DAY = 86400000;
const MIN_BASELINE = 14; // our own floor: fewer readings than this and there is no "normal" yet
const MIN_WEEK = 3; // AIS: at least 3 readings in the 7 days
const PAIR_FLOOR = 10; // our own floor before readiness is compared with how rides went

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
const dayOf = (iso) => Date.parse(`${iso}T12:00:00Z`);
/** Days in the last n (today included, future rows ignored) that carry this field. */
const within = (days, field, n, now) => days.filter((d) => d[field] && dayOf(d.day) > now - n * DAY && dayOf(d.day) <= now);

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
 * @param {ReturnType<typeof parseWellness>} days @param {number} now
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

const hm = (secs) => { const min = Math.round(secs / 60); return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`; };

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
  if (h.state === 'thin') head = `No suggestion yet: Domestique needs ${MIN_BASELINE} HRV readings in 60 days to learn your normal range (a minimum we set), and has ${h.readings}.`;
  else if (h.state === 'below') {
    head = 'Suggested today: an easy ride or rest.';
    hrvLine.push(`HRV: this week's average ${h.week} ms, below your normal range of ${h.low} to ${h.high}. In an HRV-guided training study, a drop like this meant an easy day or rest.`);
  } else {
    head = 'Suggested today: a hard session is fine.';
    hrvLine.push(`HRV: this week's average ${h.week} ms, ${h.state === 'above' ? 'above' : 'in'} your normal range of ${h.low} to ${h.high}. In an HRV-guided training study, that meant a hard session was on.`);
  }
  const lines = [...hrvLine];
  const last = [...days].reverse().find((d) => d.sleepSecs);
  if (last) lines.push(`Sleep ${last.day === new Date(now).toISOString().slice(0, 10) ? 'last night' : `on ${new Date(dayOf(last.day)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`}: ${hm(last.sleepSecs)}${last.sleepScore ? `, score ${last.sleepScore}` : ''}.`);
  const rhrWeek = within(days, 'rhr', 7, now).map((d) => d.rhr);
  const rhrBase = within(days, 'rhr', 60, now).map((d) => d.rhr);
  if (rhrWeek.length >= MIN_WEEK && rhrBase.length >= MIN_BASELINE) lines.push(`Resting heart rate: this week's average ${Math.round(mean(rhrWeek))} bpm, usual ${Math.round(mean(rhrBase))}.`);
  lines.push(ridesWithPower >= PAIR_FLOOR
    ? `Compared with how your rides went: coming next, with ${ridesWithPower} rides with power to learn from.`
    : `Not yet compared with how your rides went: that needs ${PAIR_FLOOR} rides with power (a minimum we set), and there are ${ridesWithPower} in the last 90 days.`);
  // Start screen (placement round Dec 19, variant D won 6.5): the verdict plus HRV and sleep on one closed line,
  // the HRV, sleep and resting HR lines one tap away. No line when there is no normal range yet: that isn't a daily answer.
  let glance = null;
  if (h.state !== 'thin') {
    const today = new Date(now).toISOString().slice(0, 10);
    const slept = last?.day === today ? `, slept ${hm(last.sleepSecs)}` : '';
    const verdict = h.state === 'below' ? 'Easy ride or rest' : 'Hard session is fine';
    glance = { summary: `${verdict} · HRV ${{ below: 'low', normal: 'normal', above: 'high' }[h.state]}${slept}`, lines: lines.filter((l) => !/rides with power/.test(l)) };
  }
  return { head, lines, state: h.state, glance };
}
