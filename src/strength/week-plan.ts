/**
 * The calendar of a split that keeps to one (program.ts SPLITS `on`: four days, upper and lower). Pure: saved workouts in,
 * the week out. Everything about a missed day is in this file, so a rule can be changed in one place.
 *
 * The order never changes. Each workout falls on the later of its own day and the day after the one before it, so a missed
 * Monday moves to Tuesday, Tuesday's to the open Wednesday, and Thursday's stays put. One workout a day. What no longer fits
 * by its last day (`by`) is let go, and Monday starts the week over, less what was done early on the weekend. Two upper days or two lower days never run together.
 *
 * A plan begins the day it is picked and joins the week where it is (beginOf): what was done of it this week counts, and nothing before it was missed.
 * A day of lifting ends at 3 at night (day.ts liftDay): a workout begun just before midnight, or just after, is the evening's.
 */
import { BONUS, DAYS, EASY, SPLITS, didDay, longAway } from './program.ts';
import { NIGHT, dayAt, dowOf, liftDay, localDay, mondayOf, noonOf } from '../day.ts';

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const longDay = (t) => LONG[dowOf(t)];

/** One day of the week, and what it holds. */
type Cell = {at: number, id: string|null, state: 'done'|'missed'|'plan'|'open', from: number|null};

/** Does this split keep to a calendar? */
export const keepsDays = (days) => Boolean(SPLITS[days]?.on);

/** The workouts of one day, by the days of the plan: the bonus is extra, and one stopped early leaves its day to do. */
const doneOn = (sessions, day) => sessions.filter((s) => DAYS[s.dayId] && s.dayId !== BONUS && didDay(s) && liftDay(s.at) === day);

/**
 * The day the plan counts from: the day it was picked, or the first workout of it done that week, whichever came first. Never later than today: a page from
 * before Dec 31 saved "next Monday" for a plan picked in the middle of a week, and that week went empty.
 */
function beginOf({ days, sessions, planAt }, today) {
  const start = Math.min(dayAt(planAt), today), monday = mondayOf(today);
  if (start <= monday) return start;
  return Math.min(start, ...WEEKDAYS.map((_, n) => dayAt(monday, n)).filter((day) => day < start && doneOn(sessions, day).some((s) => SPLITS[days].days.includes(s.dayId))));
}

/**
 * One week, Monday to Sunday.
 * @param s planAt: the day the plan was picked; nothing before it was missed
 * @returns id: the workout done or planned that day, or on a missed day the one that was; from: the weekday it
 *   moved from; today: its cell
 */
export const planWeek = (s: {days: number, sessions: Loose[], planAt: number, now: number}): {cells: Cell[], today: number,   dropped: string[]} => weekOf(s, liftDay(s.now));

/** The week that holds `day`, as it stands on that day. */
function weekOf(s, day) {
  const { days, sessions } = s, { days: order, on, by } = SPLITS[days];
  const start = beginOf(s, day), monday = mondayOf(day), today = dowOf(day);
  const at = WEEKDAYS.map((_, n) => dayAt(monday, n));
  /** The workouts of one day, in the order they were done. The easy day, or a day of another split, is that day's workout too. */
  const did = (n) => doneOn(sessions, dayAt(monday, n)).sort((a, b) => a.at - b.at).map((x) => x.dayId);
  const slot = (id) => (id === EASY ? 0 : order.includes(id) ? order.indexOf(id) : null);
  /** Done on the weekend before, though that week no longer asked for it: done early, for this one, as the page offers it: the first, then the second. */
  const early = (k) => [-2, -1].some((n) => did(n).includes(order[k]) && (dayAt(monday, n) < start || n + 7 > by[k] || WEEKDAYS.some((_, m) => m - 7 < n && did(m - 7).includes(order[k]))));
  const from = Math.max(0, order.findIndex((_, k) => !early(k)));
  // begun on a Wednesday or later: the workouts of the days that are left, in their order, and no catching up on a weekend; on from the one it was begun with
  const late = start > dayAt(monday, 1) ? dowOf(start) : 0;
  const first = [on.findIndex((n) => n >= late), ...did(late).map((id) => order.indexOf(id))].filter((k) => k >= 0);
  // somebody who hasn't lifted for two weeks begins on the Monday; until then a free day opens on the easy one (render.ts)
  const fresh = !did(late).some((id) => order.includes(id)) && longAway(sessions.filter((x) => liftDay(x.at) < start), noonOf(start));
  const join = !late ? 0 : fresh ? order.length : Math.min(order.length, ...first);
  let left = [...order.keys()].slice(Math.max(from, join));
  const dropped: string[] = [];
  let yesterday = slot(did(-1).at(-1)); // which workout sat on the day before
  const cells = at.map((t, n): Cell => {
    const cell: Cell = { at: t, id: null, state: 'open', from: null };
    const before = yesterday;
    yesterday = null;
    const done = did(n);
    if (done.length) {
      yesterday = slot(done.at(-1));
      left = left.filter((k) => !done.includes(order[k]));
      return { ...cell, id: done.findLast((id) => order.includes(id)) ?? done.at(-1), state: 'done' }; // an extra after it doesn't hide the day's own
    }
    while (left.length && by[left[0]] < n) dropped.push(order[left.shift()]);
    if (!left.length || on[left[0]] > n || t < start) return cell;
    if (before !== null && (before - left[0]) % 2 === 0) return cell; // the order alternates upper and lower
    if (n < today) return { ...cell, id: order[left[0]], state: 'missed' };
    const k = left.shift();
    yesterday = k;
    return { ...cell, id: order[k], state: 'plan', from: on[k] < n ? on[k] : null };
  });
  return { cells, today, dropped: [...dropped, ...left.map((k) => order[k])] };
}

/**
 * A workout stopped before half its sets has its day again, when the week has room for it. Where coming back would push another one out, it counts (`joined`), and
 * the next one takes in what was missed (carry.ts). Asked as the week stood the morning after, so the answer stays. Nothing of it is saved.
 * @param sessions newest first
 */
export function withJoined<S extends {at: number, dayId: string, setsDone: number, setsPlanned?: number}>(sessions: S[], { days, planAt }: {days: number, planAt: number}): S[] {
  const order = SPLITS[days]?.days ?? [], open = sessions.findIndex((s) => order.includes(s.dayId) && s.setsDone > 0 && !didDay(s));
  if (!keepsDays(days) || open < 0) return sessions;
  const cut = sessions[open], before = withJoined(sessions.slice(open + 1), { days, planAt }), now = noonOf(dayAt(liftDay(cut.at), 1)), as = { ...cut, joined: true };
  const lost = (one: S) => planWeek({ days, planAt, now, sessions: [one, ...before] }).dropped.length;
  return [...sessions.slice(0, open), lost(cut) > lost(as) ? as : cut, ...before];
}

/** Today and the six days after it, however the week falls: this week's cells, then next week's own plan. */
export function nextSeven(s): ReturnType<typeof planWeek>['cells'] {
  const { cells, today } = planWeek(s);
  return [...cells, ...weekOf(s, dayAt(cells[0].at, 7)).cells].slice(today, today + 7);
}

/** The next workout and its day: this week's, else the first of the week after. */
export function nextUp(s) {
  const { cells } = planWeek(s);
  const c = cells.find((x) => x.state === 'plan');
  if (c) return { id: c.id, at: c.at };
  const next = weekOf(s, dayAt(cells[0].at, 7)).cells.find((x) => x.state === 'plan'); // next week's own plan: what was done early on the weekend is not offered again
  return { id: next.id, at: next.at };
}

/** Today and the six days after it while something else takes today: what is left of another workout. The plan's own moves on, as it will if today passes without it. */
export const sevenWith = (s, id) => { const day = liftDay(s.now); return [{ at: day, id, state: 'plan', from: null }, ...nextSeven({ ...s, now: noonOf(dayAt(day, 1)) }).slice(0, 6)]; };

/** Is a workout planned that day? (the Today page) */
export function plannedOnDay(s, t) {
  const cell = [...planWeek(s).cells, ...nextSeven(s)].find((c) => c.at === dayAt(t));
  return cell ? cell.state === 'plan' : SPLITS[s.days].on.includes(dowOf(t));
}

/** "Today", "Tomorrow" or the weekday. */
export const whenWord = (t, now) => (dayAt(t) === liftDay(now) ? 'Today' : dayAt(t) === dayAt(liftDay(now), 1) ? 'Tomorrow' : longDay(t));

/** Past midnight the day before goes on: "Tonight", for the calendar on the wall says another day. */
export const todayWord = (now) => (liftDay(now) === dayAt(now) ? `Today, ${longDay(now)}` : 'Tonight');

/** Whose workout it is, when it isn't today's: "Saturday's workout", "Done last night". @param t its day @param at when it was done, or null */
export function whoseDay(t: number, at: number|null, now) {
  if (at === null) return `${whenWord(t, now)}'s workout`;
  const h = new Date(at).getHours();
  return dayAt(t) === liftDay(now) ? 'Done today' : dayAt(t) === dayAt(liftDay(now), -1) ? `Done ${h >= 18 || h < NIGHT ? 'last night' : 'yesterday'}` : `Done ${longDay(t)}`;
}

/**
 * The missed day to ask about: the latest one, this week's or last week's, unless it was answered or a workout has been done
 * since. Null when there is nothing to ask.
 * */
export function missedDay(s: {days: number, sessions: Loose[], planAt: number, now: number, misses?: {day: string, why: string, at: number}[]}) {
  const week = planWeek(s);
  const before = dayAt(week.cells[0].at, -1);
  const past = before >= s.planAt ? weekOf(s, before).cells : [];
  const cell = [...past.map((c) => (dayAt(c.at) === before && c.state === 'plan' ? { ...c, state: 'missed' } : c)), ...week.cells].findLast((c) => c.state === 'missed');
  if (!cell) return null;
  if ((s.misses ?? []).some((m) => m.day === localDay(cell.at))) return null;
  if (s.sessions.some((x) => x.dayId === cell.id && x.setsDone > 0 && liftDay(x.at) === cell.at)) return null; // begun, and put down again: nothing got in the way of nothing
  if (s.sessions.some((x) => [...SPLITS[s.days].days, EASY].includes(x.dayId) && didDay(x) && liftDay(x.at) > cell.at)) return null;
  const moved = week.cells.find((c) => c.state === 'plan' && c.id === cell.id && c.at > cell.at && past.every((p) => p.at !== cell.at));
  return { day: cell.at, id: cell.id, to: moved?.at ?? null };
}

/** What a missed day is put down to, one tap. */
export const REASONS = [['tired', 'Slept badly'], ['time', 'No time'], ['sore', 'Sore or hurt'], ['start', "Couldn't get going"]];
/** The fifth answer: it did happen, away from the page. The workout is marked done on its own day. */
export const DID = ['did', 'I did it, mark it done'];
/** The sixth: no reason. Kept like one, so the question goes and stays gone; it has no answer and is never counted as a cause. */
export const SKIP = ['skip', 'Skip the question'];
/** The same reason twice inside this long means work on the cause (our own rule, not a sourced one). */
const TWICE_WITHIN = 28 * 86400000;

/** The answer to a reason, the first time and once it has come up before. Our own words and our own rules of thumb. */
const ANSWERS = {
  tired: ['Rough night. If you need less today, turn on Shorter workouts in Plan settings, and off again tomorrow.', "Twice now it was sleep, so that's what to fix: pick tonight's lights-out time now, and keep the evening as your makeup slot."],
  time: ['It happens. No morning? The evening is your makeup slot.', 'Twice now it was time. Turn on Shorter workouts in Plan settings, about half an hour, until things calm down.'],
  sore: ['Go a step lighter, and skip any lift that hurts. If it hurts at rest, give it the day and get it looked at.', 'Twice now it was soreness. Drop the weight one step on the lifts that set it off, and get it looked at if it hurts at rest.'],
  start: ['Fair. Today, just promise yourself the first set.', 'Twice now it was getting going. Lay your gear out tonight, then promise yourself only the first set.'],
};

/** The words for the last answer, while it is still that day; '' otherwise. */
export function missAnswer(misses: {day: string, why: string, at: number}[], now) {
  const last = misses.at(-1);
  if (!last || liftDay(last.at) !== liftDay(now)) return '';
  if (!ANSWERS[last.why]) return '';
  const again = misses.some((m) => m !== last && m.why === last.why && Date.parse(last.day) - Date.parse(m.day) < TWICE_WITHIN);
  return ANSWERS[last.why][again ? 1 : 0];
}

/** The question, and where the workout goes. */
export function missWords(miss, now) {
  const name = DAYS[miss.id].name;
  const to = miss.to === null ? 'No open day left this week, so on to the next workout.'
    : `It moves to ${dayAt(miss.to) === liftDay(now) ? 'today' : longDay(miss.to)}, and the week follows.`;
  return { title: `${longDay(miss.day)}'s ${name} didn't happen.`, sub: `${to} What got in the way?` };
}
