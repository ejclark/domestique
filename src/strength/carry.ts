/**
 * After a workout cut short, the next one is made around the lifts that were done (ADR 0160). For a plan with a calendar. Pure.
 *   it comes back     only what was missed is in it
 *   it can't          its day would push another workout out of the week (week-plan.ts `joined`), so what was missed trades places with
 *                     lifts of the next workout for the same half of the body, and that one stays as long as it was
 * What was missed is worked out here, from the plan and the sets saved this week; nothing is kept for it. `asWritten` holds the workouts whose lifts stay
 * where they are: one he took back, one with something sore in it (store.ts). Which of the two it was is not written down.
 * The week starts over on Monday, and so does this.
 */
import { DAYS, SPLITS, SHORT_MIN, didDay, fitMinutes, weeklySets } from './program.ts';
import { EXERCISES } from './library.ts';
import { buildSteps } from './planner.ts';
import { planMin } from './pace.ts';
import { rootOf } from './visits.ts';
import { liftDay, mondayOf } from '../day.ts';
import { longDay } from './week-plan.ts';

type Item = { ex: string, sets: number, asked?: number };
type Workout = { items: Item[], brisk?: boolean };
type Kit = Parameters<typeof buildSteps>[1]['kit'];
/** A saved workout, as the plan counts it (store.ts sessions). */
type Saved = { at?: number, partOf?: number, dayId?: string, setsDone?: number, setsPlanned?: number, joined?: boolean, lifts?: { ex: string, done: number }[] };
/** What changed in the list. at: the cut workout's time; on: false once they took it back; into, out: lifts; say: the line on the first screen, a press on it turns it round */
export type Carried = { at: number, kind: 'rest'|'joined', on: boolean, into: string[], out: string[], say: string };
type How = { days: number, kit: Kit, superset?: boolean, short?: boolean, sessions: Saved[], now: number, asWritten?: number[]|null, tookBack?: number|null };

/** Our own number: a trade that closes less of the week's gap than this, for each lift that moves, isn't worth a changed list. */
const WORTH = 0.05;
/** At most so many lifts change places. */
const MOST = 2;

const upper = (id: string) => SPLITS[4].days.indexOf(id) % 2 === 0;
const setsIn = (items: Item[]) => items.reduce((n, it) => n + it.sets, 0);
/** As short as a shorter workout is. */
function toShort(workout: Workout, kit: Kit): Workout {
  const sets = new Map(fitMinutes(workout, SHORT_MIN, kit).items.map((it) => [it.ex, it.sets]));
  return { ...workout, items: workout.items.filter((it) => sets.has(it.ex)).map((it) => ({ ...it, sets: sets.get(it.ex) })) };
}
const sameMuscle = (a: string, b: string) => EXERCISES[a].muscles.some((m) => EXERCISES[b]?.muscles.includes(m));
/** A day's lifts still to do, over every time it was begun this week. A lift of the plan that isn't there was swapped: the sets of the one in its place count for it. */
function missedOf(goes: Saved[], plan: Item[]): Item[] {
  const rows = goes.flatMap((s) => s.lifts ?? []), did = (ex: string) => rows.reduce((n, l) => n + (l.ex === ex ? l.done : 0), 0);
  const others = new Set(rows.map((l) => l.ex).filter((ex) => !plan.some((it) => it.ex === ex)));
  return plan.flatMap((it) => {
    const instead = rows.some((l) => l.ex === it.ex) ? undefined : [...others].find((ex) => sameMuscle(it.ex, ex));
    others.delete(instead);
    const left = it.sets - did(instead ?? it.ex);
    return left > 0 ? [{ ...it, sets: left, ...(left < it.sets && { asked: it.asked ?? it.sets }) }] : []; // asked: one set left of four moves no weight by itself (progression.ts)
  });
}
/** How much two lifts work the same muscle: a main one of both 1, a main one of the one that only helps in the other half, as sets are counted (program.ts weeklySets). */
function overlap(a: string, b: string): number {
  const [x, y] = [EXERCISES[a], EXERCISES[b]];
  return sameMuscle(a, b) ? 1 : x.muscles.some((m) => y.also.includes(m)) || y.muscles.some((m) => x.also.includes(m)) ? 0.5 : 0;
}
/** What tires a lift before it is its turn: one for the same muscle right before or after it, or a small one for that muscle anywhere before a big one. */
function tired(items: Item[]): number {
  const big = (it: Item) => EXERCISES[it.ex].kind === 'compound';
  return items.reduce((n, it, k) => n + (k > 0 ? overlap(items[k - 1].ex, it.ex) : 0) + items.slice(0, k).filter((x) => big(it) && !big(x)).reduce((m, x) => m + overlap(x.ex, it.ex), 0), 0);
}
/**
 * The lifts that came over, each in the place where the fewest lifts are tired before their turn; of two such places the earlier one for a big lift, the later one
 * for a small one. The plan's own lifts stay in their order and the first one stays first. @param long the workout gets no longer than this, minutes
 */
function placed(kept: Item[], into: Item[], minutes: (items: Item[]) => number, long: number): Item[] {
  const places = into.reduce((lists, it) => lists.flatMap((l) => l.map((_, k) => l.toSpliced(k + 1, 0, it))), [kept]);
  const late = (items: Item[]) => into.reduce((n, it) => n + items.indexOf(it) * (EXERCISES[it.ex].kind === 'compound' ? 1 : -0.1), 0);
  const ranked = places.map((items) => ({ items, tired: tired(items), late: late(items) })).sort((a, b) => a.tired - b.tired || a.late - b.late);
  return ranked.find((p) => minutes(p.items) <= long)?.items ?? [...kept, ...into];
}
/** None, each one, each two of them. */
const upTo2 = <T>(list: T[]): T[][] => [[], ...list.map((x) => [x]), ...list.flatMap((x, k) => list.slice(k + 1).map((y) => [x, y]))].filter((l) => l.length <= MOST);

/** The workout cut short that the next one is made around: its own day's, or one of the same half of the body that won't come back. */
function cutFor(id: string, week: Saved[]): Saved|null {
  const own = week.filter((x) => x.dayId === id), cut = own.length ? !own.some(didDay) && own[0] : week.find((x) => x.joined && upper(x.dayId) === upper(id));
  return cut && cut.setsDone ? cut : null; // one marked done by hand has no sets, and left nothing
}

/**
 * The next workout of the plan, as it is best done now.
 * @param id the plan's next workout @param written any day of the plan as written
 * @param s asWritten: workouts whose lifts stay where they are; tookBack: the one just taken back on this page, so the line can turn it round again
 * @returns the workout, and what was changed in it, or null
 */
export function carryOver(id: string, written: (id: string) => Workout, s: How): {workout: Workout, carried: Carried|null} {
  const as = { workout: written(id), carried: null };
  if (!SPLITS[s.days].on || DAYS[id].outside) return as;
  const monday = mondayOf(liftDay(s.now)), week = s.sessions.filter((x) => liftDay(x.at) >= monday && x.at <= s.now), cut = cutFor(id, week);
  if (!cut) return as;
  const at = rootOf(cut), goes = week.filter((x) => x.dayId === cut.dayId), on = !goes.some((x) => s.asWritten?.includes(rootOf(x)));
  if (!on && s.tookBack !== at) return as;
  const plan = (day: string) => (s.short ? toShort(written(day), s.kit) : written(day));
  const workout = plan(id), missed = missedOf(goes, plan(cut.dayId).items), kind = cut.dayId === id ? 'rest' : 'joined';
  const made = !missed.length ? null : kind === 'rest' ? { items: missed, into: missed, out: workout.items.filter((it) => !missed.some((m) => m.ex === it.ex)) } : traded(workout, missed, week, plan, s);
  if (!made) return as;
  const ids = (list: Item[]) => list.map((it) => it.ex);
  return { workout: on ? { ...workout, items: made.items } : as.workout, carried: { at, kind, on, into: ids(made.into), out: ids(made.out), say: lineOf(kind, on, made.into.length, longDay(liftDay(cut.at))) } };
}

/** Every trade of up to two lifts, held to what the week still lacks for each muscle. The first lift stays, and the workout gets no longer. Null where none is worth it. */
function traded(workout: Workout, missed: Item[], week: Saved[], plan: (id: string) => Workout, s: How) {
  const want = weeklySets(SPLITS[s.days].days.map(plan)), got = weeklySets(week.map((x) => ({ items: (x.lifts ?? []).filter((l) => l.done).map((l) => ({ ex: l.ex, sets: l.done })) })));
  const minutes = (items) => planMin(buildSteps({ ...workout, items }, { superset: s.superset ?? true, kit: s.kit }));
  const lack = (items) => { const now = weeklySets([{ items }]); return Object.keys(want).reduce((a, m) => a + Math.max(0, want[m] - (got[m] ?? 0) - (now[m] ?? 0)) / want[m], 0); };
  const fits = (items: Item[]) => !s.short || setsIn(toShort({ ...workout, items }, s.kit).items) === setsIn(items); // a shorter workout drops its last lifts: none that came over
  const long = minutes(workout.items), fresh = missed.filter((m) => !workout.items.some((it) => it.ex === m.ex));
  let best = { score: lack(workout.items), items: workout.items, into: [] as Item[], out: [] as Item[] };
  for (const into of upTo2(fresh).slice(1)) for (const out of upTo2(workout.items.slice(1) as Item[])) {
    const items = [...workout.items.filter((it) => !out.includes(it)), ...into], score = lack(items) + WORTH * (into.length + out.length);
    if (score < best.score - 1e-9 && minutes(items) <= long + 1 && fits(items)) best = { score, items, into, out };
  }
  return best.into.length ? { ...best, items: placed(workout.items.filter((it) => !best.out.includes(it)), best.into, minutes, long + 1) } : null;
}

/** The workout whose missed lifts went into another one, by its time. */
export const cameFrom = (c: Carried|null): number|null => (c?.on && c.kind === 'joined' ? c.at : null);

/** The line on the first screen: what was done to the list, and what a press on it does. */
function lineOf(kind: Carried['kind'], on: boolean, n: number, day: string): string {
  const lifts = `${n} lift${n === 1 ? '' : 's'} from ${day}`;
  if (kind === 'rest') return on ? `Picks up where ${day} ended. Do it all?` : `Pick up where ${day} ended?`;
  return on ? `${lifts} came over. Undo?` : `Add ${lifts}?`;
}
