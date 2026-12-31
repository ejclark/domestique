/**
 * Haptics: a small vocabulary of buzzes, so the important moments can be
 * felt (or heard against the mount) without looking at the phone.
 *
 * Each pattern means one thing and keeps that meaning everywhere:
 *   work    ba-ba-BAAM   an interval starts: go
 *   rest    one long     a rest starts: ease right off
 *   steady  two medium   warm-up or cool-down starts
 *   done    a roll       the workout is finished
 *   heads   two soft     a change is 10 seconds away
 *   tick    one blip     each of the last 3 seconds into an interval
 *   push    three quick  you're under target: pick it up
 *   ease    one firm     you're over target: back off
 *   choice  two quick    a choice is on screen
 *   tap, ui, alert       button feedback and a sensor gone quiet
 *
 * Phones only buzz after a tap on the page (Start counts) and only while
 * the page is on screen. A checkbox in Settings turns buzzing off.
 */

import { K } from './saved-keys.js';

const KEY = K.buzz;

/** Vibration patterns in ms: on, off, on, ... */
export const BUZZ = {
  work: [60, 50, 60, 50, 220],
  rest: [420],
  steady: [150, 100, 150],
  done: [100, 60, 100, 60, 100, 60, 400],
  heads: [40, 120, 40],
  tick: [35],
  push: [50, 60, 50, 60, 50],
  ease: [260],
  choice: [30, 60, 30],
  tap: [12],
  ui: [8],
  alert: [200],
};

let on = true;

/**
 * The buzz for the start of a step.
 * @param {'work'|'rest'|'warmup'|'cooldown'|string|undefined} kind
 * @returns {keyof BUZZ}
 */
export function stepBuzz(kind) {
  if (kind === 'work') return 'work';
  if (kind === 'rest') return 'rest';
  return 'steady';
}

/**
 * The buzz that goes with a spoken nudge.
 * @param {'up'|'down'|null|undefined} dir up = push harder, down = ease off
 * @returns {keyof BUZZ|null}
 */
export function nudgeBuzz(dir) {
  if (dir === 'up') return 'push';
  if (dir === 'down') return 'ease';
  return null;
}

/**
 * Buzz a named pattern, if buzzing is on and the phone can.
 * @param {keyof BUZZ|null} name
 * @returns {boolean} whether a buzz was asked for
 */
export function buzz(name) {
  const pattern = name && BUZZ[name];
  const vibrate = globalThis.navigator?.vibrate;
  if (!on || !pattern || typeof vibrate !== 'function') return false;
  try {
    return vibrate.call(globalThis.navigator, pattern) !== false;
  } catch {
    return false;
  }
}

/** Is buzzing switched on? */
export const buzzOn = () => on;

/**
 * Read the saved switch and wire the Settings checkbox (id buzz-on).
 * @param {Storage} storage
 */
export function setupHaptics(storage) {
  on = storage.getItem(KEY) !== 'off';
  const box = globalThis.document?.getElementById('buzz-on');
  if (!box) return;
  box.checked = on;
  box.addEventListener('change', () => {
    on = Boolean(box.checked);
    storage.setItem(KEY, on ? 'on' : 'off');
    if (on) buzz('work'); // a sample, so you know what it feels like
  });
}
