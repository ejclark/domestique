/**
 * After the last rep of a press on the back: both hands full, arms straight up, and the one place in a workout where getting it
 * wrong hurts. How the weights come down is the lifts' own Finish step (moves/), sourced in Muscle & Strength's dumbbell bench
 * press: to the chest, knees up to meet them, sit up with them on the thighs. The coach says it, the set screen writes it, and
 * the figure does it: the way in (getin.js) backwards, once, and it stays sitting.
 */
import { moveFor } from './technique.js';
import { wayIn, waySvg, STEP_S } from './getin.js';
import { repBox, PIC } from './card.js';

/** A dumbbell in each hand, over the chest. Presses with a bar put it down another way. */
const PRESSES = new Set(['db-bench', 'incline-press', 'close-press', 'floor-press']);
export const putsDown = (ex) => PRESSES.has(ex);

/** Said as the last number has been; short, because they do it while they hear it. */
export const DOWN_LINE = 'Weights to your chest. Knees up. Sit up with them.';
/** Before a set that goes on until they stop: nobody can see when that is. */
export const DOWN_FIRST = `When you stop: ${DOWN_LINE.charAt(0).toLowerCase()}${DOWN_LINE.slice(1)}`;
/** Beside the count's last number, on the screen. */
export const DOWN_LABEL = 'chest, knees up, sit up';

const ease = (x) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, x))) / 2;

/** Where the figure is, so many seconds after the last rep, along its way in: from the rep's start back to sitting. null: this lift has none. */
export function putDown(ex, sec) { // @returns {{way: number, sec: number}|null}
  const n = putsDown(ex) ? (wayIn(moveFor(ex))?.length ?? 1) - 1 : 0;
  if (!n) return null;
  const s = Math.max(0, sec) / STEP_S;
  const i = Math.min(n, Math.floor(s));
  return { way: Math.max(0, n - i - (i < n ? ease(s - i) : 0)), sec };
}

/** The picture's edges on the way: the rep's own close view opens to the whole lifter, so nothing jumps in size. @param {object} move @param {number} sec */
export function outBox(move, sec) {
  const from = repBox(move).split(' ').map(Number);
  const u = ease(sec / STEP_S);
  return u === 0 ? repBox(move) : [0, 0, PIC, PIC].map((to, k) => Math.round((from[k] + (to - from[k]) * u) * 10) / 10).join(' ');
}

/** The picture for a moment of it. @param {object} move @param {{way: number, sec: number}} out */
export const downSvg = (move, { way, sec }) => waySvg(move, way, { box: outBox(move, sec) });
