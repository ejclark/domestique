/**
 * Am I getting fitter? One plain line at the top of past rides (F-45,
 * held-out v2: the list showed load and minutes per ride but no sign of
 * fitness over time).
 *
 * Two signs, in this order:
 * 1. Heart rate at the same steady power (hr-at-power.js, saved with each
 *    ride as `hrAt`). Buchheit 2014: a lower heart rate at the same work is
 *    linked to better fitness; day to day it varies by about 3%, so a change
 *    under that is called "about the same"; a higher one "doesn't necessarily
 *    indicate decreased performance capacity" (heat and hydration count).
 * 2. Else the same workout's watts per interval, first run against latest.
 *    Watts are stated, with no verdict word: no source gives a threshold for
 *    a meaningful change (LESSONS: a verdict word costs more than its number).
 *
 * Fitness changes over weeks, not days, so a sign needs 3 rides at least,
 * the first and last 14 days or more apart (our rule), within the last 90 days.
 * Otherwise the line says there aren't enough rides yet, and what it takes.
 */
import { NOISE_PCT } from './hr-at-power.js';
import { dayLabel } from './format.js';

export const MIN_RIDES = 3;
export const MIN_SPAN_DAYS = 14;
export const WINDOW_DAYS = 90;
const DAY = 86400000;

export const NOT_ENOUGH = `Not enough rides yet to tell if you’re getting fitter. It takes the same workout ${MIN_RIDES} times, or 5 steady minutes at the same power ${MIN_RIDES} times with heart rate, over ${MIN_SPAN_DAYS} days or more.`;

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const spanOk = (list) => list.length >= MIN_RIDES && list[list.length - 1].at - list[0].at >= MIN_SPAN_DAYS * DAY;

/**
 * The fitness sign from past rides.
 * @param {{id: number, sum: {hrAt?: Record<string, number>, plan?: string|null, intervals?: number[]}}[]} rides any order
 * @param {number} now
 * @returns {null | {kind: 'none'} | {kind: 'hr', watts: number, first: {at: number, hr: number}, last: {at: number, hr: number}, rides: number, pct: number}
 *   | {kind: 'workout', plan: string, first: {at: number, w: number}, last: {at: number, w: number}, rides: number, diff: number}}
 *   null with no rides at all
 */
export function fitnessTrend(rides, now) {
  if (!rides?.length) return null;
  const recent = rides.filter((r) => r.id <= now && now - r.id <= WINDOW_DAYS * DAY).sort((a, b) => a.id - b.id);
  // 1. heart rate at the same steady power: the power held on the most rides wins, then the higher power
  const byWatts = {};
  for (const r of recent) for (const [k, hr] of Object.entries(r.sum?.hrAt ?? {})) if (Number.isFinite(hr) && hr > 0) (byWatts[k] ??= []).push({ at: r.id, hr });
  let hr = null;
  for (const [k, list] of Object.entries(byWatts)) {
    if (!spanOk(list)) continue;
    if (!hr || list.length > hr.rides || (list.length === hr.rides && Number(k) > hr.watts)) {
      const first = list[0];
      const last = list[list.length - 1];
      hr = { kind: 'hr', watts: Number(k), first, last, rides: list.length, pct: Math.round(((last.hr - first.hr) / first.hr) * 1000) / 10 };
    }
  }
  if (hr) return hr;
  // 2. the same workout, first run against latest
  const byPlan = {};
  for (const r of recent) if (r.sum?.plan && r.sum.intervals?.length) (byPlan[r.sum.plan] ??= []).push({ at: r.id, w: Math.round(mean(r.sum.intervals)) });
  let wk = null;
  for (const [plan, list] of Object.entries(byPlan)) {
    // the workout ridden most wins; a tie goes to the one ridden last
    if (!spanOk(list) || (wk && (list.length < wk.rides || (list.length === wk.rides && list[list.length - 1].at <= wk.last.at)))) continue;
    const first = list[0];
    const last = list[list.length - 1];
    wk = { kind: 'workout', plan, first, last, rides: list.length, diff: last.w - first.w };
  }
  return wk ?? { kind: 'none' };
}

/** From here on a break is worth a line of its own, and from two weeks a word on what it does. */
const GAP_DAYS = 7;
const LONG_GAP_DAYS = 14;

/**
 * How long since the last ride, said first, so a rider coming back doesn't
 * have to count (round 12: 4 of 4 asked for it). From two weeks it adds what
 * a break does, in the review's own scope (sources.js detraining: highly
 * trained athletes, within 4 weeks of too little training), and that this
 * list can't measure it; the easy first ride is our suggestion. "Here",
 * since rides kept elsewhere aren't in this list.
 * @param {{id: number}[]} rides any order @param {number} now @param {string} [timeZone]
 * @returns {string} '' with no rides or a break under a week
 */
export function gapText(rides, now, timeZone) {
  const last = Math.max(...(rides ?? []).map((r) => r.id).filter((id) => id <= now));
  const days = Math.floor((now - last) / DAY);
  if (!Number.isFinite(last) || days < GAP_DAYS) return '';
  const weeks = Math.floor(days / 7);
  const since = `${weeks} week${weeks === 1 ? '' : 's'} since your last ride here (${dayLabel(last, timeZone, { weekday: true })}).`;
  return days < LONG_GAP_DAYS ? since : `${since} Start back easy, like the 30 min recovery spin: some fitness fades in a break, though these rides can\u2019t show how much of yours did (in highly trained athletes it drops within 4 weeks, Mujika and Padilla).`;
}

/**
 * The line, plain words first.
 * @param {ReturnType<typeof fitnessTrend>} t  @param {string} [timeZone]
 * @returns {string} '' with no rides
 */
export function trendText(t, timeZone) {
  if (!t) return '';
  if (t.kind === 'none') return NOT_ENOUGH;
  const day = (at) => dayLabel(at, timeZone);
  const when = `${day(t.first.at)} to ${day(t.last.at)}, ${t.rides} rides`;
  if (t.kind === 'hr') {
    const at = `at a steady ${t.watts} W your heart rate`;
    if (Math.abs(t.pct) < NOISE_PCT) return `About the same fitness: ${at} was ${t.first.hr} then ${t.last.hr} (${when}). Day to day it varies by about 3%, so this is within that.`;
    if (t.pct < 0) return `Getting fitter: ${at} fell from ${t.first.hr} to ${t.last.hr} (${when}). A lower heart rate at the same power is a sign of better fitness (Buchheit).`;
    return `No sign of getting fitter yet: ${at} rose from ${t.first.hr} to ${t.last.hr} (${when}). Higher alone doesn’t mean less fit; heat and hydration raise it too (Buchheit).`;
  }
  const lead = t.diff > 0 ? 'More power' : t.diff < 0 ? 'Less power' : 'Same power';
  const by = t.diff === 0 ? 'the same watts per interval' : `${Math.abs(t.diff)} W ${t.diff > 0 ? 'more' : 'less'} per interval`;
  return `${lead} on the same workout: ${by} on ${t.plan} ${t.diff === 0 ? 'as' : 'than'} your first run (${t.first.w} W to ${t.last.w} W, ${when}).`;
}
