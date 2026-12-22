/**
 * Race yourself, after the ride (research backlog idea 5, "same workout,
 * last time"; Zwift's HoloReplay races your own last effort): the last
 * saved ride of the same workout, interval by interval. Only facts from your
 * own rides, so no outside source is needed and no verdict beyond more,
 * less or the same.
 */
import { dayLabel } from './format.js';

/**
 * The comparison the summary shows, always with an answer (an after-ride
 * question left silent sent riders hunting, round 12): the last run with as
 * many intervals; else, when either ride was cut short, the intervals both
 * did, first against first (`of` says how many); else, with no earlier run,
 * `{first: true}` so the summary can say there is nothing to compare yet
 * (`unread` when an earlier run saved no interval watts, so it isn't called the first).
 * @param {Parameters<typeof lastTime>[0]} today @param {Parameters<typeof lastTime>[1]} past
 * @returns {ReturnType<typeof lastTime> | (ReturnType<typeof lastTime> & {of: number}) | {first: true, unread?: true} | null} null with no workout or no finished interval
 */
export function lastRunOf(today, past) {
  if (!today?.plan || !today.intervals?.length) return null;
  const whole = lastTime(today, past);
  if (whole) return whole;
  const prev = past.filter((r) => r.plan === today.plan && r.intervals?.length).sort((a, b) => b.at - a.at)[0];
  if (!prev) return past.some((r) => r.plan === today.plan) ? { first: true, unread: true } : { first: true };
  const of = Math.min(prev.intervals.length, today.intervals.length);
  const cut = (r) => ({ ...r, intervals: r.intervals.slice(0, of) });
  return { ...lastTime(cut(today), [cut(prev)]), of };
}

/**
 * How today went against last time, in one sentence for the summary's answer.
 * @param {ReturnType<typeof lastRunOf>} c @param {string} day the earlier ride's day, in the rider's zone
 */
export function againstLast(c, day) {
  if (!c) return '';
  if (c.unread) return 'Your earlier run of this workout saved no interval watts, so there is nothing to compare yet.';
  if (c.first) return 'First time on this workout, so there is no last time to compare with yet.';
  const d = c.avgDiff;
  const per = d === 0 ? 'the same per interval as' : `${Math.abs(d)} W ${d > 0 ? 'more' : 'less'} per interval than`;
  const s = c.of ? `over the first ${c.of === 1 ? 'interval' : c.of}, ${c.of === 1 ? per.replace(' per interval', '') : per}` : per;
  return `${s[0].toUpperCase()}${s.slice(1)} last time (${day}).`;
}

/**
 * The most recent past ride of the same workout with the same number of
 * intervals, and today's difference on each, or null.
 * @param {{plan: string|null, intervals: number[]}} today interval average watts, in order
 * @param {{at: number, plan?: string|null, intervals?: number[]}[]} past
 */
export function lastTime(today, past) {
  if (!today?.plan || !today.intervals?.length) return null;
  const n = today.intervals.length;
  const prev = past
    .filter((r) => r.plan === today.plan && r.intervals?.length === n)
    .sort((a, b) => b.at - a.at)[0];
  if (!prev) return null;
  const diffs = today.intervals.map((w, i) => w - prev.intervals[i]);
  return { at: prev.at, before: prev.intervals, today: today.intervals, diffs, avgDiff: Math.round(diffs.reduce((a, b) => a + b, 0) / n) };
}

/** The summary's line. @param {ReturnType<typeof lastTime>} c @param {string} [timeZone] */
export function lastTimeText(c, timeZone) {
  if (!c || c.first) return '';
  const day = c.day ?? dayLabel(c.at, timeZone, { weekday: true }); // the summary sets c.day in the rider's zone
  const d = c.avgDiff;
  const verdict = d > 0 ? `${d} W more on average` : d < 0 ? `${-d} W less on average` : 'the same on average';
  return `Last time on this workout (${day}${c.of ? `, first ${c.of}` : ''}): ${c.before.join(', ')} W. Today: ${c.today.join(', ')} W, ${verdict}.`;
}
