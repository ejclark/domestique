/**
 * The first screen of Lifting: the lifts of a day at once, each with its picture, its name and its own weight, beside the week and Start (Eric's picks, Dec 29 and Jan 1; docs/adr/0123, 0156). A
 * tap on a lift and he grows out of his tile until he has the screen, and there he teaches it by himself: well, then the mistake (lift-lesson.ts). The others stand beside or under him; the day's
 * name on top, or Back, folds him in again. One page for every screen: lift-day.css lays it out, and lift-lesson.css the large one where there is width.
 *
 * The tiles are the list's own (lift-tile.ts): one weight control, not a copy. Which lift is large is the address (#lift-db-bench, places.ts), so Back works.
 *   frontLine(...)   the one quiet line a first screen may have, the most pressing thing first
 *   mountFront(...)  wires it; draw() after every drawing of the page
 */
import { go, here, leave, liftHash, onPlace, placeOf } from './places.ts';
import { hasLoop } from '../lift-loop.ts';
import { hasLesson } from '../lift-lesson.ts';
import { benchSays } from './bench-set.ts';
import { lessonOf } from './how-show.ts';
import { BANDS } from './library.ts';
import { tileName } from './lift-tile.ts';
import { repPic } from './rep-box.ts';
import { wears } from './wears.ts';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const calm = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** A list that was changed for them says so where that workout stands, on its own day or looked at before, and never on the day it came from. @param row the day on the screen */
export const carriedOn = (vm: {carry?: {say: string}|null, due: {id: string}}, row: {id?: string|null, state: string}) => (vm.carry && row.state === 'plan' && row.id === vm.due.id ? { say: vm.carry.say, to: 'carry' as const } : null);

/**
 * The one quiet line. Never two things at once, and nothing that stands on the page already: the week says what was done and what comes next.
 * @param vm render.ts programView
 * @param o left: a workout begun and not finished; mic: buddy-ui.ts pickLine; out: signed out, so words stay here; whose: a plan that isn't theirs (whose-plan.ts)
 * @returns to: where a press on it goes; null: it only says something
 */
export function frontLine(vm: {today: Loose, note: Loose|null, easy: Loose; days?: number; carry?: {say: string}|null}, { setsLeft = 0, mic = null, ears = true, out = false, whose = null }: {setsLeft?: number, mic?: {title: string, tone: string}|null, ears?: boolean, out?: boolean; whose?: Loose|null } = {}): {say: string, to: 'note'|'left'|'easy'|'in'|'usual'|'mic'|'carry'|null}|null {
  if (setsLeft) return { say: `${setsLeft} set${setsLeft === 1 ? '' : 's'} left`, to: 'left' };
  if (whose) return { say: whose.short, to: whose.at ? 'usual' : whose.way ? 'in' : null };
  if (vm.note?.kind === 'miss') return { say: 'You missed a day. What happened?', to: 'note' };
  if (vm.note?.kind === 'plan') return { say: `Your week is now ${vm.days} days`, to: 'note' }; // like the one above: one press answers it, and the ones below stay for weeks
  if (vm.carry) return { say: vm.carry.say, to: 'carry' }; // the list was changed for them: said, and one press puts it back
  if (out) return { say: 'Not signed in: your words stay here', to: 'in' };
  if (vm.easy.offer) return { say: vm.easy.title, to: 'easy' };
  if (mic && !vm.today.rest && (mic.tone === 'warn' || !ears)) return { say: mic.title, to: 'mic' };
  if (vm.today.rest?.why) return { say: vm.today.rest.why.replace(/\.$/, ''), to: null }; // a day off without a reason reads as a fault (the owner, Dec 31)
  return vm.today.part ? { say: vm.today.part.replace(/^Done today: /, 'Done: ').replace(/, ended early\.$/, ''), to: null } : null;
}

/** A weight in the row, short: "20 lb", "no weight", and of a band which one, "medium": six stand side by side on a phone, and the band is in the picture. */
export const shortLoad = ({ load, weight }) => (load === 'body' ? 'no weight' : load === 'band' ? BANDS[weight]?.replace(/ bands?$/, '') ?? 'band' : `${weight} lb`);
/** And for who hears it: of a band its whole name, the picture says nothing to them. */
const heardLoad = (load: { load: string, weight: number }): string => (load.load === 'band' ? BANDS[load.weight] ?? 'band' : shortLoad(load));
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
/** What the large one is, under its name: all that the small one leaves out. The sets, how far the reps may go, what it works and how the bench stands. */
export const doseLine = (l: {id?: string, sets?: string, each?: string, range?: string, area?: string}) => [[l.sets, l.each].filter(Boolean).join(' '), l.range && `${l.range.replace('-', ' to ')} reps`, l.area, benchShort(benchSays(l.id) ?? '')].filter(Boolean).join(' · ');

/** Which places take the whole width: two done together, and a single one with nobody to stand beside. @param sizes how many lifts each group has */
export const places = (sizes: number[]): ('pair'|'half'|'whole')[] => sizes.map((n, i) => {
  if (n > 1) return 'pair';
  let before = 0; while (i - before > 0 && sizes[i - before - 1] === 1) before += 1;
  return before % 2 === 0 && sizes[i + 1] !== 1 ? 'whole' : 'half';
});

/**
 * The day's list, drawn again. The same lifts keep their pictures, and only the words beside them change: a tap on a weight must not start his film over.
 * @param host #plan */
export function fill(host: HTMLElement, groups: {lifts: HTMLElement[], off: HTMLElement}[]) {
  const key = `${wears()} ${groups.map((g) => g.lifts.map((c) => c.dataset.ex).join('+')).join(' ')}`;
  const had = host.dataset.key === key && host.querySelectorAll ? [...host.querySelectorAll('.st-lift-card')] : [], cards = groups.flatMap((g) => g.lifts);
  if (had.length !== cards.length || !had.length) { const at = places(groups.map((g) => g.lifts.length)); host.replaceChildren(...groups.map((g, i) => { const li = el('li', {}, g.off, ...g.lifts); li.dataset.place = at[i]; return li; })); host.dataset.key = key; return; }
  cards.forEach((c, i) => { for (const part of ['.st-tile-words', '.st-tile-go > .st-off']) { const [was, is] = [had[i].querySelector(part), c.querySelector(part)]; if (was && is) was.replaceWith(is); } });
}

/** @param o lifts: what #plan shows now (render.ts dayList); line: a press on the quiet line, with where it goes; refit: the list again, for a lift of the plan's while what is left of another workout stands there */
export function mountFront({ lifts, line: goes, refit = () => {} }: {lifts: () => Loose[], line: (to: string) => void, refit?: (...a: any[]) => any }) {
  let line: ReturnType<typeof frontLine> = null, top = { name: '', whose: '' };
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
      untaught(c); if (id === lead) film(pic, lead); else still(pic);
    }
    head(on);
  }
  /** On top: the day, or the large lift with its sets and how the bench stands. The way back says where it goes. */
  function head(on) {
    const l = on && lifts().find((x) => x.id === on), name = l ? tileName(l, lifts()) : top.name;
    $('front-name').textContent = name; $('front-name').dataset.long = String(name.length > 8); $('front-name').setAttribute('style', `--len: ${name.length}`);
    $('front-date').textContent = l ? doseLine(l) : top.whose; $('front-day').textContent = top.name;
  }
  /** He grows out of his tile and folds back into it (the browser's own moving of one place into another); where it can't, or less motion is asked for, it just changes. */
  function look() {
    if (placeOf(here()).name === 'lift' && !large()) { refit(); if (!large()) return void go('', { replace: true }); } // not one of today's
    if ((($('pick').dataset.one ?? '') === large())) return show();
    if (!document.startViewTransition || calm() || $('pick').hidden) return show();
    const turn = document.startViewTransition(() => { show(); if (large()) globalThis.scrollTo?.({ top: 0 }); });
    for (const done of [turn.ready, turn.finished]) done?.catch(() => {}); // a second tap cuts the first one's move short: nothing went wrong
  }
  onPlace(look);
  $('front-back').addEventListener('click', () => leave());
  $('front-line').addEventListener('click', () => { if (line?.to) goes(line.to); });
  return {
    /** A tap on a lift: large; on the large one he stands still, or goes on. @returns false: it is somebody else's tap (its how-to page) */
    tap(id): boolean { if (large() === id) { lessonIn(cards().find((c) => c.dataset.ex === id))?.hold?.(); return hasLesson(id); } go(liftHash(id), { replace: Boolean(large()) }); return true; },
    /** The quiet line alone: the gym buddy went on or off, and the day stays as it is. */
    say(says: ReturnType<typeof frontLine>) {
      line = says; $('front-line').textContent = line ? `${line.say}${line.to ? ' ›' : ''}` : ''; $('front-line').disabled = Boolean(line && !line.to); $('front-line').hidden = Boolean(large()) || !line;
    },
    /** @param o name: the day's big word; whose: "Today", or its weekday */
    draw({ name: word, whose, minutes, line: says }: {name: string, whose: string, minutes: number, line: ReturnType<typeof frontLine>}) {
      top = { name: word, whose }; this.say(says);
      $('start').dataset.min = `${minutes} min`;
      const all = lifts();
      $('plan-row').dataset.rows = String(rowsOf(all.length)); $('plan-row').setAttribute('style', `--n: ${Math.ceil(all.length / rowsOf(all.length))}`);
      $('plan-row').replaceChildren(...all.map((l) => { const b = el('button', { type: 'button' }, repPic(l.id, name(l.id)) ?? el('span', { className: 'st-tile-pic st-ph' }), el('b', { textContent: shortLoad(l.load) })); b.dataset.ex = l.id; b.setAttribute('aria-label', `${l.name}, ${heardLoad(l.load)}`); b.addEventListener('click', () => go(liftHash(l.id), { replace: true })); return b; }));
      show();
    },
  };
}
export { name as moveName };
