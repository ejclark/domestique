/**
 * A week that starts right: the first two weeks of the four short days, and the first two after two weeks away, have fewer
 * sets, fewest for the small muscles of the arms, which take a new load slowest. And a weight that was light on purpose, on
 * an easy day, carries over as a guess. Pure: a saved phone in, the day's workout out; nothing saved is changed.
 *
 * The cuts are our own rule, not a sourced one: one switch turns them off (Plan settings; EASED for everyone).
 */
import { EXERCISES } from './library.js';
import { BONUS, DAYS, EASY, SPLITS, didDay, isAway, resolveDay, weekInfo } from './program.js';
import { dayAt, mondayOf } from './week-plan.js';

/** The lighter start is on unless the lifter says otherwise (store.js `ease`, null until they do). One line to change it for everyone. */
export const EASED = true;
/** How many weeks are lighter. */
export const EASE_WEEKS = 2;
const LEAST = 2;
const ARMS = ['biceps', 'triceps'];

export const isEased = (s) => Boolean(SPLITS[s.days].ease) && (s.ease ?? EASED);

/**
 * Which week of lifting this is, 1 for the first: one more than the weeks before it with half their workouts done, back to
 * the last break of two weeks. From saved workouts, so changing a setting doesn't start it over; an easy day builds nothing up.
 */
export function buildWeek({ days, sessions, now }) {
  const done = sessions.filter((s) => s.dayId && s.dayId !== BONUS && s.at <= now && didDay(s)).map((s) => s.at).sort((a, b) => b - a);
  const light = new Set(sessions.filter((s) => s.dayId === EASY).map((s) => s.at));
  const weeks = {};
  let after = now;
  for (const at of done) {
    if (isAway(at, after)) break;
    after = at;
    if (!light.has(at)) (weeks[mondayOf(at)] ??= new Set()).add(dayAt(at));
  }
  const half = SPLITS[days].days.length / 2;
  return 1 + Object.entries(weeks).filter(([monday, on]) => Number(monday) < mondayOf(now) && on.size >= half).length;
}

/** A day with the sets of its week: 1 or 2 are lighter, from 3 on it is as planned. */
export function easeDay(workout, week) {
  if (week > EASE_WEEKS || DAYS[workout.id].outside) return workout;
  const less = (it, k) => {
    const arm = EXERCISES[it.ex].muscles.some((m) => ARMS.includes(m));
    return week === 1 ? 1 + arm : Number(arm || k >= 2);
  };
  return { ...workout, items: workout.items.map((it, k) => ({ ...it, sets: Math.min(it.sets, Math.max(LEAST, it.sets - less(it, k))) })) };
}

/** Lifts an easy day keeps light, and that no other day has seen yet: their saved weight says what was light, not what is right. */
function carried(lifts, sessions) {
  const seen = (easy) => new Set(sessions.filter((s) => (s.dayId === EASY) === easy).flatMap((s) => (s.lifts ?? []).map((l) => l.ex)));
  const [light, real] = [seen(true), seen(false)];
  const held = DAYS[EASY].items.filter((it) => it.light && lifts[it.ex] && light.has(it.ex) && !real.has(it.ex));
  return held.length ? { ...lifts, ...Object.fromEntries(held.map(({ ex }) => [ex, { ...lifts[ex], guess: true, wasLight: true }])) } : lifts;
}

/** A day as it is to be done now. @param {string} id @param {{days: number, kit: object, lifts: object, sessions: object[], startAt: number, now: number, ease?: boolean|null}} s */
export function dayPlan(id, s) {
  const day = resolveDay(id, { kit: s.kit, block: weekInfo(s.startAt, s.now).block, lifts: carried(s.lifts, s.sessions) });
  return isEased(s) ? easeDay(day, buildWeek(s)) : day;
}

/** The one line that says why a day is short, '' when it isn't. */
export function buildUpLine(id, s) {
  const week = isEased(s) && !DAYS[id].outside ? buildWeek(s) : Infinity;
  return week > EASE_WEEKS ? '' : `Week ${week} of ${EASE_WEEKS}, lighter on purpose: fewer sets while your body gets used to it. Full from week ${EASE_WEEKS + 1}.`;
}
