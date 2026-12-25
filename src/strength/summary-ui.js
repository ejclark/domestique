/**
 * After the workout (strength.html #summary, lift-finish.css): what they did, big, with the parts of the body it went to lit;
 * then each lift on one line, what was done and a mark for what next time brings (summary.js nextMark). The whole sentences stay in the
 * page for a screen reader. The energy question between them is energy-ui.js's.
 */
import { bodySvg } from './body-map.js';
import { AREAS } from './areas.js';
import { loadSvg } from './load-ui.js';

const $ = (id) => document.getElementById(id);
const el = (tag, className, ...kids) => {
  const n = Object.assign(document.createElement(tag), { className });
  n.append(...kids);
  return n;
};

/** Heavier, more reps, the same, lighter: drawn like the arrow between two weights (load-ui.js), so it is as heavy as the number beside it. */
const SHAPES = { up: 'M12 21V4M4 12l8-8 8 8', more: 'M12 4v16M4 12h16', same: 'M4 8.5h16M4 15.5h16', down: 'M12 3v17M4 12l8 8 8-8' };
const markSvg = (to) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${SHAPES[to]}" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** "3 of 20 sets": the number big, the rest beside it small. */
const fact = (t) => {
  const [, n, u] = /^(\d+)( .*)$/.exec(t);
  return el('span', 'st-cell', el('b', 'st-n', n), el('span', 'st-u', u));
};

/** One lift: its name, what was done, what next time brings. */
function liftRow(l, kit) {
  const load = el('span', 'st-load-mark');
  load.innerHTML = l.last.load === 'body' ? '' : loadSvg(l.last, kit, null, { each: true }); // no weight in a list of weights: an empty place says it
  const next = el('span', 'st-lift-next');
  next.dataset.to = l.mark.to;
  next.innerHTML = markSvg(l.mark.to);
  next.append(el('span', '', l.mark.word));
  next.setAttribute('aria-hidden', 'true');
  return el('li', '', el('b', '', l.name), el('span', 'st-off', `: ${l.sets}${l.rir ? ` (${l.rir})` : ''}. ${l.next}`), el('span', 'st-lift-reps', l.reps, ...(l.each ? [el('small', '', l.each)] : [])), load, next);
}

/** @param {ReturnType<import('./render.js').summaryView>} vm @param {object} kit */
export function drawSummary(vm, kit) {
  $('summary').dataset.any = String(vm.any);
  $('sum-title').textContent = vm.title;
  $('sum-facts').replaceChildren(...vm.facts.flatMap((t, k) => [...(k ? [el('span', 'st-off', ' · ')] : []), fact(t)]));
  const areas = Object.fromEntries(Object.keys(AREAS).map((a) => [a, { share: vm.worked[a], done: vm.worked[a] > 0 }]));
  $('sum-body').innerHTML = ['front', 'behind'].map((side) => bodySvg({ areas, nudge: null }, { side })).join('');
  $('sum-up').textContent = vm.any ? vm.up : '';
  $('sum-lifts').replaceChildren(...vm.lifts.map((l) => liftRow(l, kit)));
  $('sum-lifts').dataset.many = String(vm.lifts.length > 5);
  $('sum-left').textContent = vm.left;
  $('sum-next').textContent = vm.next;
  $('sum-saved').textContent = vm.saved;
  $('sum-saved').dataset.failed = String(vm.failed);
  $('sum-why').textContent = vm.why;
  $('sum-more').open = false;
}
