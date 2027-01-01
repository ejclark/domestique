/**
 * A workout in two or three goes (ADR 0109). Whatever is left of the last one stays open until the end of the day: two lifts before
 * work, the rest at night. Each go is saved as a workout of its own, as always, with `partOf`: the first go's time. What is left is worked
 * out from the saved sets, so nothing is kept for it, one saved by an older version opens the same way, and after that nothing has to
 * happen: it is only no longer offered. No count of what was left.
 *
 * The same sets split over a day build about the same muscle (in-goes, next-day in sources.js). How long it stays open is the owner's rule, not a sourced one. Pure.
 */
import { EXERCISES } from './library.js';
import { DAYS } from './program.js';
import { NIGHT, dayAt, liftDay } from './week-plan.js';

/** From 6 in the evening on, a workout has the next day too (our own number); the day itself ends at 3 at night (week-plan.js liftDay). */
const EVENING = 18;
/** When a workout begun at `at` closes: the end of its day, or of the next one for one begun in the evening. By the calendar, so a change of the clocks moves nothing. */
export function closesAt(at) {
  const d = new Date(liftDay(at)), h = new Date(at).getHours();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + (h >= EVENING || h < NIGHT ? 2 : 1), NIGHT).getTime();
}
/** Does it close today, or tomorrow? */
export const lastDay = (until, now) => liftDay(until - 1) <= liftDay(now);

/** The first go's time: what all the goes of one workout share. */
export const rootOf = (s) => s.partOf ?? s.at;
const workOf = (row, ex) => (row.log ?? []).filter((l) => l.kind === 'work' && l.ex === ex).length;

/** Sets done of one lift of the day, over every go: also as the lift that stood in for it (swap.js). */
function doneOf(item, items, goes) {
  const slot = item.slot ?? item.ex;
  return goes.reduce((n, g) => n + workOf(g, item.ex) + (g.items ?? []).filter((it) => it.ex !== item.ex && (it.slot ?? it.ex) === slot && !items.some((x) => x.ex === it.ex)).reduce((a, it) => a + workOf(g, it.ex), 0), 0);
}

/** The lifts with sets still to do, in the day's order. @param {object[]} goes the first go first @returns {{item: object, done: number, left: number}[]} */
export const toGo = (goes) => goes[0].items.map((item) => ({ item, done: doneOf(item, goes[0].items, goes) })).map((x) => ({ ...x, left: x.item.sets - x.done })).filter((x) => x.left > 0);

/** Does the coming workout train what this lift is for? By main muscles alone: a row's help for the biceps closes no curl. */
const sameMuscle = (ex, items) => items.some((it) => EXERCISES[it.ex].muscles.some((m) => EXERCISES[ex].muscles.includes(m)));

/**
 * What is still open of the last workout, or null. `left` can be empty: then all that is left of it moved to the next workout (back), and nothing is offered.
 * @param {object[]} rows saved workouts with their sets (lift-rows.js), any order
 * @param {{now: number, letGo?: number|null, next?: {id: string, at: number, items: object[]}|null}} o letGo: the one they ended for good;
 *   next: the next workout of a plan with a calendar. One due today or tomorrow has first call on its muscles: a lift for the same ones comes back with it.
 * @returns {{at: number, dayId: string|null, name: string, until: number, goes: object[], left: ReturnType<typeof toGo>, back: string[], nextAt: number|null}|null}
 *   back: the lifts that moved to nextAt
 */
export function stillOpen(rows, o) {
  const kept = rows.filter((r) => !r.discarded && r.at <= o.now).toSorted((a, b) => b.at - a.at);
  const planned = kept.find((r) => r.dayId && !DAYS[r.dayId]?.outside);
  return (planned && openOf(kept, planned, o)) || (kept[0] && kept[0] !== planned ? openOf(kept, kept[0], o) : null); // an extra set in between closes nothing
}
/** The same for the workout that `last` is a go of. */
function openOf(kept, last, { now, letGo = null, next = null }) {
  const lifted = kept.filter((r) => r.log?.some((l) => l.kind === 'work') && r.items?.every((it) => EXERCISES[it.ex]));
  if (!lifted.includes(last)) return null; // nothing yet, or a day marked done by hand since: that closes the one before
  const at = rootOf(last), until = closesAt(at);
  const goes = lifted.filter((r) => rootOf(r) === at).toSorted((a, b) => a.at - b.at);
  if (now >= until || at === letGo || goes[0].at !== at) return null; // the first go is gone, or isn't counted: nothing says what the day was
  const other = next && next.id !== last.dayId && next.at <= dayAt(liftDay(now), 1) ? next : null;
  const all = toGo(goes);
  const back = other ? all.filter((x) => sameMuscle(x.item.ex, other.items)).map((x) => x.item.ex) : [];
  const left = all.filter((x) => !back.includes(x.item.ex));
  if (!all.length) return null;
  return { at, dayId: last.dayId ?? null, name: goes[0].name ?? DAYS[last.dayId]?.name ?? 'Workout', until, goes, left, back, nextAt: other?.at ?? null };
}

/** The weight a lift was last done at, over the goes: a lift made lighter halfway goes on lighter. */
const lastWeight = (goes, ex) => goes.flatMap((g) => g.log ?? []).findLast((l) => l.kind === 'work' && l.ex === ex)?.weight;

/**
 * Does the page open on what is left? Of a workout begun today, always. Of last night's, while today has none of its own or has the same one again; another one
 * leads today, and the rest is a row under it. @param {{at: number, dayId: string|null}} open @param {string|null} todayId the plan's own for today, null for none
 */
export const leadsToday = (open, todayId, now) => liftDay(open.at) === liftDay(now) || !todayId || todayId === open.dayId;
/** What is left, as a workout to do. A lift begun in an earlier go goes on at the weight of its last set (asIs), and its sets go on counting from there (`before`). */
export function restOf(open) {
  const { straight, brisk, focus } = DAYS[open.dayId] ?? {};
  const items = open.left.map(({ item, done, left }) => (done ? { ...item, weight: lastWeight(open.goes, item.ex) ?? item.weight, sets: left, asked: item.asked ?? item.sets, asIs: true, before: done } : item));
  return { id: open.dayId, name: open.name, focus: focus ?? '', ...(straight && { straight }), ...(brisk && { brisk }), items };
}
/** "Set 3 of 3", not "Set 1 of 1", for a lift begun in an earlier go. @param {object[]} steps @param {object[]} items */
export const goOn = (steps, items) => (items.some((it) => it.before) ? steps.map((s) => { const n = s.kind === 'work' ? items.find((it) => it.ex === s.ex)?.before : 0; return n ? { ...s, set: s.set + n, of: s.of + n } : s; }) : steps);

/** Workouts by what they belong to, each with its goes in order; one whose first go isn't there any more is still one. */
const together = (list) => [...Map.groupBy(list, rootOf).values()].map((goes) => goes.toSorted((a, b) => a.at - b.at));

/**
 * The same for the rows, sets and all: what "last time" and the progress of a lift read. What isn't counted is out before the goes are put
 * together, or it would come back inside another.
 * @param {object[]} rows any order
 */
export function wholeRows(rows) {
  const kept = rows.filter((r) => !r.discarded);
  if (!kept.some((r) => r.partOf)) return kept;
  return together(kept).map(([first, ...more]) => (more.length ? { ...first, log: [first, ...more].flatMap((g) => g.log ?? []), items: [first, ...more].flatMap((g) => g.items ?? []).filter((it, i, all) => all.findIndex((x) => x.ex === it.ex) === i) } : first));
}

const sum = (list, k) => list.reduce((n, s) => n + (s[k] ?? 0), 0);
/** One lift over several goes. */
const joined = (all) => ({ ...all[0], done: sum(all, 'done'), ...(all.some((l) => l.top != null) && { top: Math.max(...all.map((l) => l.top ?? 0)) }), ...(all.some((l) => l.past) && { past: true }) });

/**
 * Saved workouts as the plan, the week and the progress count them: the goes of one are one, on the day it began. A list with no second go is given back as it is.
 * @param {object[]} sessions newest first
 */
export function whole(sessions) {
  if (!sessions.some((s) => s.partOf)) return sessions;
  return together(sessions).toSorted((a, b) => b[0].at - a[0].at).map((goes) => {
    const [first] = goes;
    if (goes.length === 1) return first;
    const lifts = Object.values(Object.groupBy(goes.flatMap((g) => g.lifts ?? []), (l) => l.ex)).map(joined);
    return { ...first, setsDone: sum(goes, 'setsDone'), setsPlanned: Math.max(first.setsPlanned ?? 0, sum(goes, 'setsDone')), reps: sum(goes, 'reps'), minutes: sum(goes, 'minutes'), upCount: sum(goes, 'upCount'), lifts };
  });
}
