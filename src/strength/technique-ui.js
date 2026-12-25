/**
 * Technique pictures on the strength page (picture first, text second):
 *  - liftCard(): a lift in today's list as a card: its Start and Bottom
 *    (or Top, for a rep that starts at the bottom) pictures big, then name and sets x reps x weight. Tap opens the sheet.
 *    A lift with no move file yet gets a plain "picture coming" card, never
 *    a broken image.
 *  - the technique sheet (#tech): every card left to right (card.js
 *    cardsOf: 0 Set up (one card a step when it has steps), 1 Start,
 *    2 Bottom or Top, 3 Up or Down, Don't),
 *    then the same steps in words. Tap a 1-3 card to loop the rep at its
 *    tempo; with reduced motion a tap flips between the still 1 and 2.
 *    Tap a Set up step to loop the way in (getin.js: step 1 through each
 *    step to Start, about 1.5 s a step), the Finish card to loop it
 *    backwards (the way out); with reduced motion a tap shows the next
 *    still of that order.
 *  - showDemo(): the set screen's looping rep above the Done button.
 * Drawing is card.js; lifts are moves/ (docs/strength-moves.md).
 */
import { moveFor, withFixed } from './technique.js';
import { cardsOf, repCards, farCard, firstHalf, cardSvg, repBox, repPhase, steps, title, tempoLine } from './card.js';
import { FigureClock } from './figure-clock.js';
import { paint } from './in3d.js';
import { wayIn, wayCard, wayPhase, wayLead, waySvg, sheetMeta } from './getin.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k != null));
  return n;
};
const still = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
const raf = (fn) => (globalThis.requestAnimationFrame ? globalThis.requestAnimationFrame(fn) : 0);
/** Nothing moves here: they asked the phone for less motion, or it can't draw frames. */
export const standsStill = () => still() || !globalThis.requestAnimationFrame;
const unraf = (h) => globalThis.cancelAnimationFrame?.(h);
const FPS_MS = 33;
const FPS_3D_MS = 12; // the 3D lifter moves with every picture the screen shows, 60 a second at most
const DRY_MS = 700;

/**
 * A lift of today's list ({id, tag, name, line, note}) as a picture card.
 * lead: the first lift, drawn bigger above the Start button.
 */
export function liftCard(l, { lead = false } = {}) {
  const move = moveFor(l.id);
  const pics = move
    ? el('span', { className: 'st-thumbs', innerHTML: cardSvg(move, 'start', { mode: 'thumb' }) + cardSvg(move, farCard(move), { mode: 'thumb' }) })
    : el('span', { className: 'st-thumbs st-ph', textContent: 'Picture coming' });
  const words = el('span', { className: 'st-lift-row' },
    el('span', { className: 'st-ptag', textContent: l.tag }),
    el('span', { className: 'st-lift-words' },
      el('b', { textContent: l.name }),
      el('span', { className: 'st-line', textContent: l.line }),
      l.note ? el('span', { className: 'st-note', textContent: l.note }) : null,
      move ? el('span', { className: 'st-how', textContent: 'Tap: how to do it' }) : null));
  const card = (tag, props) => {
    const n = el(tag, { className: 'st-lift-card', ...props }, pics, words);
    if (lead) n.classList.add('st-lead');
    return n;
  };
  if (!move) return card('div', {});
  const b = card('button', { type: 'button' });
  b.dataset.lift = l.id;
  b.addEventListener('click', () => openSheet(l.id, { start: l.start }));
  return b;
}

let playing = null; // { node, move, card, start, raf, t0 }
const TAG = '<span class="st-play-tag">Tap to play</span>';

function stopCard() {
  if (!playing) return;
  unraf(playing.raf);
  playing.node.innerHTML = cardSvg(playing.move, playing.card, { start: playing.start }) + TAG;
  playing.node.setAttribute('aria-pressed', 'false');
  playing = null;
}

/** Loop draw(seconds) in a card from lead seconds in; a second tap on the playing card stops it. */
function play(node, move, card, start, lead, draw) {
  const was = playing?.node === node;
  stopCard();
  if (was) return;
  playing = { node, move, card, start, raf: 0, t0: performance.now() - lead * 1000, last: 0 };
  node.setAttribute('aria-pressed', 'true');
  const frame = (now) => {
    if (!playing || playing.node !== node) return;
    if (now - playing.last >= FPS_MS) {
      playing.last = now;
      node.innerHTML = draw((now - playing.t0) / 1000) + '<span class="st-play-tag st-on">Playing · tap to stop</span>';
    }
    playing.raf = raf(frame);
  };
  playing.raf = raf(frame);
}

function tapCard(node, move, card, start) {
  if (still()) {
    const next = node.dataset.shown === farCard(move) ? 'start' : farCard(move);
    node.dataset.shown = next;
    node.innerHTML = cardSvg(move, next) + '<span class="st-play-tag">Tap to flip</span>';
    return;
  }
  const lead = card === farCard(move) ? firstHalf(move) : card === 'start' ? 0 : firstHalf(move) + 0.5;
  play(node, move, card, start, lead, (sec) => cardSvg(move, repPhase(move.tempo, sec, move.starts), { mode: 'demo', sec }));
}

/**
 * A Set up step (dir 'in') or the Finish card ('out'): loop the way in, or
 * out, from the tapped step. Reduced motion: each tap shows the next still
 * in that order (step 1 ... Start; the way out: Start ... step 1).
 */
export function tapWay(node, move, card, dir, start = null) {
  const keys = wayIn(move);
  const back = dir === 'out';
  if (still()) {
    const order = back ? [...keys].reverse() : keys;
    const next = order[(order.indexOf(node.dataset.shown ?? card) + 1) % order.length];
    node.dataset.shown = next;
    node.innerHTML = cardSvg(move, next, { start }) + '<span class="st-play-tag">Tap: next step</span>';
    return;
  }
  const n = keys.length - 1;
  play(node, move, card, start, wayLead(back ? 0 : keys.indexOf(card)), (sec) => waySvg(move, wayPhase(n, sec, { back })));
}

/** Open the technique sheet for a lift (start: its starting weight in words, drawn on the Set up card; fixed: this set uses a pair with no dial, and how to say so). */
export function openSheet(id, { start = null, live = false, fixed = '' } = {}) {
  const drawn = moveFor(id);
  const move = drawn && fixed ? withFixed(drawn, fixed) : drawn;
  if (!move) return;
  if (live) document.body.dataset.sheet = 'live'; // over a workout under way: it goes on underneath (strength.css)
  stopCard();
  $('tech-title').textContent = move.name;
  $('tech-meta').textContent = sheetMeta(move);
  const reps = repCards(move);
  const way = (move.cards.setup.title ?? 'set up').toLowerCase();
  $('tech-cards').replaceChildren(...cardsOf(move).map((card) => {
    const dir = wayCard(move, card); // 'in' (a Set up step), 'out' (Finish) or null
    const plays = reps.includes(card) || Boolean(dir);
    const node = el(plays ? 'button' : 'div', { className: `st-tech-card${card === 'mistake' ? ' st-dont' : ''}`, innerHTML: cardSvg(move, card, { start }) + (plays ? TAG : '') });
    node.dataset.card = card;
    if (plays) {
      node.type = 'button';
      node.setAttribute('aria-pressed', 'false');
      node.setAttribute('aria-label', `${title(move, card)}: tap to play ${dir === 'in' ? `the ${way}` : dir === 'out' ? 'the way out' : 'the rep'}`);
      node.addEventListener('click', () => (dir ? tapWay(node, move, card, dir, start) : tapCard(node, move, card, start)));
    }
    return node;
  }));
  $('tech-steps').replaceChildren(...steps(move).map((s) => el('li', {}, el('b', { textContent: s.label }), el('span', { textContent: ` ${s.text}` }))));
  $('tech').hidden = false;
  if (!live) $('pick').hidden = true;
  globalThis.scrollTo?.(0, 0);
}

/** Close the sheet, back to the program. */
export function closeSheet() {
  stopCard();
  $('tech').hidden = true;
  if (document.body.dataset.sheet) delete document.body.dataset.sheet;
  else $('pick').hidden = false;
}

/** Wire the sheet's close buttons (call once). */
export function wireTechnique() {
  $('tech-close').addEventListener('click', closeSheet);
  $('tech-done').addEventListener('click', closeSheet);
}

let demo = null; // { id, raf }
/** The moving figure's time (figure-clock.js). onLost: what is counted along with it hears how long the machine stood still. */
export const figureClock = new FigureClock();
globalThis.document?.addEventListener?.('visibilitychange', () => figureClock.away());

/**
 * The set screen's demo: loops the lift's rep above Done (a still Bottom
 * with reduced motion, or where frames can't run). id null hides it.
 * where(now, by): what the figure does right now, asked at every frame, by ms after the last one: { at: 0..1 through the rep,
 * ring: parts to circle }, or { svg } already drawn (film.js), and t, how far along it is in seconds; without it the rep loops at its own pace.
 * solid: what the 3D lifter needs besides (in3d.js): { lb, fixed: a pair with no dial, mirrored }; with it off, or gone, the flat figure is drawn and nothing else changes.
 */
export function showDemo(id, where = null, solid = {}) {
  const host = $('demo-fig');
  const move = id ? moveFor(id.split('|')[0]) : null; // "lift|which film"
  if (demo) Object.assign(demo, { where, solid });
  if (demo?.id === id) return;
  if (demo) unraf(demo.raf);
  figureClock.away();
  demo = { id, raf: 0, where, solid };
  host.hidden = !move;
  if (!move) { host.innerHTML = ''; return; }
  host.setAttribute('aria-label', `${move.name}: ${tempoLine(move).toLowerCase()}`);
  if (standsStill()) { host.innerHTML = cardSvg(move, farCard(move), { mode: 'demo', clean: true, box: repBox(move) }); return; }
  const mine = demo;
  let sec = 0;
  let last = 0;
  let was = '';
  let moved = 0;
  let every = FPS_MS;
  const tempo = { ...move.tempo, hold: 0.5 };
  const frame = (now) => {
    if (demo !== mine) return;
    if (now - last >= every) {
      last = now;
      const by = figureClock.frame(Date.now());
      sec += by / 1000;
      const w = mine.where?.(Date.now(), by) ?? { at: repPhase(move.tempo, sec, move.starts), ring: [], sec };
      host.filmed = { id, t: w.t ?? sec }; // for the check that watches it move (tools/e2e/lift-motion.mjs)
      const in3d = paint(host, { ex: id.split('|')[0], lb: mine.solid.lb, fixed: mine.solid.fixed, tempo, ...(w.solid ?? (w.sec != null ? { sec: w.sec } : { k: w.at ?? 0, back: false })) }, by, mine.solid);
      every = in3d ? FPS_3D_MS : FPS_MS;
      if (in3d) { was = ''; mine.raf = raf(frame); return; }
      const key = w.svg ?? `${w.at.toFixed(3)}|${w.ring}`;
      if (key !== was) moved = now;
      // a look's brush stroke dries for a moment after the weight stops, so it is drawn a little longer than the figure moves
      if (w.svg) { if (key !== was) host.innerHTML = w.svg; } else if (now - moved < DRY_MS) host.innerHTML = cardSvg(move, w.at, { mode: 'demo', clean: true, ring: w.ring, sec: w.sec ?? null, phase: w.phase ?? null, box: repBox(move) });
      was = key;
    }
    mine.raf = raf(frame);
  };
  mine.raf = raf(frame);
}
