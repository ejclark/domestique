/**
 * The live screen's pictures (strength.html #live): the workout as a row of set marks, the set's two numbers, the tank
 * (how many reps to leave), the rest as a chalk line that wears away, and the next set. Same rules as the ride views
 * (docs/loop.md): quiet marks, light = where you are, cyan = what to aim for, one big number a cell with small words.
 * The first half is pure; the second half draws it and leaves the DOM alone until something changes (it runs 4 x a second).
 */
import { moveFor, sidesLine } from './technique.js';
import { holdLine } from './hold-line.js';
import { formCue, shortName } from './buddy-words.js';
import { worksOf, worksSvg } from './body-map.js';
import { EXERCISES } from './library.js';
import { loadSvg } from './load-ui.js';
import { weightWays } from './lift-tile.js';
import { READ, holdToRepeat } from '../kit/hold/repeat.js';
import { benchSvg } from './bench-set.js';
import { targetParts, loadHow, gearStep, LOCK_LINE, liftChange, choiceText, clockAt } from './words.js';
import { putsDown, downStep } from './put-down.js';
import { goesOn } from './next-load.js';
import { LEAD } from './count.js';
import { underName } from './frame.js';

/**
 * Working sets as marks, a group for each lift or superset pair: 'done', 'now' (this set), 'next' (after the rest, or before its first rep), 'todo'.
 * @param {object[]} steps the session's steps @param {number} i the step on screen @param {string} phase session.phase
 * @returns {string[][]}
 */
export function setMarks(steps, i, phase) {
  const over = phase === 'rest' || phase === 'checkin'; // the step on screen is behind them
  const now = phase === 'ready' ? 'next' : 'now'; // nothing is under way before the first rep
  const next = steps.findIndex((s, k) => (over ? k > i : k >= i));
  const groups = [];
  let lifts = null;
  steps.forEach((s, k) => {
    const warm = s.kind !== 'work' ? 'warm ' : ''; // lower and hollow: a set on the way up to the weight, never one that counts
    const partner = s.pair === 'B' && lifts?.size === 1 && steps[k - 1]?.pair === 'A';
    if (!lifts?.has(s.ex) && !partner) {
      groups.push([]);
      lifts = new Set();
    }
    lifts.add(s.ex);
    groups.at(-1).push(warm + (k < i || (k === i && over) ? 'done' : k !== next ? 'todo' : k === i ? now : 'next'));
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

/**
 * On a laptop or a TV the weight has a step lighter and a step heavier right beside it, before the first set, in a set and in a rest, mouse or
 * no mouse (lift-weight-now.css). A slab of its own was hidden until the mouse moved, and lay under whatever else came up (Eric, Dec 31).
 * @param {string} name @param {object|null} aim next-load.js comingAim @param {string} where which screen @param {string} shows the id of what says the weight @returns {HTMLElement[]} lighter, heavier
 */
function byStep(name, aim, where, shows) {
  if (!aim) return [];
  const pair = [['−', aim.down], ['+', aim.up]].map(([sign, go]) => Object.assign(el('button', 'st-by-step', sign), { type: 'button', disabled: !go }));
  holdToRepeat(...pair, { turns: 'weight', name: (word) => `${word[0].toUpperCase()}${word.slice(1)}: ${name.toLowerCase()}, now ${aim.weight} pounds`, shows, pace: READ, again: `${where} ${aim.id}`, step: (by) => (by < 0 ? aim.down : aim.up)?.() ?? false });
  return pair;
}
/** What makes two of them the same. */
const stepKey = (aim) => (aim ? [aim.id, aim.weight, Boolean(aim.down), Boolean(aim.up)].join() : '');
/** The weight between its two steps. A warm-up's number is the warm-up's: the step is the lift's, and both follow. */
function stepped(kid, step, aim, where) {
  const shows = step.kind === 'warmup' ? `lbs-after-${where}` : `lbs-${where}`, [less, more] = byStep(shortName(step), aim, where, shows); // beside a warm-up it is the line under it that says the lift's own (warmFor)
  if (!less) return kid;
  kid.id = `lbs-${where}`;
  const per = kid.querySelector?.('.st-per');
  if (per?.textContent === 'each hand') per.replaceChildren('each', el('span', 'st-hand', ' hand')); // the word goes where the bench has to be said too
  kid.ariaHidden = null;
  kid.prepend(less);
  kid.append(more);
  return kid;
}
/** Beside a warm-up, what it is for: half the weight, alone, was taken for a mistake in the plan. */
const warmFor = (step, aim) => (step.kind === 'warmup' && aim ? [Object.assign(el('span', 'st-warm-for', `Warm-up, then ${aim.weight} lb`), { id: 'lbs-after-set' })] : []);

/** A weight as the thing it is; its words stay for a screen reader. */
function loadMark(step, kit) {
  const pic = el('span', 'st-load-mark');
  pic.innerHTML = loadSvg(step, kit);
  return pic;
}

/** "10 reps each side × 10 lb each hand" as pieces the sheet can size. count: the reps cell while it counts, "5" then "of 13 reps"; dim until the first one is done. */
function targetKids(step, count = null, { kit, aim = null } = {}) {
  const { reps, load, tempo } = targetParts(step);
  const n = count ? cell({ n: String(count.n), u: ` / ${count.of}`, sub: count.sub }, count.dim ? 'st-cell st-dim' : 'st-cell') : cell(reps);
  if (count) n.children[1].append(el('span', 'st-off', ' reps')); // the number says it: nobody reads a unit mid-set
  return [n, el('span', 'st-by st-off', ' × '), stepped(cell(load, step.load === 'body' ? 'st-cell' : 'st-cell st-off'), step, aim, 'set'), ...(count || step.load === 'body' ? [] : [handled(loadMark(step, kit), step, kit, null)]), ...(tempo ? [el('span', 'st-tempo', tempo.replace(/^ · /, ''))] : [])];
}

/**
 * What the reps cell shows for a count's view: the reps done, from 0, and nothing else ever. dim: none is done yet.
 * @param {ReturnType<import('./count.js').RepCount['view']>|null} v
 */
export function countCell(v, step) {
  if (!v || ['off', 'own'].includes(v.state)) return null;
  const n = v.state === 'switch' ? 0 : v.n;
  return { n, dim: !n || isWaiting(v), of: goesOn(step) ? `${v.of}+` : v.of, sub: v.sides > 1 && v.state !== 'switch' ? ` ${sideName(step, v.side)}` : '' };
}
const sideName = (step, side) => moveFor(step.ex)?.sides?.[side - 1] ?? (side === 1 ? 'first side' : 'other side');

/** Is the first rep still to come? The seconds until then run under the floor, and the figure gets in, or stands and waits. */
export const isWaiting = (v) => ['watch', 'lead', 'switch'].includes(v?.state);

/**
 * What stands over the number in a set, as [the word that is seen, the rest of it]: which set it is, quietly. The whole line is for a screen reader.
 * @returns {[string, string]}
 */
export function countWords(v, step, since = 0) {
  const [name, of] = step.kind === 'warmup' ? ['Warm-up', ` ${step.set} of ${step.of}`] : [`Set ${step.set} of ${step.of}${step.lower ? ', slow lowers' : ''}`, ''];
  if (!v || ['off', 'own'].includes(v.state)) return [name, `${of}${step.pair ? ` · superset ${step.pair}` : ''}`];
  if (isWaiting(v)) return [name, `${of} · ${v.side > 1 ? `now the ${sideName(step, v.side)}, ` : ''}start in ${v.left}`];
  if (v.state === 'finished') return [name, `${of} · that's ${v.of}${putsDown(step.ex) ? ` · ${downStep(since)}` : ''}`]; // how a press comes down, the step the figure is doing
  return [name, `${of} · count with me`];
}

/** Second to the reps done: how many are still to come, "8 to go"; '' where nothing counts, and once they are done. @returns {string} */
export function toGo(v) {
  if (!v || ['off', 'own', 'finished'].includes(v.state)) return '';
  const left = v.of - (v.state === 'switch' ? 0 : v.n);
  return left > 0 ? `${left} to go` : '';
}

/** That line, with only its word seen, after the lift's name: quiet, over the reps, there when it is looked for (Eric, Dec 27; strength-set.css). */
export function drawLabel(host, [word, rest], name = '') {
  if (host.dataset.lift !== name) host.dataset.lift = name;
  if (host.children.length !== 2 || host.textContent !== word + rest) host.replaceChildren(el('b', '', word), el('span', 'st-off', rest)); // other screens write there too
}

/** Our own numbers: how many sets into a workout the words that end one are still news; how near the target they are of use, reps; how long the last rep's own word stands, seconds. */
const EARLY = 2;
const NEARLY = 2;
const THATS_IT_SEC = 5;

/**
 * The words under the floor in a set, or '' for none (ADR 0077: silence means it goes to plan): which side, where there are
 * two, and how to end it, when that is of use: near the target in a workout's first two sets, and whenever it is over and nobody has said so.
 * @param {ReturnType<import('./count.js').RepCount['view']>|null} v @param {object} step
 * @param {{done?: string, setsDone?: number, plannedSec?: number, overSec?: number}} [o] done: what to say to end it ("done"), '' while nobody listens: then the
 *   button is there; plannedSec: the time its reps need, for a lift nothing counts; overSec: since the last rep;
 *   asked: what the coach has just asked about it out loud, the same words
 */
export function captionFor(v, step, { done = '', setsDone = 0, plannedSec = Infinity, overSec = 0, asked = '' } = {}) {
  if (v?.state === 'switch' || (isWaiting(v) && v.side > 1)) return `Now the ${sideName(step, v.side)}`;
  if (isWaiting(v)) return v.sides > 1 ? `${upper(sideName(step, 1))} first` : '';
  if (asked) return done ? `${asked} ${asked.startsWith('Still') ? 'Or say' : 'Say'} “${done}”` : asked;
  if (v?.state === 'finished') return done && overSec >= THATS_IT_SEC ? `Say “${done}”` : putsDown(step.ex) ? downStep(overSec) : 'That’s it'; // the weights come down first: one step at a time, as the figure does it
  const more = done && `More if you can, then say “${done}”`;
  const stop = done && `At ${step.reps}${step.side && v?.state !== 'follow' ? ' each side' : ''}, say “${done}”`; // the number, or it reads as "stop now"
  if (v?.state !== 'follow') return (v?.at ?? 0) > plannedSec ? (step.open ? more : stop) : '';
  if (step.open) return v.n >= v.of ? more : '';
  return setsDone < EARLY && v.side === v.sides && v.n >= v.of - NEARLY ? stop : '';
}
const upper = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** How full the bar under the count is, 0 to 1, always what the number says: whole reps, so it is an empty outline until one is done. Null for none: nothing is counted. */
export const lineShare = (v) => (!v || ['off', 'own'].includes(v.state) ? null : v.state === 'finished' ? 1 : v.state === 'switch' ? 0 : Math.min(1, v.n / v.of));

/**
 * The figure while the first rep is still to come: it does what they are doing. It gets into place in the last seconds
 * before the 3, 2, 1 (film.js, the way in from standing), then stands still at the start of the rep, so it never lifts
 * before they do. @param {object|null} film @param {ReturnType<import('./count.js').RepCount['view']>} v @param {number} toGo seconds to the first rep, not rounded
 * @returns {{at: number, ring?: string[], t: number}} t: seconds, up to 0, so its time never runs back
 */
export function gettingIn(film, v, toGo) {
  const left = v.state === 'watch' && film ? Math.min(film.sec, toGo - LEAD - 1) : 0; // still a second early: the count may wait for the coach's last words
  return { at: 0, ring: [], t: left > 0 ? -left : 0 };
}

/** What stands big under the floor, away from where the reps are counted: the seconds to the first rep, then the word; '' once they count. A number up there was read as reps. */
export const stripWord = (v) => (isWaiting(v) ? String(v.left) : v?.state === 'follow' && !v.n ? 'Go' : '');

/** As many letters as are read in one look beside the seconds, our own number. */
const BESIDE = 24;
/** The words the seconds stand with, so they are never a lone number, which was read as a rep: "Starts in", after what has to be known by then, if that is short. "Go" stands alone. */
export function countInWords(v, say = '') {
  if (!isWaiting(v)) return '';
  return say && say.length <= BESIDE ? (say.endsWith('?') ? `${say} Starts in` : `${say.replace(/[.!]$/, '')}, starts in`) : 'Starts in';
}

/** The same count, still to begin, for the last seconds of a rest that run on into it: 0 of its reps, and the seconds the rest has left. */
export const aboutToCount = (step, left) => ({ state: 'lead', n: 0, of: step.reps, left, side: 1, sides: step.side ? 2 : 1 });

/** Past last time's reps: how many more, where the mark's own words stood. '' until then. */
export const moreThanLast = (v, beat) => (beat && v.n > beat.reps ? `${v.n - beat.reps} more than last time` : '');

/**
 * What goes with the count: the bar under it with last time's mark, the seconds and the word under the floor, and its two buttons.
 * @param {ReturnType<import('./count.js').RepCount['view']>|null} v @param {boolean} on the buttons
 * @param {{beat?: {reps: number}|null, say?: string}} [o] beat: last time's reps (last-time.js); say: the words that share the line with the seconds; showing: they asked to see the lift
 */
export function drawCount(v, on, { beat = null, say = '', showing = false } = {}) {
  const big = document.getElementById('count-in');
  if (!big) return;
  const word = showing ? '' : stripWord(v); // they asked to see the lift: the count waits, and no number stands by what they asked for
  big.hidden = !word;
  big.dataset.go = String(word === 'Go');
  const words = countInWords(v, say);
  show(big, `${words}|${word}`, () => {
    const n = el('b', '', word);
    n.setAttribute('aria-hidden', 'true'); // the line over the count says it (countWords)
    return [...(words ? [el('span', '', words)] : []), n];
  });
  const share = lineShare(v);
  const line = document.getElementById('set-line');
  line.hidden = share === null;
  if (share !== null) line.setAttribute('style', `--left: ${(100 * share).toFixed(1)}%${beat ? `; --last: ${((100 * beat.reps) / v.of).toFixed(1)}%` : ''}`);
  const mark = document.getElementById('set-last');
  const more = moreThanLast(v, beat);
  mark.hidden = !beat;
  mark.dataset.past = String(Boolean(more));
  if (beat) show(mark, more || String(beat.reps), () => (more ? [more] : ['last time ', el('b', '', String(beat.reps))]));
  document.getElementById('count-ctl').hidden = !on;
  const again = !v || ['off', 'own'].includes(v.state) ? 'Count my reps' : ['watch', 'switch'].includes(v.state) ? 'Start now' : 'Start over';
  document.getElementById('count-again').textContent = again;
  document.getElementById('count-off').hidden = !v || ['off', 'own'].includes(v.state);
}

/** The ways to get time back, one button each: what it is, then when that ends. @param {{behindMin: number, choices: object[]}} offer */
/** How far behind, as a picture: the line up to the tick is the workout as planned, what goes past it is late. @param {number} late minutes */
export function paceBar(late) {
  const bar = el('i', 'st-pace');
  bar.setAttribute('style', `--late: ${(Math.min(15, Math.max(0, late)) / 15).toFixed(2)}`);
  bar.setAttribute('aria-hidden', 'true');
  return bar;
}

export function drawOffer(host, offer, onPick) {
  host.hidden = false;
  show(host, JSON.stringify(offer.choices.map((c) => [c.id, c.doneAt])), () => [el('p', 'st-q', `About ${offer.behindMin} minutes behind`), el('div', 'st-loads st-offer', ...offer.choices.map((c) => {
    const b = el('button', 'st-load', el('b', '', choiceText(c, c.lift && shortName(c.lift))), paceBar(c.late ?? 0), el('span', 'st-aim', `done by ${clockAt(c.doneAt)}`));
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
export function drawTarget(host, how, step, kit, count = null, bench = null, aim = null) {
  show(host, step ? JSON.stringify([targetParts(step), count, bench?.say, stepKey(aim)]) : '', () => (step ? [...warmFor(step, aim), ...targetKids(step, count, { kit, aim }), ...benchKid(bench)] : []));
  how.textContent = step ? loadHow(step, kit) : '';
}

/** A name without what stands in brackets after it: the picture shows that, a screen reader still reads it. */
function named(name) {
  const [, lift, note] = /^(.*?)( \(.*\))?$/.exec(name);
  return [...(lift ? [lift] : []), ...(note ? [el('span', 'st-off', note)] : [])];
}

/** As many letters as the column beside the lifter holds at a name's own size. */
const NAME_LETTERS = 15;
/** Long for one line there: a size smaller (strength-set.css). */
const isLong = (name) => String(name.length > NAME_LETTERS);
/** How many letters it has, without its note: on a laptop's rest it gets as large as they allow (lift-rest.css). */
const letters = (host, name) => { const n = `--n: ${name.replace(/ \(.*/, '').length}`; if (host.getAttribute?.('style') !== n) host.setAttribute?.('style', n); };

/** The lift's name; a note in brackets ("bench attachment") is part of it, but small. */
export function drawName(host, name) {
  show(host, name, () => named(name));
  host.dataset.long = isLong(name);
  letters(host, name);
}

/** A lift's short name (buddy-words.js shortName), on one line. */
function nameKid(tag, className, step) {
  const name = shortName(step);
  const kid = el(tag, className, ...named(name));
  kid.dataset.long = isLong(name);
  letters(kid, name);
  return kid;
}

/** Under the lift's name in a set, on a laptop or a TV: its weight and reps, and one quiet cue. null puts both away. @param {object|null} step @param {string} [cue] @param {string} [left] how many are to go @param {object|null} [aim] the weight of its next set, to change (next-load.js comingAim) */
export function drawUnder(step, cue = '', left = '', aim = null) {
  document.getElementById('set-togo').textContent = left || '\u200b'; // its place stays
  const what = document.getElementById('set-what'), said = document.getElementById('set-cue');
  what.hidden = !step;
  said.hidden = !step || !cue;
  if (!step) return;
  const words = underName(step), next = () => {
    const [less, more] = byStep(shortName(step), aim, 'under', 'lbs-under');
    return less ? [el('span', 'st-next-lb', el('small', '', step.kind === 'warmup' ? 'then' : 'next set'), less, Object.assign(el('b', '', String(aim.weight)), { id: 'lbs-under' }), more)] : [];
  };
  show(what, `${words.join('|')}|${stepKey(aim)}`, () => [...words.map((w) => el('span', '', w)), ...next()]); // a set under way keeps its weight: this is the one after it
  show(said, cue, () => [cue]);
}

/** The workout so far, one mark a set. waiting: the first rep of this one is still to come. */
export function drawTrack(host, session, waiting = false) {
  const groups = setMarks(session.steps, session.i, waiting ? 'ready' : session.phase);
  show(host, JSON.stringify(groups), () => markRows(groups));
}

/** Those marks, a row a lift (setMarks). */
export const markRows = (groups) => groups.map((g) => el('span', 'st-marks', ...g.map((m) => {
  const mark = el('i', 'st-mark'), at = m.replace('warm ', '');
  Object.assign(mark.dataset, { at, ...(at !== m && { warm: 'true' }) });
  return mark;
})));

/** Under the finish time, only while it is late: how far, as a picture, and in minutes. */
export function drawLate(host, min) {
  show(host, String(min > 0 ? min : ''), () => (min > 0 ? [paceBar(min), el('span', '', `${min} min late`)] : []));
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

/** The rest left, as a line that gets shorter. part: seconds at its end that are for the technique (rounds-film.js): a tint of their own, lit once they have begun (lift-rest.css). */
export const drawRest = (host, v, part = 0) => host.setAttribute('style', `--left: ${(100 * restShare(v)).toFixed(1)}%; --part: ${(100 * Math.min(1, part / (v.restSec || 1))).toFixed(1)}%`);

/** The lift's three short points, while it is still being learnt: the ones the coach says, in order. [] hides them. on: the one the figure is showing; -1 none. avoid: the lift's one mistake, last on the list; under: a few more words for the one that is on. list: all of them up at once, in the rest before a lift; else only the lit one is seen (strength.css). @param {string[]} says @param {number} [on] @param {boolean} [list] @param {number} [done] how many of them this round has behind it */
export function drawSteps(host, says, on = -1, list = false, done = 0, { avoid = '', under = '', part = 0 } = {}) {
  host.hidden = !says.length;
  host.dataset.list = String(list);
  host.dataset.wait = 'false';
  show(host, `${list}|${[...says, avoid].join('|')}`, () => [...says, ...(avoid ? [avoid] : [])].map((s, k) => {
    const li = k < says.length ? el('li', '', s) : el('li', 'st-avoid', `Avoid: ${s[0].toLowerCase()}${s.slice(1)}`);
    if (list && part !== null) Object.assign(li, { tabIndex: 0, role: 'button' }).dataset.part = part + k; // each is its own button: he goes there (part-film.js)
    return li;
  }));
  [...host.children].forEach((li, k) => { li.dataset.on = String(k === on); li.dataset.done = String(k < Math.min(done, says.length)); li.dataset.under = k === on ? under : ''; });
}

/** What can be said, for a moment, after "options" (hands-free.js). [] puts it away. @param {string[]} says */
export function drawCanSay(host, says, first = false) {
  host.dataset.first = String(first); // on their own before the first set, where there is room for them (lift-mic.css)
  host.hidden = !says.length;
  const also = says.filter((s) => typeof s === 'string');
  show(host, says.join('|'), () => [el('b', 'st-key', 'Say'), ...says.filter(Array.isArray).map(([word, does]) => el('span', 'st-say-row', el('b', '', word), el('small', '', does))), ...(also.length ? [el('span', 'st-say-also', also.join(' · '))] : [])]);
}

/** The bench as it should stand for the lift that comes: the picture says how, "flat" or its angle, and only the seat is left to tell. @param {object|null} bench bench-set.js */
function benchKid(bench) {
  if (!bench) return [];
  const pic = el('span', 'st-bench-box');
  pic.innerHTML = benchSvg(bench);
  const seat = /seat .*(?=\.$)/i.exec(bench.say)?.[0].toLowerCase();
  const seen = el('span', 'st-bench', el('b', '', 'Bench'), pic, ...(seat ? [el('span', '', seat)] : []));
  seen.setAttribute('aria-hidden', 'true');
  const short = Object.assign(el('span', 'st-bench-say', bench.say.toLowerCase().replace(/ to /g, ' ').replace(/\. /g, ', ').replace(/\.$/, '')), { ariaHidden: 'true' }); short.dataset.flat = String(!bench.back && !bench.seat); // "bench flat", "back 30, seat 10": beside the reps, where the page is wide (lift-rest.css)
  return [seen, short, el('span', 'st-off', ` ${bench.say} `)];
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

/**
 * The weight of the coming set as one line that is read from two steps away, on a phone held upright (lift-phone-rest.css): "Get two 15s", or
 * "Same two 15s" when it is in their hands already. Only the first word and the color tell the two apart: its place and size never change. Never "15s" alone:
 * beside a clock a reader took it for seconds.
 * @returns {{say: string, fresh: boolean}} fresh: something to fetch or to put back
 */
export function loadSay(from, next) {
  if (next.load === 'body') return { say: 'No weight', fresh: false };
  const same = Boolean(from) && from.load === next.load && from.weight === next.weight && from.band === next.band;
  if (!same && from?.load === 'each' && next.load === 'one' && from.weight === next.weight) return { say: `Just one ${next.weight}`, fresh: true };
  const { load } = targetParts(next);
  const what = next.load === 'each' ? `two ${next.weight}s` : next.load === 'one' ? (same ? `${next.weight} lb` : `one ${next.weight}`) : next.load === 'ez' ? `${next.weight} lb bar` : next.load === 'plates' ? `${next.weight} lb plate` : load.word ?? `${load.n} lb`;
  return { say: `${same ? 'Same' : 'Get'} ${what}`, fresh: !same };
}
/** That line, for the eye: a screen reader has the whole of it already (drawNext). */
function sayKid(from, next) {
  const { say, fresh } = loadSay(from, next);
  const line = Object.assign(el('span', 'st-load-say'), { ariaHidden: 'true' });
  Object.assign(line.dataset, { say, fresh: String(fresh) }); // painted by the sheet, as the word over the weight's picture is
  line.setAttribute('style', `--n: ${say.length}`);
  return line;
}

/** Under the weight's picture, what neither it nor the word over it says: that the number is for each hand, or what goes on the bar. */
const loadNote = (step, kit, get) => (step.load === 'each' ? (get ? '' : 'each hand') : ['ez', 'plates'].includes(step.load) ? loadHow(step, kit) : '');

/** A weight's picture with the word over it and the note under it. @param {object|null} from the set before */
function handled(pic, step, kit, from) {
  const get = getWord(from, step);
  Object.assign(pic.dataset, { get, note: loadNote(step, kit, get) });
  return pic;
}

/** Does what they did last time still fit after the weight and the reps, on a laptop's one line of 467 px? Their letters are 10.4 and 8 px wide, measured, and two gaps stand between. */
const roomForLast = (held, last, aim) => 10.4 * held.length + 8 * last.length + 48 + (aim ? 84 : 0) <= 467;

/** The coming weight is itself the way to change it: any other is on its list, also while a question has the place of the − and the + (lift-weight-now.css). @param {object} kid where it is written @param {object|null} pick next-load.js comingAim */
function onWeight(kid, step, pick) {
  if (!pick || !kid) return kid;
  const list = el('select', 'st-on-weight', ...pick.weights.map((w) => Object.assign(el('option'), { value: String(w), label: `${w} lb`, selected: w === pick.weight })));
  list.value = String(pick.weight);
  list.setAttribute('aria-label', `Change the weight of the ${shortName(step).toLowerCase()}`);
  list.addEventListener('change', () => pick.set(Number(list.value)));
  kid.ariaHidden = null;
  kid.append(Object.assign(el('i', 'st-on-weight-go'), { ariaHidden: 'true' }), list);
  return kid;
}
/** What comes after the rest: its set, its name, how many, the weight as the thing it is, and the bench where it has to move. last: what they did last time (last-time.js), one quiet line. over: first that the lift they leave is done. hold: how to hold it, under its weight while the foot line has the lift's three steps; else that line says it (restFoot). */
export function drawNext(words, step, { from = null, kit, say = null, over = false, bench = null, last = '', hold = [], pick = null, aim = null }) {
  const set = step.kind === 'warmup' ? (step.of > 1 ? `Warm-up ${step.set} of ${step.of}` : 'Warm-up') : `set ${step.set} of ${step.of}`;
  const change = liftChange(from, step);
  const gear = gearStep(from, step, kit);
  const { reps, load, tempo } = targetParts(step);
  words.dataset.tight = String(!roomForLast(underName(step).join(''), last, aim)); // no room beside them on one line: left out there, never cut (lift-rest.css)
  show(words, `${over}|${last}|${say}|${hold}|${change}|${bench?.say}|${gear}|${step.name}|${set}|${JSON.stringify([reps, load, tempo])}|${Boolean(pick)}|${stepKey(aim)}`, () => {
    const none = step.load === 'body';
    const pic = none ? [] : [onWeight(handled(loadMark(step, kit), step, kit, from), step, pick)];
    const was = over ? [el('span', 'st-over', el('span', 'st-next-set', el('span', 'st-off', 'Done: ')), nameKid('b', '', from))] : []; // first that it is done, alone in its place (strength.css); what is next is there for a screen reader
    return [
      ...was,
      el('span', 'st-key st-off', change, ': '), nameKid('b', 'st-next-name', step), el('span', step.kind === 'warmup' ? 'st-next-set st-warm' : 'st-next-set', el('span', 'st-off', ', '), set, ...(step.kind === 'warmup' && aim ? [Object.assign(el('span', 'st-warm-for', `, then ${aim.weight} lb`), { id: 'lbs-after-rest' })] : [])), el('span', 'st-off', ': '),
      el('span', 'st-next-target', cell(reps), el('span', 'st-by st-off', ' × '), stepped(onWeight(cell(load, none ? 'st-cell' : 'st-cell st-off'), step, pick), step, aim, 'rest'), ...pic, ...(tempo ? [el('span', 'st-tempo', tempo.replace(/^ · /, ''))] : [])), onWeight(sayKid(from, step), step, pick),
      ...(last ? [el('span', 'st-last', last)] : []), ...benchKid(bench), ...(hold.length ? [Object.assign(el('span', 'st-hold', hold.join(' ')), { ariaHidden: 'true' })] : []), el('span', 'st-gear st-off', gear), el('span', 'st-grip st-off', [sidesLine(step), say ? '' : holdLine(step.ex), ...(say ?? [])].filter(Boolean).join(' ')),
    ];
  });
}

/** Our own numbers, ms: how long something just said has the foot line to itself, and how long each line of a set-up stands. */
const FRESH_MS = 12000;
const TURN_MS = 6000;
/** As much as is read in one look. */
const ONE_LINE = 58;

/** How to set the next lift up, a line at a time: how to hold it. What to pick up and how the bench stands are drawn. dials: the dumbbells were turned to a new weight (words.js turned), so a look at the plates comes last. @returns {string[]} */
export function setupLines(from, next, dials = false) {
  const last = dials ? [LOCK_LINE] : [];
  if (liftChange(from, next) === 'Same lift') return last;
  const hold = holdLine(next.ex).replace(/^One dumbbell(?: in each hand)?\. /, '');
  return [...(hold.length <= ONE_LINE ? [hold].filter(Boolean) : hold.split(/(?<=\.)\s+/).filter(Boolean)), ...last];
}

const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);
/** A question of the coach's, as the screen asks it: which set it is about, and what to say. */
const ofLastSet = (question, hint) => ({ say: `Last set: ${lowerFirst(question)}`, hint, asks: true });
/** A number for "I did 8" that is another than the set has: fewer, or more when it is kept as one or two. */
const fewer = (reps) => (reps < 3 ? 8 : Math.min(8, reps - 2));

/**
 * The one line of text a rest has, under the figure: the thing that matters most just now, and only that. A guideline has it while its ring is on the figure (cue-tag.js).
 * @param {{ms: number, voice?: boolean, soon?: boolean, first?: boolean, wait?: string, back?: string, asked?: string, askedMs?: number, reps?: number, fixing?: boolean,
 *   answer?: string, answerMs?: number, step?: string, gate?: boolean, question?: string, setup?: string[], down?: string, list?: boolean}} o down: how the weights over them come down, before anything else; ms: since the rest began; voice: the microphone
 *   hears them; soon: the last seconds: nothing new is said, only the next set counts; gate: the set waits for their word, so there is no last second; asked: a question the coach put out loud askedMs ago and nobody has answered; reps: what the last set is kept as; answer: the last thing it answered, answerMs ago; step:
 *   the guideline the figure has come to; more: the lift's step that says how far to go, once its lesson has played and it waits for them; question: reps left, for a weight that was a guess; back: they just came back to a workout; list: the lift's three short steps stand here, all at once, whenever nothing more pressing does
 * @returns {{say: string, hint: string, asks?: boolean, cue?: boolean, list?: boolean, aside?: string}} aside: where the list doesn't fit (a phone on its side), the line that stands there in its place; hint: what to say back; asks: it is a question, and has the screen's words to itself; cue: it is the ring's
 */
export function restFoot({ ms, voice = false, soon = false, first = false, wait = '', back = '', asked = '', askedMs = 0, reps = 10, fixing = false, answer = '', answerMs = 0, step = '', more = [], gate = false, question = '', setup = [], down = '', list = false }) {
  if (down) return { say: down.replace(/\.$/, ''), hint: '' };
  if (wait) return { say: wait, hint: '' };
  const all = /all\?$/.test(asked);
  const theirs = voice && asked && !soon ? ofLastSet(all ? `all ${reps}?` : asked, all ? `“Yes” or “I got ${fewer(reps)}”` : '“Ten”') : null;
  if (theirs && askedMs < FRESH_MS) return theirs;
  if (answer && answerMs < FRESH_MS) return { say: answer, hint: '' };
  if (voice && fixing) return { say: '', hint: `Say “I got ${fewer(reps)}”, or “two left”`, asks: true };
  if (back) return { say: back, hint: '' };
  if (step) return list ? { say: '', hint: '', list: true, aside: step } : { say: step, hint: '', cue: true };
  if (soon && !gate) return { say: '', hint: '' };
  if (voice && question && !soon && (!setup.length || ms < FRESH_MS)) return ofLastSet(question, '“Two left”, or say nothing');
  const turns = [...setup, ...(list ? [] : more)], now = turns.length ? turns[Math.floor(Math.max(0, ms) / TURN_MS) % turns.length] : '';
  if (list) return { say: '', hint: '', list: true, aside: now };
  if (now) return { say: now, hint: '' };
  if (theirs) return theirs;
  if (answer) return { say: answer, hint: '' };
  return { say: '', hint: voice && first && !soon ? 'Say “ready” to go now, or “options”' : '' };
}

/** The clock. In the last seconds of a rest only they are left to see, one big figure, as somebody counts them down. */
export function drawClock(host, text, soon) {
  const [, zero, sec] = /^(0:0?)(\d+)$/.exec(soon ? text : '') ?? [];
  host.dataset.big = zero ? String(sec.length) : '';
  show(host, `${text}|${soon}`, () => (zero ? [el('span', 'st-off', zero), sec] : [text]));
}

/** A set as it is kept: "10 reps · 20 lb"; "10? reps" while nobody has said so (session.js, unsure). @param {{reps: number, weight: number, unsure?: boolean}} row */
export const didText = (row) => `${row.reps}${row.unsure ? '?' : ''} rep${row.reps === 1 ? '' : 's'}${row.weight > 0 ? ` · ${row.weight} lb` : ''}`;

/** How to put it right out loud; while nobody has said how many it was, that is still asked (data-ask), and stands there also where the correction doesn't. */
function fixWord(row) {
  const word = el('span', 'st-fix-word', row.unsure ? `Say “yes” or “I got ${fewer(row.reps)}”` : `Fix: “I got ${fewer(row.reps)}”`);
  word.dataset.ask = String(Boolean(row.unsure));
  return word;
}

/**
 * What the last set is kept as, quietly, and how to put it right: a touch, or the words while somebody listens.
 * @param {{ex?: string, reps: number, load: string, weight: number}|null} row
 * @param {{hears?: boolean, open?: boolean, next?: string}} [o] hears: the microphone works; open: it can still
 *   be put right here, by touch; next: the lift that comes: the last set's is named when it is another one, or its numbers read as this one's
 */
export function drawKept(host, row, { hears = false, open = true, next = row?.ex } = {}) {
  host.hidden = !row;
  if (!row) return;
  const did = didText(row);
  const lift = row.ex && row.ex !== next ? shortName(row) : '';
  host.disabled = !open;
  host.setAttribute('aria-label', `Last set: ${lift ? `${lift}, ` : ''}${did}${open ? '. Fix it' : ''}`);
  show(host, `${lift}|${did}|${hears}`, () => [el('span', 'st-past', 'Last set'), ...(lift ? [el('span', 'st-kept-lift', lift)] : []), el('b', '', ...did.split(/(?= · )/).map((t, k) => (k ? el('span', 'st-kept-lb', t) : t))), ...(hears ? [fixWord(row)] : [])]);
}

/** What the next lift works, on a small body, between two different lifts; null puts it away. @param {string|null} ex */
export function drawWorks(host, ex) {
  const muscles = ex && EXERCISES[ex] ? worksOf(EXERCISES[ex]) : [];
  host.hidden = !muscles.length;
  show(host, muscles.join(), () => {
    if (!muscles.length) return [];
    const pic = el('span', 'st-works-pic');
    pic.innerHTML = worksSvg(muscles);
    return [pic, el('span', '', upper(muscles.join(', ').replace('-', ' ')))];
  });
}

/** @param {HTMLElement} host @param {{say: string, hint: string, cue?: boolean}} line cue: a guideline, in its ring's color; aside: a line only a phone on its side shows, where the list of steps has no room (strength-wide.css) */
export function drawFoot(host, { say, hint, cue = false, tone = '', aside = '' }) {
  host.dataset.aside = String(Boolean(aside));
  host.setAttribute('aria-hidden', String(Boolean(aside)));
  if (aside) say = aside;
  host.hidden = !say && !hint;
  host.dataset.cue = String(cue);
  host.dataset.tone = tone; // a lesson's line: "Not this" or "Like this" stands before it (strength-lesson.css)
  const n = say.length + hint.length + (tone && tone !== 'why' ? 10 : 0);
  host.dataset.long = n <= ONE_LINE + 4 ? '' : n <= ONE_LINE + 20 ? 'line' : 'lines'; // smaller, then on two lines: the room for it never changes
  show(host, `${say}|${hint}`, () => [...(say ? [el('b', '', say)] : []), ...(hint ? [el('span', '', hint)] : [])]);
}

/**
 * The weight of the lift's next set, to change by a step or by a jump (next-load.js loadAim): the same control as on the day's list, with what each step
 * is for and the reps to shoot for at the weight that stands there. @param {object|null} aim null: nothing to choose
 * @param {boolean} [after] the other lift of the pair comes first, so the name is said
 */
export function drawLoads(host, name, aim, after = false) {
  host.hidden = !aim;
  show(host, aim ? JSON.stringify([name, aim.weight, aim.reps, Boolean(aim.up), after, aim.fresh, aim.warm, aim.from]) : '', () => (!aim ? [] : [...(after ? [el('p', 'st-q', `${name} after this`)] : []),
    weightWays({ name, weight: aim.weight, aim, where: 'next', why: aim.fresh ? ['Lighter', 'Heavier'] : ['Too heavy?', 'Too easy?'], under: aim.from ? 'from the next set' : aim.warm ? `${aim.warm} to warm up` : `about ${aim.reps} reps` })]));
}

/** A line of "·" parts, each its own piece, so the first can lead: "Today · Day A · about 36 min". */
export const dotted = (host, text) => host.replaceChildren(...text.split(' · ').flatMap((t, k) => [...(k ? [el('span', 'st-off', ' · ')] : []), el('span', 'st-part', t)]));

/** The same, with each part's number apart from its unit: "4 of 22 sets · 38 reps". */
export const factCells = (host, parts) => host.replaceChildren(...parts.flatMap((t, k) => {
  const m = /^(.*\d)( \D+)$/.exec(t);
  return [...(k ? [el('span', 'st-off', ' · ')] : []), el('span', 'st-cell', el('b', 'st-n', m?.[1] ?? t), ...(m ? [el('span', 'st-u', m[2])] : []))];
}));
