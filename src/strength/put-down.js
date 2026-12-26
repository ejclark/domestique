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

/** Said once the last number has been, one plain step at a time: they do it while they hear it. */
export const DOWN_STEPS = ['Weights to your chest', 'Knees up, sit up'];
/** Before a set that goes on until they stop: nobody can see when that is. */
export const DOWN_FIRST = 'When you stop: weights to your chest, then knees up, sit up.';
/** The step to show so many seconds after the last rep: the one the figure is doing. */
export const downStep = (sec) => DOWN_STEPS[sec < STEP_S ? 0 : 1];

const ease = (x) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, x))) / 2;

/**
 * The figure so many seconds after the last rep. way: where it is along its way in, from the rep's start back to sitting (0); down: how many
 * steps of that it has come, for the rest that goes on from there (film.js). null: this lift has none.
 * @returns {{way: number, down: number, t: number, svg: string}|null}
 */
export function putDown(ex, sec) {
  const n = putsDown(ex) ? (wayIn(moveFor(ex))?.length ?? 1) - 1 : 0;
  if (!n) return null;
  const s = Math.max(0, sec) / STEP_S;
  const i = Math.min(n, Math.floor(s));
  const way = Math.max(0, n - i - (i < n ? ease(s - i) : 0));
  return { way, down: n - way, t: sec, svg: waySvg(moveFor(ex), way, { box: outBox(moveFor(ex), sec) }) };
}

/** The picture's edges on the way: the rep's own close view opens to the whole lifter, so nothing jumps in size. @param {object} move @param {number} sec */
export function outBox(move, sec) {
  const from = repBox(move).split(' ').map(Number);
  const u = ease(sec / STEP_S);
  return u === 0 ? repBox(move) : [0, 0, PIC, PIC].map((to, k) => Math.round((from[k] + (to - from[k]) * u) * 10) / 10).join(' ');
}
