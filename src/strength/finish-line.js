/**
 * Your progress, worked out from what is saved and nothing else: workouts done against the plan, each main lift against its
 * first saved session, tape readings, energy after workouts, and one line that says on track, not on track, or too soon to
 * tell. Pure: progress-ui.js draws it, and the tests read the same words.
 *
 * What decides the one line is workouts and all the lifts together, the two things done every week. One lift standing still shows in
 * its own row and doesn't turn the page: with ten of them, one nearly always is. The arm is judged by itself, from week eight and past what a tape can be
 * wrong by (tape-change); energy and chest are shown and not judged: we hold no source that says how much is a lot.
 */
import { EXERCISES } from './library.js';
import { beaten } from './beaten.js';
import { OVERALL, STALL, UP, levelOf, together, trendOf, worth } from './lift-trend.js';
import { BONUS, EASY, DAYS, SPLITS, didDay, weeklySets } from './program.js';
import { nextLine, nextWords, nextWorkout, shortBy, weekGrid, weeksBack } from './weeks-done.js';

/** The line: four workouts a week for nine weeks, 30 of the 36 to reach it. */
export const LINE = { from: '2026-12-28', weeks: 9, perWeek: 4, goal: 30 };
/** An arm reading has to move this far, inches, to be more than the tape (tape-change in sources.js: 2 x √2 x 0.26 cm). */
export const ARM_REAL = 0.3;
/** An arm is not judged before this week since its first reading (our own rule: growth past a tape's error takes about that long, or longer). */
export const TAPE_WEEK = 8;
/** This many days without a workout and nothing is called on track: it is on hold (our own rule; the plan's longest gap is three). */
export const HOLD = 7;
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
 * Days of the program done from the first day of the line, one a day: marking a day done twice is one, and the bonus is extra.
 * @returns {{ids: string[][], weeks: number[], first: string|null}} for each week, which ones and how many; and the day of the very first one, on the line or before it */
function byWeek(sessions, line) {
  const did = sessions.filter((s) => s.dayId && s.dayId !== BONUS && !s.discarded && didDay(s));
  const days = new Map(did.toSorted((a, b) => a.at - b.at).map((s) => [dayOf(s.at), s.dayId]));
  const early = new Set(did.filter((s) => s.dayId !== EASY).map((s) => dayOf(s.at))); // the first week's, done on the weekend before it (week-plan.js)
  const first = [...days.keys()].sort()[0] ?? null;
  const ids = Array.from({ length: line.weeks }, () => []);
  for (const [d, id] of days) {
    const w = Math.floor(daysFrom(line.from, d) / 7);
    if (w >= 0 && w < line.weeks) ids[w].push(id);
    else if (early.has(d) && daysFrom(line.from, d) >= -2 && daysFrom(line.from, d) < 0) ids[0].push(id);
  }
  return { ids, weeks: ids.map((w) => w.length), first };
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
 * Workouts against the plan. A workout moved to another day of its week costs nothing: one is missed when its week has no day left for it.
 * @param {number} [days] days a week the lifter's own plan has: fewer than the line's, and it says where that ends
 * @returns {{done: number, due: number, idle: number|null, planned: number, goal: number, weeks: number[], owed: number[], now: number, missed: number, state: 'early'|'yes'|'no'|'late', text: string, plan?: string}}
 *   due: how many the plan asked for so far; idle: days since the last one; now: the week under way, 0 for the first; -1 before it, line.weeks once it is over; late: nothing missed, but begun too late for the goal
 */
export function workoutsView(sessions, now, line = LINE, days = line.perWeek) {
  const { ids, weeks, first } = byWeek(sessions, line);
  const { began, owed } = owedByWeek(weeks, first, line);
  const nowWeek = Math.max(-1, Math.min(line.weeks, Math.floor(daysFrom(line.from, dayOf(now)) / 7)));
  const planned = line.weeks * line.perWeek;
  const done = weeks.reduce((a, n) => a + n, 0);
  const today = dayOf(now);
  const daysLeft = 7 - (daysFrom(line.from, today) % 7) - (sessions.some((s) => dayOf(s.at) === today && s.dayId && s.dayId !== BONUS) ? 1 : 0); // of this week, today too while it is open
  const past = weeks.slice(0, Math.max(0, nowWeek)).reduce((a, n, i) => a + owed[i] - n, 0); // of the weeks that are over
  const gone = nowWeek >= began && nowWeek >= 0 && nowWeek < line.weeks ? Math.max(0, owed[nowWeek] - weeks[nowWeek] - daysLeft) : 0; // of this one: no day left for them
  const missed = Math.max(0, past + gone);
  const latest = Math.max(...sessions.filter((s) => !s.discarded && s.at <= now && didDay(s)).map((s) => s.at));
  const v = { done, due: done + missed, idle: Number.isFinite(latest) ? daysFrom(dayOf(latest), today) : null, planned, goal: line.goal, ids, weeks, owed, now: nowWeek, gone, missed, started: Boolean(first) };
  if (nowWeek < 0) return { ...v, state: 'early', text: `The count starts ${dayWords(line.from)}.` };
  /** The most it can end on at so many a week. */
  const mostAt = (n) => (nowWeek === line.weeks ? done : done + Math.max(0, Math.min(n - (weeks[nowWeek] ?? 0), daysLeft)) + (line.weeks - nowWeek - 1) * n);
  const most = mostAt(line.perWeek);
  const spare = most - line.goal;
  v.most = most;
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

/** The working sets of a lift in one saved workout that made its rep range, so one heavy try for two reps isn't what they lift; all of them when none did. */
function setsOf(row, { ex, low = 0 }) {
  const sets = (row.log ?? []).filter((l) => l.kind === 'work' && l.ex === ex && l.reps > 0);
  const made = sets.filter((s) => s.reps >= low);
  return made.length ? made : sets;
}

/** The set worth most, on one scale for pounds and reps (lift-trend.js). */
const bestSet = (sets) => sets.toSorted((a, b) => worth(b.ex, b) - worth(a.ex, a) || b.weight - a.weight)[0];

const shortName = (ex) => EXERCISES[ex].name.replace(/ \(.*\)$/, '');

/** Does one lift lead to another by getting harder? */
function leadsTo(from, to) {
  for (let ex = EXERCISES[from]?.harder, n = 0; ex && n < 4; ex = EXERCISES[ex]?.harder, n++) if (ex === to) return true;
  return false;
}

/**
 * Do two workouts of a lift compare? The same lift, lowered the same way, a band of the same kind, and reps held to the page's count with
 * reps held to it (people do far more at their own pace, ADR 0077).
 */
const alike = (a, b) => a.ex === b.ex && a.tempo === b.tempo && (EXERCISES[a.ex].load !== 'band' || a.set.weight === b.set.weight) && (!a.set.by || !b.set.by || a.set.by === b.set.by);

/** Every workout of one lift, oldest first. @param {(item: object) => boolean} is which of a workout's items it is */
const runsOf = (list, is) => list.flatMap((row) => {
  const item = (row.items ?? []).find(is);
  const sets = item ? setsOf(row, item) : [];
  return sets.length ? [{ ex: item.ex, tempo: Boolean(item.tempo), set: bestSet(sets), ...levelOf(item, sets) }] : [];
});
const said = ({ weight, reps }) => ({ weight, reps });

/** One main lift. @param {object[]} list saved workouts with their sets, oldest first @param {string} slot its place in the plan */
function liftView(list, slot) {
  const inPlace = (it) => (it.slot ?? it.ex) === slot;
  let runs = runsOf(list, (it) => inPlace(it) && !it.light); // light on purpose: not where it started
  if (!runs.length) runs = runsOf(list, (it) => it.ex === slot && !it.light); // only ever done in another lift's place
  const last = runs.at(-1);
  if (!last) {
    const light = runsOf(list, inPlace).at(-1); // done, so never called not done
    return { slot, name: shortName(light?.ex ?? slot), n: 0, state: light ? 'light' : 'none', since: null, lately: null, ...(light && { best: said(light.set), load: EXERCISES[light.ex].load }) };
  }
  const same = runs.filter((r) => alike(r, last));
  const { since, lately, up, stalled } = trendOf(same);
  const harder = runs.some((r) => leadsTo(r.ex, last.ex) || (r.ex === last.ex && !r.tempo && last.tempo));
  const state = stalled ? 'stuck' : up || (harder && !(since <= -UP)) ? 'up' : same.length === 1 ? 'first' : same.length <= STALL ? 'soon' : 'level';
  const best = same.slice(-2).toSorted((a, b) => worth(b.ex, b.set) - worth(a.ex, a.set))[0]; // of the last two, so one light day isn't a step back
  return { slot, name: shortName(last.ex), load: EXERCISES[last.ex].load, n: runs.length, first: said(same[0].set), best: said(best.set), harder, state, since, lately, line: same.map((r) => round(r.level, 1)) };
}

/**
 * Each main lift against its own first time, and all of them together, which is what the one line goes by. How a lift is judged: lift-trend.js.
 * A lift that moved on to its harder kind is up, and is then compared with that kind's own first time.
 * @param {object[]} rows saved workouts with their sets (lift-rows.js), any order @param {number} days
 */
export function liftsView(rows, days) {
  const list = rows.filter((r) => !r.discarded && r.log?.length).toSorted((a, b) => a.at - b.at);
  const lifts = mainLifts(days).map((slot) => liftView(list, slot));
  const count = (...states) => lifts.filter((l) => states.includes(l.state)).length;
  const [up, stuck] = [count('up'), count('stuck')];
  const all = together(lifts);
  const parts = [`${up} of ${lifts.length} up`, stuck && `${stuck} stalled`, count('level') && `${count('level')} level`, count('soon', 'first', 'light', 'none') && `${count('soon', 'first', 'light', 'none')} too new to tell`];
  const text = up || stuck || count('level') ? `${parts.filter(Boolean).join(', ')}.` : count('soon') ? 'Too new to tell. A change that is more than a good day takes a few times.' : lifts.some((l) => l.best) ? 'The first weights are in. The second time shows a change.' : 'Nothing lifted yet. Your first workout sets the start.';
  return { lifts, up, stuck, of: lifts.length, all, state: all.state, text };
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

/**
 * Tape readings. Only the arm is judged: from week eight after its first reading, and only once two readings in a row are further from the
 * first than a tape can be off, the same way. One reading can be the tape, or an arm that has just been worked.
 */
export function tapeView(tape, now = null) {
  const [arm, chest] = [partView(tape, 'arm'), partView(tape, 'chest')];
  const moved = tape.map((t) => t.arm).filter(Number.isFinite).slice(1).map((v) => round(v - arm.first, 2));
  const week = arm ? Math.floor(daysFrom(arm.from, now === null ? arm.to : dayOf(now)) / 7) + 1 : 0;
  const way = [1, -1].find((k) => moved.length > 1 && moved.slice(-2).every((v) => v * k >= ARM_REAL)) ?? 0;
  const state = week < TAPE_WEEK || !way ? 'early' : way > 0 ? 'yes' : 'no';
  const judged = () => {
    if (week < TAPE_WEEK) return `Too early to judge an arm: week ${week} of ${TAPE_WEEK} since your first reading.`;
    if (way) return `Your arm is ${way > 0 ? 'bigger' : 'smaller'}: two readings in a row past what a tape can be off.`;
    return Math.abs(moved.at(-1)) >= ARM_REAL ? 'One reading past what a tape can be off. A second one settles it.' : `An arm change under ${ARM_REAL} in can be the tape, not you.`;
  };
  const text = !arm && !chest ? 'No reading yet. The first one is your start.'
    : Math.max(arm?.n ?? 0, chest?.n ?? 0) < 2 ? 'The start is in. A second reading shows a change.'
      : !arm || arm.n < 2 ? '' : judged();
  const since = now === null || !tape.length ? null : daysFrom(tape.at(-1).day, dayOf(now));
  return { arm, chest, state, text, again: since >= TAPE_AGAIN ? `Last measured ${since} days ago.` : '' };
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
export const hardView = (hard) => ({ n: hard.length, all: hard, text: hard.length ? `A bar is a workout; 10 is all you had. It’s yours to look back on; it doesn’t change your next workout.` : 'Not rated yet. It asks once after each workout.' });

/** Working sets of the last seven days for the muscles that lead, a set that works one indirectly as half (indirect-half). */
export function setsView(rows, now) {
  const done = rows.filter((r) => !r.discarded && r.log?.length && r.at <= now && now - r.at < 7 * DAY_MS)
    .map((r) => ({ items: [...new Set(r.log.map((l) => l.ex))].filter((ex) => EXERCISES[ex]).map((ex) => ({ ex, sets: r.log.filter((l) => l.kind === 'work' && l.ex === ex).length })) }));
  const all = weeklySets(done);
  return LEAD.map((m) => ({ muscle: m, sets: all[m] ?? 0 }));
}

/** How far off track, in a sentence, or nothing. It names the pace and never the misses still to spare: "you can miss 2 more" beside "Not on track" read as two answers (six of six viewers, Dec 26). */
function behind(workouts, lifts) {
  const still = lifts.state === 'no' ? `Your lifts together haven’t gone up in their last ${STALL} times.` : '';
  if (workouts.state !== 'no') return still;
  const short = shortBy(workouts);
  return [workouts.most < workouts.goal ? `${workouts.most} workouts at most, the goal is ${workouts.goal}.` : `${short} workout${short > 1 ? 's' : ''} short at this pace.`, still].filter(Boolean).join(' ');
}
/** The workouts so far, when they are on plan. */
const missedSay = ({ missed }) => `${missed || 'No'} workout${missed > 1 ? 's' : ''} missed`;

/** What the lifts add while workouts are on plan, in a sentence. @param {{state: string}} lifts */
const liftsSay = (lifts, up) => ({ yes: `${up}.`, unclear: 'Your lifts show no clear gain yet.' })[lifts.state] ?? `Too early to judge the lifts: that takes ${STALL + 1} times of each.`;

/** The one line, from workouts and all the lifts together. */
function verdict(workouts, lifts, over, line, any, keeps) {
  const up = `${lifts.up} of ${lifts.of} lifts up`;
  if (over) {
    const made = workouts.done >= workouts.goal && (!keeps || lifts.all.since >= OVERALL.up);
    return { tone: made ? 'yes' : 'no', title: made ? 'You reached it' : 'Not all the way', text: `${workouts.done} workouts, the goal was ${workouts.goal}.${keeps ? ` ${up}.` : ''}` };
  }
  if (workouts.now < 0) return { tone: 'early', title: 'Too soon to tell', text: `The nine weeks start ${dayWords(line.from)}.` };
  if (!workouts.started && any) return { tone: 'early', title: 'Too soon to tell', text: 'A workout counts once half its sets are done.' };
  if (!workouts.started) return { tone: 'early', title: 'Not started yet', text: 'Your first workout starts the count.' };
  const why = behind(workouts, lifts);
  if (why) return { tone: 'no', title: 'Not on track', text: why };
  if (workouts.idle >= HOLD && workouts.done < workouts.goal) return { tone: 'early', title: 'On hold', text: `Your last workout was ${workouts.idle} days ago.` };
  if (workouts.state === 'late') return { tone: 'yes', title: 'None missed so far', text: `You began too late to reach ${workouts.goal}. ${liftsSay(lifts, up)}` };
  if (workouts.state === 'yes' && lifts.state === 'yes') return { tone: 'yes', title: 'On track', text: `${missedSay(workouts)}, ${up}.` };
  if (workouts.state === 'yes') return { tone: 'yes', title: 'On track so far', text: `${missedSay(workouts)}.${lifts.state === 'unclear' && keeps ? ` ${liftsSay(lifts, up)}` : ''}` };
  return { tone: 'early', title: 'Too soon to tell', text: 'Look again after your first full week.' };
}

/**
 * The whole screen.
 * @param {{rows: object[], sessions: object[], days: number, body: {tape: object[], energy: object[]}, now: number, line?: typeof LINE, keeps?: boolean}} o
 *   rows: saved workouts with their sets; sessions: the same ones as the start screen has them, for a browser that keeps no rows; keeps: false in one
 */
export function progressView({ rows, sessions, days, body, now, line = null, keeps = true, planAt = null }) {
  const all = [...new Map([...sessions, ...rows].map((s) => [s.at, s])).values()];
  line ??= lineFor(all);
  const workouts = workoutsView(all, now, line, days);
  const lifts = liftsView(rows, days);
  if (!keeps) Object.assign(lifts, { lifts: [], up: 0, stuck: 0, all: together([]), state: 'early', text: 'This browser doesn’t keep your sets, so lifts can’t be compared here.' });
  const end = dayOf(dayStart(line.from) + (line.weeks * 7 - 1) * DAY_MS + DAY_MS / 2); // noon, so a clock change can't move it
  const left = daysFrom(dayOf(now), end);
  const said = verdict(workouts, lifts, left < 0, line, all.some((s) => !s.discarded && s.setsDone), keeps);
  const next = nextWorkout({ days, sessions: all.filter((s) => !s.discarded), planAt: planAt ?? dayStart(line.from), now });
  const place = next.at === null ? { row: 0, week: workouts.now, today: false }
    : { row: SPLITS[line.perWeek].days.indexOf(next.id), week: Math.floor(daysFrom(line.from, dayOf(next.at)) / 7), today: dayOf(next.at) === dayOf(now) };
  const why = said.title === 'On hold' ? 'hold' : said.title !== 'Not on track' ? '' : workouts.state === 'no' ? 'workouts' : 'lifts';
  return {
    screen: 'progress',
    from: line.from,
    when: workouts.now < 0 ? `${dayWords(line.from)} to ${dayWords(end)}` : left < 0 ? `Ended ${dayWords(end)}` : left < 14 ? `${left + 1} ${left ? 'days' : 'day'} left, to ${dayWords(end)}` : `${Math.round((left + 1) / 7)} weeks left, to ${dayWords(end)}`,
    verdict: said, grid: weekGrid(line, workouts, days, place),
    next: nextLine({ why, weeks: weeksBack(workouts, line.perWeek), reach: workouts.most >= workouts.goal, words: nextWords(next, now) }),
    beaten: keeps ? beaten(rows, now) : null, workouts, lifts, tape: tapeView(body.tape, now), energy: energyView(body.energy), hard: hardView(body.hard ?? []), sets: keeps ? setsView(rows, now) : null,
  };
}

/** The row on the start screen that opens it: the count, from what the page already has; '' before the first workout, when there is nothing to see. */
export const progressRow = (sessions, now, line = lineFor(sessions)) => {
  if (!sessions.length) return '';
  const w = workoutsView(sessions, now, line), n = sessions.length;
  return w.now < 0 ? `${n} workout${n === 1 ? '' : 's'} so far · the count starts ${dayWords(line.from)}` : `${w.done} of ${w.goal} workouts · lifts, tape`;
};
