/**
 * What is a lot for a lifter, today: the one check behind every way a weight can go up (the heavier button, "heavier",
 * "make it 40", "I used 40", the buttons that correct a set, a number typed before Start). Before a big step it says what the
 * step is and offers a better place for the energy; then it is their call. Limits (limits-live.js) runs it in a workout.
 * Pure: saved workouts and today's sets in, a reason or nothing out.
 *
 * Our own rules, not sourced ones. The nearest study (single-session-jump) watched runners, not lifters: one session much
 * longer than any of the last 30 days went with more injuries, the change from week to week did not. So a day is held
 * against the last 30, and nothing here claims to prevent anything. Reps left are a guess that is off by about one.
 */
import { AREAS, setsIn, liftedItems } from './areas.js';
import { EXERCISES, RIR, atOrBelow, nextWeight } from './library.js';
import { MOST, weeklySets } from './program.js';
import { repsAt } from './next-load.js';
import { liftDay } from '../day.js';

/** After the warning the lifter may go up anyway. False: the coach holds the weight, and says so. The one line to change it. */
export const THEIR_CALL = true;

const DAY = 86400000;
/** How far back "the heaviest" and "the most" look. */
export const LOOK_BACK_DAYS = 30;
/** An area pushed this lately has not had its week yet. */
const AGAIN_DAYS = 6;
/** A day with this many times the sets of the area's biggest day in the last 30 is a big one for it. */
const BIG_DAY = 1.5;
/** Sets with nothing left are past the target, which is 1 to 2 left; this many of them make a hard day for a part. A set nobody rated was on target. */
const NEAR = { left: 0, sets: 2 };
/** A set with this many left shows only that the weight was light, not what the lifter can do. */
const LIGHT = 4;

/**
 * Where a weight came from: the lifter said it, the lifter has lifted it, or it is our own starting guess.
 * A jump is only ever measured from the first two: warning someone away from our own mistake would be scolding them for it.
 * @param {{told?: boolean, guess?: boolean}} x a step, or a lift of the day (program.js startTold) @returns {'said'|'lifted'|'guess'}
 */
export const cameFrom = (x) => (x.told ? 'said' : x.guess ? 'guess' : 'lifted');
/** The heaviest a guessed lift was done at today by a set that says how hard it was, or null: nothing is known yet. @param {string} ex @param {object[]} log */
export function shownBy(ex, log) {
  const sets = log.filter((r) => r.ex === ex && r.kind === 'work' && r.rir != null && r.rir < LIGHT);
  return sets.length ? Math.max(...sets.map((r) => r.weight)) : null;
}

/** The parts of the body a lift trains directly. */
export const areasOf = (ex) => Object.keys(AREAS).filter((a) => AREAS[a].muscles.some((m) => EXERCISES[ex].muscles.includes(m)));

/**
 * Did the set just done show that this weight is within reach? 4 or more left at the low end or better earns the next step;
 * otherwise the reps it works out to there, with 2 kept back, must reach the low end of the range.
 * @param {{ex: string, reps: number, rir: number|null, weight: number}|null} row @param {number} to @param {number} low
 */
export function earned(row, to, low, kit) {
  if (!row || row.unsure || row.rir == null || row.rir < (row.aim?.[0] ?? 2)) return false; // it stopped closer to the end than the plan does
  if (row.rir >= 4 && row.reps >= low && to <= nextWeight(EXERCISES[row.ex], kit, row.weight)) return true;
  return (repsAt(row, to) ?? 0) >= low;
}

/** Areas with two sets or more pushed to the end today. @param {object[]} log Session.log */
export function hardAreas(log) {
  const near = log.filter((r) => r.kind === 'work' && r.rir != null && r.rir <= NEAR.left && !(r.open && r.rir > 0) && (r.aim ?? RIR[EXERCISES[r.ex].kind])[0] > NEAR.left); // an open last set is meant to end near the end (build-up.js)
  return Object.keys(AREAS).filter((a) => near.filter((r) => areasOf(r.ex).includes(a)).length >= NEAR.sets);
}

/** Did a lift go past what the plan or the set before it had earned? @param {object[]} rows one lift's working sets, in order */
export const wentPast = (rows, item, kit) => rows.some((r, k) => (k ? r.weight > rows[k - 1].weight && r.weight > item.weight && !earned(rows[k - 1], r.weight, item.low, kit) : r.weight > item.weight));

/** The heaviest a saved lift was done at: kept since limits came in, read from its line ("3 × 10, 10 at 20 lb each hand") before that. */
function topOf(l) {
  if (l.top != null) return l.top;
  const said = l.done === 0 ? [] : [...String(l.sets ?? '').split(' at ').slice(1).join(' ').matchAll(/([\d.]+) lb/g)].map((m) => Number(m[1]));
  return said.length ? Math.max(...said) : null;
}

/**
 * What the saved workouts say, for judging today. A day marked done by hand counts for its sets and not for its weights.
 * @param {object[]} sessions store.sessions @param {number} now
 * @returns {{best: Record<string, number>, most: Record<string, number>, past: Record<string, number>, week: Record<string, number>}}
 *   best: heaviest per lift; most: an area's biggest day, in sets; past: when an area last went past its plan; week: sets per muscle over 7 days
 */
export function historyOf(sessions, now) {
  const [best, most, past] = [{}, {}, {}];
  const recent = sessions.filter((s) => s.at < now && s.at > now - LOOK_BACK_DAYS * DAY);
  const days = {};
  for (const s of recent) {
    (days[liftDay(s.at)] ??= []).push(...liftedItems(s));
    for (const l of s.lifts ?? []) {
      const top = s.coached === false || !EXERCISES[l.ex] ? null : topOf(l);
      if (top != null) best[l.ex] = Math.max(best[l.ex] ?? 0, top);
      if (l.past && liftDay(s.at) !== liftDay(now) && now - s.at < AGAIN_DAYS * DAY) for (const a of areasOf(l.ex)) past[a] = Math.max(past[a] ?? 0, s.at);
    }
  }
  for (const items of Object.values(days)) for (const [a, n] of Object.entries(setsIn({ items }))) most[a] = Math.max(most[a] ?? 0, n);
  return { best, most, past, week: weeklySets(recent.filter((s) => s.at > now - 7 * DAY).map((s) => ({ items: liftedItems(s) }))) };
}
/** Nothing saved yet. */
export const NO_HISTORY = historyOf([], 0);

/** How far a lift may go without a word: a step past what it has been done at; while its weight is still being found, half as much again. */
export const reach = (ex, base, guess, kit) => (guess ? MOST * base : nextWeight(EXERCISES[ex], kit, base) ?? base);

/** Working sets of a list of steps, by area. */
const planned = (steps) => setsIn({ items: steps.filter((s) => s.kind === 'work').map((s) => ({ ex: s.ex, sets: 1 })) });

/**
 * Is this weight too much to take without a word?
 * @param {{ex: string, to: number, row: object|null, base: number|null, back?: number, guess: boolean, up: boolean, low: number, steps: object[], log: object[], history: object, kit: object, code?: string|null}} o
 *   row: the lift's last set; base: the heaviest it has been done at lately, or their own number, null when all there is is our guess; back: the same without the last set; guess: its weight is still being found; up: it already went up today; code: why the program itself would wait (buddy-plan.js)
 * @returns {{why: 'hard'|'day'|'jump'|'again'|'big'|'plan', area: string|null}|null}
 */
export function tooMuch({ ex, to, row, base, back = base ?? 0, guess, up, low, steps, log, history, kit, code = null }) {
  if (base == null && !log.some((r) => r.ex === ex && r.kind === 'work')) return null; // not lifted yet, and all there is is our guess: their word is the start
  const areas = areasOf(ex);
  const pushed = hardAreas(log).find((a) => areas.includes(a));
  if (pushed) return { why: 'hard', area: pushed };
  if (to <= back) return null; // back to what they know
  const sure = base == null || to <= base || earned(row, to, low, kit); // no measure, or just lifted: no jump to speak of
  if (!sure && (to > reach(ex, base, guess, kit) || (up && row?.rir != null))) return { why: 'jump', area: areas[0] ?? null };
  if (code === 'day') return { why: 'day', area: areas[0] ?? null };
  // feeling strong is no answer to these two: they are about how much a part of the body has had, not what it can lift
  const now = planned(steps);
  const big = areas.find((a) => history.most[a] && now[a] > BIG_DAY * history.most[a]);
  if (big) return { why: 'big', area: big };
  const again = areas.find((a) => history.past[a]);
  if (again && !(row?.rir >= 4 && row.weight < to)) return { why: 'again', area: again };
  return code ? { why: 'plan', area: areas[0] ?? null } : null;
}

/** Somewhere the energy does good and nothing has to be set up: no bench, no dials, its own part of the body. */
export const EXTRA = [
  { word: 'calves', muscle: 'calves', area: 'legs', item: { ex: 'calf-raise-bw', sets: 2, low: 12, high: 20, reps: 16, weight: 0 } },
  { word: 'core', muscle: 'core', area: 'core', item: { ex: 'reverse-crunch', sets: 2, low: 8, high: 15, reps: 12, weight: 0 } },
];
/** The one of them done least this week, never one that is part of today or hurts. @param {object[]} steps @param {string[]} sore areas */
export function extraFor(steps, history, sore = []) {
  const today = new Set(steps.flatMap((s) => EXERCISES[s.ex].muscles));
  return EXTRA.filter((x) => !today.has(x.muscle) && !sore.includes(x.area)).sort((a, b) => (history.week[a.muscle] ?? 0) - (history.week[b.muscle] ?? 0))[0] ?? null;
}

/**
 * A weight typed before Start. @param {string} ex @param {number} lb @param {{was: {weight: number, guess?: boolean}, history: object, kit: object}} o was: the lift as the day has it
 * @returns {{why: 'jump', ex: string, to: number, from: number, safe: number, line: string}|null}
 */
export function typedLimit(ex, lb, { was, history, kit }) {
  const lift = EXERCISES[ex];
  if (lift.load === 'body' || !was || cameFrom(was) === 'guess') return null;
  const from = Math.max(history.best[ex] ?? 0, was.weight);
  const safe = nextWeight(lift, kit, from);
  if (safe == null || atOrBelow(lift, kit, lb) <= reach(ex, from, false, kit)) return null;
  return { why: 'jump', ex, to: lb, from, safe, line: `${lb} is a big jump from ${from}.` };
}
