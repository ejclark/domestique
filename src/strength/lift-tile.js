/**
 * One lift as a tile, the same wherever lifts stand in a list: what the day will be (technique-ui.js liftCard) and what it was
 * (finish/recap.js). The picture says which lift it is, as on a menu with a photo of every dish; the words beside it stay small. Every
 * tile has the same parts in the same places, so a list keeps even rows whatever a lift has to say; more than a word or two waits behind the tap.
 */
import { moveFor } from './technique.js';
import { loadSvg } from './load-ui.js';
import { stillPic } from './stills.js';

const el = (tag, className, ...kids) => {
  const n = Object.assign(document.createElement(tag), { className });
  n.append(...kids.filter((k) => k != null && k !== ''));
  return n;
};
const quiet = (n) => { n.setAttribute('aria-hidden', 'true'); return n; };

/**
 * @param {{id: string, name: string, tag?: string, dose?: string, each?: string, load?: {load: string, weight: number}|null, brief?: string, up?: boolean, said?: string, did?: boolean}} l
 *   dose: the big number, "3 × 10"; brief: a word or two under it, nothing longer; up: that is good news; said: all of it in words, for a screen reader; did: finished, and its picture says so (done-mark.css)
 * @param {object} kit @param {string} [as] the element it is
 */
export function liftTile(l, kit, as = 'div') {
  const move = moveFor(l.id), pic = el('span', `st-tile-pic${move ? '' : ' st-ph'}${l.did ? ' done-word' : ''}`, move ? '' : 'Picture coming');
  if (move) pic.innerHTML = stillPic(move);
  const [name, , where] = l.name.match(/^(.*?)( \((.*)\))?$/).slice(1);
  const load = !l.load ? null : l.load.load === 'body' ? el('span', 'st-tile-load', 'no weight') : el('span', 'st-tile-load');
  if (load && l.load.load !== 'body') load.innerHTML = loadSvg(l.load, kit, null, { each: true });
  return el(as, 'st-lift-card', pic, el('span', 'st-tile-words',
    el('span', 'st-tile-name', l.tag ? el('span', 'st-ptag', l.tag) : null, el('b', '', name), where ? el('span', 'st-off', ` (${where})`) : null),
    l.said ? el('span', 'st-off', `: ${l.said}`) : null,
    l.dose ? quiet(el('span', 'st-tile-dose', el('b', '', l.dose), l.each ? el('span', '', l.each) : null)) : null,
    load && quiet(load),
    l.brief ? quiet(el('span', `st-note${l.up ? ' st-went-up' : ''}`, l.brief)) : null));
}
