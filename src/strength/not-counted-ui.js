/** The last workouts, folded away at the foot of Your progress: which don't count, and the same button for each, both ways (not-counted.js). */
import { WORDS } from './not-counted.js';
import { dayWords } from './finish-line.js';
import { localDay } from '../day.js';
import { clockLabel } from '../format.js';
import { actionNode } from '../kit/press/button.js';
import { saidNode, say } from '../kit/say/said.js';

/** Enough to find the one from yesterday (our own number). */
export const LAST = 5;
export const TITLE = 'Last workouts';

const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};
/** One that counts, or that they didn't count; one deleted or left out for another reason isn't offered. */
const mine = (r) => r.at && (!r.discarded || r.notCounted);
export const anyNotCounted = (rows) => rows.some((r) => r.notCounted);

/** @param {HTMLElement} host a details element @param {object[]} rows saved workouts, any order @param {(id: number, on: boolean) => Promise<boolean>} set draws all of it again when it worked */
export function drawLast(host, rows, set) {
  const last = rows.filter(mine).toSorted((a, b) => b.at - a.at).slice(0, LAST);
  host.hidden = !last.length;
  const status = saidNode('', { class: 'st-sub' });
  host.replaceChildren(el('summary', { textContent: TITLE }), el('ul', { className: 'st-pg-list' }, ...last.map((r) => {
    const on = Boolean(r.notCounted), when = `${dayWords(localDay(r.at))}, ${clockLabel(r.at)}`;
    const b = actionNode(on ? WORDS.undo : WORDS.short, { does: on ? 'undo' : 'discard', type: 'button', class: 'st-ghost', about: `: ${r.name}, ${when}` });
    b.addEventListener('click', async () => {
      b.disabled = true;
      if (await set(r.at, !on)) return;
      b.disabled = false;
      say(status, WORDS.fault, { again: true });
    });
    return el('li', {}, el('div', {}, el('b', { textContent: r.name ?? 'Workout' }), el('span', { className: 'st-sub', textContent: ` ${[when, r.setsDone && `${r.setsDone} sets`, on && WORDS.row].filter(Boolean).join(' · ')}` })), b);
  })), status);
}
