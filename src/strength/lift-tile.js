/**
 * One lift as a tile, the same wherever lifts stand in a list: what the day will be (technique-ui.js liftCard) and what it was
 * (finish/recap.js). The picture says which lift it is, as on a menu with a photo of every dish; the words beside it stay few (Eric,
 * Dec 27: "less texty and less dense"). The name leads. What is not for the eye at once waits behind a tap on the tile, and a screen
 * reader hears it with the full name. Every tile has the same parts in the same places, so a list keeps even rows whatever a lift has to say.
 */
import { moveFor } from './technique.js';
import { loadSvg } from './load-ui.js';
import { nearPic, stillPic } from './stills.js';

const el = (tag, className, ...kids) => {
  const n = Object.assign(document.createElement(tag), { className });
  n.append(...kids.filter((k) => k != null && k !== ''));
  return n;
};
const quiet = (n) => { n.setAttribute('aria-hidden', 'true'); return n; };
const button = (className, label, onTap, ...kids) => {
  const b = Object.assign(el('button', className, ...kids), { type: 'button' });
  if (label) b.setAttribute('aria-label', label);
  b.addEventListener('click', onTap);
  return b;
};

/** The same lift with other equipment, for a day that has both: only then does the name say which. */
const TWINS = {
  rdl: 'Dumbbell RDL', 'ez-rdl': 'EZ-bar RDL', 'db-hip-thrust': 'Dumbbell thrust', 'ez-hip-thrust': 'EZ-bar hip thrust',
  'rfe-split-squat': 'Bulgarian squat', 'db-squat': 'Dumbbell squat', 'bodyweight-squat': 'Bodyweight squat',
};
/** Two names that were too long for a tile. */
const SHORTER = { 'cs-row': 'Supported row', 'ez-ohp': 'Overhead press' };
const plainest = (l) => SHORTER[l.id] ?? (moveFor(l.id)?.short ?? l.name.replace(/ \(.*\)$/, '')).replace(/^Dumbbell (.)/, (_, c) => c.toUpperCase());
/** What a lift is called on its tile: the name the workout's own screens use. The gear is in the drawing beside it. @param {{id: string, name: string}} l @param {{id: string, name: string}[]} [day] all of the day's */
export function tileName(l, day = [l]) {
  const name = plainest(l);
  return TWINS[l.id] && day.some((o) => o.id !== l.id && plainest(o) === name) ? TWINS[l.id] : name;
}

/** A weight that can be changed where it stands: a button round what is drawn, then a step lighter or heavier. Also on the laptop's list of words (main.js drawDay). @param {{name: string, weight: number, aim: object}} o aim: tile-weight.js of() @param {HTMLElement} drawn */
export function weightWays({ name, weight, aim }, drawn) {
  if (!aim.open) return button('st-tile-set', `Weight of the ${name.toLowerCase()}. Change it`, aim.toggle, quiet(drawn));
  return el('span', 'st-tile-aim', button('st-tile-less', 'Lighter', aim.down, '−'), button('st-tile-lb', `${weight} pounds. Done`, aim.toggle, el('b', '', String(weight)), ' lb'), button('st-tile-more', 'Heavier', aim.up, '+'));
}
/** A short word with a hyphen stays in one piece: "One-arm", not "One-" and "arm". */
const whole = (name) => name.split(/(\S+-\S+)/).filter(Boolean).map((w) => (w.includes('-') && w.length <= 11 ? el('span', 'st-whole', w) : w));

/**
 * @param {{id: string, name: string, tag?: string, dose?: string, each?: string, load?: {load: string, weight: number}|null, brief?: string, up?: boolean, said?: string}} l
 *   dose: "3 × 10"; brief: a word or two, nothing longer; up: that is good news; said: all of it in words, for a screen reader
 * @param {object} kit
 * @param {{day?: object[], onTap?: (tile: HTMLElement) => void, aim?: {open: boolean, toggle: () => void, up: () => void, down: () => void}|null}} [o]
 *   near: the picture stands large (stills.js nearPic); day: every lift of the list; onTap: the whole tile is a button; aim: its weight can be changed here, a step at a time (tile-weight.js)
 */
export function liftTile(l, kit, { day, onTap = null, aim = null, near = false } = {}) {
  const move = moveFor(l.id), pic = el('span', move ? 'st-tile-pic' : 'st-tile-pic st-ph', move ? '' : 'Picture coming');
  if (move) pic.innerHTML = near ? nearPic(move) : stillPic(move);
  const said = `${l.tag ? `${l.tag} ` : ''}${l.name}${l.said ? `: ${l.said}` : ''}`;
  const drawn = () => {
    if (l.load.load === 'body') return el('span', 'st-tile-load', 'no weight');
    const n = el('span', 'st-tile-load');
    n.innerHTML = loadSvg(l.load, kit, null, { each: true });
    return n;
  };
  const load = !l.load ? null : aim ? weightWays({ name: tileName(l, day), weight: l.load.weight, aim }, drawn()) : quiet(drawn());
  const go = onTap && move ? button('st-tile-go', '', () => onTap(tile), el('span', 'st-off', said)) : null;
  const tile = el('div', 'st-lift-card', go, quiet(pic), el('span', 'st-tile-words',
    go ? null : el('span', 'st-off', said),
    quiet(el('span', 'st-tile-name', l.tag ? el('span', 'st-ptag', l.tag) : null, el('b', '', ...whole(tileName(l, day))))),
    load,
    l.dose ? quiet(el('span', 'st-tile-dose', el('b', '', l.dose), l.each ? el('span', '', l.each) : null)) : null,
    l.brief ? quiet(el('span', `st-note${l.up ? ' st-went-up' : ''}`, l.brief)) : null));
  if (go) go.dataset.lift = l.id;
  return tile;
}
