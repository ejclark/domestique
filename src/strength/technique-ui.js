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
 *    Every picture is the 3D lifter (how-pics.js), never a drawing. Tap a
 *    rep step to loop the rep at its tempo; with less motion they stay still.
 *  - showDemo(): the set screen's looping rep above the Done button.
 * The words are card.js's; lifts are moves/ (docs/strength-moves.md).
 */
import { moveFor, withFixed } from './technique.js';
import { cardsOf, repCards, farCard, firstHalf, firstSay, firstSetup, caption, esc, repPhase, safety, title, tempoLine } from './card.js';
import { FigureClock } from './figure-clock.js';
import { paint, coming } from './in3d.js';
import { liftTile } from './lift-tile.js';
import { frame as emptyFrame, framed } from './stills.js';
import { howPic, howFilm, filmPic, standIn, wrongIn, closer } from './how-pics.js';
import { hasLoop, file as loopFile } from '../lift-loop.js';
import { CREDIT } from '../lifter3d/close/index.js';
import { go, here, howHash, leave, onPlace, placeOf } from './places.js';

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

/** A lift of today's list (render.js liftLine) as a tile (lift-tile.js): the name, the weight to set, sets x reps. Tap opens the sheet, which has the whole note. @param {{day: object[], aim: object|null}} o */
export function liftCard(l, kit, { day, aim = null } = {}) {
  return liftTile({ ...l, dose: l.sets, said: `${l.line}${l.note ? `. ${l.note}` : ''}`, ...(aim?.ask && { brief: aim.ask, up: false }) }, kit, { day, aim, onTap: () => openSheet(l.id, { start: l.start, note: l.note }) });
}

let playing = null; // { node, move, card, start }
const tag = (words, on = false) => `<span class="st-play-tag${on ? ' st-on' : ''}">${words}</span>`;
const TAG = tag('▶ Rep');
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
  return `<span class="st-tech-name"><i>${wrong ? '✕' : n}</i>${esc(name)}${on}</span>${pic && `<span class="st-tech-pic">${pic}</span>`}<span class="st-tech-words">${wordsOf(p.move, p.card, p.start)}</span>`;
}

/** The rep from two sides, going round (../lift-loop.js), on the lifts that have it: it stands in the place of the rep's own drawings, and holds still while a step plays. */
let turns = null;
function stopCard() {
  if (!playing) return;
  playing.node.innerHTML = face(playing, howPic(playing.move.id, playing.card), TAG);
  playing.node.setAttribute('aria-pressed', 'false');
  playing = null;
  turns?.hold?.(false);
}

/** A step of the rep, tapped: the rep goes round from there, at its tempo; a second tap stops it. */
function tapCard(node, move, card, start) {
  const was = playing?.node === node;
  stopCard();
  if (was) return;
  playing = { node, move, card, start };
  turns?.hold?.(true); // one thing moves at a time
  node.setAttribute('aria-pressed', 'true');
  node.innerHTML = face(playing, filmPic(move.id, card, card === 'start' ? 0 : card === farCard(move) ? firstHalf(move) : firstHalf(move) + 0.5), tag('❚❚', true));
}

/** Open the technique sheet for a lift, from the day's plan (start: its starting weight in words, drawn on the Set up card; fixed: this set uses a pair with no dial, and how to say so; note: what the day's list has to say about it, which its tile only hints at). In a workout the rest's own list shows it (part-film.js). */
export function openSheet(id, { start = null, fixed = '', note = '' } = {}) {
  const drawn = moveFor(id);
  const move = drawn && fixed ? withFixed(drawn, fixed) : drawn;
  if (!move) return;
  stopCard();
  $('tech-title').textContent = move.name;
  const two = hasLoop(id, { view: 'angles' }), told = [], moves = !two && !still() && Boolean(howFilm(id));
  $('tech-meta').textContent = `${tempoLine(move)}.${moves ? ' Tap ▶ to see it move.' : ''}`;
  $('tech-note').textContent = note && `${note.charAt(0).toUpperCase()}${note.slice(1)}.`;
  $('tech-done').textContent = 'Back to the program';
  const reps = repCards(move);
  const nodes = cardsOf(move).map((card) => {
    const rep = reps.includes(card), pic = two && rep ? '' : howPic(id, card), plays = rep && moves && Boolean(pic);
    const node = el(plays ? 'button' : 'div', { className: `st-tech-card${pic ? '' : ' st-tech-told'}${card === 'mistake' ? ' st-dont' : ''}`, innerHTML: face({ move, card, start }, pic, plays ? TAG : '') });
    node.dataset.card = card;
    if (two && rep) told.push(node);
    if (plays) {
      node.type = 'button';
      node.setAttribute('aria-pressed', 'false');
      node.setAttribute('aria-label', `${title(move, card)}: tap to play the rep`);
      node.addEventListener('click', () => tapCard(node, move, card, start));
    }
    return node;
  });
  if (two) nodes.splice(nodes.indexOf(told[0]), told.length, turning(id, told));
  const seenClose = hasLoop(id, { view: 'close' });
  if (seenClose) nodes.unshift(closeUp(id));
  $('tech-cards').replaceChildren(...nodes);
  Object.assign($('tech-cards').dataset, { turns: String(two), close: String(seenClose) });
  const n = cardsOf(move).length, near = closer(id, n);
  Object.assign($('tech-cards').dataset, { n: String(n), rows: String(seenClose ? 2 : near.rows) });
  $('tech-cards').setAttribute('style', `${near.style}; --m: ${nodes.length - 1}`); // m: the steps beside the first one
  $('tech-steps').textContent = move.perSide ? `Each side: ${move.perSide}` : '';
  $('tech').hidden = false;
  $('pick').hidden = true;
  globalThis.scrollTo?.(0, 0);
  openId = id;
  go(howHash(id), { replace: placeOf(here()).name === 'how' });
}
/** The rep from close by, before the steps, and whose work is in it. It is asked for here and nowhere else: a phone that never opens this page never fetches it. */
function closeUp(id) {
  turns = document.createElement('lift-loop'); for (const [k, v] of [['lift', id], ['view', 'close'], ['lead', '']]) turns.setAttribute(k, v);
  const link = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
  const says = CREDIT.map((c) => `<p>${c.what}: “${c.at ? link(c.at, c.from) : c.from}” by ${c.by}, ${c.url ? link(c.url, c.license) : c.license}, changed.</p>`).join('');
  return el('div', { className: 'st-tech-close' }, turns, el('details', { innerHTML: `<summary>Credits</summary><div>${says}</div>` }));
}
/** The loop and, with it, what the rep's steps say. For less motion the other side stands beside it as a still. */
function turning(id, told) {
  turns = document.createElement('lift-loop'); for (const [k, v] of [['lift', id], ['view', 'angles'], ['lead', '']]) turns.setAttribute(k, v);
  const pic = el('div', { className: 'st-tech-two' }, turns); if (still()) pic.append(el('img', { src: loopFile(`${id}-side`, 'webp'), alt: 'The same, from the side' }));
  return el('div', { className: 'st-tech-turn' }, pic, ...told);
}
/** The lift whose sheet is up, or null. */
let openId = null;
export const sheetOf = () => openId;

/** The sheet gone, and nothing else: whoever asks shows what comes instead. */
export function sheetOff() {
  if (!openId) return;
  openId = null;
  stopCard();
  turns?.remove?.(); turns = null; // nothing goes round under a workout
  $('tech').hidden = true;
}

/** Close the sheet, back to the program. */
export function closeSheet() {
  if (!openId) return;
  sheetOff();
  $('pick').hidden = false;
  if (placeOf(here()).name === 'how') leave();
}

/** A step whose picture didn't come keeps its words, over the whole width. */
function told(img) { const node = img.closest('.st-tech-card'); img.closest('.st-tech-pic')?.remove(); node?.classList.add('st-tech-told'); }

/** Wire the sheet's close buttons (call once). */
export function wireTechnique() {
  onPlace(() => { if (placeOf(here()).name !== 'how') sheetOff(); });
  $('tech-close').addEventListener('click', closeSheet);
  $('tech-done').addEventListener('click', closeSheet);
  framed(document); // a picture that doesn't come (no signal on a first visit): his name in its place, or the words alone
  document.addEventListener?.('error', (e) => { const n = e.target; if (n?.className === 'st-how') told(n); if (n?.tagName === 'VIDEO' && playing) stopCard(); }, true);
}

/** While the 3D lifter is on his way: his light on the floor and a word, for no longer than this, ms; then his pictures have this screen. */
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
 * ring }, and t, how far along it is in seconds; without it the rep loops at its own pace. card: a
 * step to show as his picture instead (part-film.js), if it has one; asks: the same for a device where nothing moves.
 * after(in3d): asked for once the picture is drawn, for what is drawn over it (rest-wire.js).
 * He never takes the pictures' place while they look at it: what a screen began with it keeps, and the next lift or rest begins again.
 * solid: what the 3D lifter needs besides (in3d.js): { lb, fixed: a pair with no dial, mirrored }; with it off, or gone, his two pictures stand in (how-pics.js standIn) and nothing else changes. No drawing of a lift can get on a page: this and stills.js are the only doors.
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
  if (standsStill()) { host.innerHTML = (where?.(Date.now(), 0)?.asks === 'mistake' && wrongIn(move)) || standIn(move, 1) || emptyFrame(move); return; }
  const mine = demo;
  let sec = 0;
  let last = 0;
  let was = '';
  let from = 0; // when this screen began, on the frames' clock
  let isFlat = false;
  let every = FPS_MS;
  const tempo = { ...move.tempo, hold: 0.5 };
  const frame = (now) => {
    if (demo !== mine) return;
    if (now - last >= every) {
      last = now;
      const at = Date.now(), by = figureClock.frame(at);
      sec += by / 1000;
      const w = mine.where?.(Date.now(), by) ?? { at: repPhase(move.tempo, sec, move.starts), ring: [], sec };
      host.filmed = { id, t: w.t ?? sec, at }; // for the check that watches it move (tools/e2e/lift-motion.mjs)
      const ex = id.split('|')[0], wrong = w.card === 'mistake' ? wrongIn(move) : null;
      from ||= now;
      const in3d = !isFlat && paint(host, wrong ? null : { ex, lb: mine.solid.lb, fixed: mine.solid.fixed, draws: mine.solid.draws, tempo, ...(w.solid ?? (w.sec != null ? { sec: w.sec } : { k: w.at ?? 0, back: false })) }, by, mine.solid);
      w.after?.(in3d);
      every = in3d ? FPS_3D_MS : FPS_MS;
      if (in3d) { was = ''; mine.raf = raf(frame); return; }
      if (wrong) { if (wrong !== was) host.innerHTML = was = wrong; mine.raf = raf(frame); return; }
      const late = now - from >= WAIT_MS;
      if (!isFlat && !waitedOut && coming(ex) && !late) {
        if (was !== COMING) host.innerHTML = was = COMING;
        mine.raf = raf(frame);
        return;
      }
      waitedOut ||= late && !isFlat && coming(ex);
      isFlat = true;
      // he can't be drawn live here: a real picture of him, changing at the turn
      const { solid: at3 } = w, k = at3 ? at3.k ?? repPhase(move.tempo, at3.sec, move.starts) : w.at ?? repPhase(move.tempo, w.sec ?? 0, move.starts), real = standIn(move, k) || emptyFrame(move);
      if (real !== was) host.innerHTML = was = real;
    }
    mine.raf = raf(frame);
  };
  mine.raf = raf(frame);
}
