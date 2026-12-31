/**
 * How far the lifter on screen has grown, muscle by muscle: 0 is day one, 1 is about three months of training. Pure, reads the
 * saved rows (lift-rows.js) and writes nothing. The body that takes these numbers is the 3D lifter's.
 *
 * He grows from the hard sets saved for a muscle, not from the weight going up: early weights also rise by finding the right
 * one, and that builds no muscle. A set counts whole for what the lift is for and half for what helps (indirect-half). A week
 * gives at most what WEEK_SETS give (weekly-sets), so a huge week is one full week, and 13 full weeks reach 1. Sets only add
 * up, so weeks away stop him growing and never shrink him. The steady pace is our own rule, not a promise about anyone's body.
 *
 * Waits for its screen: the finish page (docs/adr/0099), one body turning from day one to today, by 2027-01-31.
 */
import { EXERCISES } from '../library.js';
import { weeklySets } from '../program.js';

export const WEEK_SETS = 10;
/** Full weeks to 1: three months. */
export const MONTHS3 = 13;
const WEEK = 7 * 86400000;
/** The names the numbers go by, the library's own. */
export const GROWS = [...new Set(Object.values(EXERCISES).flatMap((ex) => [...ex.muscles, ...ex.also]))].sort();

/** @param {object[]} rows saved workouts, any order @returns {Record<string, number>} every name in GROWS, 0 to 1 */
export function growthOf(rows) {
  const done = rows.filter((r) => !r.discarded && r.log?.length).toSorted((a, b) => a.at - b.at), weeks = new Map();
  for (const r of done) {
    const light = new Set((r.items ?? []).filter((it) => it.light).map((it) => it.ex)), sets = {};
    for (const l of r.log) if (l.kind === 'work' && EXERCISES[l.ex] && !light.has(l.ex)) sets[l.ex] = (sets[l.ex] ?? 0) + 1;
    const w = Math.floor((r.at - done[0].at) / WEEK);
    weeks.set(w, [...(weeks.get(w) ?? []), { items: Object.entries(sets).map(([ex, n]) => ({ ex, sets: n })) }]);
  }
  const by = [...weeks.values()].map((days) => weeklySets(days));
  return Object.fromEntries(GROWS.map((m) => [m, Math.min(1, by.reduce((a, s) => a + Math.min(s[m] ?? 0, WEEK_SETS), 0) / (WEEK_SETS * MONTHS3))]));
}

/** Groups the 3D lifter has and the lifts don't count: each goes with the muscle beside it, so he grows in proportion. */
const BESIDE = { 'side-delts': 'shoulders', forearms: 'biceps', 'lower-back': 'back', adductors: 'quads' };
/** The same numbers under the 3D lifter's own names, for stage.lifter.grown() (lifter-3d/growth.md). */
export const forLifter = (g) => ({ ...g, ...Object.fromEntries(Object.entries(BESIDE).map(([to, from]) => [to, g[from] ?? 0])) });
