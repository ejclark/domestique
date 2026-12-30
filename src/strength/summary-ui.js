/**
 * After the workout (strength.html #summary, lift-finish.css): every lift of the day in pictures (finish/recap.js); folded under
 * it what they did, big, with the parts of the body it went to lit, then each lift on one line, what was done and a mark for what next time brings (summary.js nextMark). The whole sentences stay in the
 * page for a screen reader.
 */
import { workedSvg } from './body-map.js';
import { loadSvg } from './load-ui.js';
import { drawRecap } from './finish/recap.js';
import { mark } from '../marks.js';

const $ = (id) => document.getElementById(id);
const el = (tag, className, ...kids) => {
  const n = Object.assign(document.createElement(tag), { className });
  n.append(...kids);
  return n;
};

/** "3 of 20 sets": the number big, the rest beside it small. */
const fact = (t) => {
  const [, n, u] = /^(\d+\??)( .*)$/.exec(t);
  return el('span', 'st-cell', el('b', 'st-n', n), el('span', 'st-u', u));
};

/** One lift: its name, what was done, what next time brings. */
function liftRow(l, kit) {
  const load = el('span', 'st-load-mark');
  load.innerHTML = l.last.load === 'body' ? '' : loadSvg(l.last, kit, null, { each: true }); // no weight in a list of weights: an empty place says it
  const next = el('span', 'st-lift-next');
  next.dataset.to = l.mark.to;
  next.append(mark(l.mark.to), el('span', '', l.mark.word));
  next.setAttribute('aria-hidden', 'true');
  return el('li', '', el('b', '', l.name), el('span', 'st-off', `: ${l.sets}${l.rir ? ` (${l.rir})` : ''}. ${l.next}`), el('span', 'st-lift-reps', l.reps, ...(l.each ? [el('small', '', l.each)] : [])), load, next);
}

/** @param {ReturnType<import('./render.js').summaryView>} vm @param {object} kit */
export function drawSummary(vm, kit) {
  $('summary').dataset.any = String(vm.any);
  $('sum-title').textContent = vm.title;
  $('summary').dataset.whole = String(Boolean(vm.whole));
  $('sum-still').textContent = vm.still;
  $('sum-facts').replaceChildren(...vm.facts.flatMap((t, k) => [...(k ? [el('span', 'st-off', ' · ')] : []), fact(t)]));
  drawRecap($('sum-menu'), vm.menu, kit);
  $('sum-time').textContent = vm.time;
  $('sum-body').innerHTML = workedSvg(vm.worked);
  $('sum-up').textContent = vm.any ? vm.up : '';
  $('sum-weights').textContent = vm.any && !vm.same ? vm.up : ''; // only a change is worth a line beside the pictures
  $('sum-lifts').replaceChildren(...vm.lifts.map((l) => liftRow(l, kit)));
  $('sum-lifts').dataset.many = String(vm.lifts.length > 5);
  $('sum-left').textContent = vm.left;
  $('sum-saved').textContent = vm.saved;
  $('sum-saved').dataset.failed = String(vm.failed);
  $('sum-why').textContent = vm.why;
}
