/**
 * A week that starts right: the first two weeks of the four short days, and the first two after two weeks away, have fewer
 * sets, fewest for the small muscles of the arms, which take a new load slowest. And a weight that was light on purpose, on
 * an easy day, carries over as a guess. Pure: a saved phone in, the day's workout out; nothing saved is changed.
 *
 * The cuts are our own rule, not a sourced one: one switch turns them off (Plan settings; EASED for everyone).
 */
import { EXERCISES, KNOWS_EFFORT } from './library.ts';
import { BONUS, blockStart, DAYS, EASY, SPLITS, didDay, isAway, longAway, resolveDay, weekInfo } from './program.ts';
import { liftDay, mondayOf } from '../day.ts';

/** The lighter start is on unless the lifter says otherwise (store.ts `ease`, null until they do). One line to change it for everyone. */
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
  const done = sessions.filter((s) => s.dayId && s.dayId !== BONUS && s.at <= now && !s.joined && didDay(s)).map((s) => s.at).sort((a, b) => b - a);
  const light = new Set(sessions.filter((s) => s.dayId === EASY).map((s) => s.at));
  const weeks: Loose = {};
  let after = now;
  for (const at of done) {
    if (isAway(at, after)) break;
    after = at;
    if (!light.has(at)) (weeks[mondayOf(liftDay(at))] ??= new Set()).add(liftDay(at));
  }
  const half = SPLITS[days].days.length / 2;
  return 1 + Object.entries(weeks).filter(([monday, on]) => Number(monday) < mondayOf(liftDay(now)) && on.size >= half).length;
}

/** A day with the sets of its week: 1 or 2 are lighter, from 3 on it is as planned. */
export function easeDay(workout, week) {
  if (week > EASE_WEEKS || DAYS[workout.id].outside) return workout;
  const less = (it, k) => {
    const arm = EXERCISES[it.ex].muscles.some((m) => ARMS.includes(m));
    return week === 1 ? 1 + Number(arm) : Number(arm || k >= 2);
  };
  return { ...workout, items: workout.items.map((it, k) => ({ ...it, sets: Math.min(it.sets, Math.max(LEAST, it.sets - less(it, k))) })) };
}

/** Lifts an easy day keeps light, and that no other day has seen yet: their saved weight says what was light, not what is right. One they set themselves is right. */
function carried(lifts, sessions) {
  const seen = (easy) => new Set(sessions.filter((s) => (s.dayId === EASY) === easy).flatMap((s) => (s.lifts ?? []).map((l) => l.ex)));
  const [light, real] = [seen(true), seen(false)];
  const held = DAYS[EASY].items.filter((it) => it.light && lifts[it.ex] && !lifts[it.ex].own && light.has(it.ex) && !real.has(it.ex));
  return held.length ? { ...lifts, ...Object.fromEntries(held.map(({ ex }) => [ex, { ...lifts[ex], guess: true, wasLight: true }])) } : lifts;
}

/**
 * What they say they usually lift (store.ts, usual). `fresh`: not lifted since they said it, an easy day's light sets aside,
 * so it goes before an older saved weight; one lifted since goes by what was lifted.
 */
function toldBy({ usual, lifts, sessions }) {
  const light = new Set(DAYS[EASY].items.filter((it) => it.light).map((it) => it.ex));
  const since = new Set(sessions.filter((s) => s.at > (usual?.at ?? 0)).flatMap((s) => (s.lifts ?? []).filter((l) => l.done !== 0 && !(s.dayId === EASY && light.has(l.ex))).map((l) => l.ex)));
  const told = usual?.weights ?? {};
  const now = Object.entries(told).map(([ex, w]) => [ex, since.has(ex) ? lifts[ex]?.weight ?? w : w]);
  return { told: Object.fromEntries(now), fresh: Object.fromEntries(now.filter(([ex]) => !since.has(ex))) };
}

/** What is known of their weights, as a day is filled in with it (program.ts withNumbers). */
export const numbersOf = (s) => ({ lifts: carried(s.lifts, s.sessions), ...toldBy(s) });

/** How close to failure they train, as they chose it, or as someone who knows their own weights does; null: a new lifter's 2 to 3 (library.ts RIR). */
export const effortOf = ({ effort, usual }: {days?: number, effort?: number[]|null, usual?: {weights?: object}|null}) => effort ?? (Object.keys(usual?.weights ?? {}).length ? KNOWS_EFFORT : null);

/** "Go easy today": a set less of everything, never under 2, and a rep further from failure. The weights stay. */
export const goEasy = (workout) => ({ ...workout, easy: true, items: workout.items.map((it) => ({ ...it, open: false, sets: Math.max(Math.min(LEAST, it.sets), it.sets - 1), ...(it.rir && { rir: it.rir.map((n) => Math.min(4, n + 1)) }) })) });

/**
 * Its last set is open: as many as they can, leaving their usual one or two, and the count. The one place the app asks how a
 * lift went (the owner, Dec 24). Not where the answer would mislead: a lift new to them, one kept light, one with no weight to
 * change, a workout after two weeks away.
 */
const opens = (it, s) => it.sets > 1 && !it.light && !it.guess && Boolean(s.lifts[it.ex]) && EXERCISES[it.ex].load !== 'body' && !longAway(s.sessions, s.now);

/** A day as it is to be done now. */
export function dayPlan(id: string, s: {days: number, kit: Loose, lifts: Loose, sessions: Loose[], startAt: number, now: number, ease?: boolean|null, usual?: {at: number, weights: Record<string, number>}|null; planAt?: number, away?: {at: number, kit: object}|boolean|null}) {
  const day = resolveDay(id, { kit: s.kit, block: weekInfo(blockStart(s), s.now).block, ...numbersOf(s) });
  const effort = effortOf(s);
  const at = effort ? { ...day, items: day.items.map((it) => (it.light ? { ...it, quiet: true } : { ...it, rir: effort, assume: true })) } : day; // light on purpose is not close to failure, and nothing is assumed about it
  const eased = isEased(s) ? easeDay(at, buildWeek(s)) : at;
  const items = eased.items.map((it) => (opens(it, s) ? { ...it, open: true } : it));
  return { ...eased, items: s.away ? items.map((it) => (it.made ? { ...it, asIs: true, open: false } : it)) : items }; // another weight for one day is no news about their number
}

/** The one line that says why a day is short, '' when it isn't. */
export function buildUpLine(id, s) {
  const week = isEased(s) && !DAYS[id].outside ? buildWeek(s) : Infinity;
  return week > EASE_WEEKS ? '' : `Week ${week} of ${EASE_WEEKS}, lighter on purpose: fewer sets while your body gets used to it. Full from week ${EASE_WEEKS + 1}.`;
}
