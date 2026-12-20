/**
 * The held-out slice for a round: a few tasks picked deterministically by
 * round number, spread across areas. The slice index cycles through
 * ceil(bank / size) slices by round number (3 for a 15-task bank in slices
 * of 5), but slices run alone only on odd rounds, so each slice comes back
 * every 6 rounds (lcm of 3 and FULL_EVERY 2); every task is still seen at
 * least every 2 rounds through the full set on even rounds. Each blind rider costs ~155k tokens of fixed overhead (Dec 20
 * process audit), so a slice every round and the full held-out set every
 * other round keeps the honest number fresh at a third of the riders.
 * A slice score is never the full set's: tools/metrics/rounds.mjs marks
 * slice rounds `slice: true` and the lap card skips them for the bar.
 *
 *   node tools/ux-eval/render.mjs --bank <held-out tasks.json> --slice 5 --round 11 --batch
 */

export const SLICE_SIZE = 5;
/** The full held-out set runs on even rounds; odd rounds run the slice alone. */
export const FULL_EVERY = 2;

/** A task's area: its `area` field, else the middle of an id like hv3-sum-01, else "all". */
export const areaOf = (t) => t.area || (String(t.id).match(/^[a-z]+\d*-([a-z]+)-\d+$/) || [])[1] || 'all';

/**
 * Tasks in rotation order: grouped by area (areas sorted), ids sorted within
 * each. Slices then take every `of`-th task from this list (systematic
 * sampling), so each slice draws from every area in proportion to its size.
 * @param {object[]} tasks
 */
export function rotation(tasks) {
  const key = (t) => `${areaOf(t)}\u0000${t.id}`;
  return [...tasks].sort((a, b) => key(a).localeCompare(key(b)));
}

/**
 * The slice for a round.
 * @param {object[]} tasks the bank's tasks
 * @param {{size?: number, round: number}} o size: tasks per slice (a bank
 *   that doesn't divide evenly gives some slices one fewer)
 * @returns {{tasks: object[], index: number, of: number, full: boolean}} index: which slice (0-based) of `of`;
 *   full: this round should also run the whole set (every FULL_EVERY rounds)
 */
export function sliceFor(tasks, { size = SLICE_SIZE, round }) {
  if (!Number.isInteger(round)) throw new Error('--slice needs --round <integer>: the round number');
  if (!(size > 0)) throw new Error('--slice needs a size above 0');
  const order = rotation(tasks);
  const of = Math.max(1, Math.ceil(order.length / size));
  const index = ((round % of) + of) % of;
  return { tasks: order.filter((_, i) => i % of === index), index, of, full: round % FULL_EVERY === 0 };
}
