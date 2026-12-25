/**
 * The live screen's pictures (strength.html #live): the workout as a row of set marks, the set's two numbers, the tank
 * (how many reps to leave), the rest as a chalk line that wears away, and the next set. Same rules as the ride views
 * (docs/loop.md): quiet marks, light = where you are, cyan = what to aim for, one big number a cell with small words.
 * The first half is pure; the second half draws it and leaves the DOM alone until something changes (it runs 4 x a second).
 */
import { moveFor, sidesLine, benchLine } from './technique.js';
import { holdLine } from './hold-line.js';
import { formCue } from './buddy-words.js';
import { cardSvg, farCard } from './card.js';
import { targetParts, loadHow, gearStep, liftChange } from './words.js';

/**
 * Working sets as marks, a group for each lift or superset pair: 'done', 'now' (this set), 'next' (after the rest), 'todo'.
 * @param {object[]} steps the session's steps @param {number} i the step on screen @param {string} phase session.phase
 * @returns {string[][]}
 */
export function setMarks(steps, i, phase) {
  const over = phase === 'rest' || phase === 'checkin'; // the step on screen is behind them
  const next = steps.findIndex((s, k) => s.kind === 'work' && (over ? k > i : k >= i));
  const groups = [];
  let lifts = null;
  steps.forEach((s, k) => {
    if (s.kind !== 'work') return;
    const partner = s.pair === 'B' && lifts?.size === 1 && steps[k - 1]?.pair === 'A';
    if (!lifts?.has(s.ex) && !partner) {
      groups.push([]);
      lifts = new Set();
    }
    lifts.add(s.ex);
    groups.at(-1).push(k < i || (k === i && over) ? 'done' : k !== next ? 'todo' : k === i ? 'now' : 'next');
  });
  return groups;
}

/** The tank's five marks, 0 to 4+ reps left: is each one in this set's aim? Null for a warm-up, which has no aim. */
export const tankAim = (step) => (step.kind === 'work' && step.rir ? [0, 1, 2, 3, 4].map((n) => n >= step.rir[0] && n <= step.rir[1]) : null);

/** How much of the rest is left, 0 to 1. */
export const restShare = (v) => (v.restSec > 0 ? Math.max(0, Math.min(1, v.restLeftSec / v.restSec)) : 0);

/* ---------- drawing ---------- */

const el = (tag, className, ...kids) => {
  const n = Object.assign(document.createElement(tag), { className });
  n.append(...kids);
  return n;
};
const drawn = new Map(); // host -> what it shows

/** Fill a host only when what it shows has changed. */
function show(host, key, make) {
  if (drawn.get(host) === key) return;
  drawn.set(host, key);
  host.replaceChildren(...make());
}

/** One big number with its small words; a load with no number is the word itself. */
const cell = (p) => el('span', 'st-cell', ...(p.word === 'bodyweight' ? [el('b', 'st-word st-none', 'No weight')] : p.word ? [el('b', 'st-word', p.word)] : [el('b', 'st-n', p.n), el('span', 'st-u', p.u)]), ...(p.sub ? [el('span', 'st-per', p.sub)] : []));

/** "10 reps each side × 10 lb each hand" as pieces the sheet can size. */
function targetKids(step) {
  const { reps, load, tempo } = targetParts(step);
  return [cell(reps), el('span', 'st-by', ' × '), cell(load), ...(tempo ? [el('span', 'st-tempo', tempo)] : [])];
}

/** How to hold it, in words (the move file's grip): the drawing is too small to show a palm. @param {HTMLElement|null} host @param {{ex: string}|null} step */
export function drawGrip(host, step) {
  if (!host) return;
  const m = step ? moveFor(step.ex) : null;
  // the first set of a lift: how they get into it; after that, what to think of
  const grip = step ? holdLine(step.ex) : '';
  const lines = m ? [sidesLine(step), grip, !grip || sidesLine(step) ? '' : (step.set === 1 && m.way) || formCue(step.ex, step.set)].filter(Boolean) : [];
  show(host, lines.join('|'), () => lines.map((l) => el('span', 'st-line', l)));
}

/** The set's numbers (null clears them), and which plates make the weight. */
export function drawTarget(host, how, step, kit) {
  show(host, step ? JSON.stringify(targetParts(step)) : '', () => (step ? targetKids(step) : []));
  how.textContent = step ? loadHow(step, kit) : '';
}

/** The lift's name; a note in brackets ("bench attachment") is part of it, but small. */
export function drawName(host, name) {
  const [, lift, note] = /^(.*?)( \(.*\))?$/.exec(name);
  show(host, name, () => [...(lift ? [lift] : []), ...(note ? [el('span', 'st-where', note)] : [])]);
  host.dataset.long = String((lift ?? '').length > 24); // sized down on a TV, to stay on one line (strength-wide.css)
}

/** The workout so far, one mark a set. */
export function drawTrack(host, session) {
  const groups = setMarks(session.steps, session.i, session.phase);
  show(host, JSON.stringify(groups), () => groups.map((g) => el('span', 'st-marks', ...g.map((m) => {
    const mark = el('i', 'st-mark');
    mark.dataset.at = m;
    return mark;
  }))));
}

/** How many reps to leave, as the five marks the rest screen asks with. */
export function drawTank(host, step) {
  const aim = step ? tankAim(step) : null;
  host.hidden = !aim;
  if (!aim) return;
  show(host, aim.join(), () => [el('span', 'st-key', 'Leave in the tank'), ...aim.map((on, n) => {
    const mark = el('span', 'st-left', n === 4 ? '4+' : String(n));
    mark.dataset.aim = String(on);
    return mark;
  })]);
}

/** The rest left, as a line that gets shorter. */
export const drawRest = (host, v) => host.setAttribute('style', `--left: ${(100 * restShare(v)).toFixed(1)}%`);

/** What comes after the rest: its name, set and numbers, and its pictures when there is room for them. */
export function drawNext(words, pics, step, { room, from = null, kit }) {
  const set = step.kind === 'warmup' ? `warm-up ${step.set} of ${step.of}` : `set ${step.set} of ${step.of}`;
  const change = liftChange(from, step);
  const gear = [change === 'New lift' ? benchLine(from, step) : '', gearStep(from, step, kit)].filter(Boolean).join(' ');
  show(words, `${change}|${gear}|${step.name}|${set}|${JSON.stringify(targetParts(step))}`, () => [el('span', 'st-key', change, el('span', 'st-off', ': ')), el('b', 'st-next-name', step.name), el('span', 'st-next-set', el('span', 'st-comma', ', '), set), el('span', 'st-off', ': '), el('span', 'st-next-target', ...targetKids(step)), el('span', 'st-gear', gear), el('span', 'st-grip', [sidesLine(step), holdLine(step.ex)].filter(Boolean).join(' '))]);
  const move = room ? moveFor(step.ex) : null;
  pics.hidden = !move;
  const key = move?.id ?? '';
  if (!move || drawn.get(pics) === key) return;
  drawn.set(pics, key);
  pics.innerHTML = cardSvg(move, 'start', { mode: 'thumb' }) + cardSvg(move, farCard(move), { mode: 'thumb' });
}

/**
 * The weights to choose from before a lift's next set (next-load.js), one button each: the weight, then the reps.
 * @param {(weight: number) => void} onPick @param {boolean} [after] the other lift of the pair comes first, so these aren't its weights
 */
export function drawLoads(host, name, loads, onPick, after = false) {
  host.hidden = !loads.length;
  show(host, loads.length ? JSON.stringify([name, loads, after]) : '', () => (loads.length ? [el('p', 'st-q', after ? `After that, ${name.charAt(0).toLowerCase()}${name.slice(1)} again at` : `${name}, next set`), el('div', 'st-loads', ...loads.map((l) => {
    const b = el('button', 'st-load', el('b', 'st-n', String(l.weight)), el('span', 'st-u', ' lb'), el('span', 'st-aim', `about ${l.reps} reps`));
    b.type = 'button';
    b.setAttribute('aria-pressed', String(l.on));
    b.addEventListener('click', () => onPick(l.weight));
    return b;
  }))] : []));
}

/** A line of "·" parts, each its own piece, so the first can lead: "Today · Day A · about 36 min". */
export const dotted = (host, text) => host.replaceChildren(...text.split(' · ').flatMap((t, k) => [...(k ? [el('span', 'st-off', ' · ')] : []), el('span', 'st-part', t)]));

/** The same, with each part's number apart from its unit: "4 of 22 sets · 38 reps". */
export const factCells = (host, parts) => host.replaceChildren(...parts.flatMap((t, k) => {
  const m = /^(.*\d)( \D+)$/.exec(t);
  return [...(k ? [el('span', 'st-off', ' · ')] : []), el('span', 'st-cell', el('b', 'st-n', m?.[1] ?? t), ...(m ? [el('span', 'st-u', m[2])] : []))];
}));
