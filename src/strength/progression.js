/**
 * Double progression (source: double-progression). Keep a rep range,
 * 8 to 12 by default. When every working set of a lift reached the top of
 * the range without going past the planned closeness to failure, add the
 * smallest weight step next time and drop to the bottom of the range.
 * Otherwise keep the weight and aim for one more rep, up to the top.
 *
 * Reps in reserve (RIR) are a noisy guess (rir-accuracy: off by about one,
 * usually stopping early), so a missing answer doesn't block a raise; only
 * a set reported below the planned RIR (closer to failure than planned)
 * holds the weight. Never more than one step at a time.
 * At the heaviest dumbbell, or on a bodyweight lift, the next move is more
 * reps near failure or a slower lowering (maxed-load: 15 to 40 reps work
 * when taken close to failure).
 */
import { EXERCISES, RIR, stepFor, maxFor } from './library.js';

/**
 * What to do next time with one lift.
 * @param {{ex: string, low: number, high: number, weight: number}} item the plan for the lift
 * @param {{reps: number, weight: number, rir: number|null}[]} sets this session's working sets of it
 * @param {object} kit
 * @returns {{action: 'up'|'hold'|'max'|'none', weight: number, reps: number, from: number, why?: 'short'|'too-close'}}
 */
export function nextTime(item, sets, kit) {
  const ex = EXERCISES[item.ex];
  const from = sets.length ? sets[sets.length - 1].weight : item.weight;
  if (!sets.length) return { action: 'none', weight: item.weight, reps: item.reps ?? item.low, from };
  const [rirLow] = RIR[ex.kind];
  const topAll = sets.every((s) => s.reps >= item.high);
  const tooClose = sets.some((s) => s.rir != null && s.rir < rirLow);
  const fewest = Math.min(...sets.map((s) => s.reps));
  const hold = { action: 'hold', weight: from, reps: Math.min(item.high, Math.max(item.low, fewest + 1)), from, why: tooClose ? 'too-close' : 'short' };
  if (!topAll || tooClose) return hold;
  const step = stepFor(ex, kit);
  if (!step || from + step > maxFor(ex, kit)) return { action: 'max', weight: from, reps: item.high, from };
  return { action: 'up', weight: from + step, reps: item.low, from };
}

/**
 * Next time for every lift in a workout, from a session log.
 * @param {{items: object[]}} workout
 * @param {{kind: string, ex: string, reps: number, weight: number, rir: number|null}[]} log
 */
export function nextForWorkout(workout, log, kit) {
  return workout.items.map((it) => ({ ex: it.ex, ...nextTime(it, log.filter((l) => l.kind === 'work' && l.ex === it.ex), kit) }));
}

/**
 * The workout as it should start next time: weights and target reps moved
 * on, and no longer guesses for any lift that was logged.
 */
export function applyNext(workout, next) {
  const by = new Map(next.map((n) => [n.ex, n]));
  return {
    ...workout,
    items: workout.items.map((it) => {
      const n = by.get(it.ex);
      if (!n || n.action === 'none') return it;
      return { ...it, weight: n.weight, reps: n.reps, guess: false, last: n.action };
    }),
  };
}
