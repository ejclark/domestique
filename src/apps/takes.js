/** Two draft looks for the front door's cards, seen only at ?tiles=a or ?tiles=b. The one that is picked moves into list.js, draw.js and
 *  apps.css, and this file goes. Each card is a window into the same night: a road, a gym, a table, a lookout. */
import { esc } from '../today/draw.js';

const WORDS = { ride: 'Talks to you while you ride', lift: 'Shows each move, times your rest', dinner: 'Finds what you both want', today: 'Sleep, ride and lift in one day' };
export const DISH = '. Dinner: <a href="https://commons.wikimedia.org/wiki/File:Orange_chicken_(16018067800).jpg">jeffreyw</a>, changed, <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>';
const img = (id) => `<img class="tk-pic" src="icons/tile-${id}.webp" alt="" decoding="async">`;
const words = (a, line = true) => `<span class="tk-words"><b>${esc(a.name)}</b>${line ? `<span class="ap-line">${esc(WORDS[a.id])}</span>` : ''}</span>`;
const link = (a, inner, extra = '') => `<a class="tk ${extra}" data-app="${esc(a.id)}" href="${esc(a.go.href)}" aria-label="${esc(`${a.name}. ${a.line}`)}">${inner}</a>`;

/** @param {object[]} apps @param {'a'|'b'} take a: every card is its picture; b: one card, and a row of small windows under it */
export function drawTake(apps, take) {
  const [ride, ...rest] = apps, today = rest.find((a) => a.pair);
  const big = `<div class="tk tk-ride" data-app="ride"><a href="${esc(ride.own.href)}">${img('ride')}${words(ride)}<span class="ap-go">${esc(ride.own.label)}</span></a><a class="ap-demo" href="${esc(ride.go.href)}"><u>${esc(ride.go.label)}</u><small>${esc(ride.go.note)}</small></a></div>`;
  const small = rest.filter((a) => !a.pair).map((a) => link(a, img(a.id) + words(a, take === 'a'))).join('');
  const doors = `<a class="ap-own" href="${esc(today.own.href)}">${esc(today.own.label)}</a><a class="ap-own" href="${esc(today.go.href)}">${esc(today.go.label)}</a>`;
  const day = take === 'a' ? `<div class="tk tk-day" data-app="today">${img('today')}${words(today)}<div class="tk-doors">${doors}</div></div>`
    : `<a class="tk" data-app="today" href="${esc(today.own.href)}" aria-label="${esc(`${today.name}. ${today.line}`)}">${img('today')}${words(today, false)}</a><a class="tk-example" href="${esc(today.go.href)}"><u>See an example day</u></a>`;
  return `<div class="tk-list" data-take="${take}">${big}${small}${day}</div>`;
}
