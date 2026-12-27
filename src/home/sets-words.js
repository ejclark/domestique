/**
 * The rider's numbers and lifting setup in words (ADR 0108): what differs between two devices, for the page You. Only what differs is
 * named, so the two sides can be told apart at a glance.
 */
import { EXERCISES } from '../strength/library.js';
import { GROUPS } from './sets.js';

const KIT = { dumbbells: 'adjustable dumbbells', lightdb: 'light dumbbells', ezbar: 'EZ bar', bench: 'bench', legext: 'leg extension', legcurl: 'leg curl', preacher: 'preacher pad', bands: 'bands', anchor: 'door anchor' };
const GOAL = { build: 'gain muscle', lean: 'lose fat' };
/** Exercises named before the rest is a number. */
const NAMED = 3;
export const TITLES = { numbers: 'Ride numbers', weight: 'Body weight', kit: 'Equipment', weights: 'Working weights', program: 'Lifting plan' };

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const some = (list, rest = '') => (list.length > NAMED ? [...list.slice(0, NAMED), `${list.length - NAMED} more${rest}`] : list);

/** One side, beside the other. @param {string} g @param {object} set @param {object} other @returns {string} */
export function setWords(g, set, other) {
  if (g === 'numbers') {
    const { power, hr, lthr } = set.anchors;
    const words = [`FTP ${power} W`, `max heart rate ${hr}`, (lthr || other?.anchors.lthr) && (lthr ? `threshold ${lthr}` : 'no threshold')];
    return `${words.filter(Boolean).join(', ')}${GROUPS.numbers.guess(set) ? ' (the app’s own guess)' : ''}`;
  }
  if (g === 'weight') return set.value ? `${set.value} ${set.unit}` : 'None';
  if (g === 'kit') {
    const [k, o] = [set.kit, other?.kit ?? {}];
    const ticks = Object.keys(KIT).filter((p) => Boolean(k[p]) !== Boolean(o[p])).map((p) => (k[p] ? KIT[p] : `no ${KIT[p]}`));
    const bar = k.ezBar !== o.ezBar ? [`EZ bar ${k.ezBar} lb`] : [];
    const sizes = [!same(k.dbWeights, o.dbWeights) && `dumbbells to ${Math.max(...(k.dbWeights ?? [0]))} lb`, !same(k.plates, o.plates) && `plates to ${Math.max(...(k.plates ?? [0]))} lb`].filter(Boolean);
    return [...ticks, ...bar, ...sizes].join(', ') || 'Another list';
  }
  if (g === 'weights') {
    const [l, o] = [set.lifts, other?.lifts ?? {}];
    const differ = [...new Set([...Object.keys(l), ...Object.keys(o)])].filter((ex) => EXERCISES[ex] && !(l[ex]?.weight === o[ex]?.weight && l[ex]?.reps === o[ex]?.reps)).sort();
    const words = some(differ.map((ex) => `${EXERCISES[ex].name} ${!l[ex] ? 'not set' : [l[ex].weight ? `${l[ex].weight} lb` : '', l[ex].reps ? `for ${l[ex].reps}` : ''].filter(Boolean).join(' ')}`.trim()));
    return words.join(', ') || 'Small differences only';
  }
  const on = (name, v) => `${name} ${v ? 'on' : 'off'}`;
  const words = [`${set.days} days a week`, GOAL[set.phase] ?? set.phase];
  if (set.superset !== other?.superset) words.push(on('supersets', set.superset));
  if (set.short !== other?.short) words.push(on('short days', set.short));
  if (set.ease !== other?.ease) words.push(on('lighter start', set.ease !== false));
  if (!same(set.effort, other?.effort)) words.push(set.effort ? `stop with ${set.effort[0]} to ${set.effort[1]} reps left` : 'the plan’s own effort');
  return words.join(', ');
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const upper = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * What the page You shows: a choice for each that differs, and a way back for each chosen lately.
 * @param {{here: Record<string, object>, ask: Record<string, {set: object}>, undo: Record<string, {set: object}>}} s
 */
export function setsHtml({ here, ask, undo }) {
  const open = Object.keys(TITLES).filter((g) => ask[g] && here[g]);
  const back = Object.keys(TITLES).filter((g) => undo[g] && here[g] && !ask[g]);
  const side = (g, which, label, set, other) => `<button data-do="${which}" data-set="${g}" type="button"><small>${label}</small><b>${esc(upper(setWords(g, set, other)))}</b></button>`;
  const asked = open.length ? `<div class="dv-what dv-differ"><h2>Which ${open.length > 1 ? 'are' : 'is'} right?</h2><p>This device and the copy online are not the same. Nothing changes until you pick, and you can change your mind.</p>
    ${open.map((g) => `<div class="dv-pair" role="group" aria-labelledby="dv-${g}"><h3 id="dv-${g}">${TITLES[g]}</h3>${side(g, 'set-here', 'On this device', here[g], ask[g].set)}${side(g, 'set-online', 'Online', ask[g].set, here[g])}</div>`).join('')}</div>` : '';
  const kept = back.length ? `<div class="dv-what dv-differ"><p><b>You picked</b></p>${back.map((g) => `<div class="dv-pair"><p>${TITLES[g]}: ${esc(setWords(g, here[g], undo[g].set))}.</p><button data-do="set-back" data-set="${g}" type="button">Use the other: ${esc(setWords(g, undo[g].set, here[g]))}</button></div>`).join('')}</div>` : '';
  return asked + kept;
}
