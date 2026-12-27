/**
 * What is left of a workout, on the start screen and at the end of a go (visits.js says what that is). The list is the recap's own: every lift
 * of the day in a picture, done bright, left faded (finish/recap.js), so stopping and coming back show the same thing. Words first, pure.
 */
import { drawRecap } from './finish/recap.js';
import { plainName } from './finish/view.js';
import { summarize } from './summary.js';
import { dayMenu } from './render.js';
import { way } from './still-ui.js';
import { tileName } from './lift-tile.js';
import { EXERCISES } from './library.js';
import { dayAt, longDay } from './week-plan.js';
import { lastDay } from './visits.js';

const $ = (id) => document.getElementById(id);
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const many = (n) => `${n} lift${n === 1 ? '' : 's'}`;
/** How long it stays open, in days and never by the clock (Eric, Dec 27: a simple rule of thumb): "today", "through tomorrow". */
export const openWord = (until, now) => (lastDay(until, now) ? 'today' : 'through tomorrow');
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
/** Lifts in a line, called what their tiles call them: "Bench press, EZ curl and lateral raise". */
const called = (ids) => cap(list(ids.map((id) => tileName({ id, name: EXERCISES[id].name }).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()))));
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
/** "3 moved to Monday": the lifts that come with the plan's next workout, '' for none. They are nobody's leftover, so they stand outside the day's pictures. */
export const movedWord = (open, now) => (!open?.back.length ? '' : `${open.back.length} moved to ${dayAt(open.nextAt) === dayAt(now) ? 'today’s own workout' : longDay(open.nextAt)}`);
/** The day over all its goes: what was done of each lift. @param {NonNullable<ReturnType<typeof import('./visits.js').stillOpen>>} open */
export function daySoFar(goes, kit) {
  const items = [...goes[0].items, ...goes.slice(1).flatMap((g) => g.items.filter((it) => !goes[0].items.some((x) => x.ex === it.ex) && g.log.some((l) => l.kind === 'work' && l.ex === it.ex)))];
  return summarize({ name: goes[0].name, items }, goes.flatMap((g) => g.log), kit, { startedAt: goes[0].at, endedAt: goes[0].at, setsPlanned: 0 });
}

/** The day's lifts as tiles, without those that moved to another workout. open: null once nothing of it is offered; beat: by lift, how this go beat its last time. */
export function menuOf(goes, open, kit, beat = {}) {
  const left = new Map((open?.left ?? []).map((x) => [x.item.ex, x]));
  return dayMenu(daySoFar(goes, kit), beat).filter((l) => l.did || !open?.back.includes(l.id)).map((l) => {
    if (!left.has(l.id)) return l;
    const { left: n, done } = left.get(l.id), word = `${n}${done ? ' more' : ''} set${n === 1 ? '' : 's'}`;
    return { ...l, did: false, up: false, dose: '', load: null, brief: word, said: `${word} left` };
  });
}

/** What the start screen says about it. */
export function leftWords(open, { now, minutes }) {
  const n = open.left.length, moved = movedWord(open, now), till = `Open ${openWord(open.until, now)}`;
  return {
    title: moved ? `${n} for now` : `${n} left`,
    sub: moved || open.name,
    moved: moved && `${dayAt(open.nextAt) === dayAt(now) ? 'Later today' : longDay(open.nextAt)}: ${called(open.back)}`,
    go: ['Carry on', `About ${minutes} min`],
    later: ['Later', till],
    end: ['End this workout', ''],
    row: [`${many(n)} left in ${open.name} ›`, till],
  };
}

/** What the end of a go says while something is left, or has moved. */
export function restWords(open, now) {
  const n = open.left.length, moved = movedWord(open, now), till = openWord(open.until, now);
  if (!n) return { still: `${moved}.`, next: '', say: '' };
  return { title: 'Done for now', still: `${many(n)} left, open ${till}.${moved && ` ${moved}.`}`, next: list(open.left.slice(0, 2).map((x) => plainName(x.item.ex))),
    say: `Good work. The other ${NUMBERS[n] ?? n} ${n === 1 ? 'stays' : 'stay'} open ${till}.${moved && ` ${cap(NUMBERS[open.back.length] ?? String(open.back.length))} moved to ${dayAt(open.nextAt) === dayAt(now) ? 'today’s own workout' : longDay(open.nextAt)}.`}` };
}

/** Before what is left is closed for good. */
export const closeWords = () => ({ title: 'End this workout?', sub: 'What you did is saved. The rest is no longer kept open.', go: ['End it', ''], stay: ['Keep it open', ''] });

/** The screen for it, first whenever the page opens, until they say later: then it is a row. @param {object|null} open @param {boolean} up is it what the page shows? */
export function drawLeft(open, up, words, kit) {
  $('left-over').hidden = !open || !up;
  $('left-row').hidden = !open || up;
  if (!open) return;
  $('left-row-title').textContent = words.row[0];
  $('left-row-sub').textContent = words.row[1];
  if (!up) return;
  $('left-title').textContent = words.title;
  $('left-sub').textContent = words.sub;
  $('left-moved').textContent = words.moved;
  drawRecap($('left-menu'), menuOf(open.goes, open, kit), kit);
  way($('left-go'), words.go);
  way($('left-later'), words.later);
  way($('left-end'), words.end);
}
