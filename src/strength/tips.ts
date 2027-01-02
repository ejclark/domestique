/**
 * The few words under a lift's clip on its how-to page, one tip at a time, and he is the one who moves them: they used to change by themselves and he never knew there was a
 * second one. Dots say how many there are and which this is; a swipe over the clip or the words, a tap on the words or an arrow, or the arrow keys bring the next.
 *
 *   tipsOf(says)                     { node, to(i), step(by), swipe(on), at }: node goes under the clip; one tip alone has no dots and no arrows
 *   momentOf(move, { at, say }, view)   when in the clip that tip can be seen, in seconds from its start, or null: it holds all the way, or is the movement itself
 */
import { holdAt } from './teaching/index.ts';
import { farCard } from './card.ts';

/** Tips whose words name another place in the rep than the one they are said at. */
const SEEN_AT = { 'Finish over your shoulders': 'start', 'Heel sinks below the plate': 'start', 'Stop before your elbows lock': 'start', 'Weight stays off your head': 'far' };
/** How long he stands still at each end of the rep in the clips (card.ts repPhase). */
const STAND = 0.5;
/** Seconds a round that goes from his front to his side stands before its first rep (tools/lifter3d/angles.ts BEFORE). */
export const BEFORE = 0.15;

/** @param {{at: string|number, say: string}} tip @param view the clip's: 'angles' begins while he stands, and after a rep the camera is on its way */
export function momentOf(move, { at, say }: {at: string|number, say: string}, view: string = 'rep'): number|null {
  const seen = SEEN_AT[say] ?? at; if (seen !== 'start' && seen !== 'far') return null;
  const { down, up } = move.tempo, [go, back] = move.starts === 'bottom' ? [up, down] : [down, up];
  if (view === 'angles') return holdAt(seen).t ? BEFORE + go + STAND / 2 : 0;
  return holdAt(seen).t ? go + STAND / 2 : go + STAND + back + STAND / 2;
}
/** The still that shows it, where nothing moves. */
export const stillAt = (move, { at, say }) => ((SEEN_AT[say] ?? at) === 'far' ? farCard(move) : 'start');

const make = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** A finger that went this far sideways, dots, and more sideways than up or down, meant the next one. */
const SWIPE = 32;

/** @param onMove told which one is up, each time it changes */
export function tipsOf(says: string[], onMove: (i: number) => void = () => {}) {
  const many = says.length > 1, words = says.map((say) => make('span', { textContent: say })), dots = many ? says.map(() => make('i')) : [];
  const text = make('p', { className: 'st-show-say' }, ...words), row = make('span', { className: 'st-tips-dots' }, ...dots); row.setAttribute('aria-hidden', 'true');
  const arrow = (by, name) => { const b = make('button', { type: 'button', className: 'st-tips-go', innerHTML: ARROW }); b.dataset.by = String(by); b.setAttribute('aria-label', name); b.addEventListener('click', () => to(at + by)); return b; };
  const ends = many ? [arrow(-1, 'The tip before'), arrow(1, 'The next tip')] : [], node = make('div', { className: 'st-tips' }, ...(many ? [ends[0], text, ends[1], row] : [text]));
  let at = 0;
  const show = () => {
    words.forEach((w, i) => { w.dataset.side = i < at ? 'before' : i > at ? 'after' : 'here'; w.setAttribute('aria-hidden', String(i !== at)); }); dots.forEach((d, i) => { d.dataset.on = String(i === at); });
    ends.forEach((b, i) => { b.disabled = i ? at === says.length - 1 : at === 0; });
  };
  function to(i) { const next = Math.max(0, Math.min(says.length - 1, i)); if (next === at) return; at = next; show(); onMove(at); }
  if (many) { text.setAttribute('aria-live', 'polite'); text.addEventListener('click', () => to((at + 1) % says.length)); }
  show();
  return {
    node, to, step: (by) => to(at + by), get at() { return at; },
    /** A swipe anywhere on this part moves the tips; the tap a mouse makes at the end of one is not a tap. */
    swipe(on) {
      if (!many) return; let from = null, moved = false; const undo = () => { from = null; };
      on.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; moved = false; }); on.addEventListener('pointercancel', undo); on.addEventListener('dragstart', (e) => e.preventDefault()); // a mouse would carry the picture off
      on.addEventListener('pointerup', (e) => { if (!from) return; const [x, y] = [e.clientX - from[0], e.clientY - from[1]]; undo(); if (Math.abs(x) < SWIPE || Math.abs(x) < Math.abs(y)) return; moved = true; setTimeout(() => { moved = false; }, 60); to(at + (x < 0 ? 1 : -1)); });
      on.addEventListener('click', (e) => { if (!moved) return; moved = false; e.stopPropagation(); e.preventDefault(); }, true);
    },
  };
}
