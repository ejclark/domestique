/**
 * The experiments and the ride screens to add, as Settings draws them (ADR 0068; Eric, Dec 22: the Lab as part of Settings,
 * with a way back like any other page there), and the short list the beaker opens on a ride. One row shape for both: a
 * picture, the name, one plain line, then a chevron where it opens a page or a switch where it is only taste.
 *
 * Pure strings; lab.js wires the experiments, views.js the screens. The pictures hold no readings, so none can be taken for
 * the rider's own.
 */

import { WAITING } from './lab-state.js';
import { CHARTERS } from './view-charters.js';
import { action } from './kit/press/button.js';

const pic = (body) => `<svg class="lb-pic" viewBox="0 0 116 82" aria-hidden="true">${body}</svg>`;
const line = (d, c = 'lb-ink', w = 3) => `<path class="${c}" d="${d}" stroke-width="${w}"/>`;
const slab = (x, y, w, h, r, c) => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const word = (x, y, s, c = '') => `<text class="lb-t ${c}" x="${x}" y="${y}" text-anchor="middle">${s}</text>`;
const phone = (x, s) => slab(x, 12, 32, 58, 7, 'lb-box') + word(x + 16, 45, s);

/** Each experiment on trial where it would live: over Pause, or on a screen of its own. */
export const PICTURES = {
  pivots: slab(6, 6, 104, 44, 10, 'lb-box') + slab(12, 24, 45, 20, 7, 'lb-fill') + slab(61, 24, 43, 20, 7, 'lb-quiet') + word(34.5, 38.5, 'Rest', 'lb-on') + word(82.5, 38.5, 'Push') + word(58, 19, 'Which?') + slab(6, 56, 104, 22, 8, 'lb-edge') + word(58, 71, 'Pause'),
  trial: '<circle class="lb-soft" cx="38" cy="41" r="27" stroke-width="7"/>' + line('M38 14a27 27 0 1 1-26 34', 'lb-ink', 7) + word(38, 45, 'min') + slab(74, 56, 10, 10, 2, 'lb-quiet') + slab(86, 44, 10, 22, 2, 'lb-fill') + slab(98, 30, 10, 36, 2, 'lb-quiet'),
  partner: word(20, 22, 'You') + slab(6, 28, 104, 8, 3, 'lb-quiet') + slab(66, 28, 15, 8, 2, 'lb-fill') + word(21, 60, 'Alex') + slab(6, 66, 104, 8, 3, 'lb-quiet') + slab(51, 66, 15, 8, 2, 'lb-fill'),
  link: phone(12, 'You') + phone(72, 'Pal') + line('M49 41h18', 'lb-plan', 3),
};

/** The beaker lit, for a drawing: the CSS icon's own shapes (lab-mode.css) in a 20 px disc. */
export const BEAKER_DISC = '<circle class="lb-disc" cx="10" cy="10" r="10"/><g transform="translate(3.2 2.8) scale(.567)"><path class="lb-glass" d="M9 2.8h6M10.2 2.8v6L4.9 18a2.1 2.1 0 0 0 1.8 3.2h10.6a2.1 2.1 0 0 0 1.8-3.2L13.8 8.8v-6"/><path class="lb-liquid" d="M7.9 14.6h8.2l2 3.6a1 1 0 0 1-.9 1.6H6.8a1 1 0 0 1-.9-1.6z"/></g>';

const VIEW_PICTURES = {
  dial: line('M16 66a42 42 0 0 1 84 0', 'lb-soft', 12) + line('M82 31a42 42 0 0 1 12 14', 'lb-ink', 12) + line('M58 66 80 42', 'lb-ink', 4),
  lap: '<rect class="lb-soft" x="33" y="7" width="50" height="68" rx="25" stroke-width="8"/>' + line('M58 7a25 25 0 0 1 25 25v18a25 25 0 0 1-25 25', 'lb-ink', 8),
  all: [0, 1, 2, 3].map((i) => slab(8 + i * 26, 24, 14, 46, 3, i ? 'lb-quiet' : 'lb-fill') + (i < 3 ? slab(23 + i * 26, 56, 10, 14, 3, 'lb-quiet') : '')).join(''),
};

const toggle = (attr, on) => `<input type="checkbox" role="switch" ${attr}${on ? ' checked' : ''}>`;

/** A small ride screen with the spot lit that an experiment shows in. */
const screen = (rest) => `<svg class="xp-where" viewBox="0 0 90 146" aria-hidden="true">${slab(3, 3, 84, 140, 12, 'xp-ph')}${slab(12, 12, 46, 10, 5, 'lb-quiet')}<circle class="lb-quiet" cx="73" cy="17" r="5"/>${rest}${slab(12, 118, 66, 16, 5, 'xp-ph')}</svg>`;
export const SPOTS = {
  'Above Pause': screen(slab(12, 28, 66, 60, 6, 'lb-quiet') + slab(12, 94, 66, 19, 5, 'lb-fill')),
  'Its own screen': screen(slab(12, 28, 66, 85, 6, 'lb-fill')),
};

/** The page an experiment opens on (start-pages.js). @param {string} id */
export const pageFor = (id) => `try-${id}`;

/** Settings, Experiments: a row each, which opens its page. @param {Record<string, boolean>} on what runs */
export const rowsHtml = (on) => WAITING.map((e) => `<a class="xp-row" href="#${pageFor(e.id)}" data-on="${on[e.id] === true}" data-xp="${e.id}">${pic(PICTURES[e.id] ?? '')}<span><b>${e.name}</b><small>${e.line}</small></span><em>${on[e.id] ? 'On' : 'Off'}</em></a>`).join('');

/** Each experiment's page: what you get and where, in words, and its one switch. @param {Record<string, boolean>} on */
export const pagesHtml = (on) => WAITING.map((e) => `<div class="xp-card" data-xp="${e.id}"><div class="xp-pics"><figure><div>${pic(PICTURES[e.id] ?? '')}</div><figcaption>What you get</figcaption></figure><figure><div>${SPOTS[e.where]}</div><figcaption>${e.where}</figcaption></figure></div><p>${e.what}</p><p class="xp-note">${e.note}</p>`
  + `${e.id === 'link' ? action('Link the phones', { does: 'open', id: 'link-first', class: 'xp-do', type: 'button' }) : ''}<label class="xp-switch"><span><b>Try it</b><small>On every ride, until you turn it off</small></span>${toggle(`data-lab="${e.id}"`, on[e.id])}</label></div>`).join('');

/** The beaker's list on a ride: only what was on as it opened, each with its switch. @param {Record<string, boolean>} on */
export const nowHtml = (on) => WAITING.filter((e) => on[e.id]).map((e) => `<label class="lb-row"><span><b>${e.name}</b><small>${e.line}</small></span>${toggle(`data-lab="${e.id}"`, true)}</label>`).join('');

/** Settings, Ride screens: one plain line for each screen a rider can add. */
const SCREEN_LINES = {
  dial: 'Your effort on a dial. Keep it in the lit part',
  lap: 'One lap of a track for each part of a workout',
  all: 'The whole workout: done, and still to come',
};
/** @param {string[]} views in the line's order @param {string[]} added */
export const screensHtml = (views, added) => views.map((v) => `<label class="xp-row">${pic(VIEW_PICTURES[v] ?? '')}<span><b>${CHARTERS[v].pill}</b><small>${SCREEN_LINES[v]}</small></span>${toggle(`data-add-view="${v}"`, added.includes(v))}</label>`).join('');
