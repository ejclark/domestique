/**
 * Hold to repeat: one step on the press, then after a short pause more and more of them, so 60% to 100% is one hold instead of forty taps.
 * Use it for a step up or down that he can see run and take back with its neighbor. Not for a press that does one thing once.
 * Ways in: a finger or a mouse, held; Enter or Space, held; a screen reader's press is one step.
 * Sliding off stops it at the edge, without slack: what runs on must stop when he moves away. While it runs the button carries data-held="true".
 */
import { press } from './press.js';

/** Timing: pause before repeating, first repeat gap, fastest gap, speed-up per step. */
export const REPEAT = { delay: 380, start: 170, fastest: 45, accel: 0.86 };
/** For a number he reads as it runs, to let go at the right one: few, large steps. Ours, not measured. */
export const READ = { delay: 450, start: 300, fastest: 160, accel: 0.9 };

/**
 * Milliseconds to wait before the nth step of a hold (n = 0 is the pause
 * after the first step).
 * @param {number} n
 * @param {typeof REPEAT} [t]
 * @returns {number}
 */
export function repeatDelay(n, t = REPEAT) {
  if (n <= 0) return t.delay;
  return Math.max(t.fastest, Math.round(t.start * t.accel ** (n - 1)));
}

/** What a pair of steps can change, and its word for less and for more. The word is never written by hand, so a button can't say heavier and go lighter. */
export const TURNS = { effort: ['easier', 'harder'], width: ['narrower', 'wider'], weight: ['lighter', 'heavier'], count: ['fewer', 'more'] };

/** What each button steps, so that a press can go on with the one that was drawn in its place. */
const steps = new WeakMap();

const no = (why) => { throw new Error(`hold.repeat: ${why}`); };

/**
 * Make a pair of buttons step down and up on a press, and keep stepping while held.
 * Each gets its name, its direction (`data-by`), and what shows the change (aria-controls) from the same values that it steps by.
 * @param {HTMLButtonElement|null} less null: there is no way down here
 * @param {HTMLButtonElement|null} more
 * @param {{turns: keyof TURNS, name: (word: string) => string, shows: string, step: (by: -1|1) => boolean|void, pace?: typeof REPEAT, again?: string}} o There is no default for the first four.
 * @returns {(name: (word: string) => string) => void} say the names anew, when what a step comes to has changed
 *   turns: what changes. name: the button's name round its word ("This step 1 percent harder"). shows: the id of what shows the number that changes.
 *   step: one notch; false: no further, as when it brought up a question. pace: how fast it runs.
 *   again: for a screen that draws the pair anew at each step, a name that the next pair has too, and no other pair on the page
 */
export function holdToRepeat(less, more, { turns, name, shows, step, pace = REPEAT, again }) {
  const words = Object.hasOwn(TURNS, turns ?? '') ? TURNS[turns] : no(`say what it changes (turns), one of ${Object.keys(TURNS).join(', ')}; this said ${turns}`);
  if (!shows) no('say what shows the change (shows)');
  const pair = [[less, -1, words[0]], [more, 1, words[1]]].filter(([btn]) => btn);
  const told = new Map();
  /** Both names, each round its own word. */
  const say = (named) => { for (const [btn, , word] of pair) {
    const said = named(word);
    if (!said.toLowerCase().includes(word)) no(`the name has to hold its word "${word}"; this is "${said}"`);
    if (told.get(btn) !== said) btn.setAttribute('aria-label', said);
    told.set(btn, said);
  } };
  say(name);
  for (const [btn, by] of pair) {
    btn.dataset.hold = 'repeat';
    btn.dataset.by = String(by);
    btn.setAttribute('aria-controls', shows);
    steps.set(btn, step);
    if (again) btn.dataset.again = `${again} ${by}`;
    press(btn, {
      ms: repeatDelay(0, pace),
      next: (n) => repeatDelay(n, pace),
      heir: again && (() => [...btn.ownerDocument.querySelectorAll('[data-again]')].find((b) => b.dataset.again === `${again} ${by}` && b.checkVisibility())),
      slip: 0,
      onDown: (e) => { e.preventDefault(); return step(by); },
      onHeld: (at) => { at.dataset.held = 'true'; return steps.get(at)(by); }, // in this order: a step may end the press
      onLetGo: (at) => { for (const b of [btn, at]) if (b) delete b.dataset.held; },
      onPress: (e) => { if (!e.detail) step(by); }, // a click with a finger's detail began on another button, and this one came up under it
    });
  }
  return say;
}
