/**
 * The body map's facts: five areas of the body, how much of each one's share of the week's plan is done, which one the
 * map leans toward, and the one or two lifts a tap on an area starts. Pure: saved sessions and settings in, a view out.
 *
 * "Behind" is measured against the plan, never by counting sets: the program gives legs about four times the sets it
 * gives the back, so the fewest sets would nearly always be the back or the chest (docs/strength.md).
 */
import { EXERCISES } from './library.ts';
import { DAYS, SPLITS, BONUS, SHORT_MIN, fitMinutes, weeklySets } from './program.ts';
import { dayPlan } from './build-up.ts';
import { buildSteps } from './planner.ts';
import { ownPace, planMin } from './pace.ts';
import { atOwnPace } from './teach.ts';
import { dayAt, liftDay } from '../day.ts';

/** The areas in the order ties go; muscles are the library's names. */
export const AREAS = {
  back: { name: 'Back', muscles: ['back'] },
  shoulders: { name: 'Shoulders', muscles: ['shoulders', 'rear-delts'] },
  chest: { name: 'Chest', muscles: ['chest'] },
  arms: { name: 'Arms', muscles: ['biceps', 'triceps'] },
  core: { name: 'Core', muscles: ['core'] },
  legs: { name: 'Legs', muscles: ['quads', 'hamstrings', 'glutes', 'calves'] },
};
/** The area a lift is there for, in a word: its first muscle's. */
export const areaWord = (ex: string): string => Object.values(AREAS).find((a) => a.muscles.includes(EXERCISES[ex].muscles[0]))?.name.toLowerCase() ?? '';
/** Said for an area the week gives nothing (the core, on the splits that leave it to the bonus). */
export const NOT_PLANNED = 'Not part of your week: extra, whenever you like.';
const KEYS = Object.keys(AREAS);
const DAY = 86400000;
const WINDOW = 7 * DAY;
/** Our own rule, not a sourced one: an area is worth a nudge when it has 60% or less of the share the best-served area has. */
const BEHIND = 0.6;

const BY_NAME = Object.fromEntries(Object.values(EXERCISES).map((ex) => [ex.name, ex.id]));

/** One saved lift as a workout item. Sessions kept before the map have only the name and "3 × 10, 10, 9 at ...". */
function savedItem(l) {
  const ex = l.ex ?? BY_NAME[l.name];
  const sets = l.done ?? Number(/^(\d+) ×/.exec(l.sets ?? '')?.[1] ?? 0);
  return EXERCISES[ex] && sets > 0 ? { ex, sets } : null;
}
/** A day marked done before its lifts were kept counts as that day's own. */
/** A saved workout's lifts and sets. */
export const liftedItems = (s) => (!s.lifts && s.coached === false ? DAYS[s.dayId]?.items ?? [] : (s.lifts ?? []).map(savedItem).filter(Boolean));
/** Hard sets by area from workouts: a helper muscle counts half (program.ts weeklySets). */
const byArea = (workouts) => {
  const w = weeklySets(workouts);
  return Object.fromEntries(KEYS.map((a) => [a, AREAS[a].muscles.reduce((t, m) => t + (w[m] ?? 0), 0)]));
};
/** Sets by area in one workout: what it trains. */
export const setsIn = (workout) => byArea([workout]);
/** Sets by area over the last seven days. */
export const setsByArea = (sessions, now) => byArea(sessions.filter((s) => s.at > now - WINDOW && s.at <= now).map((s) => ({ items: liftedItems(s) })));

/** 'today' or 'yesterday' when an area was lifted directly, else null. */
function workedOn(area, sessions, now) {
  const today = liftDay(now);
  const last = Math.max(0, ...sessions.filter((s) => liftedItems(s).some((it) => EXERCISES[it.ex].muscles.some((m) => AREAS[area].muscles.includes(m)))).map((s) => s.at));
  return liftDay(last) >= today ? 'today' : liftDay(last) >= dayAt(today, -1) ? 'yesterday' : null;
}

/** One lift, then a second for another of the area's muscles when it has one: the program's own, compounds first. */
function liftsFor(area, days) {
  const main = (it) => AREAS[area].muscles.find((m) => EXERCISES[it.ex].muscles.includes(m));
  const all = days.flatMap((d) => d.items).filter((it, i, list) => main(it) && list.findIndex((x) => x.ex === it.ex) === i);
  all.sort((a, b) => (EXERCISES[a.ex].kind === 'compound' ? 0 : 1) - (EXERCISES[b.ex].kind === 'compound' ? 0 : 1));
  const second = all.slice(1).find((it) => main(it) !== main(all[0])) ?? all[1];
  return [all[0], second].filter(Boolean);
}

/**
 * Everything the map shows.
 * @returns
 *   options: the first lift, then both; alone: each lift by itself
 */
export function bodyView(s: {sessions: Loose[], days: number, kit: Loose, lifts: Loose, superset: boolean, short?: boolean, ease?: boolean|null, startAt: number, now: number}): {areas: Record<string, {done: number, planned: number, share: number, worked: string|null}>, nudge: string|null,   options: Record<string, {items: Loose[], minutes: number}[]>, alone: Record<string, {items: Loose[], minutes: number}[]>, any: boolean} {
  const { sessions, days, kit, superset, short = false, now } = s;
  const week = SPLITS[days].days.map((id) => dayPlan(id, s));
  const plan = byArea(short ? week.map((d) => fitMinutes(d, SHORT_MIN, kit)) : week); // short days done as planned are not behind
  const done = setsByArea(sessions, now);
  const areas = Object.fromEntries(KEYS.map((a) => [a, { done: done[a], planned: plan[a], share: plan[a] ? Math.min(1, done[a] / plan[a]) : 0, worked: workedOn(a, sessions, now) }]));
  const best = Math.max(...KEYS.map((a) => areas[a].share));
  const least = KEYS.filter((a) => plan[a] && !areas[a].worked).sort((a, b) => areas[a].share - areas[b].share)[0];
  const nudge = best > 0 && least && areas[least].share <= best * BEHIND ? least : null;
  const extra = [dayPlan(BONUS, s)];
  const pace = ownPace(sessions);
  const timed = (items) => ({ items, minutes: planMin(atOwnPace(buildSteps({ items }, { superset, kit }), sessions, now), pace) }); // what the workout's own clock will say once it runs
  const lifts = Object.fromEntries(KEYS.map((a) => [a, liftsFor(a, a === 'core' ? [...week, ...extra] : week)]));
  const options = Object.fromEntries(KEYS.map((a) => [a, lifts[a].map((_, i) => timed(lifts[a].slice(0, i + 1)))]));
  const alone = Object.fromEntries(KEYS.map((a) => [a, lifts[a].map((it) => timed([it]))]));
  return { areas, nudge, options, alone, any: KEYS.some((a) => done[a] > 0) };
}

/** An area's lifts as a workout for the coach. It is not a program day, so it carries no day id. @param lifts how many, or the choice itself */
export const areaWorkout = (view, area, lifts: number|{items: Loose[]}) => ({ id: null, name: AREAS[area].name, items: (typeof lifts === 'object' ? lifts : view.options[area][lifts - 1]).items });

const shortName = (it) => EXERCISES[it.ex].name.replace(/ \(.*\)$/, '');
/** What a picked area offers, in the words on its buttons: each lift by itself, then both. */
export function areaChoices(view, area): {name: string, go: string, items: Loose[]}[] {
  const alone = view.alone[area].map((o) => ({ name: shortName(o.items[0]), go: `Start, ${o.minutes} min`, items: o.items }));
  const both = view.options[area][1];
  return both ? [...alone, { name: 'Both', go: `Start both, ${both.minutes} min`, items: both.items }] : alone;
}
/** Every area's last seven days, for the sheet before anything is picked. */
export const areaWeek = (view) => KEYS.map((a) => ({ area: a, name: AREAS[a].name, share: view.areas[a].share, text: view.areas[a].planned ? `${whole(view.areas[a].done)} of ${whole(view.areas[a].planned)} sets` : 'extra' }));

const whole = (n) => `${Math.round(n)}`; // a helper counts half, so a sum can end in .5; nobody does half a set
/** The words beside the map: the row that opens it, and what a picked area says. */
export function bodyWords(view, area = null) {
  if (area) {
    const a = view.areas[area];
    return { title: area === view.nudge ? `${AREAS[area].name} is next to fill in`.replace(/^(Shoulders|Arms|Legs) is/, '$1 are') : AREAS[area].name,
      line: `${a.planned ? `${whole(a.done)} of ${whole(a.planned)} planned sets in the last 7 days.` : NOT_PLANNED}${a.worked ? ` You worked this ${a.worked}.` : ''}` };
  }
  return { title: 'Pick what to work', line: view.nudge ? `Next to fill in: ${view.nudge}` : view.any ? 'Even over the last 7 days' : 'Tap a part of the body to pick what to work' };
}

/** The map as text, for readers who can't see it (ADR 0018). */
export function bodyText(view, area = null) {
  const w = bodyWords(view, area);
  const opts = area ? areaChoices(view, area).map((c) => `[Button] ${c.go}: ${c.items.map(shortName).join(' + ')}`) : [];
  return [`${w.title}. ${w.line}`, ...KEYS.map((a) => `${AREAS[a].name}: ${view.areas[a].planned ? `${whole(view.areas[a].done)} of ${whole(view.areas[a].planned)} planned sets` : 'extra'}${a === view.nudge ? ' (lit)' : ''}`), ...opts].join('\n');
}
