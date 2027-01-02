/**
 * The step's target and its two buttons, −2 and +2, open from a tap on your number and tuck away again (Eric, Dec 22:
 * changing the effort on the fly is "a very useful mechanic, but the bottom of the screen is also feeling very
 * overloaded"). They open right above the Pause button (paused, above the sign on it), over the drawing, so nothing on the screen moves; they show
 * for a few seconds as a ride starts, so a rider sees them once without looking for them.
 */

import { panel } from './kit/open/open.ts';

/** Left alone this long, it tucks away; every tap on it starts the count again. */
export const OPEN_MS = 5000;

/** What a tap opens it from: the drawings and tiles that show your number. */
const NUMBERS = '#glance, #trace, #power-view, #cluster-view, #story, #data-feed, #tile-hr, #tile-watts';
/** Inside those, what already does something else with a tap. */
const TAKEN = '[data-fold], [data-drift], .zb-drift-box, button, a, summary, input';

/**
 * Is this tap on the rider's number? A drawing that marks its number ([data-effort]) answers there alone, the
 * others anywhere.
 * @param el what was tapped
 */
export function onNumber(el: {closest?: (ask: string) => {querySelector?: (ask: string) => unknown}}|null) {
  const box = el?.closest?.(NUMBERS);
  if (!box || el.closest(TAKEN)) return false;
  return box.querySelector('[data-effort]') ? Boolean(el.closest('[data-effort]')) : true;
}

/**
 * @param o
 *   ride: where the drawings are; bar: the target and its buttons; btn: the same tap for a keyboard or a screen reader;
 *   foot: what it stands on: the ride bar, or the sign on it while paused
 * @returns settle: the foot changed under it
 */
export function setupEffortPop({ ride, bar, btn, foot, isRiding, body = document.body, set = setTimeout, clear = clearTimeout, height = () => innerHeight }: {ride: HTMLElement, bar: HTMLElement, btn: HTMLElement, foot: () => HTMLElement, isRiding: () => boolean, body?: HTMLElement, set?: (f: () => void, ms: number) => unknown, clear?: (timer: unknown) => void, height?: () => number}): {open: () => void, close: () => void, settle: () => void} {
  let timer = null;
  const wait = () => {
    clear(timer);
    timer = set(() => pop.close(), OPEN_MS);
  };
  const stand = () => bar.style.setProperty('--over', `${Math.round(height() - foot().getBoundingClientRect().top + 8)}px`);
  const pop = panel(btn, bar, {
    show(open) {
      body.dataset.effort = open ? 'open' : 'shut';
      if (!open) return clear(timer);
      stand();
      wait();
    },
  });
  ride.addEventListener('click', (e) => {
    if (!isRiding() || !onNumber(e.target)) return;
    pop.toggle();
  });
  for (const type of ['pointerdown', 'pointerup', 'keydown', 'focusin']) bar.addEventListener(type, () => { if (pop.isOpen) wait(); });
  body.dataset.effort = 'shut';
  return { open: () => (pop.isOpen ? wait() : pop.open()), close: pop.close, settle: () => { if (pop.isOpen) stand(); } };
}
