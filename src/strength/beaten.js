/**
 * The lifts he beat, for the top of Your progress: the soonest thing that is true. "45 lb × 10, last time 8" can be said after a
 * lift's second workout, weeks before anything about growing can. Pure, from the saved rows; what last time was is last-time.js.
 */
import { EXERCISES } from './library.js';
import { worth } from './lift-trend.js';
import { againstLast } from './last-time.js';

/** Shown at most. */
export const SHOW = 3;
/** Older than this and it is no news, days. */
const FRESH = 14;
const DAY_MS = 86400000;

/**
 * More weight for so few reps that it is less work done is the plan's step up, not a beat: it has to be worth more, set against set.
 * @param {object[]} rows saved workouts with their sets (lift-rows.js), any order @param {number} now
 * @returns {{at: number|null, beats: {ex: string, load: string, did: {weight: number, reps: number}, last: {weight: number, reps: number}}[], tried: number, workouts: number}}
 *   the latest workout that beat something, its best first; tried: lifts with a last time in the workouts looked at; workouts: how many those were
 */
export function beaten(rows, now) {
  const done = rows.filter((r) => !r.discarded && r.log?.length && r.at <= now).toSorted((a, b) => b.at - a.at);
  let [tried, workouts] = [0, 0];
  for (const r of done.filter((x) => now - x.at < FRESH * DAY_MS)) {
    const pairs = againstLast(done, r.log, r).filter((p) => EXERCISES[p.ex]);
    if (pairs.length) { tried += pairs.length; workouts += 1; }
    const more = (p) => worth(p.ex, p.did) / worth(p.ex, p.last) - 1;
    const beats = pairs.filter((p) => p.beat && more(p) > 0).toSorted((a, b) => more(b) - more(a));
    if (beats.length) return { at: r.at, beats: beats.map(({ ex, did, last: { weight, reps } }) => ({ ex, load: EXERCISES[ex].load, did, last: { weight, reps } })), tried, workouts };
  }
  return { at: null, beats: [], tried, workouts };
}
