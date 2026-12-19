/**
 * Turns a workout into the ordered list of sets the coach walks through,
 * with the rest after each one, and estimates how long it takes.
 *
 * Straight sets: every set of one exercise, then the next; 90 s rest
 * (rest-interval: past about 90 s no clear extra gain).
 * Supersets: items pair up in order (1 with 2, 3 with 4); the pair
 * alternates A1 B1 A2 B2 ..., with a short move between A and B and one
 * shared rest after B, so each muscle still rests about 2 minutes
 * (supersets: about 37% less time, similar gains). An odd last item runs
 * as straight sets.
 */
import { EXERCISES, RIR, stepFor } from './library.js';

/** Seconds. SET_SEC is our estimate of one set of 8 to 12 reps (a design number, not a sourced one). */
export const TIMING = { SET_SEC: 40, REST_STRAIGHT: 90, MOVE: 15, ROUND_REST: 75, WARM_REST: 45 };

const roundDown = (w, step) => (step > 0 ? Math.max(step, Math.floor(w / step) * step) : w);

/** One step's fields from a workout item. */
function workStep(it, set, kit) {
  const ex = EXERCISES[it.ex];
  return {
    kind: 'work', ex: ex.id, name: ex.name, load: ex.load, set, of: it.sets,
    reps: it.reps, low: it.low, high: it.high, weight: ex.load === 'body' ? 0 : it.weight,
    rir: RIR[ex.kind], guess: Boolean(it.guess), step: stepFor(ex, kit),
  };
}

/** Two light warm-up sets of the first lift, if it takes a weight (warm-up: a short specific warm-up). */
function warmups(it, kit) {
  const ex = EXERCISES[it?.ex];
  if (!ex || ex.load === 'body' || !it.weight) return [];
  const step = stepFor(ex, kit);
  return [
    { kind: 'warmup', ex: ex.id, name: ex.name, load: ex.load, set: 1, of: 2, reps: 8, weight: roundDown(it.weight * 0.5, step), restSec: TIMING.WARM_REST },
    { kind: 'warmup', ex: ex.id, name: ex.name, load: ex.load, set: 2, of: 2, reps: 5, weight: roundDown(it.weight * 0.75, step), restSec: TIMING.WARM_REST },
  ];
}

/** Items grouped for the order: pairs when supersets are on, else one each. */
export function groups(items, superset) {
  if (!superset) return items.map((it) => [it]);
  const out = [];
  for (let i = 0; i < items.length; i += 2) out.push(items.slice(i, i + 2));
  return out;
}

/**
 * The ordered sets, each with restSec (rest after it) and pair (A or B in a superset).
 * @param {{items: object[]}} workout
 * @param {{superset?: boolean, kit: object, warmup?: boolean}} o
 */
export function buildSteps(workout, { superset = false, kit, warmup = true }) {
  const steps = warmup ? warmups(workout.items[0], kit) : [];
  for (const g of groups(workout.items, superset)) {
    if (g.length === 1) {
      for (let s = 1; s <= g[0].sets; s++) steps.push({ ...workStep(g[0], s, kit), restSec: TIMING.REST_STRAIGHT });
      continue;
    }
    const [a, b] = g;
    for (let s = 1; s <= Math.max(a.sets, b.sets); s++) {
      if (s <= a.sets) steps.push({ ...workStep(a, s, kit), pair: 'A', restSec: s <= b.sets ? TIMING.MOVE : TIMING.ROUND_REST });
      if (s <= b.sets) steps.push({ ...workStep(b, s, kit), pair: 'B', restSec: TIMING.ROUND_REST });
    }
  }
  if (steps.length) steps[steps.length - 1] = { ...steps[steps.length - 1], restSec: 0 };
  return steps;
}

/** Estimated seconds for a list of steps. */
export const estimateSec = (steps) => steps.reduce((t, s) => t + TIMING.SET_SEC + s.restSec, 0);

/** Working sets in a list of steps (warm-ups don't count). */
export const workSets = (steps) => steps.filter((s) => s.kind === 'work').length;

/**
 * Both orders' estimates, for the picker: minutes straight, with supersets, and saved.
 * @returns {{straight: number, superset: number, saved: number, sets: number}}
 */
export function estimates(workout, kit) {
  const straight = Math.round(estimateSec(buildSteps(workout, { kit })) / 60);
  const superset = Math.round(estimateSec(buildSteps(workout, { kit, superset: true })) / 60);
  return { straight, superset, saved: straight - superset, sets: workSets(buildSteps(workout, { kit })) };
}
