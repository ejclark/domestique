/**
 * Made-up lifters for the calmer Lifting start page (a draft, nothing of it is live): the seven days as the app's own plan
 * works them out (render.ts programView), each with its lifts, so every version draws the same truth.
 */
import { programView } from '../../src/strength/render.ts';
import { DEFAULT_KIT } from '../../src/strength/library.ts';
import { DAYS } from '../../src/strength/program.ts';
import { liftRowsOf } from '../../src/strength/day-map.ts';
import { WEEKDAYS, nextSeven, planWeek } from '../../src/strength/week-plan.ts';
import { dayAt, dowOf, liftDay } from '../../src/day.ts';

const at = (d: number, h: number) => new Date(2027, 0, d, h).getTime();
const went = (dayId: string, d: number) => ({ dayId, name: DAYS[dayId].name, at: at(d, 9), coached: true, setsDone: 14, setsPlanned: 14, minutes: 31, lifts: [] });
const BEGAN = at(4, 0) - 21 * 864e5;
/** January 4, 2027 is a Monday. */
export const STATES = {
  workout: { now: at(7, 9), sessions: [went('l4a', 5), went('u4a', 4)], planAt: BEGAN },
  rest: { now: at(6, 9), sessions: [went('l4a', 5), went('u4a', 4)], planAt: BEGAN },
  easy: { now: at(6, 9), sessions: [], planAt: at(7, 0) },
  sunday: { now: at(10, 9), sessions: [went('l4b', 8), went('u4b', 7), went('l4a', 5), went('u4a', 4)], planAt: BEGAN },
  finished: { now: at(5, 15), sessions: [went('l4a', 5), went('u4a', 4)], planAt: BEGAN },
};
/** What the page would find in its storage: today's own page, drawn with the same lifter. */
export const savedOf = (state: keyof typeof STATES) => ({ 'domestique:strength:v2': { days: 4, startAt: BEGAN, planAt: STATES[state].planAt, gearSeen: true, buddy: true, superset: true, lifts: {}, sessions: STATES[state].sessions } });

export type Lift = { id: string, name: string, sets: string, n: string, unit: string, of: string, group: number };
export type Day = { wd: string, id: string|null, word: string, name: string, state: string, today: boolean, minutes: number, lifts: Lift[], pairs: boolean };
export type World = { days: Day[], today: number, extras: Day[] };
const word = (id: string) => DAYS[id].name.split(' ')[0];

/**
 * The week as the page shows it: Monday to Sunday while something in it is still to do, with what is done ticked; on a Sunday, or once nothing in it is left,
 * the seven days from today, so that the next workout is always in sight.
 * @param pulled a workout taken into today: the days after it stand as the plan leaves them once it is done
 */
export function worldOf(state: keyof typeof STATES, pulled: string|null = null): World {
  const { now, sessions, planAt } = STATES[state];
  const s = { days: 4, phase: 'build', superset: true, kit: DEFAULT_KIT, lifts: {}, sessions, startAt: BEGAN, planAt, now, left: null, misses: [] };
  const look = (pick: string|null) => programView({ ...s, pick });
  const dayOf = (wd: string, id: string|null, stands: string, today = false): Day => {
    if (!id) return { wd, id, word: 'Rest', name: 'Rest day', state: stands, today, minutes: 0, lifts: [], pairs: false };
    const v = look(id), sized = new Map<string, { sets: string, group: number }>(v.today.groups.flatMap((g, group) => g.lifts.map((l) => [l.id, { sets: l.sets, group }])));
    return { wd, id, word: word(id), name: DAYS[id].name, state: stands, today, minutes: v.today.minutes, pairs: v.today.groups.some((g) => g.lifts.length > 1),
      lifts: liftRowsOf(v.workout).map((r) => ({ id: r.id, name: r.name, ...(sized.get(r.id) ?? { sets: r.sets, group: 0 }), ...r.weight })) };
  };
  const day = liftDay(now), after = { ...s, now: now + 864e5, sessions: pulled ? [{ ...went(pulled, 1), at: now }, ...sessions] : sessions };
  const coming = look(null).seven.map((c, n) => ({ at: dayAt(day, n), id: c.id, state: c.state }));
  const ahead = pulled ? [{ at: day, id: pulled, state: 'plan' }, ...nextSeven(after).slice(0, 6)] : coming;
  const { cells, today } = planWeek(s), behind = cells.slice(0, today), rest = 7 - today;
  const whole = rest > 1 && behind.some((c) => c.id) && coming.slice(0, rest).some((c) => c.state === 'plan');
  const shown = whole ? [...behind, ...ahead.slice(0, rest)] : ahead;
  const days = shown.map((c) => dayOf(WEEKDAYS[dowOf(c.at)], c.id, c.state, c.at === day));
  const next = ahead.find((c, n) => n > 0 && c.state === 'plan');
  return { days, today: days.findIndex((d) => d.today), extras: [...(next ? [dayOf('', next.id, 'extra')] : []), dayOf('', 'easy', 'extra'), dayOf('', 'bonus', 'extra')] };
}
