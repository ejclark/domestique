/**
 * The first screen of a phone held upright (Eric's pick, Dec 29: "C, both in one"; docs/adr/0123): today's lifts at once, each with its picture, its name and its own weight, and Start under the thumb. A
 * tap on a lift and he grows out of his tile until he has the screen, and there he teaches it by himself: well, then the mistake (lift-lesson.js, Dec 31). The others stand in one row under him; the day's
 * name on top, or the phone's Back, folds him in again. Everything else on the page stands below,
 * and Plan goes there. On a laptop, a TV or a phone on its side the first screen is another one (strength-start.css, lift-start.css), and a tap on a lift there does the same: he has the screen
 * (lift-lesson.css), his name, weight and Start on the left, the others in one column on the right.
 *
 * The tiles are the list's own (lift-tile.js) laid out by lift-phone-start.css: one weight control, not a copy. Which lift is large is the address (#lift-db-bench, places.js), so Back works.
 *   frontLine(...)   the one quiet line a first screen may have, the most pressing thing first
 *   mountFront(...)  wires it; draw() after every drawing of the page
 */
import { go, here, leave, liftHash, onPlace, placeOf } from './places.js';
import { hasLoop } from '../lift-loop.js';
import { hasLesson } from '../lift-lesson.js';
import { benchSays } from './bench-set.js';
import { lessonOf } from './how-show.js';
import { tileName } from './lift-tile.js';
import { repPic } from './rep-box.js';
import { wears } from './wears.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const UPRIGHT = '(orientation: portrait) and (max-width: 599.98px)';
export const upright = () => Boolean(globalThis.matchMedia?.(UPRIGHT).matches);
const calm = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** A day's name as one big word, and the rest of it for whoever hears it: "Bench and rows" is ["Bench", " and rows"], as on the week's strip. */
export const bigName = (name) => { const [, first, rest] = /^(.*?)( and .*)?$/.exec(name); return [first, rest ?? '']; };

/**
 * The one line on top. Never two things at once: what isn't said here stands on the page below.
 * @param {{today: object, note: object|null, easy: object}} vm render.js programView
 * @param {{left?: string, setsLeft?: number, mic?: {title: string, tone: string}, ears?: boolean, out?: boolean}} [o] left: a workout begun and not finished; mic: buddy-ui.js pickLine; out: signed out, so words stay here; whose: a plan that isn't theirs (whose-plan.js)
 * @returns {{say: string, to: 'plan'|'left'|'easy'|'in'|'usual'|'today', done?: boolean}|null} to: where a tap on it goes
 */
export function frontLine(vm, { left = '', setsLeft = 0, mic = null, ears = true, out = false, whose = null } = {}) {
  const { rest, part } = vm.today;
  if (left && !vm.look) return { say: `${setsLeft} set${setsLeft === 1 ? '' : 's'} left`, to: 'left' };
  if (vm.look) return { say: `${vm.look.whose}. Back to today`, to: 'today' };
  if (rest) return { say: `${rest.did ? 'Done today' : 'Rest day'}. Next one ${rest.when}`, to: 'plan', done: Boolean(rest.did) };
  if (whose) return { say: whose.short, to: whose.at ? 'usual' : whose.way ? 'in' : 'plan' };
  if (vm.note?.kind === 'miss') return { say: vm.note.id === vm.today.id ? 'Moved here from a missed day' : 'You missed a day. What happened?', to: 'plan' };
  if (vm.easy.offer) return { say: vm.easy.title, to: 'easy' };
  if (mic && (mic.tone === 'warn' || !ears)) return { say: mic.title, to: 'plan' };
  if (out) return { say: 'Not signed in: your words stay here', to: 'in' };
  if (vm.note?.kind === 'plan') return { say: `Your week is now ${vm.days} days`, to: 'plan' };
  return part ? { say: part.replace(/^Done today: /, 'Done: ').replace(/, ended early\.$/, ''), to: 'plan' } : null;
}

/** A weight in the row, short: "20 lb", "Light band", "no weight". */
export const shortLoad = ({ load, weight }) => (load === 'body' ? 'no weight' : load === 'band' ? ['Light', 'Heavy', 'Both'][weight - 1] ?? 'band' : `${weight} lb`);
/** Rows of the small pictures: one, and two from seven lifts on. */
export const rowsOf = (n) => (n > 6 ? 2 : 1);

const name = (id) => `lift-${id}`;
/** He moves, in the frame his picture stood in. */
function film(pic, id) {
  if (!pic || pic.dataset.film === 'true' || !hasLoop(id, { view: 'rep' })) return;
  const loop = document.createElement('lift-loop'); for (const [k, v] of [['lift', id], ['view', 'rep'], ['lead', '']]) loop.setAttribute(k, v);
  pic.dataset.film = 'true'; pic.append(loop);
}
const still = (pic) => { if (pic?.dataset.film !== 'true') return; pic.dataset.film = 'false'; pic.querySelector('lift-loop')?.remove(); };
const lessonIn = (card) => card?.querySelector('.st-tile-pic')?.querySelector('lift-lesson') ?? null;
/** The large one teaches; what it shows is said to who can't see it by the button that lies over him. */
function teach(card, id) {
  const pic = card.querySelector('.st-tile-pic'), go = card.querySelector('.st-tile-go'); if (!pic || lessonIn(card)) return;
  still(pic); const { words, ways } = lessonOf(id), node = Object.assign(document.createElement('lift-lesson'), { words, ways }); node.setAttribute('lift', id); pic.append(node);
  go?.setAttribute('aria-label', `${[words.right, words.cue, words.way].filter(Boolean).join('. ')}. The mistake to avoid: ${words.wrong}. A tap holds him still.`);
}
const untaught = (card) => { const node = lessonIn(card); if (!node) return; node.remove(); card.querySelector('.st-tile-go')?.removeAttribute('aria-label'); };
/** "Back to 30. Seat to 10." as it stands beside the sets: "Back 30, seat 10". */
export const benchShort = (says) => says.replace(/ to /g, ' ').replace(/\.$/, '').replace(/\. (\w)/g, (_, c) => `, ${c.toLowerCase()}`);
/** What the large one is, in the line under its name. @param {{id: string, sets?: string, each?: string}} l */
export const doseLine = (l) => [[l.sets, l.each].filter(Boolean).join(' '), benchShort(benchSays(l.id) ?? '')].filter(Boolean).join(' · ');

/** Which places take the whole width: two done together, and a single one with nobody to stand beside. @param {number[]} sizes how many lifts each group has @returns {('pair'|'half'|'whole')[]} */
export const places = (sizes) => sizes.map((n, i) => {
  if (n > 1) return 'pair';
  let before = 0; while (i - before > 0 && sizes[i - before - 1] === 1) before += 1;
  return before % 2 === 0 && sizes[i + 1] !== 1 ? 'whole' : 'half';
});

/**
 * The day's list, drawn again. The same lifts keep their pictures, and only the words beside them change: a tap on a weight must not start his film over. A phone turned on its side gets new ones: they are framed another way there.
 * @param {HTMLElement} host #plan @param {{lifts: HTMLElement[], off: HTMLElement}[]} groups
 */
export function fill(host, groups) {
  const key = `${upright()} ${wears()} ${groups.map((g) => g.lifts.map((c) => c.dataset.ex).join('+')).join(' ')}`;
  const had = host.dataset.key === key && host.querySelectorAll ? [...host.querySelectorAll('.st-lift-card')] : [], cards = groups.flatMap((g) => g.lifts);
  if (had.length !== cards.length || !had.length) { const at = places(groups.map((g) => g.lifts.length)); host.replaceChildren(...groups.map((g, i) => { const li = el('li', {}, g.off, ...g.lifts); li.dataset.place = at[i]; return li; })); host.dataset.key = key; return; }
  cards.forEach((c, i) => { for (const part of ['.st-tile-words', '.st-tile-go > .st-off']) { const [was, is] = [had[i].querySelector(part), c.querySelector(part)]; if (was && is) was.replaceWith(is); } });
}

/** @param {{lifts: () => object[], easy: () => void, left: () => void, today: () => void, redraw: () => void}} o lifts: what #plan shows now (render.js dayList); redraw: the page again, once the phone was turned: its tiles have other pictures then; refit: the list again, for a lift of the plan's while what is left of another workout stands there */
export function mountFront({ lifts, easy, left, today, redraw, refit = () => {} }) {
  let line = null, top = { name: '', date: '' };
  const day = () => lifts().map((l) => l.id);
  /** The lift that is large: the address says which, and only one of today's. */
  const large = () => { const at = placeOf(here()); return at.name === 'lift' && day().includes(at.lift) ? at.lift : ''; };
  const cards = () => ($('plan').querySelectorAll ? [...$('plan').querySelectorAll('.st-lift-card')] : []);
  function show() {
    const on = large();
    $('pick').dataset.one = on; $('front-back').hidden = !on; $('front-line').hidden = Boolean(on) || !line;
    for (const c of cards()) c.dataset.on = String(c.dataset.ex === on);
    for (const b of $('plan-row').children) b.setAttribute('aria-current', String(b.dataset.ex === on));
    const lead = on || day()[0]; // one of them moves: the large one, or the day's first
    for (const c of cards()) {
      const pic = c.querySelector('.st-tile-pic'), id = c.dataset.ex; if (id === on && hasLesson(id)) { teach(c, id); continue; }
      untaught(c); if (upright() && id === lead) film(pic, lead); else still(pic);
    }
    head(on);
  }
  /** On top: the day, or the large lift with its sets and how the bench stands. The way back says where it goes. */
  function head(on) {
    const l = on && lifts().find((x) => x.id === on), name = l ? tileName(l, lifts()) : bigName(top.name)[0];
    $('front-name').textContent = name; $('front-name').dataset.long = String(name.length > 8); $('front-name').setAttribute('style', `--len: ${name.length}`);
    $('front-date').textContent = l ? doseLine(l) : top.date; $('front-day').textContent = top.name;
  }
  /** He grows out of his tile and folds back into it (the browser's own moving of one place into another); where it can't, or less motion is asked for, it just changes. */
  function look() {
    if (placeOf(here()).name === 'lift' && !large()) { refit(); if (!large()) return void go('', { replace: true }); } // not one of today's
    if ((($('pick').dataset.one ?? '') === large())) return show();
    if (!document.startViewTransition || !upright() || calm() || $('pick').hidden) return show();
    const turn = document.startViewTransition(() => { show(); if (large()) globalThis.scrollTo?.({ top: 0 }); });
    for (const done of [turn.ready, turn.finished]) done?.catch(() => {}); // a second tap cuts the first one's move short: nothing went wrong
  }
  onPlace(look);
  $('front-back').addEventListener('click', leave);
  const down = () => $('front-week').scrollIntoView?.({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
  $('front-plan').addEventListener('click', down);
  $('front-line').addEventListener('click', () => (line?.to === 'easy' ? easy() : line?.to === 'left' ? left() : line?.to === 'today' ? today() : line?.to === 'in' ? globalThis.location?.assign('devices.html') : line?.to === 'usual' ? globalThis.location?.assign('#usual') : down()));
  globalThis.matchMedia?.(UPRIGHT).addEventListener?.('change', () => { redraw(); look(); });
  return {
    /** A tap on a lift: large; on the large one he stands still, or goes on. @returns {boolean} false: it is somebody else's tap (its how-to page) */
    tap(id) { if (large() === id) { lessonIn(cards().find((c) => c.dataset.ex === id))?.hold?.(); return hasLesson(id); } go(liftHash(id), { replace: Boolean(large()) }); return true; },
    /** @param {{date?: string, name: string, minutes: number, line: ReturnType<typeof frontLine>}} o */
    draw({ name: day, minutes, line: says, date = '' }) {
      line = says; top = { name: day, date }; $('front-plan').hidden = false; // until now it would lead nowhere
      $('front-line').textContent = line ? `${line.say} ›` : ''; $('front-line').dataset.done = String(Boolean(line?.done));
      $('start').dataset.min = `${minutes} min`;
      const all = lifts(), called = upright() ? name : () => ''; // on a phone the browser follows each picture as it grows
      $('plan-row').dataset.rows = String(rowsOf(all.length)); $('plan-row').setAttribute('style', `--n: ${Math.ceil(all.length / rowsOf(all.length))}`);
      $('plan-row').replaceChildren(...all.map((l) => { const b = el('button', { type: 'button' }, repPic(l.id, called(l.id)) ?? el('span', { className: 'st-tile-pic st-ph' }), el('b', { textContent: shortLoad(l.load) })); b.dataset.ex = l.id; b.setAttribute('aria-label', `${l.name}, ${shortLoad(l.load)}`); b.addEventListener('click', () => go(liftHash(l.id), { replace: true })); return b; }));
      show();
    },
  };
}
export { name as moveName };
