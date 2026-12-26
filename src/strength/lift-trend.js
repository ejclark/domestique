/**
 * Is a lift going up? Worked out from what a lifter really did, set by set, so that a lighter weight for far more reps isn't
 * read as a step back and one bad night isn't read as a stall. Pure; finish-line.js puts it into words.
 *
 * A workout's level for a lift is the average of its three best sets on one scale: the load times (1 + reps / 30), Epley's
 * estimate, as the finish page has it (finish/climb.js), with what a leg lift carries of the lifter added to the number on
 * the dumbbell: a split squat from 10 lb x 5 to 8 lb x 16 went up, and by the dumbbell alone it went down.
 *
 * Our own rules, tuned on made-up seasons (tools/season/fair.mjs), not from a study:
 *   up      its last two workouts are 3% or more over its first
 *   stalled no better set of workouts in four: no new best, and its last two no higher than the two before those four. Never where
 *           they simply stopped at the top of the reps asked for: that says what the plan asked, not what they could do
 */
import { EXERCISES } from './library.js';

/** This many workouts of a lift in a row without a better one is a stall; it takes one more before them to compare with. */
export const STALL = 4;
/** Up is at least this much over the first time: about one more rep. */
export const UP = 0.03;
/** About what a leg lift carries of the lifter, pounds in all. A guess for anyone; with half or double of it the page is wrong about as seldom. */
export const OWN = 100;
/** Sets that count toward a workout's level. */
const BEST = 3;
/** Reps to spare on every set: then it was light, and no sign of a limit. */
const EASY_LEFT = 3;
const LEGS = ['quads', 'hamstrings', 'glutes', 'calves'];

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
/** What of the lifter a lift carries, in that lift's own number: a pair of dumbbells shares it. */
function own(ex) {
  const e = EXERCISES[ex];
  if (e.load === 'plates' || !e.muscles.some((m) => LEGS.includes(m))) return 0;
  return e.load === 'each' ? OWN / 2 : OWN;
}

/** One set on the one scale. Where the lift has no pounds, its reps. */
export const worth = (ex, { weight, reps }) => (['body', 'band'].includes(EXERCISES[ex].load) ? 1 : weight + own(ex)) * (1 + reps / 30);

/** Did they stop because the plan said so, on every set? Then the workout can't show a limit. */
function toldToStop(sets, high) {
  if (sets.some((s) => s.rir === 0)) return false; // that was all they had
  return sets.every((s) => s.reps >= high) || sets.every((s) => s.rir >= EASY_LEFT);
}

/** One workout of one lift. @param {{ex: string, high?: number}} item @param {object[]} sets its working sets */
export const levelOf = (item, sets) => ({
  level: mean(sets.map((s) => worth(item.ex, s)).toSorted((a, b) => b - a).slice(0, BEST)),
  told: toldToStop(sets, item.high ?? Infinity),
});

/**
 * Where a lift is going.
 * @param {{level: number, told: boolean}[]} runs its workouts, oldest first, all of the same lift
 * @returns {{since: number|null, lately: number|null, up: boolean, stalled: boolean}} since: its last two against its first, 0.1 is 10% more, null on its first
 *   time; lately: the last two against the two before the last four, null until there is something before them
 */
export function trendOf(runs) {
  const n = runs.length;
  const all = runs.map((r) => r.level);
  const now = mean(all.slice(-2));
  const since = n > 1 ? (n > 2 ? now : all[1]) / all[0] - 1 : null;
  const before = all.slice(0, -STALL);
  if (!before.length) return { since, lately: null, up: since >= UP, stalled: false };
  const lately = now / mean(before.slice(-2)) - 1;
  const stalled = lately <= 0 && Math.max(...all.slice(-STALL)) <= Math.max(...before) && !runs.slice(-STALL).some((r) => r.told);
  return { since, lately, up: !stalled && since >= UP, stalled };
}

/** All the lifts together say far more than any one of them: a bad day of one is nothing beside ten. */
export const OVERALL = { flat: 0.02, up: 0.08, upLately: 0.05 };
/**
 * @param {{since: number|null, lately: number|null}[]} trends one a lift
 * @returns {{since: number|null, lately: number|null, state: 'yes'|'no'|'unclear'|'early'}} null until half the lifts have one; no: nothing gained in the last four of each
 */
export function together(trends) {
  const of = (k) => { const has = trends.map((t) => t[k]).filter((v) => v !== null); return has.length && has.length * 2 >= trends.length ? mean(has) : null; };
  const [since, lately] = [of('since'), of('lately')];
  const state = lately !== null && lately <= OVERALL.flat ? 'no' : (lately === null ? since >= OVERALL.up : lately >= OVERALL.upLately) && since !== null ? 'yes' : lately === null ? 'early' : 'unclear';
  return { since, lately, state };
}
