/**
 * The Lab stop, the last view in the swipe line: a showcase, so an experiment
 * is found by a rider going through the views (Eric, Dec 22: "from a
 * discoverability ... the default mode for labs to be discovered"). A small
 * picture of each experiment in the spot it would live in and its switch, then
 * the finished views a rider can add to the line. Nothing runs here.
 *
 * Also the short rows of the list that opens from any ride screen
 * (lab-list.js). Pure strings; lab.js wires the switches, views.js the views.
 * The pictures hold no readings, so none can be taken for the rider's own.
 */

import { WAITING } from './lab-state.js';
import { CHARTERS } from './view-charters.js';

const pic = (body) => `<svg class="lb-pic" viewBox="0 0 116 82" aria-hidden="true">${body}</svg>`;
const line = (d, c = 'lb-ink', w = 3) => `<path class="${c}" d="${d}" stroke-width="${w}"/>`;
const slab = (x, y, w, h, r, c) => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const word = (x, y, s, c = '') => `<text class="lb-t ${c}" x="${x}" y="${y}" text-anchor="middle">${s}</text>`;
const phone = (x, s) => slab(x, 12, 32, 58, 7, 'lb-box') + word(x + 16, 45, s);

/** Each experiment where it would live: over Pause, out of the megaphone, on a screen of its own, beside you, on the workout. */
export const PICTURES = {
  pivots: slab(6, 6, 104, 44, 10, 'lb-box') + slab(12, 24, 45, 20, 7, 'lb-fill') + slab(61, 24, 43, 20, 7, 'lb-quiet') + word(34.5, 38.5, 'Rest', 'lb-on') + word(82.5, 38.5, 'Push') + word(58, 19, 'Which?') + slab(6, 56, 104, 22, 8, 'lb-edge') + word(58, 71, 'Pause'),
  records: '<g transform="translate(4 26) scale(1.35)"><path class="lb-ink" stroke-width="2.2" d="M3.5 10v4.500H7L16.5 19V5.500L7 10zM7.500 14.800l1.200 4.700h2.800l-.9-3.300M20 9.300a4.200 4.200 0 0 1 0 5.900"/></g><path class="lb-fill" d="M42 38l-7 5 7 4z"/>' + slab(41, 18, 71, 42, 10, 'lb-fill') + word(76.5, 44, 'New best!', 'lb-on'),
  trial: '<circle class="lb-soft" cx="38" cy="41" r="27" stroke-width="7"/>' + line('M38 14a27 27 0 1 1-26 34', 'lb-ink', 7) + word(38, 45, 'min') + slab(74, 56, 10, 10, 2, 'lb-quiet') + slab(86, 44, 10, 22, 2, 'lb-fill') + slab(98, 30, 10, 36, 2, 'lb-quiet'),
  partner: word(20, 22, 'You') + slab(6, 28, 104, 8, 3, 'lb-quiet') + slab(66, 28, 15, 8, 2, 'lb-fill') + word(21, 60, 'Alex') + slab(6, 66, 104, 8, 3, 'lb-quiet') + slab(51, 66, 15, 8, 2, 'lb-fill'),
  link: phone(12, 'You') + phone(72, 'Pal') + line('M49 41h18', 'lb-plan', 3),
  carry: slab(6, 10, 104, 62, 10, 'lb-edge') + word(34, 30, 'last ride') + word(84, 30, 'next') + slab(20, 48, 28, 16, 3, 'lb-quiet') + slab(70, 40, 28, 24, 3, 'lb-fill') + line('M53 52h11m-4-4 4 4-4 4', 'lb-plan', 2.5),
};

/** The beaker lit, for a drawing: the CSS icon's own shapes (lab-mode.css) in a 20 px disc. */
export const BEAKER_DISC = '<circle class="lb-disc" cx="10" cy="10" r="10"/><g transform="translate(3.2 2.8) scale(.567)"><path class="lb-glass" d="M9 2.8h6M10.2 2.8v6L4.9 18a2.1 2.1 0 0 0 1.8 3.2h10.6a2.1 2.1 0 0 0 1.8-3.2L13.8 8.8v-6"/><path class="lb-liquid" d="M7.9 14.6h8.2l2 3.6a1 1 0 0 1-.9 1.6H6.8a1 1 0 0 1-.9-1.6z"/></g>';

const VIEW_PICTURES = {
  focus: slab(4, 30, 108, 24, 7, 'lb-quiet') + slab(4, 30, 66, 24, 7, 'lb-ok') + slab(56, 23, 26, 38, 6, 'lb-aim'),
  dial: line('M16 66a42 42 0 0 1 84 0', 'lb-soft', 12) + line('M82 31a42 42 0 0 1 12 14', 'lb-ink', 12) + line('M58 66 80 42', 'lb-ink', 4),
  lap: '<rect class="lb-soft" x="33" y="7" width="50" height="68" rx="25" stroke-width="8"/>' + line('M58 7a25 25 0 0 1 25 25v18a25 25 0 0 1-25 25', 'lb-ink', 8),
  all: [0, 1, 2, 3].map((i) => slab(8 + i * 26, 24, 14, 46, 3, i ? 'lb-quiet' : 'lb-fill') + (i < 3 ? slab(23 + i * 26, 56, 10, 14, 3, 'lb-quiet') : '')).join(''),
};

const beaker = '<i class="beaker" aria-hidden="true"></i>';
const check = (id, on) => `<input type="checkbox" role="switch" data-lab="${id}"${on ? ' checked' : ''}>`;

/** One tile per waiting experiment; the whole tile is the switch, for a sweaty thumb. @param {Record<string, boolean>} on what runs */
export const tilesHtml = (on) => WAITING.map((e) => `<label class="lb-tile">${pic(PICTURES[e.id] ?? '')}<b>${e.short}</b><span class="lb-sw">${beaker}${check(e.id, on[e.id])}</span></label>`).join('');

/** The list a ride screen opens: the Lab's own switch, then a row each with where it shows. @param {Record<string, boolean>} on @param {boolean} mode */
export const rowsHtml = (on, mode) => `<label class="lb-row lb-all">${beaker}<b>Lab</b><input type="checkbox" role="switch" data-lab-mode${mode ? ' checked' : ''}></label>`
  + WAITING.map((e) => `<label class="lb-row"><span><b>${e.short}</b><small>${e.where[0].toUpperCase()}${e.where.slice(1)}</small></span>${check(e.id, on[e.id])}</label>`).join('');

/** The finished views that join the line when asked for. @param {string[]} views in the line's order @param {string[]} added */
export const viewTilesHtml = (views, added) => views.map((v) => `<button class="lb-tile lb-view" type="button" data-add-view="${v}" aria-pressed="${added.includes(v)}" aria-label="${CHARTERS[v].pill} view">${pic(VIEW_PICTURES[v] ?? '')}<b>${CHARTERS[v].pill}</b><span class="lb-add" aria-hidden="true"></span></button>`).join('');
