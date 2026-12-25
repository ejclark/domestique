/**
 * Your progress, worked out from what is saved and nothing else: workouts done against the plan, each main lift against its
 * first saved session, tape readings, energy after workouts, and one line that says on track, not on track, or too soon to
 * tell. Pure: progress-ui.js draws it, and the tests read the same words.
 *
 * What decides the one line is workouts and lifts, the two things done every week. Tape counts once it moves by more than a
 * tape can be wrong by (tape-change); energy and chest are shown and not judged: we hold no source that says how much is a lot.
 */
import { EXERCISES } from './library.js';
import { BONUS, EASY, DAYS, SPLITS, didDay, weeklySets } from './program.js';

/** The line: four workouts a week for nine weeks, 30 of the 36 to reach it. */
export const LINE = { from: '2026-12-28', weeks: 9, perWeek: 4, goal: 30 };
/** An arm reading has to move this far, inches, to be more than the tape (tape-change in sources.js: 2 x √2 x 0.26 cm). */
export const ARM_REAL = 0.3;
/** This many sessions of a lift without going up is a stall; fewer is too soon to say (our own rule). */
export const STALL = 4;
/** Ratings averaged at each end of the energy line (our own rule). */
const ENDS = 3;
/** The muscles he asked to lead, and the weekly hard sets the ACSM stand ties to more growth (weekly-sets). */
export const LEAD = ['chest', 'biceps', 'triceps'];
export const SETS_AIM = 10;

const DAY_MS = 86400000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Midnight, on the phone's clock, of a day written 2026-12-28. */
export const dayStart = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
/** The day a moment falls on, on the phone's clock, written the same way. */
export const dayOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const dayWords = (day) => { const [, m, d] = day.split('-').map(Number); return `${MONTHS[m - 1]} ${d}`; };
/** Whole days between two days, whatever the clocks did in between. */
const daysFrom = (a, b) => Math.round((dayStart(b) - dayStart(a)) / DAY_MS);

/** Days of the program done from the first day of the line, one a day: marking a day done twice is one, and the bonus is extra. @returns {number[]} for each week, how many */
function byWeek(sessions, line) {
  const did = sessions.filter((s) => s.dayId && s.dayId !== BONUS && !s.discarded && didDay(s));
  const days = new Set(did.map((s) => dayOf(s.at)));
  const early = new Set(did.filter((s) => s.dayId !== EASY).map((s) => dayOf(s.at))); // the first week's, done on the weekend before it (week-plan.js)
  const weeks = Array(line.weeks).fill(0);
  for (const d of days) {
    const w = Math.floor(daysFrom(line.from, d) / 7);
    if (w >= 0 && w < line.weeks) weeks[w] += 1;
    else if (early.has(d) && daysFrom(line.from, d) >= -2 && daysFrom(line.from, d) < 0) weeks[0] += 1;
  }
  return weeks;
}

/**
 * Workouts against the plan. A week is judged once it is over, so a workout moved to another day of its week costs nothing.
 * @returns {{done: number, planned: number, goal: number, weeks: number[], now: number, state: 'early'|'yes'|'no', text: string}}
 *   now: the week under way, 0 for the first; -1 before it, line.weeks once it is over
 */
export function workoutsView(sessions, now, line = LINE) {
  const weeks = byWeek(sessions, line);
  const at = Math.floor(daysFrom(line.from, dayOf(now)) / 7);
  const nowWeek = Math.max(-1, Math.min(line.weeks, at));
  const planned = line.weeks * line.perWeek;
  const done = weeks.reduce((a, n) => a + n, 0);
  const v = { done, planned, goal: line.goal, weeks, now: nowWeek };
  if (nowWeek < 0) return { ...v, state: 'early', text: `The count starts ${dayWords(line.from)}.` };
  const missed = weeks.slice(0, nowWeek).reduce((a, n) => a + line.perWeek - n, 0); // of the weeks that are over
  const today = dayOf(now);
  const daysLeft = 7 - (daysFrom(line.from, today) % 7) - (sessions.some((s) => dayOf(s.at) === today && s.dayId && s.dayId !== BONUS) ? 1 : 0); // of this week, today too while it is open
  const thisWeek = Math.max(0, Math.min(line.perWeek - (weeks[nowWeek] ?? 0), daysLeft));
  const most = nowWeek === line.weeks ? done : done + thisWeek + (line.weeks - nowWeek - 1) * line.perWeek;
  const spare = most - line.goal;
  const slack = Math.ceil(((planned - line.goal) * nowWeek) / line.weeks); // the misses it can take, spread over the weeks
  if (done >= line.goal) return { ...v, state: 'yes', text: `Goal of ${line.goal} reached.` };
  if (nowWeek === line.weeks) return { ...v, state: 'no', text: `The goal was ${line.goal}.` };
  if (spare < 0) return { ...v, state: 'no', text: `${missed} missed. At ${line.perWeek} a week the most you can end on is ${most}.` };
  const can = (missed > 0 ? `${missed} missed. ` : '') + (spare ? `You can miss ${spare} more and still reach ${line.goal}.` : `Every one left counts to reach ${line.goal}.`);
  if (!nowWeek) return { ...v, state: 'early', text: can };
  return { ...v, state: missed <= slack ? 'yes' : 'no', text: can };
}

/** The main lifts of a split: the big, loaded ones, in the order of its days. */
export function mainLifts(days) {
  const all = SPLITS[days].days.flatMap((id) => DAYS[id].items.map((it) => it.ex));
  return [...new Set(all)].filter((ex) => EXERCISES[ex].kind === 'compound' && !['body', 'band'].includes(EXERCISES[ex].load));
}

/** The heaviest working set of a lift in one saved workout that made its rep range; the heaviest of all when none did. */
function bestSet(row, item) {
  const sets = (row.log ?? []).filter((l) => l.kind === 'work' && l.ex === item.ex && l.reps > 0);
  const made = sets.filter((s) => s.reps >= (item.low ?? 0));
  return (made.length ? made : sets).toSorted((a, b) => b.weight - a.weight || b.reps - a.reps)[0] ?? null;
}

const shortName = (ex) => EXERCISES[ex].name.replace(/ \(.*\)$/, '');

/** Does one lift lead to another by getting harder? */
function leadsTo(from, to) {
  for (let ex = EXERCISES[from]?.harder, n = 0; ex && n < 4; ex = EXERCISES[ex]?.harder, n++) if (ex === to) return true;
  return false;
}

/**
 * Each main lift, its first saved session against the better of its last two. Weight first, then reps at the same weight. A lift that moved on
 * to its harder version is up, and is then compared with that version's own first session: the two weights don't compare.
 * @param {object[]} rows saved workouts with their sets (lift-rows.js), any order @param {number} days
 */
export function liftsView(rows, days) {
  const list = rows.filter((r) => !r.discarded && r.log?.length).toSorted((a, b) => a.at - b.at);
  const lifts = mainLifts(days).map((slot) => {
    const runs = [];
    for (const row of list) {
      const item = (row.items ?? []).find((it) => (it.slot ?? it.ex) === slot && !it.light); // light on purpose: not where it started
      const set = item && bestSet(row, item);
      if (set) runs.push({ ex: item.ex, weight: set.weight, reps: set.reps });
    }
    const last = runs.at(-1);
    if (!last) return { slot, name: shortName(slot), n: 0, state: 'none' };
    const same = runs.filter((r) => r.ex === last.ex);
    const first = same[0];
    const best = same.slice(-2).toSorted((a, b) => b.weight - a.weight || b.reps - a.reps)[0]; // of the last two, so one light day isn't a step back
    const harder = runs.some((r) => leadsTo(r.ex, last.ex));
    const step = best.weight - first.weight || best.reps - first.reps;
    const state = step > 0 || (harder && step === 0) ? 'up' : same.length === 1 ? 'first' : same.length >= STALL ? 'stuck' : 'soon';
    return { slot, name: shortName(last.ex), load: EXERCISES[last.ex].load, n: runs.length, first, best, harder, state };
  });
  const up = lifts.filter((l) => l.state === 'up').length;
  const stuck = lifts.filter((l) => l.state === 'stuck').length;
  const fresh = lifts.length - up - stuck;
  const state = stuck ? 'no' : up * 2 >= lifts.length ? 'yes' : 'early'; // on track takes half of them up, not the first one
  const text = up || stuck
    ? `${up} of ${lifts.length} up since the first time${stuck ? `, ${stuck} stalled` : ''}${fresh ? `, ${fresh} too new to tell` : ''}.`
    : lifts.some((l) => l.n) ? 'The first weights are in. Each lift’s second time shows a change.' : 'Nothing lifted yet. Your first workout sets the start.';
  return { lifts, up, stuck, of: lifts.length, state, text };
}

const round = (v, places) => Number(v.toFixed(places));
/** First and latest reading of a part, and how far it moved. */
function partView(tape, part) {
  const has = tape.filter((t) => Number.isFinite(t[part]));
  if (!has.length) return null;
  const [first, last] = [has[0], has.at(-1)];
  return { n: has.length, first: first[part], last: last[part], from: first.day, to: last.day, change: round(last[part] - first[part], 2) };
}

/** Tape readings. Only the arm is judged, and only once it has moved further than a tape can be off. */
export function tapeView(tape) {
  const [arm, chest] = [partView(tape, 'arm'), partView(tape, 'chest')];
  const real = arm && Math.abs(arm.change) >= ARM_REAL;
  const text = !arm && !chest ? 'No reading yet. The first one is what the rest are held against.'
    : Math.max(arm?.n ?? 0, chest?.n ?? 0) < 2 ? 'The start is in. A second reading shows a change.'
      : !arm || arm.n < 2 ? '' : real ? 'Your arm moved more than a tape can be off.' : `An arm change under ${ARM_REAL} in can be the tape, not you.`;
  return { arm, chest, state: real && arm.change > 0 ? 'yes' : 'early', text };
}

const mean = (list) => list.reduce((a, e) => a + e.n, 0) / list.length;
/** Energy after workouts: the first three ratings against the last three, never the same one in both. */
export function energyView(energy) {
  const n = energy.length;
  if (!n) return null;
  if (n < 2 * ENDS) return { n, all: energy, text: `${n} rated, up to Dec 25. Now it asks how hard the workout was.` };
  const [first, last] = [mean(energy.slice(0, ENDS)), mean(energy.slice(-ENDS))].map((v) => round(v, 1));
  return { n, all: energy, first, last, text: `Your first ${ENDS} ratings against your last ${ENDS}, on average. A bar is a workout; 1 is drained, 5 is charged.` };
}

/** How hard each workout was. Shown and not judged: hard is not better, and neither is easy. */
export const hardView = (hard) => ({ n: hard.length, all: hard, text: hard.length ? `A bar is a workout; 10 is all you had. Two at 9 or 10 in a row take one set off each lift the next time.` : 'Not rated yet. It asks once after each workout.' });

/** Working sets of the last seven days for the muscles that lead, a set that works one indirectly as half (indirect-half). */
export function setsView(rows, now) {
  const done = rows.filter((r) => !r.discarded && r.log?.length && r.at <= now && now - r.at < 7 * DAY_MS)
    .map((r) => ({ items: [...new Set(r.log.map((l) => l.ex))].filter((ex) => EXERCISES[ex]).map((ex) => ({ ex, sets: r.log.filter((l) => l.kind === 'work' && l.ex === ex).length })) }));
  const all = weeklySets(done);
  return LEAD.map((m) => ({ muscle: m, sets: all[m] ?? 0 }));
}

/** The one line, from workouts and lifts. */
function verdict(workouts, lifts, over) {
  const count = `${workouts.done} of ${workouts.planned} workouts, ${lifts.up} of ${lifts.of} lifts up`;
  if (over) {
    const made = workouts.done >= workouts.goal && lifts.up === lifts.of;
    return { tone: made ? 'yes' : 'no', title: made ? 'You reached it' : 'Not all the way', text: `${count}.` };
  }
  const off = [workouts.state === 'no' && 'workouts are behind', lifts.state === 'no' && `${lifts.stuck === 1 ? 'one lift has' : `${lifts.stuck} lifts have`} stalled`].filter(Boolean);
  if (off.length) return { tone: 'no', title: 'Not on track', text: `${off.join(' and ').replace(/^./, (c) => c.toUpperCase())}.` };
  if (workouts.state === 'yes' && lifts.state === 'yes') return { tone: 'yes', title: 'On track', text: `${count}.` };
  if (workouts.state === 'yes') return { tone: 'yes', title: 'On track so far', text: 'On workouts. Too soon to tell on the lifts.' };
  return { tone: 'early', title: 'Too soon to tell', text: workouts.now < 0 ? `The nine weeks start ${dayWords(LINE.from)}.` : lifts.state === 'yes' ? 'Lifts are going up. The first full week tells about workouts.' : 'The first full week and a second go at each lift will tell.' };
}

/**
 * The whole screen.
 * @param {{rows: object[], sessions: object[], days: number, body: {tape: object[], energy: object[]}, now: number, line?: typeof LINE, keeps?: boolean}} o
 *   rows: saved workouts with their sets; sessions: the same ones as the start screen has them, for a browser that keeps no rows; keeps: false in one
 */
export function progressView({ rows, sessions, days, body, now, line = LINE, keeps = true }) {
  const all = [...new Map([...sessions, ...rows].map((s) => [s.at, s])).values()];
  const workouts = workoutsView(all, now, line);
  const lifts = liftsView(rows, days);
  if (!keeps) Object.assign(lifts, { lifts: [], up: 0, stuck: 0, state: 'early', text: 'This browser doesn’t keep your sets, so lifts can’t be compared here.' });
  if (days < line.perWeek && workouts.done < line.goal) workouts.plan = `Your plan is set to ${days} days a week. ${line.goal} takes ${line.perWeek}: change it in Plan settings.`;
  const end = dayOf(dayStart(line.from) + (line.weeks * 7 - 1) * DAY_MS + DAY_MS / 2); // noon, so a clock change can't move it
  const left = daysFrom(dayOf(now), end);
  return {
    screen: 'progress',
    when: workouts.now < 0 ? `${dayWords(line.from)} to ${dayWords(end)}` : left < 0 ? `Ended ${dayWords(end)}` : left < 14 ? `${left + 1} ${left ? 'days' : 'day'} left, to ${dayWords(end)}` : `${Math.round((left + 1) / 7)} weeks left, to ${dayWords(end)}`,
    verdict: verdict(workouts, lifts, left < 0),
    workouts, lifts, tape: tapeView(body.tape), energy: energyView(body.energy), hard: hardView(body.hard ?? []), sets: keeps ? setsView(rows, now) : null,
  };
}

/** The row on the start screen that opens it: the count, from what the page already has. */
export const progressRow = (sessions, now, line = LINE) => {
  const w = workoutsView(sessions, now, line);
  return w.now < 0 ? `Starts ${dayWords(line.from)}: workouts, lifts, tape, how hard` : `${w.done} of ${w.planned} workouts · lifts, tape, how hard`;
};
