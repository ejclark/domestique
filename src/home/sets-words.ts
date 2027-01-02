/**
 * The rider's numbers and lifting setup in words (ADR 0127): what differs between two devices, for the page You. Only what differs is
 * named, so the two sides can be told apart at a glance.
 */
import { EXERCISES } from '../strength/library.ts';
import { GROUPS, pairKey } from './sets.ts';
import { SPLITS } from '../strength/program.ts';
import { action } from '../kit/press/button.ts';

const KIT = { dumbbells: 'adjustable dumbbells', lightdb: 'fixed dumbbells', ezbar: 'EZ bar', bench: 'bench', legext: 'leg extension', legcurl: 'leg curl', preacher: 'preacher pad', bands: 'bands', anchor: 'door anchor', pullbar: 'pull-up bar' };
const GOAL = { build: 'gain muscle', lean: 'lose fat' };
/** Exercises named before the rest is a number. */
const NAMED = 3;
export const TITLES = { numbers: 'Ride numbers', weight: 'Body weight', kit: 'Your gear', weights: 'Working weights', program: 'Lifting plan' };

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const some = (list, rest = '') => (list.length > NAMED ? [...list.slice(0, NAMED), `${list.length - NAMED} more${rest}`] : list);

/** An exercise's next time, with what sets it apart from the other side. */
function liftWords(l, o) {
  if (!l) return 'not set';
  const how = [
    Boolean(l.tempo) !== Boolean(o?.tempo) && (l.tempo ? 'lowered slowly' : 'normal speed'),
    (l.addSets || 0) !== (o?.addSets || 0) && (l.addSets ? `${l.addSets} more ${l.addSets === 1 ? 'set' : 'sets'}` : 'no added set'),
    (l.high || 0) !== (o?.high || 0) && (l.high ? `up to ${l.high} reps` : 'usual reps'),
    (l.to ?? '') !== (o?.to ?? '') && (EXERCISES[l.to] ? `then ${EXERCISES[l.to].name}` : 'no change of lift'),
    (l.start || 0) !== (o?.start || 0) && (l.start ? `begun at ${l.start} lb` : 'no lighter start'),
    (l.day || 0) !== (o?.day || 0) && (l.day ? `${l.day} lb for one workout` : 'no lighter day'),
  ].filter(Boolean);
  return [l.weight ? `${l.weight} lb` : '', l.reps ? `for ${l.reps}` : '', o && how.length ? `(${how.join(', ')})` : ''].filter(Boolean).join(' ');
}

/** One side, beside the other. */
export function setWords(g: string, set: Loose, other: Loose): string {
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
    const sizes = [['dumbbells', k.dbWeights, o.dbWeights], ['fixed pairs', k.fixed, o.fixed], ['plates', k.plates, o.plates]].flatMap(([what, mine = [], its = []]) => {
      const [top, only] = [Math.max(0, ...mine), mine.filter((x) => !its.includes(x))];
      if (same([...mine].sort(), [...its].sort())) return [];
      return [`${what} to ${top} lb${top === Math.max(0, ...its) ? (only.length ? `, with ${some(only.map(String)).join(' and ')}` : ', fewer sizes') : ''}`];
    });
    return [...ticks, ...bar, ...sizes].join(', ') || 'Another list';
  }
  if (g === 'weights') {
    const [l, o] = [set.lifts, other?.lifts ?? {}];
    const differ = [...new Set([...Object.keys(l), ...Object.keys(o)])].filter((ex) => EXERCISES[ex] && liftWords(l[ex], o[ex]) !== liftWords(o[ex], l[ex])).sort();
    const words = some(differ.map((ex) => `${EXERCISES[ex].name} ${liftWords(l[ex], o[ex])}`.trim()));
    const [u, w] = [set.usual?.weights ?? {}, other?.usual?.weights ?? {}];
    const usual = [...new Set([...Object.keys(u), ...Object.keys(w)])].filter((ex) => EXERCISES[ex] && u[ex] !== w[ex]).sort();
    if (usual.length) words.push(`what you usually lift: ${some(usual.map((ex) => `${EXERCISES[ex].name} ${u[ex] ? `${u[ex]} lb` : 'not filled in'}`)).join(', ')}`);
    return words.join(', ') || 'A lift only a newer version knows';
  }
  const on = (name, v) => `${name} ${v ? 'on' : 'off'}`;
  const words = [`${set.days} days a week`, GOAL[set.phase] ?? set.phase];
  if (set.superset !== other?.superset) words.push(on('supersets', set.superset));
  if (set.short !== other?.short) words.push(on('short days', set.short));
  if (SPLITS[set.days]?.ease && (set.ease !== false) !== (other?.ease !== false)) words.push(on('lighter start', set.ease !== false));
  if (!same(set.effort, other?.effort)) words.push(set.effort ? `stop with ${set.effort[0]} to ${set.effort[1]} reps left` : 'the plan’s own effort');
  return words.join(', ');
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const upper = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * What the page You shows: a choice for each that differs, and a way back for each chosen lately.
 * */
export function setsHtml({ here, ask, undo }: {here: Record<string, Loose>, ask: Record<string, {set: Loose}>, undo: Record<string, {set: Loose}[]>}) {
  const open = Object.keys(TITLES).filter((g) => ask[g] && here[g]);
  const back = Object.keys(TITLES).filter((g) => undo[g] && here[g] && !ask[g]);
  const side = (g, which, label, set, other) => `<button data-do="${which}" data-set="${g}" data-key="${pairKey(here[g], ask[g].set)}" type="button"><small>${label}</small><b>${esc(upper(setWords(g, set, other)))}</b></button>`;
  const asked = open.length ? `<div class="dv-what dv-differ"><h2>Which ${open.length > 1 ? 'are' : 'is'} right?</h2><p>This device and the copy online are not the same. Nothing changes until you pick, and you can change your mind.</p>
    ${open.map((g) => `<div class="dv-pair" role="group" aria-labelledby="dv-${g}"><h3 id="dv-${g}">${TITLES[g]}</h3>${side(g, 'set-here', 'On this device', here[g], ask[g].set)}${side(g, 'set-online', 'Online', ask[g].set, here[g])}</div>`).join('')}</div>` : '';
  const kept = back.length ? `<div class="dv-what dv-differ"><p><b>In use now</b></p>${back.map((g) => `<div class="dv-pair"><p>${TITLES[g]}: ${esc(setWords(g, here[g], undo[g][0].set))}.</p>${undo[g].map((u) => action(`Use the other: ${esc(setWords(g, u.set, here[g]))}`, { does: 'undo', 'data-do': 'set-back', 'data-set': g, 'data-key': pairKey(here[g], u.set), type: 'button' })).join('')}</div>`).join('')}</div>` : '';
  return asked + kept;
}
