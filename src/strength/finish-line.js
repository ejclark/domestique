/**
 * Your progress, worked out from what is saved and nothing else: workouts done against the plan, each main lift against its
 * first saved session, tape readings, energy after workouts, and one line on top: on track, what is still in reach, or too
 * soon to tell. It never says "not on track": it can't know why a workout was missed (ADR 0076). Pure: progress-ui.js draws it, and the tests read the same words.
 *
 * Workouts decide the one line; lifts going up make it a full "on track", and lifts that stay the same are said below it. Tape counts once it moves by more than a
 * tape can be wrong by (tape-change); energy and chest are shown and not judged: we hold no source that says how much is a lot.
 */
import { EXERCISES } from './library.js';
import { whole, wholeRows } from './visits.js';
import { BONUS, EASY, DAYS, SPLITS, didDay, weeklySets } from './program.js';
import { liftDay } from './week-plan.js';

/** The line: four workouts a week for nine weeks, 30 of the 36 to reach it. */
export const LINE = { from: '2026-12-28', weeks: 9, perWeek: 4, goal: 30 };
/** An arm reading has to move this far, inches, to be more than the tape (tape-change in sources.js: 2 x √2 x 0.26 cm). */
export const ARM_REAL = 0.3;
/** This many sessions of a lift without going up is said as "same as your first time"; fewer is too soon to say (our own rule). */
export const STALL = 4;
/** Ratings averaged at each end of the energy line (our own rule). */
const ENDS = 3;
/** The muscles he asked to lead, and the weekly hard sets the ACSM stand ties to more growth (weekly-sets). */
export const LEAD = ['chest', 'biceps', 'triceps'];
export const SETS_AIM = 10;

const DAY_MS = 86400000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LINE_DAYS = LINE.weeks * 7;
/**
 * The nine weeks this person is on. Somebody whose very first workout comes once those are over starts nine of their own, on the Monday of
 * that week: a page that greeted day one with "Not all the way, ended Feb 28" judged weeks they were never there for.
 */
export function lineFor(sessions, line = LINE) {
  const first = Math.min(...sessions.filter((s) => !s.discarded).map((s) => s.at));
  if (!Number.isFinite(first) || daysFrom(line.from, dayOf(first)) < LINE_DAYS) return line;
  const d = new Date(first);
  return { ...line, from: dayOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7), 12).getTime()) };
}
/** Midnight, on the phone's clock, of a day written 2026-12-28. */
export const dayStart = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
/** The day a moment falls on, on the phone's clock, written the same way. */
export const dayOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const dayWords = (day) => { const [, m, d] = day.split('-').map(Number); return `${MONTHS[m - 1]} ${d}`; };
/** Whole days between two days, whatever the clocks did in between. */
const daysFrom = (a, b) => Math.round((dayStart(b) - dayStart(a)) / DAY_MS);

/**
 * Workouts of the program done from the first day of the line: the same one marked twice on a day is one, two different ones are two, and the
 * bonus is extra.
 * @returns {{weeks: number[], first: string|null}} for each week, how many; and the day of the very first one, on the line or before it */
function byWeek(sessions, line) {
  const did = sessions.filter((s) => s.dayId && s.dayId !== BONUS && !s.discarded && didDay(s));
  const done = [...new Map(did.map((s) => [`${dayOf(liftDay(s.at))} ${s.dayId}`, { d: dayOf(liftDay(s.at)), id: s.dayId }])).values()];
  const first = done.map((w) => w.d).sort()[0] ?? null;
  const weeks = Array(line.weeks).fill(0);
  for (const { d, id } of done) {
    const w = Math.floor(daysFrom(line.from, d) / 7);
    if (w >= 0 && w < line.weeks) weeks[w] += 1;
    else if (id !== EASY && daysFrom(line.from, d) >= -2 && daysFrom(line.from, d) < 0) weeks[0] += 1; // the first week's, done on the weekend before it (week-plan.js)
  }
  return { weeks, first };
}

/**
 * How many workouts each week asked of this person: none before their first one, in the week they began only the planned days
 * still to come that day, then all of them. Nobody misses a workout from before they started.
 */
function owedByWeek(weeks, first, line) {
  const day = first ? daysFrom(line.from, first) : Infinity;
  const began = day < 0 ? 0 : Math.floor(day / 7);
  const owed = weeks.map((n, i) => (i < began ? n : i > began || day < 0 ? line.perWeek : Math.max(n, SPLITS[line.perWeek].on.filter((d) => d >= day % 7).length)));
  return { began, owed };
}

/** What to say while the goal can still be reached. */
const roomLeft = (missed, spare, goal) => (missed > 0 ? `${missed} missed. ` : '') + (spare ? `You can miss ${spare}${missed > 0 ? ' more' : ''} and still reach ${goal}.` : `Every one left counts to reach ${goal}.`);

/**
 * Workouts against the plan. A week is judged once it is over, so a workout moved to another day of its week costs nothing.
 * @param {number} [days] days a week the lifter's own plan has: fewer than the line's, and it says where that ends
 * @returns {{done: number, planned: number, goal: number, weeks: number[], owed: number[], now: number, missed: number, most?: number, spare?: number, state: 'early'|'yes'|'no'|'late', text: string, plan?: string}}
 *   now: the week under way, 0 for the first; -1 before it, line.weeks once it is over; late: nothing missed, but begun too late for the goal;
 *   most: the most it can still end on; spare: how many of those the goal can do without, below 0 when it is out of reach
 */
export function workoutsView(sessions, now, line = LINE, days = line.perWeek) {
  const { weeks, first } = byWeek(sessions, line);
  const { began, owed } = owedByWeek(weeks, first, line);
  const nowWeek = Math.max(-1, Math.min(line.weeks, Math.floor(daysFrom(line.from, dayOf(liftDay(now))) / 7)));
  const planned = line.weeks * line.perWeek;
  const done = weeks.reduce((a, n) => a + n, 0);
  const missed = Math.max(0, weeks.slice(0, Math.max(0, nowWeek)).reduce((a, n, i) => a + owed[i] - n, 0)); // of the weeks that are over
  const v = { done, planned, goal: line.goal, weeks, owed, now: nowWeek, missed, started: Boolean(first) };
  if (nowWeek < 0) return { ...v, state: 'early', text: `The count starts ${dayWords(line.from)}.` };
  const today = dayOf(liftDay(now));
  const daysLeft = 7 - (daysFrom(line.from, today) % 7) - (sessions.some((s) => dayOf(liftDay(s.at)) === today && s.dayId && s.dayId !== BONUS && didDay(s)) ? 1 : 0); // of this week, today too while it is open
  /** The most it can end on at so many a week. */
  const mostAt = (n) => (nowWeek === line.weeks ? done : done + Math.max(0, Math.min(n - (weeks[nowWeek] ?? 0), daysLeft)) + (line.weeks - nowWeek - 1) * n);
  const most = mostAt(line.perWeek);
  const spare = most - line.goal;
  Object.assign(v, { most, spare });
  if (done >= line.goal) return { ...v, state: 'yes', text: `Goal of ${line.goal} reached.` };
  if (nowWeek === line.weeks) return { ...v, state: 'no', text: `The goal was ${line.goal}.` };
  if (spare < 0) {
    const text = `At ${line.perWeek} a week the most you can end on is ${most}.`;
    if (missed) return { ...v, state: 'no', text: `${missed} missed. ${text}` };
    return { ...v, state: nowWeek > began ? 'late' : 'early', text: first ? `You began in week ${began + 1}. ${text}` : text };
  }
  if (mostAt(days) < line.goal) v.plan = `At ${days} days a week you end on ${mostAt(days)}. ${line.goal} takes ${line.perWeek} days.`;
  const can = roomLeft(missed, spare, line.goal);
  if (nowWeek <= began) return { ...v, state: 'early', text: can };
  const room = Math.max(0, owed.reduce((a, n) => a + n, 0) - line.goal);
  const slack = Math.ceil((room * (nowWeek - began)) / (line.weeks - began)); // the misses it can take, spread over their own weeks
  return { ...v, state: missed <= slack ? 'yes' : 'no', text: can };
}

/** The main lifts of a split: the big, loaded ones, in the order of its days. */
export function mainLifts(days) {
  const all = SPLITS[days].days.flatMap((id) => DAYS[id].items.map((it) => it.ex));
  return [...new Set(all)].filter((ex) => EXERCISES[ex].kind === 'compound' && !['body', 'band'].includes(EXERCISES[ex].load));
}

/** The heaviest working set of a lift in one saved workout that made its rep range; the heaviest of all when none did. */
function bestSet(row, item) {
  const sets = (row.log ?? []).filter((l) => l.kind === 'work' && l.ex === item.ex && l.reps > 0 && !l.unsure);
  const made = sets.filter((s) => s.reps >= (item.low ?? 0));
  return (made.length ? made : sets).toSorted((a, b) => b.weight - a.weight || b.reps - a.reps)[0] ?? null;
}

const shortName = (ex) => EXERCISES[ex].name.replace(/ \(.*\)$/, '');

/** Does one lift lead to another by getting harder? */
function leadsTo(from, to) {
  for (let ex = EXERCISES[from]?.harder, n = 0; ex && n < 4; ex = EXERCISES[ex]?.harder, n++) if (ex === to) return true;
  return false;
}

/** A lift's own line, a number a session: its weights, or its reps while the weight has never changed. */
const trend = (runs) => runs.map((r) => (runs.some((x) => x.weight !== runs[0].weight) ? r.weight : r.reps));

/** Lifts done often enough to tell and no higher than the first time: a fact, one by name, more by number. */
function flatWords(flat) {
  if (!flat.length) return '';
  if (flat.length > 1) return `${flat.length} no higher than your first time.`;
  const [l] = flat;
  return `${l.name}: ${isSame(l) ? 'same as' : 'below'} your first time, ${l.times} workouts in.`;
}

/** The best lately is just what the first time was. @param {{first: object, best: object}} l */
export const isSame = (l) => l.first.weight === l.best.weight && l.first.reps === l.best.reps;

/**
 * Each main lift, its first saved session against the better of its last two. Weight first, then reps at the same weight. A lift that moved on
 * to its harder version is up, and is then compared with that version's own first session: the two weights don't compare.
 * @param {object[]} rows saved workouts with their sets (lift-rows.js), any order @param {number} days
 */
export function liftsView(rows, days) {
  const list = wholeRows(rows).filter((r) => r.log?.length).toSorted((a, b) => a.at - b.at);
  const lifts = mainLifts(days).map((slot) => {
    const inPlace = (it) => (it.slot ?? it.ex) === slot;
    const runsOf = (is) => list.flatMap((row) => {
      const item = (row.items ?? []).find(is);
      const set = item && bestSet(row, item);
      return set ? [{ ex: item.ex, weight: set.weight, reps: set.reps }] : [];
    });
    let runs = runsOf((it) => inPlace(it) && !it.light); // light on purpose: not where it started
    if (!runs.length) runs = runsOf((it) => it.ex === slot && !it.light); // only ever done in another lift's place
    const last = runs.at(-1);
    if (!last) {
      const light = runsOf(inPlace).at(-1); // done, so never called not done
      return { slot, name: shortName(light?.ex ?? slot), n: 0, state: light ? 'light' : 'none', ...(light && { best: light, load: EXERCISES[light.ex].load }) };
    }
    const same = runs.filter((r) => r.ex === last.ex);
    const first = same[0];
    const best = same.slice(-2).toSorted((a, b) => b.weight - a.weight || b.reps - a.reps)[0]; // of the last two, so one light day isn't a step back
    const harder = runs.some((r) => leadsTo(r.ex, last.ex));
    const step = best.weight - first.weight || best.reps - first.reps;
    const state = step > 0 || (harder && step === 0) ? 'up' : same.length === 1 ? 'first' : same.length >= STALL ? 'flat' : 'soon';
    return { slot, name: shortName(last.ex), load: EXERCISES[last.ex].load, n: runs.length, times: same.length, first, best, harder, state, line: trend(same) };
  });
  const up = lifts.filter((l) => l.state === 'up').length;
  const flat = lifts.filter((l) => l.state === 'flat');
  const fresh = lifts.length - up - flat.length;
  const state = up * 2 >= lifts.length ? 'yes' : flat.length ? 'flat' : 'early'; // on track takes half of them up, not the first one
  const text = up || flat.length
    ? [`${up} of ${lifts.length} up${fresh ? `, ${fresh} too new to tell` : ''}.`, flatWords(flat), 'First time, then your best lately.'].filter(Boolean).join(' ')
    : lifts.some((l) => l.best) ? 'The first weights are in. The second time shows a change.' : 'Nothing lifted yet. Your first workout sets the start.';
  return { lifts, up, flat: flat.length, of: lifts.length, state, text };
}

const round = (v, places) => Number(v.toFixed(places));
/** First and latest reading of a part, and how far it moved. */
function partView(tape, part) {
  const has = tape.filter((t) => Number.isFinite(t[part]));
  if (!has.length) return null;
  const [first, last] = [has[0], has.at(-1)];
  return { n: has.length, first: first[part], last: last[part], from: first.day, to: last.day, change: round(last[part] - first[part], 2) };
}

/** Days after a reading before it is worth another: an arm grows slower than a tape can read (our own rule). */
export const TAPE_AGAIN = 14;

/** Tape readings. Only the arm is judged, and only once it has moved further than a tape can be off. */
export function tapeView(tape, now = null) {
  const [arm, chest] = [partView(tape, 'arm'), partView(tape, 'chest')];
  const real = arm && Math.abs(arm.change) >= ARM_REAL;
  const text = !arm && !chest ? 'No reading yet. The first one is your start.'
    : Math.max(arm?.n ?? 0, chest?.n ?? 0) < 2 ? 'The start is in. A second reading shows a change.'
      : !arm || arm.n < 2 ? '' : real ? 'Your arm moved more than a tape can be off.' : `An arm change under ${ARM_REAL} in can be the tape, not you.`;
  const since = now === null || !tape.length ? null : daysFrom(tape.at(-1).day, dayOf(now));
  return { arm, chest, state: real && arm.change > 0 ? 'yes' : 'early', text, again: since >= TAPE_AGAIN ? `Last measured ${since} days ago.` : '' };
}

const mean = (list) => list.reduce((a, e) => a + e.n, 0) / list.length;
/** Energy after workouts: the first three ratings against the last three, never the same one in both. */
export function energyView(energy) {
  const n = energy.length;
  if (!n) return null;
  if (n < 2 * ENDS) return { n, all: energy, text: `${n} rated, up to Dec 25. Now it asks how hard the workout was.` };
  const [first, last] = [mean(energy.slice(0, ENDS)), mean(energy.slice(-ENDS))].map((v) => round(v, 1));
  return { n, all: energy, first, last, text: `Your first ${ENDS} workouts against your last ${ENDS}. 1 is drained, 5 is charged.` };
}

/** How hard each workout was. Shown and not judged: hard is not better, and neither is easy. */
export const hardView = (hard) => ({ n: hard.length, all: hard, text: hard.length ? `A bar is a workout; 10 is all you had.` : 'Not rated yet. It asks once after each workout.' });

/** Working sets of the last seven days for the muscles that lead, a set that works one indirectly as half (indirect-half). */
export function setsView(rows, now) {
  const done = rows.filter((r) => !r.discarded && r.log?.length && r.at <= now && now - r.at < 7 * DAY_MS)
    .map((r) => ({ items: [...new Set(r.log.map((l) => l.ex))].filter((ex) => EXERCISES[ex]).map((ex) => ({ ex, sets: r.log.filter((l) => l.kind === 'work' && l.ex === ex).length })) }));
  const all = weeklySets(done);
  return LEAD.map((m) => ({ muscle: m, sets: all[m] ?? 0 }));
}

/** With more missed than their share: what can still be reached from here, and never a grade. */
function fromHere(w, up) {
  if (w.spare < 0) return { tone: 'no', title: w.most > w.done ? `${w.most} workouts still possible` : `${w.done} workout${w.done === 1 ? '' : 's'} done`, text: `${w.missed} missed, so ${w.goal} is out of reach. ${up}.` };
  return { tone: 'early', title: `You can still reach ${w.goal}`, text: `${w.missed} missed, and ${w.spare ? `you can miss ${w.spare} more` : 'every one left counts'}. ${up}.` };
}

/** The one line, from workouts and lifts. */
function verdict(workouts, lifts, over, line, any) {
  const up = `${lifts.up} of ${lifts.of} lifts up`;
  if (over) {
    const made = workouts.done >= workouts.goal && lifts.up === lifts.of;
    return { tone: made ? 'yes' : 'no', title: made ? 'You reached it' : 'Not all the way', text: `${workouts.done} workouts, the goal was ${workouts.goal}. ${up}.` };
  }
  if (workouts.now < 0) return { tone: 'early', title: 'Too soon to tell', text: `The nine weeks start ${dayWords(line.from)}.` };
  if (!workouts.started && any) return { tone: 'early', title: 'Too soon to tell', text: 'A workout counts once half its sets are done.' };
  if (!workouts.started) return { tone: 'early', title: 'Not started yet', text: 'Your first workout starts the count.' };
  if (workouts.state === 'no') return fromHere(workouts, up);
  if (workouts.state === 'late') return { tone: 'yes', title: 'None missed so far', text: `You began too late to reach ${workouts.goal}. ${up}.` };
  const missed = `${workouts.missed || 'No'} workout${workouts.missed > 1 ? 's' : ''} missed, ${up}.`;
  if (workouts.state === 'yes' && lifts.state === 'yes') return { tone: 'yes', title: 'On track', text: missed };
  if (workouts.state === 'yes' && lifts.state === 'flat') return { tone: 'early', title: 'Workouts on track', text: missed };
  if (workouts.state === 'yes') return { tone: 'yes', title: 'On track so far', text: 'On workouts. Too soon to tell on the lifts.' };
  return { tone: 'early', title: 'Too soon to tell', text: lifts.state === 'yes' ? 'Lifts are going up. Workouts count after a full week.' : 'Look again after your first full week.' };
}

/**
 * The whole screen.
 * @param {{rows: object[], sessions: object[], days: number, body: {tape: object[], energy: object[]}, now: number, line?: typeof LINE, keeps?: boolean}} o
 *   rows: saved workouts with their sets; sessions: the same ones as the start screen has them, for a browser that keeps no rows; keeps: false in one
 */
export function progressView({ rows, sessions, days, body, now, line = null, keeps = true }) {
  const out = new Set(rows.filter((r) => r.discarded).map((r) => r.at));
  const all = whole([...new Map([...sessions, ...rows].map((s) => [s.at, s])).values()].filter((s) => !out.has(s.at)));
  line ??= lineFor(all);
  const workouts = workoutsView(all, now, line, days);
  const lifts = liftsView(rows, days);
  if (!keeps) Object.assign(lifts, { lifts: [], up: 0, flat: 0, state: 'early', text: 'This browser doesn’t keep your sets, so lifts can’t be compared here.' });
  const end = dayOf(dayStart(line.from) + (line.weeks * 7 - 1) * DAY_MS + DAY_MS / 2); // noon, so a clock change can't move it
  const left = daysFrom(dayOf(now), end);
  return {
    screen: 'progress',
    from: line.from,
    when: workouts.now < 0 ? `${dayWords(line.from)} to ${dayWords(end)}` : left < 0 ? `Ended ${dayWords(end)}` : left < 14 ? `${left + 1} ${left ? 'days' : 'day'} left, to ${dayWords(end)}` : `${Math.round((left + 1) / 7)} weeks left, to ${dayWords(end)}`,
    verdict: verdict(workouts, lifts, left < 0, line, all.some((s) => !s.discarded && s.setsDone)),
    workouts, lifts, tape: tapeView(body.tape, now), energy: energyView(body.energy), hard: hardView((body.hard ?? []).filter((h) => !rows.some((r) => r.discarded && r.at === h.at))), sets: keeps ? setsView(rows, now) : null,
  };
}

/** The row on the start screen that opens it: the count, from what the page already has; '' before the first workout, when there is nothing to see. */
export const progressRow = (sessions, now, line = lineFor(sessions)) => {
  if (!sessions.length) return '';
  const w = workoutsView(sessions, now, line), n = sessions.length;
  return w.now < 0 ? `${n} workout${n === 1 ? '' : 's'} so far · the count starts ${dayWords(line.from)}` : `${w.done} of ${w.goal} workouts · lifts, tape`;
};
