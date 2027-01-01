/**
 * The list of past rides (ADR 0046): a tap opens one, Discard beside it takes it out. Same word, same Undo as the finish
 * screen (finish.ts). The row stays where it was, saying so, with Undo in Discard's place, so nothing jumps under the
 * finger while several are cleared; by the next visit it is in "Discarded" under the list, where it can be put back for
 * a week (history.ts GONE_MS).
 *
 * rowHtml is pure; setupPast puts the list on the page and tells the app what was asked.
 */
import { listLine } from './history.ts';
import { dayLabel } from './format.ts';
import { GRACE_MS } from './finish.ts';
import { action } from './kit/press/button.ts';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** @param o here: discarded on this visit; missing: not on Garmin yet */
export function rowHtml(r: {id: number, sum: Loose, discarded?: number}, { here = false, missing = false, timeZone }: {here?: boolean, missing?: boolean, timeZone?: string} = {}) {
  const what = `${dayLabel(r.id, timeZone, { weekday: true })}, ${r.sum.moving}`;
  const act = (a, word) => action(word, { does: a === 'back' ? 'undo' : 'discard', type: 'button', class: 'history-do', 'data-past': a, about: `: ${esc(what)}` });
  if (r.discarded) return `<li data-ride="${r.id}" data-gone="true"><p class="history-ride">${esc(what)}${here ? ' discarded' : ''}</p>${act('back', here ? 'Undo' : 'Put back')}</li>`;
  return `<li data-ride="${r.id}"><button type="button" class="history-ride" data-past="open">${esc(listLine(r, timeZone))}${missing ? '<small>Not on Garmin yet</small>' : ''}</button>${act('discard', 'Discard')}</li>`;
}

/**
 * @param o
 *   onDiscard and onBack do it and then draw() again with what is so
 */
export function setupPast({ onOpen, onDiscard, onBack, now = () => Date.now() }: {onOpen: (id: number) => void, onDiscard: (id: number) => Promise<void>, onBack: (id: number) => Promise<void>, now?: () => number}) {
  const [list, gone] = [document.getElementById('history'), document.getElementById('history-gone')];
  const here = new Set(); // discarded on this visit: they keep their place in the list
  let rows: {kept: Parameters<typeof rowHtml>[0][], gone: Parameters<typeof rowHtml>[0][], missing: (id: number) => boolean} = { kept: [], gone: [], missing: () => false };
  let last = { id: null, at: -Infinity };
  let work = Promise.resolve(); // one at a time, in the order tapped
  const newest = (a, b) => b.id - a.id;
  const draw = () => {
    const at = document.activeElement?.closest?.('[data-ride]')?.dataset.ride;
    const [stay, away] = [rows.gone.filter((r) => here.has(r.id)), rows.gone.filter((r) => !here.has(r.id))];
    list.innerHTML = [...rows.kept, ...stay].sort(newest).map((r) => rowHtml(r, { here: true, missing: rows.missing(r.id) })).join('');
    gone.hidden = !away.length;
    gone.querySelector('summary').textContent = `Discarded (${away.length})`;
    gone.querySelector('ol').innerHTML = away.map((r) => rowHtml(r)).join('');
    if (at) document.querySelector(`[data-ride="${at}"] .history-do`)?.focus({ preventScroll: true }); // a redraw keeps a keyboard or screen-reader user where they were
  };
  /** Shown at once, then done. */
  const move = (id, back) => {
    const r = (back ? rows.gone : rows.kept).find((x) => x.id === id);
    if (!r) return work;
    last = { id, at: now() };
    if (back) here.delete(id);
    else here.add(id);
    const { discarded, ...ride } = r;
    const rest = (l) => l.filter((x) => x.id !== id);
    rows = { ...rows, kept: back ? [...rest(rows.kept), ride] : rest(rows.kept), gone: back ? rest(rows.gone) : [...rest(rows.gone), { ...ride, discarded: now() }] };
    draw();
    work = work.then(() => (back ? onBack : onDiscard)(id));
    return work;
  };
  for (const box of [list, gone]) {
    box.addEventListener('click', (e) => {
      const act = e.target.closest('[data-past]')?.dataset.past;
      const id = Number(e.target.closest('[data-ride]')?.dataset.ride);
      if (!act || (act !== 'open' && id === last.id && now() - last.at < GRACE_MS)) return; // Undo comes up under the finger that tapped Discard
      if (act === 'open') onOpen(id);
      else move(id, act === 'back');
    });
  }
  return {
    draw(next: typeof rows) {
      rows = next;
      draw();
    },
    /** Discard from the ride's own summary: the list then shows it, with Undo in reach. */
    discard(id: number) {
      const done = move(id, false);
      list.querySelector(`[data-ride="${id}"] .history-do`)?.focus();
      return done;
    },
  };
}
