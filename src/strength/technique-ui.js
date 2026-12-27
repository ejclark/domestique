/**
 * Technique pictures on the strength page (picture first, text second):
 *  - liftCard(): a lift in today's list as a tile: the lifter, the name,
 *    sets x reps and the weight. Tap opens the sheet. A lift with no move
 *    file yet gets a plain "picture coming" tile, never a broken image.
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
import { paint, coming } from './in3d.js';
import { loadSvg } from './load-ui.js';
import { stillPic, flat } from './stills.js';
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
const FPS_3D_MS = 12; // the 3D lifter moves with every picture the screen shows, 60 a second at most
const DRY_MS = 700;

/**
 * A lift of today's list (render.js liftLine) as a tile: the lifter at the far end of the rep, with none of the words the
 * teaching cards carry, the name, sets x reps, and the weight as the thing it is (load-ui.js). Tap opens the sheet.
 */
export function liftCard(l, kit) {
  const move = moveFor(l.id);
  const pic = move
    ? el('span', { className: 'st-tile-pic', innerHTML: stillPic(move) })
    : el('span', { className: 'st-tile-pic st-ph', textContent: 'Picture coming' });
  const bare = l.load.load === 'body';
  const dose = el('span', { className: 'st-tile-dose' }, el('b', { textContent: l.sets }), l.each ? el('span', { textContent: l.each }) : null);
  const load = el('span', { className: 'st-tile-load', ...(bare ? { textContent: 'no weight' } : { innerHTML: loadSvg(l.load, kit, null, { each: true }) }) });
  dose.setAttribute('aria-hidden', 'true');
  load.setAttribute('aria-hidden', 'true');
  const [name, , where] = l.name.match(/^(.*?)( \((.*)\))?$/).slice(1);
  const card = el(move ? 'button' : 'div', { className: 'st-lift-card' }, pic,
    el('span', { className: 'st-tile-words' },
      el('span', { className: 'st-tile-name' }, l.tag ? el('span', { className: 'st-ptag', textContent: l.tag }) : null, el('b', { textContent: name }), where ? el('span', { className: 'st-off', textContent: ` (${where})` }) : null),
      el('span', { className: 'st-off', textContent: `: ${l.line}${l.note ? `. ${l.note}` : ''}` }),
      dose, load,
      l.note ? el('span', { className: `st-note${l.up ? ' st-went-up' : ''}`, textContent: l.note.replace(/, from your .*/, '') }) : null)); // whose number it was guessed from: a line too many here
  if (!move) return card;
  card.type = 'button';
  card.dataset.lift = l.id;
  card.addEventListener('click', () => openSheet(l.id, { start: l.start }));
  return card;
}

let playing = null; // { node, move, card, start, raf, t0 }
const tag = (words, on = false) => `<span class="st-play-tag${on ? ' st-on' : ''}">${words}</span>`;
const TAG = tag('▶ Rep');
/** What a step's button plays, on it: getting there, the rep, or getting out. */
const tagFor = (move, card) => ({ in: tag('▶ Way in'), out: tag('▶ Way out') }[wayCard(move, card)] ?? TAG);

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
  playing.node.innerHTML = face(playing, stillOf(playing.move, playing.card), tagFor(playing.move, playing.card));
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

/** Open the technique sheet for a lift (start: its starting weight in words, drawn on the Set up card; fixed: this set uses a pair with no dial, and how to say so; say: the words that close it, while the microphone hears). */
export function openSheet(id, { start = null, live = false, fixed = '', say = '' } = {}) {
  const drawn = moveFor(id);
  const move = drawn && fixed ? withFixed(drawn, fixed) : drawn;
  if (!move) return;
  if (live) document.body.dataset.sheet = 'live'; // over a workout under way: it goes on underneath (strength.css)
  stopCard();
  $('tech-title').textContent = move.name;
  $('tech-meta').textContent = `${tempoLine(move)}. Tap ▶ to see it move.`;
  $('tech-say').textContent = live && say ? `Say “${say}”` : '';
  $('tech-done').textContent = live ? 'Back to the workout' : 'Back to the program';
  const reps = repCards(move);
  const way = (move.cards.setup.title ?? 'set up').toLowerCase();
  $('tech-cards').replaceChildren(...cardsOf(move).map((card) => {
    const dir = wayCard(move, card); // 'in' (a Set up step), 'out' (Finish) or null
    const plays = reps.includes(card) || Boolean(dir);
    const node = el(plays ? 'button' : 'div', { className: `st-tech-card${card === 'mistake' ? ' st-dont' : ''}`, innerHTML: face({ move, card, start }, stillOf(move, card), plays ? tagFor(move, card) : '') });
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
  // a picture that doesn't come (no signal on a first visit) gives its place to the drawing
  document.addEventListener?.('error', (e) => { const n = e.target; if (n?.className === 'st-still') n.outerHTML = flat(moveFor(n.dataset.lift)); }, true);
}

/** While the 3D lifter is on his way: his light on the floor and a word, for no longer than this, ms; then the flat figure has this screen. */
export const WAIT_MS = 12000;
/** The sign ran out once: nobody waits for him a second time, he just comes on the next screen after he is there. */
let waitedOut = false;
export const COMING = '<div class="st-coming"><span>Your lifter is on the way</span><i></i></div>';

let demo = null; // { id, raf }
/** The moving figure's time (figure-clock.js). onLost: what is counted along with it hears how long the machine stood still. */
export const figureClock = new FigureClock();
globalThis.document?.addEventListener?.('visibilitychange', () => figureClock.away());

/**
 * The set screen's demo: loops the lift's rep above Done (a still Bottom
 * with reduced motion, or where frames can't run). id null hides it.
 * where(now, by): what the figure does right now, asked at every frame, by ms after the last one: { at: 0..1 through the rep,
 * ring: parts to circle }, or { svg } already drawn (film.js), and t, how far along it is in seconds; without it the rep loops at its own pace.
 * He never takes the flat figure's place while they look at it: what a screen began with it keeps, and the next lift or rest begins again.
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
  let from = 0; // when this screen began, on the frames' clock
  let isFlat = false;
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
      const ex = id.split('|')[0];
      from ||= now;
      const in3d = !isFlat && paint(host, { ex, lb: mine.solid.lb, fixed: mine.solid.fixed, tempo, ...(w.solid ?? (w.sec != null ? { sec: w.sec } : { k: w.at ?? 0, back: false })) }, by, mine.solid);
      every = in3d ? FPS_3D_MS : FPS_MS;
      if (in3d) { was = ''; mine.raf = raf(frame); return; }
      const late = now - from >= WAIT_MS;
      if (!isFlat && !waitedOut && coming(ex) && !late) {
        if (was !== COMING) host.innerHTML = was = COMING;
        mine.raf = raf(frame);
        return;
      }
      waitedOut ||= late && !isFlat && coming(ex);
      isFlat = true;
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
