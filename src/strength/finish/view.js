/** What the finish page draws, from the saved workouts and the plan. Pure. */
import { EXERCISES } from '../library.js';
import { DAYS, SPLITS, nextDay } from '../program.js';
import { keepsDays, nextUp, whenWord } from '../week-plan.js';
import { climbView } from './climb.js';
import { grew, starts } from './grew.js';

const DAY = 86400000;
/** How far ahead the page looks from day one: two months. After that it ends at today. */
export const AHEAD_DAYS = 62;
/** "Bench press", not "Dumbbell bench press (on the flat bench)". */
export const plainName = (ex) => EXERCISES[ex].name.replace(/ \(.*\)$/, '').replace(/\bdumbbell /i, '').replace(/^./, (c) => c.toUpperCase());

/** The next workout: its day and the first two things in it. @param {object} s store.data with sessions */
export function nextWorkout(s, now) {
  const up = keepsDays(s.days) ? nextUp({ ...s, planAt: s.planAt ?? s.startAt, now }) : null, id = up?.id ?? nextDay(s.days, s.sessions);
  return { day: up ? whenWord(up.at, now) : 'Next', focus: DAYS[id].focus.split(', ').slice(0, 2).join(', ') };
}

/**
 * @param {object[]} rows saved workouts (lift-rows.js), this one among them @param {{name: string, plan: object, now: number, body: string}} o body: the lifter's picture; plan: store.data with sessions
 * @returns {import('./scene.js').Finish|null} null: nothing in them to climb by
 */
export function finishView(rows, { name, plan, now, body }) {
  const view = climbView(rows);
  if (!view.points.length) return null;
  const last = view.points.at(-1).at, end = Math.max(view.points[0].at + AHEAD_DAYS * DAY, last), left = Math.round(((end - last) / (7 * DAY)) * SPLITS[plan.days].days.length);
  const up = grew(rows), list = up.length || !view.first ? up : starts(rows.find((r) => r.at === last));
  return { view, end, name, body, grown: list.map((l) => ({ ...l, name: plainName(l.ex) })), ahead: Array.from({ length: left }, (_, i) => last + ((i + 1) * (end - last)) / (left + 0.5)), next: nextWorkout(plan, now) };
}
