/**
 * What the week's screen and Plan settings say, worked out with no DOM: programView (render.js) hands over what it already
 * knows, week-ui.js and settings-ui.js draw it, and the blind lifters read the same words (render.js toText).
 */
import { EXERCISES, DEFAULT_KIT, KIT_PIECES } from './library.js';
import { moveFor } from './technique.js';
import { BONUS, DAYS, EASY, SPLITS } from './program.js';
import { EASE_WEEKS } from './build-up.js';
import { WEEKDAYS, dayAt, dowOf, whenWord } from './week-plan.js';
import { workSets } from './planner.js';

const upper = (t) => t[0].toUpperCase() + t.slice(1);
/** "Tomorrow" in the middle of a line. */
const inLine = (when) => (/^To/.test(when) ? when.toLowerCase() : when);

/** The lift in the few words a card has room for: "One-arm row". */
export const shortName = (id) => upper(moveFor(id)?.short ?? EXERCISES[id].name.replace(/ \(.*\)$/, ''));

/** A workout at a glance: the lift it opens with (its picture), all of them by name, how long. */
const faceOf = (workout, minutes) => ({ ex: workout.items[0].ex, lifts: workout.items.map((it) => shortName(it.ex)), minutes: `${minutes} min` });

/** What a tap on a card does, in words on the card: it never starts anything, it puts that workout behind Start. */
const actOf = ({ on, done }) => (on ? 'Go to Start ›' : done ? 'Do it again ›' : 'Do it today ›');

/** How long a workout already done took; '' for one marked done by hand. */
const tookOf = (session) => (session?.coached === false || !session?.minutes ? '' : `${session.minutes} min`);

/**
 * The columns of the week, left to right. A split with a calendar has its seven days: a workout to pick, a day with none, a
 * missed one and where it went. The others have their workouts in order.
 * @param {{week: object[], cells: object[], sessions: object[], now: number, workoutOf: (id: string) => object, minutesOf: (w: object) => number}} o
 *   week: programView's list of the split's days
 * @returns {object[]} kind 'day' (can be picked), 'rest', 'missed' or 'did' (something outside the plan)
 */
function columns({ week, cells, sessions, now, planned, workoutOf, minutesOf }) {
  const over = planned && planned.at > cells.at(-1).at; // all there was is done: the next one is next week's, on a card of its own
  const coming = over && week.find((d) => d.id === planned.id);
  if (coming) week = week.map((d) => (d === coming ? { ...d, on: false } : d));
  const since = cells[0]?.at ?? 0;
  const did = (id) => sessions.find((s) => s.dayId === id && s.at >= since);
  const card = (d, more) => {
    const workout = workoutOf(d.id);
    const face = faceOf(workout, minutesOf(workout));
    return { kind: 'day', ...d, ...face, ...(d.done && { minutes: tookOf(did(d.id)) }), act: actOf(d), now: false, ...more };
  };
  if (!cells.length) return week.map((d, k) => card(d, { when: d.done ? WEEKDAYS[dowOf(did(d.id).at)] : `Workout ${k + 1}`, state: d.done ? 'done ✓' : d.today ? 'next up' : '' }));
  const left = new Set(week.map((d) => d.id));
  const take = (id, more) => { left.delete(id); return card(week.find((d) => d.id === id), more); };
  const out = cells.flatMap((c, n) => {
    const when = WEEKDAYS[n];
    const today = c.at === dayAt(now);
    const name = c.id && DAYS[c.id].name;
    if (c.state === 'open') return [{ kind: 'rest', when, now: today, name: 'Rest' }];
    if (c.state === 'missed') {
      const to = cells.findIndex((x) => x.id === c.id && x.state !== 'missed');
      return [{ kind: 'missed', when, now: today, name, state: to < 0 ? 'missed' : `missed, now ${WEEKDAYS[to]}` }];
    }
    if (c.state === 'plan') return [take(c.id, { when, now: today, state: today ? 'today' : c.from === null ? '' : `moved from ${WEEKDAYS[c.from]}` })];
    const both = week.filter((d) => d.done && d.id !== c.id && left.has(d.id) && !cells.some((x) => x.id === d.id && x.state === 'done') && dayAt(did(d.id).at) === c.at); // two in one day: both were done
    const own = left.has(c.id) ? take(c.id, { when, now: today, state: 'done ✓' }) : { kind: 'did', when, now: today, name, state: 'done ✓' };
    return [...both.map((d) => take(d.id, { when, now: today, state: 'done ✓' })), own];
  });
  return [...out, ...[...left].map((id) => take(id, { when: 'Next week', state: '' })), ...(coming && !left.has(coming.id) && coming.done ? [card({ ...coming, done: false }, { when: `Next ${WEEKDAYS[dowOf(planned.at)]}`, state: '' })] : [])];
}

/** The week's own screen. @param {object} o as columns(), and planned: the next workout and its day, or null; swapIn: weeks to the next change of lifts; extras: the easy day and the bonus, {id, on, minutes} */
export function weekScreen({ week, cells, sessions, now, planned, swapIn, extras, workoutOf, minutesOf }) {
  const cal = cells.length > 0;
  const next = week.find((d) => d.today);
  const done = week.filter((d) => d.done).length;
  const when = planned && inLine(whenWord(planned.at, now));
  const about = { [EASY]: ['Any day', 'Light. For a first lift, or after a break.'], [BONUS]: ['Spare day', 'Core, shoulders, calves. No bench needed.'] };
  return {
    title: cal && cells[0].at > now ? 'Your first week, from Monday' : 'This week',
    sub: `${done === week.length ? `All ${done} done` : `${done} of ${week.length} done`}. Next: ${next.name}${when ? `, ${when}` : ''}.`,
    columns: columns({ week, cells, sessions, now, planned, workoutOf, minutesOf }),
    calendar: cal,
    outside: 'Extras, not in the plan',
    extras: extras.map((x) => ({ kind: 'extra', id: x.id, on: x.on, when: about[x.id][0], name: DAYS[x.id].name, line: about[x.id][1], ex: DAYS[x.id].items[x.id === EASY ? 1 : 0].ex, minutes: `${x.minutes} min`, act: actOf(x) })),
    rule: `${cal ? 'Miss a day and its workout moves to the next open one. What has no room by Sunday is dropped.' : `Do them in this order, with a day off after each: ${SPLITS[week.length].week.join(', ')} works well.`} Hard rides on the days between.`,
    change: `${swapIn === 1 ? 'Next week' : `In ${swapIn} weeks`} a few of the smaller lifts change for variety. Your main lifts stay, so they keep climbing.`,
  };
}

const GEAR_SHORT = Object.fromEntries(KIT_PIECES.map(([k, label]) => [k, label.split(/[,(]/)[0].trim().toLowerCase()]));

/** Plan settings: what stands to be done with things as they are, and one line for each choice that says what it changes. */
export function settingsScreen({ s, today, when, steps, days, shortMin, saved, past, kitLine }) {
  const missing = Object.keys(GEAR_SHORT).filter((k) => DEFAULT_KIT[k] && !s.kit[k]).map((k) => GEAR_SHORT[k]);
  const told = Object.keys(s.usual?.weights ?? {}).length;
  return {
    next: `${today.name}, ${inLine(when)}, about ${today.minutes} min, ${workSets(steps)} sets`,
    counts: 'Changes count from here on. Past workouts and weights stay.',
    days: days.map(({ n, minutes }) => ({ n, label: `${n} days`, note: n === 4 ? 'upper, lower' : 'full body', minutes: `${minutes} min`, on: n === s.days })),
    short: `Every workout from now on: main lifts only, about ${shortMin} min.`,
    superset: `Two lifts take turns, so one muscle rests while the other works.${saved ? ` ${s.superset ? 'Saves' : 'Would save'} about ${saved} min.` : ''}`,
    ease: `Fewer sets in the first ${EASE_WEEKS} weeks, and again after ${EASE_WEEKS} weeks away.${past ? ' You are past them now.' : ''}`,
    usual: told ? `${told} ${told === 1 ? 'lift' : 'lifts'} filled in. Change them here.` : 'Nothing filled in: new lifts start light.',
    kit: `${kitLine}${missing.length ? ` Not ticked: ${missing.join(', ')}.` : ''}`,
  };
}
