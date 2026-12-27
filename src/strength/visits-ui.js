/**
 * What is left of a workout, on the start screen and at the end of a go (visits.js says what that is). The list is the recap's own: every lift
 * of the day in a picture, done bright, left faded (finish/recap.js), so stopping and coming back show the same thing. Words first, pure.
 */
import { clockLabel } from '../format.js';
import { drawRecap } from './finish/recap.js';
import { plainName } from './finish/view.js';
import { summarize } from './summary.js';
import { dayMenu } from './render.js';
import { way } from './still-ui.js';
import { dayAt, longDay } from './week-plan.js';

const $ = (id) => document.getElementById(id);
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const many = (n) => `${n} lift${n === 1 ? '' : 's'}`;
/** "11:21 PM", "7:05 AM tomorrow": with its half of the day, which a time a day away can't do without. */
export const untilWord = (until, now) => `${clockLabel(until).replace(/\s/g, ' ')}${dayAt(until) === dayAt(now) ? '' : ' tomorrow'}`;
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
/** Where a lift for the same muscles comes round again: "back Monday" reads as the muscle. */
const instead = (t, now) => (dayAt(t) === dayAt(now) ? 'in today’s workout' : `${longDay(t)} instead`);

/** The day over all its goes: what was done of each lift. @param {NonNullable<ReturnType<typeof import('./visits.js').stillOpen>>} open */
export function daySoFar(goes, kit) {
  const items = [...goes[0].items, ...goes.slice(1).flatMap((g) => g.items.filter((it) => !goes[0].items.some((x) => x.ex === it.ex) && g.log.some((l) => l.kind === 'work' && l.ex === it.ex)))];
  return summarize({ name: goes[0].name, items }, goes.flatMap((g) => g.log), kit, { startedAt: goes[0].at, endedAt: goes[0].at, setsPlanned: 0 });
}

/** The day's lifts as tiles. open: null once nothing of it is offered. */
export function menuOf(goes, open, kit, now, beat = {}) {
  const left = new Map((open?.left ?? []).map((x) => [x.item.ex, x]));
  return dayMenu(daySoFar(goes, kit), beat).map((l) => {
    if (left.has(l.id)) { const { left: n, done } = left.get(l.id), word = `${n}${done ? ' more' : ''} set${n === 1 ? '' : 's'}`; return { ...l, did: false, dose: '', load: null, brief: word, said: `${word} left` }; }
    if (open?.back.includes(l.id)) { const word = instead(open.nextAt, now); return { ...l, did: false, later: true, dose: '', load: null, brief: word, said: word }; }
    return l;
  });
}

/** What the start screen says about it. @param {string} next the workout that would be next without it @param {number} minutes */
export function leftWords(open, { now, minutes, next }) {
  const n = open.left.length;
  return {
    title: `${n} left`,
    sub: `${open.name}. Open until ${untilWord(open.until, now)}.`,
    go: ['Carry on', `About ${minutes} min`],
    aside: ['Not now', next],
    row: [`${many(n)} left in ${open.name} ›`, `Open until ${untilWord(open.until, now)}`],
  };
}

/** What the end of a go says while something is left. */
export function restWords(open, now) {
  const n = open.left.length, until = untilWord(open.until, now);
  return { title: 'Done for now', still: `${many(n)} left, open until ${until}.`, next: list(open.left.slice(0, 2).map((x) => plainName(x.item.ex))),
    say: `Good work. The other ${NUMBERS[n] ?? n} ${n === 1 ? 'keeps' : 'keep'} until ${until}.` };
}

/** The screen for it, alone on the first screen when nothing else is planned today, or once they tap its row. @param {object|null} open @param {boolean} up is it what the page opens on? */
export function drawLeft(open, up, words, kit, now) {
  $('left-over').hidden = !open || !up;
  $('left-row').hidden = !open || up;
  if (!open) return;
  $('left-row-title').textContent = words.row[0];
  $('left-row-sub').textContent = words.row[1];
  if (!up) return;
  $('left-title').textContent = words.title;
  $('left-sub').textContent = words.sub;
  drawRecap($('left-menu'), menuOf(open.goes, open, kit, now), kit);
  way($('left-go'), words.go);
  way($('left-aside'), words.aside);
}
