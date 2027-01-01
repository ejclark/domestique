/**
 * The left side of Lifting's first screen, and what a free day shows: the week as days that are pressed, what the day that is looked at can do, and the workouts a free day can take in.
 * Nothing here is saved. Which day is looked at and what was taken into today live in the page until Start, and Undo takes it back (main.ts).
 *   days: src/kit/pick (one of seven is shown); Do it today and Undo: src/kit/press. A workout to take in is a picture, so its button is its own.
 */
import { optionNodes } from '../kit/pick/pick.ts';
import { mark } from '../marks.ts';
import { repPic } from './rep-box.ts';
import type { Extra, Row } from './start-week.ts';
import { longDay } from './week-plan.ts';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };

/** What the screen is about: today's workout, another day's, or a day that can take one in. @param o left: what is left of a workout stands in today's place */
export function dayLook(row: Row, { pulled = false, left = false }: {pulled?: boolean, left?: boolean} = {}): {kind: 'start'|'other'|'free'|'done', does: string} {
  if (row.today) return row.state === 'done' && !left && !pulled ? { kind: 'done', does: 'Want more?' } : row.id || left ? { kind: 'start', does: '' } : { kind: 'free', does: 'Add a workout' };
  if (!row.id) return { kind: 'free', does: 'Do one today' };
  return { kind: 'other', does: row.state === 'done' ? 'Do it again' : 'Do it today' };
}

const SAYS = { done: ', done', missed: ', missed' };
const dayNode = (c: Row) => ({
  value: c.at, class: 'st-wd', named: `${longDay(c.at)}${c.today ? ', today' : ''}: ${[c.name, c.also].filter(Boolean).join(', ')}${SAYS[c.state] ?? ''}`, 'data-today': c.today, 'data-state': c.state, 'data-free': !c.id,
  words: [el('span', { className: 'st-wd-day', textContent: c.wd }), el('b', {}, el('span', { textContent: c.word }), c.state === 'done' ? mark('done') : null, c.also ? mark('done') : null)], // a tick for each
});

/** @param on day: one of the seven was pressed, by its day; pull: a workout for today, or null to take it back */
export function mountDays({ day, pull }: {day: (at: number) => void, pull: (id: string|null) => void}) {
  let drawn = '', other: string|null = null;
  $('day-do').addEventListener('click', () => pull(other));
  $('day-undo').addEventListener('click', () => pull(null));
  function week(rows: Row[], at: number) {
    const key = JSON.stringify([rows, at]); if (key === drawn) return;
    drawn = key;
    const had = $('day-week').contains?.(document.activeElement), nodes = optionNodes({ name: 'day', now: at }, rows.map(dayNode));
    nodes.forEach((n, i) => n.control.addEventListener('click', () => day(rows[i].at)));
    $('day-week').replaceChildren(...nodes);
    if (had) nodes[rows.findIndex((r) => r.at === at)]?.control.focus({ preventScroll: true });
  }
  const extra = (x: Extra) => {
    const b = el('button', { type: 'button', className: 'st-extra' }, repPic(x.lift), el('b', { textContent: x.word }), el('i', { textContent: `${x.minutes} min` }));
    b.dataset.pull = x.id; b.setAttribute('aria-label', `${x.name} today, ${x.minutes} minutes`); b.addEventListener('click', () => pull(x.id));
    return b;
  };
  return {
    /** @param o row: the day looked at; minutes: of its workout; pulled: today's was taken in by hand */
    draw({ rows, row, look, minutes, pulled, extras }: {rows: Row[], row: Row, look: ReturnType<typeof dayLook>, minutes: number, pulled: boolean, extras: Extra[]}) {
      week(rows, row.at);
      $('pick').dataset.day = look.kind;
      other = row.id;
      $('day-do').hidden = look.kind !== 'other';
      if (look.kind === 'other') { $('day-do').textContent = look.does; $('day-do').dataset.min = `${minutes} min`; }
      $('day-undo').hidden = !(row.today && pulled);
      const adds = ['free', 'done'].includes(look.kind);
      $('day-add').hidden = !adds;
      if (adds) { $('day-add-title').textContent = look.does; $('day-add-list').replaceChildren(...extras.map((x) => el('li', {}, extra(x)))); }
    },
  };
}
