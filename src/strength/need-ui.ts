/** The strip under the day's name: what the workout needs, drawn, with the weights in turn. What is drawn is named for a screen reader. */
import { gearSvg } from './load-ui.ts';
import type { Kit, Piece } from './need.ts';

const el = (tag, className = '', ...kids) => { const n = document.createElement(tag); n.className = className; n.append(...kids.filter((k) => k != null)); return n; };
const BENCH = '<svg class="st-load-pic" viewBox="0 0 84 52" aria-hidden="true" focusable="false"><path d="M6 27H50L74 8" fill="none" stroke="var(--strong)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 31V48M50 31V48M8 48H24M42 48H58" fill="none" stroke="var(--strong)" stroke-width="5" stroke-linecap="round"/></svg>';
/** The lever that goes on the bench's foot: its two rollers, and a plate on the peg. */
const LEGS = '<svg class="st-load-pic" viewBox="0 0 64 52" aria-hidden="true" focusable="false"><path d="M6 14H34V44" fill="none" stroke="var(--strong)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 44H44" stroke="var(--strong)" stroke-width="9" stroke-linecap="round"/><circle cx="48" cy="16" r="12" fill="none" stroke="var(--strong)" stroke-width="6"/></svg>';
/** These two are no weight, so they have a picture of their own. */
const DRAWN = { Bench: BENCH, 'Leg attachment': LEGS };
const LOADS = { dials: 'one', fixed: 'one', bar: 'ez', band: 'band' };
const SAID = { dials: 'Adjustable dumbbells', fixed: 'Fixed dumbbells' };

/** What stands beside the picture: the weights, or the word that tells one piece from another. */
const shown = (p: Piece): string[] => [...wordOf(p), ...p.weights.map(String)];
function wordOf(p: Piece): string[] {
  if (p.id === 'band') return [p.name.replace(/ bands?$/, '')];
  if (p.id === 'bar') return ['EZ']; // a bare bar this small is a line
  return p.id === 'other' && !DRAWN[p.name] ? [p.name] : [];
}

/** What it is drawn at. The bar stands bare: at this size the numbers on its plates can't be read. */
function drawnAt(p: Piece, kit: Kit) {
  if (p.id === 'bar') return kit.ezBar ?? 20;
  if (p.id === 'band') return /heavy/i.test(p.name) ? 2 : 1;
  return p.weights[0];
}

/** One piece. */
function piece(p: Piece, kit: Kit) {
  const pic = el('span', 'st-need-pic');
  if (DRAWN[p.name]) pic.innerHTML = DRAWN[p.name];
  else if (p.id !== 'other') pic.innerHTML = gearSvg({ load: LOADS[p.id], weight: drawnAt(p, kit) }, kit);
  const face = el('span', 'st-need-face', pic, ...shown(p).map((t) => el('b', '', t)));
  face.setAttribute('aria-hidden', 'true');
  const li = el('li', '', el('span', 'st-off', `${SAID[p.id] ?? p.name}${p.weights.length ? `: ${p.weights.join(', ')} lb` : ''}`), face);
  li.dataset.need = p.id;
  return li;
}

/** @param list nothing to get out, or another thing on the page: none */
export function drawNeeds(at: HTMLElement, list: Piece[], kit: Kit) {
  at.hidden = !list.length;
  at.dataset.lines = list.length > 4 ? '2' : '1'; // on a phone: the lifts under it have to know
  at.replaceChildren(...list.map((p) => piece(p, kit)));
}
