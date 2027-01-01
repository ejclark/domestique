/**
 * Made-up lifters for the calmer Lifting start page (a draft, nothing of it is live): the seven days as the app's own plan
 * works them out (render.ts programView), each with its lifts, so every version draws the same truth.
 */
import { programView } from '../../src/strength/render.ts';
import { DEFAULT_KIT } from '../../src/strength/library.ts';
import { DAYS } from '../../src/strength/program.ts';
import { liftRowsOf } from '../../src/strength/day-map.ts';
import { WEEKDAYS } from '../../src/strength/week-plan.ts';
import { dowOf } from '../../src/day.ts';

const at = (d: number, h: number) => new Date(2027, 0, d, h).getTime();
const went = (dayId: string, d: number) => ({ dayId, name: DAYS[dayId].name, at: at(d, 9), coached: true, setsDone: 14, setsPlanned: 14, minutes: 31, lifts: [] });
const BEGAN = at(4, 0) - 21 * 864e5;
/** January 4, 2027 is a Monday. */
export const STATES = {
  workout: { now: at(7, 9), sessions: [went('l4a', 5), went('u4a', 4)], planAt: BEGAN },
  rest: { now: at(6, 9), sessions: [went('l4a', 5), went('u4a', 4)], planAt: BEGAN },
  easy: { now: at(6, 9), sessions: [], planAt: at(7, 0) },
  finished: { now: at(5, 15), sessions: [went('l4a', 5), went('u4a', 4)], planAt: BEGAN },
};
/** What the page would find in its storage: today's own page, drawn with the same lifter. */
export const savedOf = (state: keyof typeof STATES) => ({ 'domestique:strength:v2': { days: 4, startAt: BEGAN, planAt: STATES[state].planAt, gearSeen: true, buddy: true, superset: true, lifts: {}, sessions: STATES[state].sessions } });

export type Lift = { id: string, name: string, sets: string, n: string, unit: string, of: string };
export type Day = { wd: string, id: string|null, word: string, name: string, state: string, minutes: number, lifts: Lift[] };
const word = (id: string) => DAYS[id].name.split(' ')[0];

export function daysOf(state: keyof typeof STATES): { days: Day[], extras: Day[], done: number } {
  const { now, sessions, planAt } = STATES[state];
  const s = { days: 4, phase: 'build', superset: true, kit: DEFAULT_KIT, lifts: {}, sessions, startAt: BEGAN, planAt, now, left: null, misses: [] };
  const look = (pick: string|null) => programView({ ...s, pick });
  const dayOf = (wd: string, id: string|null, stands: string): Day => {
    if (!id) return { wd, id, word: 'Rest', name: 'Rest day', state: stands, minutes: 0, lifts: [] };
    const v = look(id), sized = new Map(v.today.groups.flatMap((g) => g.lifts).map((l) => [l.id, l.sets]));
    return { wd, id, word: word(id), name: DAYS[id].name, state: stands, minutes: v.today.minutes,
      lifts: liftRowsOf(v.workout).map((r) => ({ id: r.id, name: r.name, sets: sized.get(r.id) ?? r.sets, ...r.weight })) };
  };
  const seven = look(null).seven;
  const days = seven.map((c, n) => dayOf(WEEKDAYS[dowOf(now + n * 864e5)], c.id, c.state));
  const next = days.find((d, n) => n > 0 && d.state === 'plan');
  return { days, extras: [...(next ? [{ ...next }] : []), dayOf('', 'easy', 'extra'), dayOf('', 'bonus', 'extra')], done: sessions.length };
}
