/**
 * The calendar of a split that keeps to one (program.js SPLITS `on`: four days, upper and lower). Pure: saved workouts in,
 * the week out. Everything about a missed day is in this file, so a rule can be changed in one place.
 *
 * The order never changes. Each workout falls on the later of its own day and the day after the one before it, so a missed
 * Monday moves to Tuesday, Tuesday's to the open Wednesday, and Thursday's stays put. One workout a day. What no longer fits
 * by its last day (`by`) is let go, and Monday starts the week over, less what was done early on the weekend. Two upper days or two lower days never run together.
 */
import { BONUS, DAYS, EASY, SPLITS, didDay } from './program.js';

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Midnight by this phone's calendar, n days on. */
export function dayAt(t, n = 0) {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
}
/** 0 = Monday. */
export const dowOf = (t) => (new Date(t).getDay() + 6) % 7;
/** The day as the phone keeps it, "2026-12-28": the same day after a flight. */
export const isoOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const mondayOf = (t) => dayAt(t, -dowOf(t));
export const longDay = (t) => LONG[dowOf(t)];

/** When a plan picked now begins: today on a Monday or Tuesday, else the Monday after, so nobody opens it on a Thursday to a weekend of catching up. */
export const startOf = (now) => dayAt(now, dowOf(now) > 1 ? 7 - dowOf(now) : 0);

/** Does this split keep to a calendar? */
export const keepsDays = (days) => Boolean(SPLITS[days]?.on);

/**
 * One week, Monday to Sunday.
 * @param {{days: number, sessions: object[], planAt: number, now: number}} s planAt: the first day of the plan; nothing before it was missed
 * @returns {{cells: {at: number, id: string|null, state: 'done'|'missed'|'plan'|'open', from: number|null}[], today: number,
 *   dropped: string[]}} id: the workout done or planned that day, or on a missed day the one that was; from: the weekday it
 *   moved from; today: its cell, -1 when the week is still to come
 */
export function planWeek({ days, sessions, planAt, now }) {
  const { days: order, on, by } = SPLITS[days];
  const start = dayAt(planAt);
  const monday = mondayOf(Math.max(now, start));
  const today = monday > now ? -1 : dowOf(now);
  const at = WEEKDAYS.map((_, n) => dayAt(monday, n));
  /** The workouts of one day, in the order they were done. The easy day, or a day of another split, is that day's workout too. */
  const did = (n) => sessions.filter((s) => DAYS[s.dayId] && s.dayId !== BONUS && didDay(s) && dayAt(s.at) === dayAt(monday, n)).sort((a, b) => a.at - b.at).map((s) => s.dayId);
  const slot = (id) => (id === EASY ? 0 : order.includes(id) ? order.indexOf(id) : null);
  /** Done on the weekend before, though that week no longer asked for it: done early, for this one, as the page offers it: the first, then the second. */
  const early = (k) => [-2, -1].some((n) => did(n).includes(order[k]) && (dayAt(monday, n) < start || n + 7 > by[k] || WEEKDAYS.some((_, m) => m - 7 < n && did(m - 7).includes(order[k]))));
  const from = order.findIndex((_, k) => !early(k));
  let left = [...order.keys()].slice(Math.max(0, from));
  const dropped = [];
  let yesterday = slot(did(-1).at(-1)); // which workout sat on the day before
  const cells = at.map((t, n) => {
    const cell = { at: t, id: null, state: 'open', from: null };
    const before = yesterday;
    yesterday = null;
    const done = did(n);
    if (done.length) {
      yesterday = slot(done.at(-1));
      left = left.filter((k) => !done.includes(order[k]));
      return { ...cell, id: done.at(-1), state: 'done' };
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

/** Today and the six days after it, however the week falls: this week's cells, then next week's own plan. @returns {ReturnType<typeof planWeek>['cells']} */
export function nextSeven(s) {
  const { cells } = planWeek(s);
  const all = [...cells, ...planWeek({ ...s, now: dayAt(cells[0].at, 7) }).cells];
  return WEEKDAYS.map((_, n) => {
    const at = dayAt(s.now, n);
    const done = n === 0 && s.sessions.find((x) => DAYS[x.dayId] && x.dayId !== BONUS && didDay(x) && dayAt(x.at) === at); // also on a day before the plan begins
    return all.find((c) => c.at === at) ?? { at, id: done ? done.dayId : null, state: done ? 'done' : 'open', from: null };
  });
}

/** The next workout and its day: this week's, else the first of the week after. */
export function nextUp(s) {
  const { cells } = planWeek(s);
  const c = cells.find((x) => x.state === 'plan');
  if (c) return { id: c.id, at: c.at };
  const next = planWeek({ ...s, now: dayAt(cells[0].at, 7) }).cells.find((x) => x.state === 'plan'); // next week's own plan: what was done early on the weekend is not offered again
  return { id: next.id, at: next.at };
}

/** Is a workout planned that day? (the Today page) */
export function plannedOnDay(s, t) {
  if (dayAt(t) < dayAt(s.planAt)) return false;
  const cell = planWeek(s).cells.find((c) => c.at === dayAt(t));
  return cell ? cell.state === 'plan' : SPLITS[s.days].on.includes(dowOf(t));
}

/** "Today", "Tomorrow" or the weekday. */
export const whenWord = (t, now) => (dayAt(t) === dayAt(now) ? 'Today' : dayAt(t) === dayAt(now, 1) ? 'Tomorrow' : longDay(t));

/** The day over a workout: "Today, Saturday", or whose workout it is, "Next: Monday". */
export const dayLabelOf = (t, now) => (dayAt(t) === dayAt(now) ? `Today, ${longDay(t)}` : `Next: ${longDay(t)}`);

/**
 * The missed day to ask about: the latest one, this week's or last week's, unless it was answered or a workout has been done
 * since. Null when there is nothing to ask.
 * @param {{days: number, sessions: object[], planAt: number, now: number, misses?: {day: string, why: string, at: number}[]}} s
 */
export function missedDay(s) {
  const week = planWeek(s);
  const before = dayAt(week.cells[0].at, -1);
  const past = week.today >= 0 && before >= s.planAt ? planWeek({ ...s, now: dayAt(before, 1) - 1 }).cells : [];
  const cell = [...past.map((c) => (dayAt(c.at) === before && c.state === 'plan' ? { ...c, state: 'missed' } : c)), ...week.cells].findLast((c) => c.state === 'missed');
  if (!cell) return null;
  if ((s.misses ?? []).some((m) => m.day === isoOf(cell.at))) return null;
  if (s.sessions.some((x) => x.dayId === cell.id && x.setsDone > 0 && dayAt(x.at) === cell.at)) return null; // begun, and put down again: nothing got in the way of nothing
  if (s.sessions.some((x) => [...SPLITS[s.days].days, EASY].includes(x.dayId) && didDay(x) && x.at > cell.at)) return null;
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
  time: ['It happens. No morning? The evening is your makeup slot.', 'Twice now it was time. Turn on Shorter workouts in Plan settings, about 25 minutes, until things calm down.'],
  sore: ['Go a step lighter, and skip any lift that hurts. If it hurts at rest, give it the day and get it looked at.', 'Twice now it was soreness. Drop the weight one step on the lifts that set it off, and get it looked at if it hurts at rest.'],
  start: ['Fair. Today, just promise yourself the first set.', 'Twice now it was getting going. Lay your gear out tonight, then promise yourself only the first set.'],
};

/** The words for the last answer, while it is still that day; '' otherwise. @param {{day: string, why: string, at: number}[]} misses */
export function missAnswer(misses, now) {
  const last = misses.at(-1);
  if (!last || dayAt(last.at) !== dayAt(now)) return '';
  if (!ANSWERS[last.why]) return '';
  const again = misses.some((m) => m !== last && m.why === last.why && Date.parse(last.day) - Date.parse(m.day) < TWICE_WITHIN);
  return ANSWERS[last.why][again ? 1 : 0];
}

/** The question, and where the workout goes. */
export function missWords(miss, now) {
  const name = DAYS[miss.id].name;
  const to = miss.to === null ? 'No open day left this week, so on to the next workout.'
    : `It moves to ${dayAt(miss.to) === dayAt(now) ? 'today' : longDay(miss.to)}, and the week follows.`;
  return { title: `${longDay(miss.day)}'s ${name} didn't happen.`, sub: `${to} What got in the way?` };
}
