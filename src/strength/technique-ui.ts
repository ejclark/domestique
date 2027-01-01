/**
 * Technique pictures on the strength page (picture first, text second):
 *  - liftCard(): a lift in today's list as a tile: the lifter, the name,
 *    sets x reps and the weight. Tap opens the sheet, unless onTap has a use for it (front.ts). A lift with no move
 *    file yet gets a plain "picture coming" tile, never a broken image.
 *  - the how-to page (#tech): the lift goes round the moment it opens, big, with one short tip under it and dots that say there are more (tips.ts). What else there is to see (the way in, the
 *    mistake) stands beside it as a small picture; a tap makes it the big one. No steps to read: how-show.ts says what is shown. All of it fits one screen.
 *  - showDemo(): the set screen's looping rep above the Done button.
 * Lifts are moves/ (docs/strength-moves.md).
 */
import { moveFor } from './technique.ts';
import { gentle } from './gentle.ts';
import { repPhase, tempoLine } from './card.ts';
import { benchSays } from './bench-set.ts';
import { showsOf } from './how-show.ts';
import { FigureClock } from './figure-clock.ts';
import { paint, coming } from './in3d.ts';
import { liftTile } from './lift-tile.ts';
import { frame as emptyFrame, framed } from './stills.ts';
import { standIn, wrongIn } from './how-pics.ts';
import { stillOf as loopStill } from '../lift-loop.ts';
import { CREDIT } from '../lifter3d/close/index.ts';
import { credit } from './credit.ts';
import { tipsOf } from './tips.ts';
import { go, here, howHash, leave, onPlace, placeOf } from './places.ts';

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

/** A lift of today's list (render.ts liftLine) as a tile (lift-tile.ts): the name, the weight to set, sets x reps. Tap opens its how-to. @param {{day: object[], aim: object|null}} o */
export function liftCard(l, kit, { day, aim = null, grows = '', onTap = () => false }: { day?: any; aim?: any; grows?: string; onTap?: (...a: any[]) => any } = {}) {
  return liftTile({ ...l, dose: l.sets, said: `${l.line}${l.note ? `. ${l.note}` : ''}` }, kit, { day, aim, grows, onTap: () => onTap(l.id) || openSheet(l.id) });
}

/** What the page shows (how-show.ts), the big one first. A small one, tapped, changes places with it. */
let shows = [];
/** One of them going round, or its still; one that is small stands still. */
function picture(id, { film, still: url }, big) {
  if (!film || !big) return el('img', { src: url ?? loopStill(id, film), alt: '', decoding: 'async', className: 'st-how' });
  const loop = document.createElement('lift-loop'); for (const [k, v] of [['lift', id], ['view', film], ['lead', '']]) loop.setAttribute(k, v);
  return loop;
}
/** The big one: its tips under it, one at a time, moved by hand (tips.ts). A tip that belongs to one moment of the rep has him stand there a beat longer. */
let tips = null;
function bigOne(id, show) {
  const pic = picture(id, show, true), calm = still(), seen = (i) => { if (!show.film) return; if (calm) pic.still && show.stills?.[i] && (pic.still.src = show.stills[i]); else pic.waitAt = show.when?.[i] ?? (show.kind === 'pair' ? 0 : null); };
  tips = tipsOf(show.say, (i) => { seen(i); if (!calm) pic.hurry?.(); });
  const node = el('figure', { className: 'st-show-big' }, el('div', { className: 'st-show-pic' }, pic), show.say.length ? tips.node : null);
  node.dataset.kind = show.kind; node.setAttribute('aria-label', [moveFor(id).name, ...(show.hears ?? show.say)].join('. ')); tips.swipe(node); seen(0);
  return node;
}
function smallOne(id, show, i) {
  const node = el('button', { className: 'st-show-small', type: 'button' }, picture(id, show, false), el('span', { textContent: show.kind === 'pair' && shows.some((s) => s.kind === 'rep') ? 'Right and wrong' : ['rep', 'pair'].includes(show.kind) ? 'The lift' : show.say[0] }));
  node.dataset.kind = show.kind;
  if (show.kind === 'wrong') node.setAttribute('aria-label', `The mistake to avoid: ${show.say[0]}`);
  node.addEventListener('click', () => { [shows[0], shows[i]] = [shows[i], shows[0]]; lay(id); });
  return node;
}
function lay(id) {
  $('tech-cards').setAttribute('style', `--n: ${Math.max(1, shows.length - 1)}`);
  $('tech-cards').replaceChildren(bigOne(id, shows[0]), ...shows.slice(1).map((s, i) => smallOne(id, s, i + 1)), ...(shows.some((s) => s.kind === 'close') ? [credits()] : []));
}
/** Whose work is in the rep from close by. */
function credits() {
  const says = CREDIT.map((c) => `<p>${credit(c)}</p>`).join('');
  return el('details', { className: 'st-show-credits', innerHTML: `<summary>Credits</summary><div>${says}</div>` });
}

/** Open a lift's how-to page. In a workout the rest's own list shows it (part-film.ts). */
export function openSheet(id: string) {
  const move = moveFor(id);
  if (!move) return;
  $('tech-title').textContent = move.name;
  $('tech-bench').textContent = benchSays(id);
  shows = showsOf(id);
  lay(id);
  $('tech').hidden = false;
  $('pick').hidden = true;
  globalThis.scrollTo?.(0, 0);
  openId = id;
  go(howHash(id), { replace: placeOf(here()).name === 'how' });
}
/** The lift whose sheet is up, or null. */
let openId = null;
export const sheetOf = () => openId;

/** The sheet gone, and nothing else: whoever asks shows what comes instead. */
export function sheetOff() {
  if (!openId) return;
  openId = null;
  $('tech-cards').replaceChildren(); // nothing goes round under a workout
  $('tech').hidden = true;
}

/** Close the sheet, back to the program. */
export function closeSheet() {
  if (!openId) return;
  sheetOff();
  $('pick').hidden = false;
  if (placeOf(here()).name === 'how') leave();
}

/** Wire the sheet's close buttons (call once). */
export function wireTechnique() {
  onPlace(() => { if (placeOf(here()).name !== 'how') sheetOff(); });
  $('tech-close').addEventListener('click', closeSheet);
  $('tech-done').addEventListener('click', closeSheet);
  document.addEventListener?.('keydown', (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by && openId && !e.altKey && !e.ctrlKey && !e.metaKey) tips?.step(by); });
  framed(document); // a picture that doesn't come (no signal on a first visit) leaves its words
  document.addEventListener?.('error', (e) => { if (e.target?.className === 'st-how') e.target.remove(); }, true);
}

/** While the 3D lifter is on his way: his light on the floor and a word, for no longer than this, ms; then his pictures have this screen. */
export const WAIT_MS = 12000;
/** The sign ran out once: nobody waits for him a second time, he just comes on the next screen after he is there. */
let waitedOut = false;
export const COMING = '<div class="st-coming"><span>Your lifter is on the way</span><i></i></div>';

let demo = null; // { id, raf }
/** The moving figure's time (figure-clock.ts). onLost: what is counted along with it hears how long the machine stood still. */
export const figureClock = new FigureClock();
globalThis.document?.addEventListener?.('visibilitychange', () => figureClock.away());

/**
 * The set screen's demo: loops the lift's rep above Done (a still Bottom
 * with reduced motion, or where frames can't run). id null hides it.
 * where(now, by): what the figure does right now, asked at every frame, by ms after the last one: { at: 0..1 through the rep,
 * ring }, and t, how far along it is in seconds; without it the rep loops at its own pace. card: a
 * step to show as his picture instead (part-film.ts), if it has one; asks: the same for a device where nothing moves.
 * after(in3d): asked for once the picture is drawn, for what is drawn over it (rest-wire.ts).
 * He never takes the pictures' place while they look at it: what a screen began with it keeps, and the next lift or rest begins again.
 * solid: what the 3D lifter needs besides (in3d.ts): { lb, fixed: a pair with no dial, mirrored }; with it off, or gone, his two pictures stand in (how-pics.ts standIn) and nothing else changes. No drawing of a lift can get on a page: this and stills.ts are the only doors.
 */
export function showDemo(id, where = null, solid = {}) {
  const host = $('demo-fig');
  const move = id ? moveFor(id.split('|')[0]) ?? gentle(id.split('|')[0]) : null; // "lift|which film", or a gentle move
  if (demo) Object.assign(demo, { where, solid });
  if (demo?.id === id) return;
  if (demo) unraf(demo.raf);
  figureClock.away();
  demo = { id, raf: 0, where, solid };
  host.hidden = !move;
  if (!move) { host.innerHTML = ''; return; }
  host.setAttribute('aria-label', move.gentle ? move.name : `${move.name}: ${tempoLine(move).toLowerCase()}`);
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
      host.filmed = { id, t: w.t ?? sec, at, k: w.solid?.k ?? w.at ?? repPhase(move.tempo, w.solid?.sec ?? w.sec ?? 0, move.starts) }; // for the check that watches it move (tools/e2e/lift-motion.mts)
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
