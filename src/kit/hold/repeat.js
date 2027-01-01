/**
 * Hold to repeat: one step on the press, then after a short pause more and more of them, so 60% to 100% is one hold instead of forty taps.
 * Use it for a step up or down that he can see run and take back with its neighbor. Not for a press that does one thing once.
 * Ways in: a finger or a mouse, held; Enter or Space, held; a screen reader's press is one step.
 * Sliding off stops it at the edge, without slack: what runs on must stop when he moves away. While it runs the button carries data-held="true".
 */
import { press } from './press.js';

/** Timing: pause before repeating, first repeat gap, fastest gap, speed-up per step. */
export const REPEAT = { delay: 380, start: 170, fastest: 45, accel: 0.86 };

/**
 * Milliseconds to wait before the nth step of a hold (n = 0 is the pause
 * after the first step).
 * @param {number} n
 * @returns {number}
 */
export function repeatDelay(n) {
  if (n <= 0) return REPEAT.delay;
  return Math.max(REPEAT.fastest, Math.round(REPEAT.start * REPEAT.accel ** (n - 1)));
}

/** What a pair of steps can change, and its word for less and for more. The word is never written by hand, so a button can't say heavier and go lighter. */
export const TURNS = { effort: ['easier', 'harder'], width: ['narrower', 'wider'] };

const no = (why) => { throw new Error(`hold.repeat: ${why}`); };

/**
 * Make a pair of buttons step down and up on a press, and keep stepping while held.
 * Each gets its name, its direction (`data-by`), and what shows the change (aria-controls) from the same values that it steps by.
 * @param {HTMLButtonElement} less
 * @param {HTMLButtonElement} more
 * @param {{turns: keyof TURNS, name: (word: string) => string, shows: string, step: (by: -1|1) => void}} o There is no default for any.
 * @returns {(name: (word: string) => string) => void} say the names anew, when what a step comes to has changed
 *   turns: what changes. name: the button's name round its word ("This step 1 percent harder"). shows: the id of what shows the number that changes. step: one notch
 */
export function holdToRepeat(less, more, { turns, name, shows, step }) {
  const words = Object.hasOwn(TURNS, turns ?? '') ? TURNS[turns] : no(`say what it changes (turns), one of ${Object.keys(TURNS).join(', ')}; this said ${turns}`);
  if (!shows) no('say what shows the change (shows)');
  const pair = [[less, -1, words[0]], [more, 1, words[1]]];
  /** Both names, each round its own word. */
  const say = (named) => { for (const [btn, , word] of pair) {
    const said = named(word);
    if (!said.toLowerCase().includes(word)) no(`the name has to hold its word "${word}"; this is "${said}"`);
    if (btn.getAttribute('aria-label') !== said) btn.setAttribute('aria-label', said);
  } };
  say(name);
  for (const [btn, by] of pair) {
    btn.dataset.hold = 'repeat';
    btn.dataset.by = String(by);
    btn.setAttribute('aria-controls', shows);
    press(btn, {
      ms: repeatDelay(0),
      next: repeatDelay,
      slip: 0,
      onDown: (e) => { e.preventDefault(); step(by); },
      onHeld: () => { btn.dataset.held = 'true'; step(by); }, // in this order: a step may end the press
      onLetGo: () => { delete btn.dataset.held; },
      onPress: (e) => { if (!e.detail) step(by); }, // a click with a finger's detail began on another button, and this one came up under it
    });
  }
  return say;
}
