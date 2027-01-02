/**
 * After a workout cut short, the next one is made around the lifts that were done (ADR 0160). For a plan with a calendar. Pure.
 *   it comes back     only what was missed is in it
 *   it can't          its day would push another workout out of the week (week-plan.ts `joined`), so what was missed trades places with
 *                     lifts of the next workout for the same half of the body, and that one stays as long as it was
 * A workout that had something sore in it has no `left` (summary.ts): then nothing of it is moved, and its day comes back whole, as ever.
 * The week starts over on Monday, and so does this.
 */
import { DAYS, SPLITS, didDay, weeklySets } from './program.ts';
import { buildSteps } from './planner.ts';
import { planMin } from './pace.ts';
import { liftDay, mondayOf } from '../day.ts';
import { longDay } from './week-plan.ts';

type Item = { ex: string, sets: number };
type Workout = { items: Item[], brisk?: boolean };
type Kit = Parameters<typeof buildSteps>[1]['kit'];
/** A saved workout, as the plan counts it (store.ts sessions). */
type Saved = { at?: number, dayId?: string, setsDone?: number, setsPlanned?: number, joined?: boolean, lifts?: { ex: string, done: number, left?: number }[] };
/** What changed in the list. at: the cut workout's time; on: false once they took it back; into, out: lifts; say: the line on the first screen, a press on it turns it round */
export type Carried = { at: number, kind: 'rest'|'joined', on: boolean, into: string[], out: string[], say: string };

/** Our own number: a trade that closes less of the week's gap than this, for each lift that moves, isn't worth a changed list. */
const WORTH = 0.05;
/** At most so many lifts change places. */
const MOST = 2;
/** Workouts from before `left` was saved say only what was done. This goes once their week is over. */
const MARKED = new Date(2027, 0, 4).getTime();

const upper = (id: string) => SPLITS[4].days.indexOf(id) % 2 === 0;
/** A cut workout's lifts still to do, by lift. */
const missedOf = (cut: Saved, plan: Item[]): Item[] => plan.flatMap((it) => {
  const l = cut.lifts?.find((x) => x.ex === it.ex);
  const left = !l ? 0 : l.left ?? (cut.at < MARKED ? it.sets - l.done : 0);
  return left > 0 ? [{ ...it, sets: Math.min(left, it.sets) }] : [];
});
/** None, each one, each two of them. */
const upTo2 = <T>(list: T[]): T[][] => [[], ...list.map((x) => [x]), ...list.flatMap((x, k) => list.slice(k + 1).map((y) => [x, y]))].filter((l) => l.length <= MOST);

/**
 * The next workout of the plan, as it is best done now.
 * @param id the plan's next workout @param plan any day of the plan as written
 * @param s asWritten: the cut workout whose lifts they'd rather not have moved
 * @returns the workout, and what was changed in it, or null
 */
export function carryOver(id: string, plan: (id: string) => Workout, s: {days: number, kit: Kit, superset?: boolean, sessions: Saved[], now: number, asWritten?: number|null}): {workout: Workout, carried: Carried|null} {
  const workout = plan(id), as = { workout, carried: null };
  const monday = mondayOf(liftDay(s.now)), week = s.sessions.filter((x) => liftDay(x.at) >= monday && x.at <= s.now);
  if (!SPLITS[s.days].on || DAYS[id].outside) return as;
  const own = week.find((x) => x.dayId === id), cut = own ? !didDay(own) && own : week.find((x) => x.joined && upper(x.dayId) === upper(id));
  const missed = cut?.setsDone ? missedOf(cut, plan(cut.dayId).items) : []; // one marked done by hand has no sets, and left nothing
  if (!missed.length) return as;
  const made = own ? { items: missed, into: missed, out: workout.items.filter((it) => !missed.some((m) => m.ex === it.ex)) } : traded(workout, missed, week, plan, s);
  if (!made) return as;
  const on = s.asWritten !== cut.at, kind = own ? 'rest' : 'joined', ids = (list: Item[]) => list.map((it) => it.ex);
  return { workout: on ? { ...workout, items: made.items } : workout, carried: { at: cut.at, kind, on, into: ids(made.into), out: ids(made.out), say: lineOf(kind, on, made.into.length, longDay(liftDay(cut.at))) } };
}

/** Every trade of up to two lifts, held to what the week still lacks for each muscle. The first lift stays, and the workout gets no longer. Null where none is worth it. */
function traded(workout: Workout, missed: Item[], week: Saved[], plan: (id: string) => Workout, s: {days: number, kit: Kit, superset?: boolean}) {
  const want = weeklySets(SPLITS[s.days].days.map(plan)), got = weeklySets(week.map((x) => ({ items: (x.lifts ?? []).filter((l) => l.done).map((l) => ({ ex: l.ex, sets: l.done })) })));
  const minutes = (items) => planMin(buildSteps({ ...workout, items }, { superset: s.superset ?? true, kit: s.kit }));
  const lack = (items) => { const now = weeklySets([{ items }]); return Object.keys(want).reduce((a, m) => a + Math.max(0, want[m] - (got[m] ?? 0) - (now[m] ?? 0)) / want[m], 0); };
  const long = minutes(workout.items), fresh = missed.filter((m) => !workout.items.some((it) => it.ex === m.ex));
  let best = { score: lack(workout.items), items: workout.items, into: [] as Item[], out: [] as Item[] };
  for (const into of upTo2(fresh).slice(1)) for (const out of upTo2(workout.items.slice(1) as Item[])) {
    const items = [...workout.items.filter((it) => !out.includes(it)), ...into], score = lack(items) + WORTH * (into.length + out.length);
    if (score < best.score - 1e-9 && minutes(items) <= long + 1) best = { score, items, into, out };
  }
  return best.into.length ? best : null;
}

/** The line on the first screen: what was done to the list, and what a press on it does. */
function lineOf(kind: Carried['kind'], on: boolean, n: number, day: string): string {
  const lifts = `${n} lift${n === 1 ? '' : 's'} from ${day}`;
  if (kind === 'rest') return on ? `Picks up where ${day} ended. Do it all?` : `Pick up where ${day} ended?`;
  return on ? `${lifts} came over. Undo?` : `Add ${lifts}?`;
}
