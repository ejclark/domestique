/**
 * The live screen's pictures (strength.html #live): the workout as a row of set marks, the set's two numbers, the tank
 * (how many reps to leave), the rest as a chalk line that wears away, and the next set. Same rules as the ride views
 * (docs/loop.md): quiet marks, light = where you are, cyan = what to aim for, one big number a cell with small words.
 * The first half is pure; the second half draws it and leaves the DOM alone until something changes (it runs 4 x a second).
 */
import { moveFor, sidesLine } from './technique.js';
import { holdLine } from './hold-line.js';
import { formCue } from './buddy-words.js';
import { cardSvg, cropBox } from './card.js';
import { loadSvg } from './load-ui.js';
import { benchSvg } from './bench-set.js';
import { targetParts, loadHow, gearStep, liftChange, choiceText, clockAt } from './words.js';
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

/** A weight as the thing it is; its words stay for a screen reader. */
function loadMark(step, kit) {
  const pic = el('span', 'st-load-mark');
  pic.innerHTML = loadSvg(step, kit);
  return pic;
}

/** "10 reps each side × 10 lb each hand" as pieces the sheet can size. count: the reps cell while it counts, "5" then "of 13 reps". */
function targetKids(step, count = null, { kit } = {}) {
  const { reps, load, tempo } = targetParts(step);
  const n = cell(count ? { n: String(count.n), u: ` / ${count.of}`, sub: count.sub } : reps);
  if (count) n.children[1].append(el('span', 'st-off', ' reps')); // the number says it: nobody reads a unit mid-set
  return [n, el('span', 'st-by st-off', ' × '), cell(load, 'st-cell st-off'), loadMark(step, kit), ...(tempo ? [el('span', 'st-tempo', tempo)] : [])];
}

/** What the reps cell shows for a count's view: the target until the first rep, then the count. @param {ReturnType<import('./count.js').RepCount['view']>|null} v */
export const countCell = (v, step) => (v && ['follow', 'finished', 'switch'].includes(v.state) ? { n: v.state === 'switch' ? 0 : v.n, of: step.open ? `${v.of}+` : v.of, sub: v.sides > 1 && v.state !== 'switch' ? ` ${sideName(step, v.side)}` : '' } : null);
const sideName = (step, side) => moveFor(step.ex)?.sides?.[side - 1] ?? (side === 1 ? 'first side' : 'other side');

/** The line over the lift's name during a set. Colour does the rest: cyan while nothing counts, lime when it does (strength-wide.css). */
export function countLabel(v, step) {
  const set = step.kind === 'warmup' ? `Warm-up ${step.set} of ${step.of}` : `Set ${step.set} of ${step.of}`;
  if (!v || ['off', 'own'].includes(v.state)) return `${set}${step.pair ? ` · superset ${step.pair}` : ''}`;
  if (v.state === 'watch') return `${set} · start in ${v.left}`;
  if (v.state === 'switch') return `Now the ${sideName(step, 2)} · start in ${v.left}`;
  if (v.state === 'lead') return `${set} · get ready`;
  if (v.state === 'finished' && putsDown(step.ex)) return `That's ${v.of} · ${DOWN_LABEL}`; // on the screen where every other word of a set is not (strength.css)
  return v.state === 'finished' ? `${set} · that's ${v.of}` : `${set} · count with me`;
}

/** 3, 2, 1 over the figure, and the two buttons on it. */
export function drawCount(v, on) {
  const big = document.getElementById('count-in');
  if (!big) return;
  const n = v?.state === 'lead' ? String(v.left) : '';
  if (big.textContent !== n) big.textContent = n;
  big.hidden = !n;
  document.getElementById('count-ctl').hidden = !on;
  const again = !v || ['off', 'own'].includes(v.state) ? 'Count my reps' : ['watch', 'switch'].includes(v.state) ? 'Start now' : 'Start over';
  document.getElementById('count-again').textContent = again;
  document.getElementById('count-off').hidden = !v || ['off', 'own'].includes(v.state);
}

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
export function drawTarget(host, how, step, kit, count = null, bench = null) {
  show(host, step ? JSON.stringify([targetParts(step), count, bench?.say]) : '', () => (step ? [...targetKids(step, count, { kit }), ...benchKid(bench)] : []));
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

/** The lift's three short points, while it is still being learnt: the ones the coach says, in order. [] hides them. on: the one the figure is showing, the only one seen (strength.css); -1 none. @param {string[]} says @param {number} [on] */
export function drawSteps(host, says, on = -1) {
  host.hidden = !says.length;
  show(host, says.join('|'), () => says.map((s) => el('li', '', s)));
  [...host.children].forEach((li, k) => { li.dataset.on = String(k === on); });
}

/** What can be said, for a moment, after "options" (hands-free.js). [] puts it away. @param {string[]} says @param {string} [first] what to say before each */
export function drawCanSay(host, says, first = '') {
  host.hidden = !says.length;
  show(host, `${first}|${says.join('|')}`, () => [el('b', 'st-key', first ? `Say “${first}, …”` : 'Say'), ...says.map((s) => el('span', '', s))]);
}

/** The bench as it should stand for the lift that comes, and the one line that says it. named: in a rest the picture says how, "flat" or its angle, and only the seat is left to tell. @param {object|null} bench bench-set.js */
function benchKid(bench, named = false) {
  if (!bench) return [];
  const pic = el('span', named ? 'st-bench-box' : 'st-bench');
  pic.innerHTML = benchSvg(bench);
  if (named) {
    const seat = /seat .*(?=\.$)/i.exec(bench.say)?.[0].toLowerCase();
    const seen = el('span', 'st-bench', el('b', '', 'Bench'), pic, ...(seat ? [el('span', '', seat)] : []));
    seen.setAttribute('aria-hidden', 'true');
    return [seen, el('span', 'st-off', ` ${bench.say} `)];
  }
  pic.append(el('b', '', bench.say.replace('Back to', 'Back').replace(/\.$/, '')));
  return [pic];
}

/**
 * What the hands have to do about the weight in this rest, over its picture: "Get two 8s"; '' when it is the one they just had. The old
 * weight isn't shown beside it: two numbers and an arrow left it open whose the first one was.
 */
export function getWord(from, next) {
  if (next.load === 'body' || (from && from.load === next.load && from.weight === next.weight)) return '';
  const hands = [from?.load, next.load].every((l) => ['each', 'one'].includes(l));
  if (hands && from.weight === next.weight) return next.load === 'one' ? 'Just one' : 'Two now';
  return next.load === 'each' ? `Get two ${next.weight}s` : next.load === 'one' ? `Get one ${next.weight}` : 'Get';
}

/** Under the weight's picture, what neither it nor the word over it says: that the number is for each hand, or what goes on the bar. */
const loadNote = (step, kit, get) => (step.load === 'each' ? (get ? '' : 'each hand') : ['ez', 'plates'].includes(step.load) ? loadHow(step, kit) : '');

/** What comes after the rest: its set, its name, how many, the weight as the thing it is, and the bench where it has to move. over: first that the lift they leave is done. How to hold it is the foot line's (restFoot). */
export function drawNext(words, step, { from = null, kit, say = null, over = false, bench = null }) {
  const set = step.kind === 'warmup' ? (step.of > 1 ? `Warm-up ${step.set} of ${step.of}` : 'Warm-up') : `set ${step.set} of ${step.of}`;
  const change = liftChange(from, step);
  const gear = gearStep(from, step, kit);
  const { reps, load, tempo } = targetParts(step);
  show(words, `${over}|${say}|${change}|${bench?.say}|${gear}|${step.name}|${set}|${JSON.stringify([reps, load, tempo])}`, () => {
    const none = step.load === 'body';
    const pic = none ? [] : [loadMark(step, kit)];
    for (const p of pic) Object.assign(p.dataset, { get: getWord(from, step), note: loadNote(step, kit, getWord(from, step)) });
    const was = over ? [el('span', 'st-over', el('span', 'st-next-set', el('span', 'st-off', 'Done: ')), el('b', '', ...named(from.name)))] : []; // first that it is done, alone in its place (strength.css); what is next is there for a screen reader
    return [
      ...was,
      el('span', 'st-key st-off', change, ': '), el('b', 'st-next-name', ...named(step.name)), el('span', step.kind === 'warmup' ? 'st-next-set st-warm' : 'st-next-set', el('span', 'st-off', ', '), set), el('span', 'st-off', ': '),
      el('span', 'st-next-target', cell(reps), el('span', 'st-by st-off', ' × '), cell(load, none ? 'st-cell' : 'st-cell st-off'), ...pic, ...(tempo ? [el('span', 'st-tempo', tempo)] : [])),
      ...benchKid(bench, true), el('span', 'st-gear st-off', gear), el('span', 'st-grip st-off', [sidesLine(step), say ? '' : holdLine(step.ex), ...(say ?? [])].filter(Boolean).join(' ')),
    ];
  });
}

/** Our own numbers, ms: how long something just said has the foot line to itself, and how long each line of a set-up stands. */
const FRESH_MS = 12000;
const TURN_MS = 6000;
/** As much as is read in one look. */
const ONE_LINE = 58;

/** How to set the next lift up, a line at a time: how to hold it. What to pick up and how the bench stands are drawn. @returns {string[]} */
export function setupLines(from, next) {
  if (liftChange(from, next) === 'Same lift') return [];
  const hold = holdLine(next.ex).replace(/^One dumbbell(?: in each hand)?\. /, '');
  return hold.length <= ONE_LINE ? [hold].filter(Boolean) : hold.split(/(?<=\.)\s+/).filter(Boolean);
}

const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);
/** A question of the coach's, as the screen asks it: which set it is about, and what to say. */
const ofLastSet = (question, hint) => ({ say: `Last set: ${lowerFirst(question)}`, hint, asks: true });
/** A number for "I did 8" that is fewer than the set had. */
const fewer = (reps) => Math.max(1, Math.min(8, reps - 2));

/**
 * The one line of text a rest has, under the figure: the thing that matters most just now, and only that. '' while a guideline is up: it stands at its ring (cue-tag.js).
 * @param {{ms: number, voice?: boolean, soon?: boolean, first?: boolean, named?: boolean, wait?: string, back?: string, asked?: string, askedMs?: number, reps?: number, fixing?: boolean,
 *   answer?: string, answerMs?: number, step?: string, atRing?: boolean, question?: string, setup?: string[]}} o ms: since the rest began; voice: the microphone
 *   hears them; soon: the last seconds, when only the next set counts; asked: a question the coach put out loud askedMs ago and nobody has answered; reps: what the last set is kept as; answer: the last thing it answered, answerMs ago; step:
 *   the guideline the figure has come to; atRing: it is written there, else it is about the whole move and stands here; question: reps left, for a weight that was a guess; back: they just came back to a workout
 * @returns {{say: string, hint: string, asks?: boolean}} hint: what to say back; asks: it is a question, and has the screen's words to itself
 */
export function restFoot({ ms, voice = false, soon = false, first = false, named = false, wait = '', back = '', asked = '', askedMs = 0, reps = 10, fixing = false, answer = '', answerMs = 0, step = '', atRing = true, question = '', setup = [] }) {
  const c = named ? 'coach, ' : '';
  if (wait) return { say: wait, hint: '' };
  const all = /all\?$/.test(asked);
  const theirs = voice && asked && !soon ? ofLastSet(all ? `did you get all ${reps}?` : asked, all ? `“${named ? 'Coach, yes' : 'Yes'}” or “${c}I got ${fewer(reps)}”` : `“${named ? 'Coach, ten' : 'Ten'}”`) : null;
  if (theirs && askedMs < FRESH_MS) return theirs;
  if (answer && answerMs < FRESH_MS) return { say: answer, hint: '' };
  if (voice && fixing) return { say: '', hint: `Say “${c}I got ${fewer(reps)}”, or “${c}two left”`, asks: true };
  if (back) return { say: back, hint: '' };
  if (step) return { say: atRing ? '' : step, hint: '' };
  if (voice && question && !soon && (!setup.length || ms < FRESH_MS)) return ofLastSet(question, `“${named ? 'Coach, two' : 'Two'} left”, or say nothing`);
  if (setup.length) return { say: setup[Math.floor(ms / TURN_MS) % setup.length], hint: '' };
  if (theirs) return theirs;
  if (answer) return { say: answer, hint: '' };
  return { say: '', hint: voice && first && !soon ? `Say “${c}ready” to go now, or “${c}options”` : '' };
}

/** The clock. In the last seconds of a rest only they are left to see, one big figure, as somebody counts them down. */
export function drawClock(host, text, soon) {
  const [, zero, sec] = /^(0:0?)(\d+)$/.exec(soon ? text : '') ?? [];
  host.dataset.big = zero ? String(sec.length) : '';
  show(host, `${text}|${soon}`, () => (zero ? [el('span', 'st-off', zero), sec] : [text]));
}

/** What the last set is kept as, quietly, and how to put it right: a touch, or the words. @param {{reps: number, load: string, weight: number}|null} row @param {string} [first] what to say before it */
export function drawKept(host, row, first = '') {
  host.hidden = !row;
  if (!row) return;
  const did = `${row.reps} rep${row.reps === 1 ? '' : 's'}${row.weight > 0 ? ` · ${row.weight} lb` : ''}`;
  host.setAttribute('aria-label', `Last set: ${did}. Fix it`);
  show(host, `${did}|${first}`, () => [el('span', 'st-past', 'Last set'), el('b', '', did), el('span', 'st-fix-word', `Fix: “${first ? `${first}, ` : ''}I got ${fewer(row.reps)}”`)]);
}

/** @param {HTMLElement} host @param {{say: string, hint: string}} line */
export function drawFoot(host, { say, hint }) {
  host.hidden = !say && !hint;
  const n = say.length + hint.length;
  host.dataset.long = n <= ONE_LINE + 4 ? '' : n <= ONE_LINE + 20 ? 'line' : 'lines'; // smaller, then on two lines: the room for it never changes
  show(host, `${say}|${hint}`, () => [...(say ? [el('b', '', say)] : []), ...(hint ? [el('span', '', hint)] : [])]);
}

/**
 * The other weights the lift could go on with (next-load.js), a button each: what it felt like, then the weight and its reps.
 * The one it will use already stands in what comes next, so it isn't offered: two buttons, one of them lit, left it open which was on.
 * @param {(weight: number) => void} onPick @param {boolean} [after] the other lift of the pair comes first, so the name is said
 */
export function drawLoads(host, name, loads, onPick, after = false) {
  const others = loads.filter((l) => !l.on);
  host.hidden = !others.length;
  const why = (l) => (l.way === 'down' ? 'Too heavy?' : l.way === 'up' ? 'Too easy?' : 'Or stay at');
  show(host, others.length ? JSON.stringify([name, others, after]) : '', () => (others.length ? [...(after ? [el('p', 'st-q', `${name} after this`)] : []), el('div', 'st-loads', ...others.map((l) => {
    const b = el('button', 'st-load', el('span', 'st-aim', why(l)), el('b', 'st-n', String(l.weight)), el('span', 'st-u', ' lb'), el('span', 'st-aim', `about ${l.reps} reps`));
    b.type = 'button';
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
