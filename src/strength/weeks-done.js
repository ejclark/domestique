/**
 * The first screen of Your progress in parts: a box for every workout of the nine weeks, the days down and the weeks across, and one
 * line that says what to do next. Pure: finish-line.js counts, progress-ui.js draws. The owner picked the weeks over one long
 * row (Dec 26): stacked, they hold more in less space, and bare numbers under them read as days of the week, so both sides are named.
 */
import { DAYS, EASY, SPLITS, nextDay } from './program.js';
import { WEEKDAYS, dayAt, keepsDays, nextUp, whenWord } from './week-plan.js';

/** "upper", "lower": the half a day of the split trains. */
const halfOf = (id) => DAYS[id].name.split(' ')[0].toLowerCase();

/** What the lifter does next: which workout, and its day when the plan has one. @returns {{id: string, at: number|null}} */
export function nextWorkout({ days, sessions, planAt, now }) {
  if (keepsDays(days)) return nextUp({ days, sessions, planAt, now });
  return { id: nextDay(days, sessions.toSorted((a, b) => b.at - a.at)), at: null };
}

/**
 * Every workout of the line as one box.
 * @param {{perWeek: number}} line
 * @param {{ids: string[][], owed: number[], now: number, gone: number}} w ids: which workouts each week has, in the order done; gone: how many of this week have no day left
 * @param {number} days the lifter's own plan: only when it is the line's do the rows have a day and a name
 * @param {{row: number, week: number, today: boolean}|null} next
 * @returns {{rows: {day: string, name: string}[], cells: string[][]}} cells: a row for each day, a week in each column: done, missed, before (they had not begun), today, next, todo, or none
 */
export function weekGrid(line, w, days, next) {
  const { days: order, on } = SPLITS[line.perWeek];
  const tall = Math.max(line.perWeek, ...w.ids.map((ids) => ids.length));
  const rows = Array.from({ length: tall }, (_, k) => (k >= order.length ? { day: '', name: 'extra' } : days === line.perWeek ? { day: WEEKDAYS[on[k]], name: halfOf(order[k]) } : { day: '', name: `${k + 1} of ${line.perWeek}` }));
  const weeks = w.ids.map((ids, i) => {
    const col = Array(tall).fill(null);
    for (const id of ids) { // its own row; the easy day has the first one's, and whatever else was done takes the first that is free
      const own = id === EASY ? 0 : order.indexOf(id);
      col[own >= 0 && !col[own] ? own : col.indexOf(null)] = 'done';
    }
    let before = i <= w.now ? line.perWeek - w.owed[i] : 0;
    let lost = i < w.now ? Infinity : i === w.now ? w.gone : 0;
    return col.map((c, k) => c ?? (k >= order.length ? 'none' : before-- > 0 ? 'before' : lost-- > 0 ? 'missed' : 'todo'));
  });
  if (next && weeks[next.week]) {
    const col = weeks[next.week];
    const k = col[next.row] === 'todo' ? next.row : col.indexOf('todo');
    if (k >= 0) col[k] = next.today ? 'today' : 'next';
  }
  return { rows, cells: rows.map((_, k) => weeks.map((col) => col[k])) };
}

/** How many weeks without a miss bring the count back to the pace the goal needs; 0 when it is there. */
export function weeksBack({ missed, due, owed, goal }, perWeek) {
  const all = owed.reduce((a, n) => a + n, 0), room = all - goal;
  return missed && room > 0 ? Math.max(0, Math.ceil((missed * all / room - due) / perWeek)) : 0;
}
/** At the pace so far, how many workouts the end falls short of the goal: at least one, as it is asked only when they are behind. */
export function shortBy({ done, due, owed, goal }) {
  const all = owed.reduce((a, n) => a + n, 0);
  return Math.max(1, goal - Math.floor(done + (all - due) * (done / due)));
}

/** "Upper body, today". */
export const nextWords = ({ id, at }, now) => {
  const name = /^(Upper|Lower) \d$/.test(DAYS[id].name) ? `${DAYS[id].name.split(' ')[0]} body` : DAYS[id].name;
  return at === null ? name : `${name}, ${dayAt(at) <= dayAt(now, 1) ? whenWord(at, now).toLowerCase() : whenWord(at, now)}`;
};
/** The same in the middle of a line: "today, upper body". */
const firstWords = (words) => (words.includes(', ') ? words.split(', ').reverse().join(', ').replace(/(Upper|Lower) body/, (m) => m.toLowerCase()) : words);

/**
 * The one line under the picture.
 * @param {{why: 'workouts'|'lifts'|'hold'|'', weeks: number, reach: boolean, words: string}} o why: what is off; weeks: weeksBack; reach: the goal can still be reached
 * @returns {{label: string, text: string}}
 */
export function nextLine({ why, weeks, reach, words }) {
  if (why === 'workouts' && !reach) return { label: 'To end as close to it as you can', text: `Miss none from here. First: ${firstWords(words)}` };
  if (why === 'workouts') return { label: 'To get back on track', text: `Miss none for ${weeks > 1 ? `${weeks} weeks` : 'a week'}. First: ${firstWords(words)}` };
  if (why === 'lifts') return { label: 'To get back on track', text: `Try for one more rep on each main lift. First: ${firstWords(words)}` };
  return { label: why === 'hold' ? 'To pick it up again' : 'Next', text: words };
}
