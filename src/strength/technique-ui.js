/**
 * Technique pictures on the strength page (picture first, text second):
 *  - liftCard(): a lift in today's list as a card: its Start and Bottom
 *    (or Top, for a rep that starts at the bottom) pictures big, then name and sets x reps x weight. Tap opens the sheet.
 *    A lift with no move file yet gets a plain "picture coming" card, never
 *    a broken image.
 *  - the technique sheet (#tech): every step in order, numbered from the
 *    way in to the way out, then the Don't (card.js cardsOf). A step is
 *    its picture and, once, its words. All of them fit a wide window
 *    whole (asks.css); upright they stack like directions. Over a workout
 *    its bar shows the rest left, and it closes itself as the set starts.
 *    Tap a rep step to loop the rep at its tempo; with reduced motion a
 *    tap flips between the still Start and Bottom.
 *    Tap a Set up step to loop the way in (getin.js: step 1 through each
 *    step to Start, about 1.5 s a step), the Finish card to loop it
 *    backwards (the way out); with reduced motion a tap shows the next
 *    still of that order.
 *  - showDemo(): the set screen's looping rep above the Done button.
 * Drawing is card.js; lifts are moves/ (docs/strength-moves.md).
 */
import { moveFor, withFixed } from './technique.js';
import { cardsOf, repCards, farCard, firstHalf, firstSay, firstSetup, cardSvg, caption, cropBox, esc, repBox, repPhase, safety, title, tempoLine } from './card.js';
import { FigureClock } from './figure-clock.js';
import { wayIn, wayCard, wayPhase, wayLead, waySvg } from './getin.js';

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
const tag = (words, on = false) => `<span class="st-play-tag${on ? ' st-on' : ''}">${words}</span>`;
const TAG = tag('▶');

/** The part of the picture every step of a lift needs, the same for all, so the lifter keeps one size and one place. */
const sheetBox = (move) => cropBox(move, 'sheet', cardsOf(move).map((c) => [c, { mode: 'still' }]));
/** A step's words, each said once: what to do, then the way out when it goes wrong. The first carries the weight to set. */
function wordsOf(move, card, start) {
  const says = [caption(move, card), firstSay(move, card)].filter(Boolean).join(' ').replace(/^How (deep|far): (.)/, (_, _d, c) => c.toUpperCase());
  const [, lead, rest] = /^([A-Z][^:.]{0,15}:) ?(.*)$/s.exec(says) ?? [null, '', says];
  const line = (b, text) => `<p>${b ? `<b>${esc(b)}</b> ` : ''}${esc(text)}</p>`;
  const bad = safety(move, card).match(/^(.+?\?) (.*)$/s);
  return line(lead, rest) + (start && !/bodyweight$/.test(start) && card === firstSetup(move) ? line('Weight:', start.replace(/^Start: /, '')) : '') + (bad ? line(bad[1], bad[2]) : '');
}
/** One step of the sheet: its number and name, its picture, its words. */
function face(p, pic, on = '') {
  const n = cardsOf(p.move).indexOf(p.card) + 1;
  const wrong = p.card === 'mistake';
  const name = wrong ? `Don't: ${title(p.move, p.card).toLowerCase()}` : title(p.move, p.card).replace(/ \d$/, '');
  const fitted = pic.replace(/viewBox="[^"]*"/, `viewBox="${sheetBox(p.move)}" preserveAspectRatio="xMidYMax meet"`); // every floor on one line
  return `<span class="st-tech-name"><i>${wrong ? '✕' : n}</i>${esc(name)}${on}</span><span class="st-tech-pic">${fitted}</span><span class="st-tech-words">${wordsOf(p.move, p.card, p.start)}</span>`;
}
const stillOf = (move, card) => cardSvg(move, card, { mode: 'still' });

function stopCard() {
  if (!playing) return;
  unraf(playing.raf);
  playing.node.innerHTML = face(playing, stillOf(playing.move, playing.card), TAG);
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
      node.innerHTML = face(playing, draw((now - playing.t0) / 1000), tag('❚❚', true));
    }
    playing.raf = raf(frame);
  };
  playing.raf = raf(frame);
}

function tapCard(node, move, card, start) {
  if (still()) {
    const next = node.dataset.shown === farCard(move) ? 'start' : farCard(move);
    node.dataset.shown = next;
    node.innerHTML = face({ move, card, start }, stillOf(move, next), tag('Tap to flip'));
    return;
  }
  const lead = card === farCard(move) ? firstHalf(move) : card === 'start' ? 0 : firstHalf(move) + 0.5;
  play(node, move, card, start, lead, (sec) => cardSvg(move, repPhase(move.tempo, sec, move.starts), { mode: 'demo', clean: true, sec }));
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
    node.innerHTML = face({ move, card, start }, stillOf(move, next), tag('Tap: next step'));
    return;
  }
  const n = keys.length - 1;
  play(node, move, card, start, wayLead(back ? 0 : keys.indexOf(card)), (sec) => waySvg(move, wayPhase(n, sec, { back })));
}

let clock = null;
/** The workout goes on under the sheet: its rest stays in sight, and the set it leads to brings the workout back. */
function watchRest() {
  const { screen } = $('live').dataset;
  const now = () => {
    const rest = $('live').dataset.screen === 'rest';
    $('tech-clock').hidden = !rest;
    $('tech-left').textContent = rest ? $('clock').textContent : '';
    $('tech-clock').dataset.held = $('live').dataset.held ?? 'false'; // words in the clock's place: it waits for them
    $('tech-clock').dataset.soon = String($('clock').classList.contains('st-soon'));
    if (screen === 'rest' && !rest) closeSheet();
  };
  clock = setInterval(now, 250);
  now();
}

/** Open the technique sheet for a lift (start: its starting weight in words, drawn on the Set up card; fixed: this set uses a pair with no dial, and how to say so). */
export function openSheet(id, { start = null, live = false, fixed = '' } = {}) {
  const drawn = moveFor(id);
  const move = drawn && fixed ? withFixed(drawn, fixed) : drawn;
  if (!move) return;
  if (live) document.body.dataset.sheet = 'live'; // over a workout under way: it goes on underneath (strength.css)
  stopCard();
  $('tech-title').textContent = move.name;
  $('tech-meta').textContent = `${tempoLine(move)}. Tap ▶ to see it move.`;
  const reps = repCards(move);
  const way = (move.cards.setup.title ?? 'set up').toLowerCase();
  $('tech-cards').replaceChildren(...cardsOf(move).map((card) => {
    const dir = wayCard(move, card); // 'in' (a Set up step), 'out' (Finish) or null
    const plays = reps.includes(card) || Boolean(dir);
    const node = el(plays ? 'button' : 'div', { className: `st-tech-card${card === 'mistake' ? ' st-dont' : ''}`, innerHTML: face({ move, card, start }, stillOf(move, card), plays ? TAG : '') });
    node.dataset.card = card;
    if (plays) {
      node.type = 'button';
      node.setAttribute('aria-pressed', 'false');
      node.setAttribute('aria-label', `${title(move, card)}: tap to play ${dir === 'in' ? `the ${way}` : dir === 'out' ? 'the way out' : 'the rep'}`);
      node.addEventListener('click', () => (dir ? tapWay(node, move, card, dir, start) : tapCard(node, move, card, start)));
    }
    return node;
  }));
  $('tech-cards').dataset.n = String(cardsOf(move).length);
  $('tech-steps').textContent = move.perSide ? `Each side: ${move.perSide}` : '';
  $('tech').hidden = false;
  clearInterval(clock);
  $('tech-clock').hidden = true;
  if (live) watchRest();
  if (!live) $('pick').hidden = true;
  globalThis.scrollTo?.(0, 0);
}

/** Close the sheet, back to the program. */
export function closeSheet() {
  stopCard();
  clearInterval(clock);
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
 */
export function showDemo(id, where = null) {
  const host = $('demo-fig');
  const move = id ? moveFor(id.split('|')[0]) : null; // "lift|which film"
  if (demo) demo.where = where;
  if (demo?.id === id) return;
  if (demo) unraf(demo.raf);
  figureClock.away();
  demo = { id, raf: 0, where };
  host.hidden = !move;
  if (!move) { host.innerHTML = ''; return; }
  host.setAttribute('aria-label', `${move.name}: ${tempoLine(move).toLowerCase()}`);
  if (standsStill()) { host.innerHTML = cardSvg(move, farCard(move), { mode: 'demo', clean: true, box: repBox(move) }); return; }
  const mine = demo;
  let sec = 0;
  let last = 0;
  let was = '';
  let moved = 0;
  const frame = (now) => {
    if (demo !== mine) return;
    if (now - last >= FPS_MS) {
      last = now;
      const by = figureClock.frame(Date.now());
      sec += by / 1000;
      const w = mine.where?.(Date.now(), by) ?? { at: repPhase(move.tempo, sec, move.starts), ring: [], sec };
      host.shown = { id, t: w.t ?? sec }; // for the check that watches it move (tools/e2e/lift-motion.mjs)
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
