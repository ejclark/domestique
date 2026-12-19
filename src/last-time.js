/**
 * Race yourself, after the ride (research backlog idea 5, "same workout,
 * last time"; Zwift's HoloReplay races your own last effort): the last
 * saved ride of the same workout, interval by interval. Only facts from your
 * own rides, so no outside source is needed and no verdict beyond more,
 * less or the same.
 */
import { dayLabel } from './format.js';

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
  if (!c) return '';
  const day = c.day ?? dayLabel(c.at, timeZone, { weekday: true }); // the summary sets c.day in the rider's zone
  const d = c.avgDiff;
  const verdict = d > 0 ? `${d} W more on average` : d < 0 ? `${-d} W less on average` : 'the same on average';
  return `Last time on this workout (${day}): ${c.before.join(', ')} W. Today: ${c.today.join(', ')} W, ${verdict}.`;
}
