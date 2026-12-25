/**
 * "Energy right now?", on the summary after a workout: one tap, or none. The workout is saved before this shows, and the
 * way on is the same button with or without an answer. Asked of a workout that has just ended, not of one closed hours ago.
 */
import { ENERGY, rateEnergy } from './body-log.js';

/** Later than this after the last set, "right now" is about something else (our own rule). */
export const FRESH_MS = 30 * 60000;
/** A tap this soon after the screen changed was meant for the last screen (main.js settles its own buttons the same way). */
const SETTLE_MS = 600;

const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

/** @param {{storage: Storage, host: HTMLElement}} o */
export function setupEnergy({ storage, host }) {
  /** @param {{at: number, endedAt: number}|null} workout the one just saved; null: nothing to rate, the question goes */
  function ask(workout) {
    const shownAt = Date.now();
    host.hidden = !workout || !(shownAt - workout.endedAt < FRESH_MS);
    if (host.hidden) return void host.replaceChildren();
    let picked = null;
    const said = el('p', { className: 'st-sub', textContent: 'One tap, or skip it.' });
    said.setAttribute('role', 'status');
    const buttons = ENERGY.steps.map((n) => {
      const b = el('button', { type: 'button', textContent: String(n), ariaLabel: `${n} of 5${n === 1 ? `, ${ENERGY.low}` : n === 5 ? `, ${ENERGY.high}` : ''}` });
      b.addEventListener('click', () => {
        if (Date.now() - shownAt < SETTLE_MS) return;
        const next = picked === n ? null : n;
        const kept = rateEnergy(storage, workout.at, next);
        if (kept) picked = next;
        for (const [i, x] of buttons.entries()) x.setAttribute('aria-pressed', String(ENERGY.steps[i] === picked));
        said.textContent = !kept ? 'Not saved: this device has no room for it.' : picked ? 'Kept on this device only. Tap it again to take it off.' : 'Taken off.';
      });
      b.setAttribute('aria-pressed', 'false');
      return b;
    });
    host.replaceChildren(
      el('h2', { textContent: 'Energy right now?' }),
      el('div', { className: 'st-energy-row' }, ...buttons),
      el('p', { className: 'st-energy-ends' }, el('span', { textContent: ENERGY.low }), el('span', { textContent: ENERGY.high })),
      said);
  }
  return { ask };
}
