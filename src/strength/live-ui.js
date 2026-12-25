/**
 * The live screen's pictures (strength.html #live): the workout as a row of set marks, the set's two numbers, the tank
 * (how many reps to leave), the rest as a chalk line that wears away, and the next set. Same rules as the ride views
 * (docs/loop.md): quiet marks, light = where you are, cyan = what to aim for, one big number a cell with small words.
 * The first half is pure; the second half draws it and leaves the DOM alone until something changes (it runs 4 x a second).
 */
import { moveFor, sidesLine, benchLine } from './technique.js';
import { holdLine } from './hold-line.js';
import { formCue } from './buddy-words.js';
import { cardSvg, cropBox } from './card.js';
import { loadSvg } from './load-ui.js';
import { targetParts, loadHow, gearStep, liftChange, choiceText, clockAt } from './words.js';
import { stillsOf } from './teach.js';
import { repDrawn } from './count.js';
import { putsDown, DOWN_LABEL } from './put-down.js';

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
const cell = (p, className = 'st-cell') => el('span', className, ...(p.word === 'bodyweight' ? [el('b', 'st-word st-none', 'No weight')] : p.word ? [el('b', 'st-word', p.word)] : [el('b', 'st-n', p.n), el('span', 'st-u', p.u)]), ...(p.sub ? [el('span', 'st-per', p.sub)] : []));

/** "10 reps each side × 10 lb each hand" as pieces the sheet can size. count: the reps cell while it counts, "5" then "of 13 reps". */
function targetKids(step, count = null, { kit, from = null, both = false } = {}) {
  const { reps, load, tempo } = targetParts(step);
  const pic = el('span', 'st-load-mark'); // the weight as the thing it is; its words stay for a screen reader
  pic.innerHTML = loadSvg(step, kit, from);
  const n = cell(count ? { n: String(count.n), u: ` / ${count.of} reps`, sub: count.sub } : reps);
  if (both && step.side) { // "10+10 reps": one side, then the other
    n.children[0].dataset.both = reps.n;
    n.children[2].className = 'st-per st-off';
  }
  return [n, el('span', 'st-by st-off', ' × '), cell(load, 'st-cell st-off'), pic, ...(tempo ? [el('span', 'st-tempo', tempo)] : [])];
}

/** What the reps cell shows for a count's view: the target until the first rep, then the count. @param {ReturnType<import('./count.js').RepCount['view']>|null} v */
export const countCell = (v, step) => (v && ['follow', 'finished', 'switch'].includes(v.state) ? { n: v.state === 'switch' ? 0 : v.n, of: step.open ? `${v.of}+` : v.of, sub: v.sides > 1 && v.state !== 'switch' ? ` ${sideName(step, v.side)}` : '' } : null);
const sideName = (step, side) => moveFor(step.ex)?.sides?.[side - 1] ?? (side === 1 ? 'first side' : 'other side');

/** The line over the lift's name during a set. Colour does the rest: cyan while nothing counts, lime when it does (strength-wide.css). */
export function countLabel(v, step) {
  const set = step.kind === 'warmup' ? `Warm-up ${step.set} of ${step.of}` : `Set ${step.set} of ${step.of}`;
  if (!v || v.state === 'off') return `${set}${step.pair ? ` · superset ${step.pair}` : ''}`;
  if (v.state === 'watch') return `${set} · start in ${v.left}`;
  if (v.state === 'switch') return `Now the ${sideName(step, 2)} · start in ${v.left}`;
  if (v.state === 'lead') return `${set} · get ready`;
  if (v.state === 'finished' && putsDown(step.ex)) return `That's ${v.of} · ${DOWN_LABEL}`; // one line: the marks above say which set
  return v.state === 'finished' ? `${set} · that's ${v.of}` : `${set} · count with me`;
}

/**
 * One live mark at the lifter's feet: the rep under way, drawn as the weight goes down and comes back up (the other way up for a
 * lift that starts at the bottom). One mark however many reps, with the plain count beside it. @param {ReturnType<import('./count.js').RepCount['view']>|null} v
 */
export function drawRep(v, ex) {
  const host = document.getElementById('rep-mark');
  if (!host) return;
  host.hidden = !v || v.state === 'off';
  if (host.hidden) return;
  if (!host.innerHTML) host.innerHTML = `<svg viewBox="0 0 70 50" focusable="false">${['st-rep-way', 'st-rep-now'].map((c) => `<path class="${c}" pathLength="1" d="M6 6C16 20 20 42 34 42S54 22 64 4"/>`).join('')}</svg>`;
  host.dataset.up = String(moveFor(ex)?.starts === 'bottom');
  host.setAttribute('style', `--in: ${repDrawn(v, ex).toFixed(3)}`);
}

/** 3, 2, 1 over the figure, and the two buttons on it. */
export function drawCount(v, on) {
  const big = document.getElementById('count-in');
  if (!big) return;
  const n = v?.state === 'lead' ? String(v.left) : '';
  if (big.textContent !== n) big.textContent = n;
  big.hidden = !n;
  document.getElementById('count-ctl').hidden = !on;
  const again = !v || v.state === 'off' ? 'Count my reps' : ['watch', 'switch'].includes(v.state) ? 'Start now' : 'Start over';
  document.getElementById('count-again').textContent = again;
  document.getElementById('count-off').hidden = !v || v.state === 'off';
}

/** A new lift's points side by side, a guideline on each (teach.js). null hides them. @param {string|null} ex */
export function drawStills(host, ex) {
  const stills = ex ? stillsOf(ex) : null;
  const move = ex ? moveFor(ex) : null;
  host.hidden = !stills;
  show(host, stills ? ex : '', () => (stills ?? []).map((s, _, all) => {
    const pic = el('div', 'st-pose-pic');
    const shot = (x) => ({ mode: 'still', ring: x.on });
    pic.innerHTML = cardSvg(move, s.at, { ...shot(s), box: cropBox(move, 'stills', all.map((x) => [x.at, shot(x)])) });
    return el('figure', 'st-pose', pic, el('figcaption', 'st-off', s.say));
  }).concat(stills ? [el('p', 'st-pose-say')] : []));
  if (!stills) return;
  // one picture lit at a time, its few words under the row: four captions at once is a wall to read from the bench
  const lit = Math.floor(Date.now() / STILL_MS) % stills.length;
  host.setAttribute('style', `--cols: ${stills.map((_, n) => (n === lit ? 'minmax(0, 2.6fr)' : 'minmax(0, 1fr)')).join(' ')}`);
  [...host.children].forEach((f, n) => { if (f.className === 'st-pose') f.dataset.lit = String(n === lit); });
  const say = [...host.children].at(-1);
  if (say.textContent !== stills[lit].say) say.textContent = stills[lit].say;
}
/** How long each of a new lift's pictures is the lit one: time to read five words and look. */
const STILL_MS = 3500;

/** The ways to get time back, one button each: what it is, then when that ends. @param {{behindMin: number, choices: object[]}} offer */
export function drawOffer(host, offer, onPick) {
  host.hidden = false;
  show(host, JSON.stringify(offer.choices.map((c) => [c.id, c.doneAt])), () => [el('p', 'st-q', `About ${offer.behindMin} minutes behind`), el('div', 'st-loads st-offer', ...offer.choices.map((c) => {
    const b = el('button', 'st-load', el('b', '', choiceText(c)), el('span', 'st-aim', `done by ${clockAt(c.doneAt)}`));
    b.type = 'button';
    b.addEventListener('click', () => onPick(c.id));
    return b;
  }))]);
}

/** How to hold it, in words (the move file's grip): the drawing is too small to show a palm. @param {HTMLElement|null} host @param {{ex: string}|null} step @param {string[]|null} [say] the lift's guidelines for now (teach.js), in place of its cues */
export function drawGrip(host, step, say = null) {
  if (!host) return;
  const m = step ? moveFor(step.ex) : null;
  // the first set of a lift: how they get into it; after that, what to think of
  const grip = step ? holdLine(step.ex) : '';
  const lines = m && say ? [sidesLine(step), ...say] : m ? [sidesLine(step), grip, !grip || sidesLine(step) ? '' : (step.set === 1 && m.way) || formCue(step.ex, step.set)].filter(Boolean) : [];
  show(host, lines.join('|'), () => lines.map((l) => el('span', 'st-line', l)));
}

/** The set's numbers (null clears them), and which plates make the weight. count: where the count is (countCell), or null. */
export function drawTarget(host, how, step, kit, count = null) {
  show(host, step ? JSON.stringify([targetParts(step), count]) : '', () => (step ? targetKids(step, count, { kit }) : []));
  how.textContent = step ? loadHow(step, kit) : '';
}

/** A name without what stands in brackets after it: the picture shows that, a screen reader still reads it. */
function named(name) {
  const [, lift, note] = /^(.*?)( \(.*\))?$/.exec(name);
  return [...(lift ? [lift] : []), ...(note ? [el('span', 'st-off', note)] : [])];
}

/** The lift's name; a note in brackets ("bench attachment") is part of it, but small. */
export function drawName(host, name) {
  show(host, name, () => named(name));
  host.dataset.long = String(name.replace(/ \(.*/, '').length > 24); // sized down on a TV, to stay on one line (strength-wide.css)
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

/** The lift's three short steps, while it is still being learnt: the ones the coach says, in order. [] hides them. @param {string[]} says */
export function drawSteps(host, says) {
  host.hidden = !says.length;
  show(host, says.join('|'), () => says.map((s) => el('li', '', s)));
}

/** What comes after the rest: its name, set and numbers, the gear to change, and how to hold it. */
export function drawNext(words, step, { from = null, kit, say = null }) {
  const set = step.kind === 'warmup' ? `warm-up ${step.set} of ${step.of}` : `set ${step.set} of ${step.of}`;
  const change = liftChange(from, step);
  const first = change === 'New lift'; // its pictures say it is the first
  const gear = [change === 'New lift' ? benchLine(from, step) : '', gearStep(from, step, kit)].filter(Boolean).join(' ');
  show(words, `${say}|${change}|${gear}|${step.name}|${set}|${JSON.stringify(targetParts(step))}`, () => [el('span', 'st-key st-off', change, ': '), el('b', 'st-next-name', ...named(step.name)), el('span', 'st-next-set', el('span', 'st-off', ', '), el('span', first ? 'st-off' : '', set)), el('span', 'st-off', ': '), el('span', 'st-next-target', ...targetKids(step, null, { kit, from, both: true })), el('span', 'st-gear st-off', gear), el('span', 'st-grip st-off', [sidesLine(step), say ? '' : holdLine(step.ex), ...(say ?? [])].filter(Boolean).join(' '))]);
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
