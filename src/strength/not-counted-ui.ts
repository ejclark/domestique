/** The last workouts, folded away at the foot of Your progress: which don't count, and the same button for each, both ways (not-counted.ts). */
import { WORDS } from './not-counted.ts';
import { dayWords } from './finish-line.ts';
import { localDay } from '../day.ts';
import { clockLabel } from '../format.ts';
import { actionNode } from '../kit/press/button.ts';
import { saidNode, say } from '../kit/say/said.ts';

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

/** @param host a details element @param rows saved workouts, any order @param set draws all of it again when it worked */
export function drawLast(host: HTMLElement, rows: Loose[], set: (id: number, on: boolean) => Promise<boolean>) {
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
