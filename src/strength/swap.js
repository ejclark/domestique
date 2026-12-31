/**
 * One pick and one backup for every lift of the plan: "swap", in the rest before it or as it is set up, and the backup takes its
 * place for today. Each keeps its own weights and history, as two lifts always do; the next workout opens with the pick again.
 * Our own pairs: the same muscles, gear that is already out, and hands that hold no harder than with the pick.
 */
import { EXERCISES, atOrBelow, hasKit, startFor } from './library.js';
import { START, withNumbers } from './program.js';
import { buildSteps } from './planner.js';

/** The lift to do instead. A lift the day already has is passed over for that one's own backup. */
export const BACKUP = {
  'db-squat': 'goblet-squat', 'goblet-squat': 'db-squat', 'split-squat': 'reverse-lunge', 'reverse-lunge': 'split-squat', 'rfe-split-squat': 'split-squat', 'rfe-1half': 'rfe-split-squat',
  'bodyweight-squat': 'glute-bridge', 'glute-bridge': 'bodyweight-squat', 'leg-extension': 'bodyweight-squat', 'leg-curl': 'sl-rdl', rdl: 'sl-rdl', 'sl-rdl': 'glute-bridge', 'ez-rdl': 'rdl',
  'db-hip-thrust': 'glute-bridge', 'ez-hip-thrust': 'db-hip-thrust', 'calf-raise': 'calf-raise-bw', 'calf-raise-bw': 'calf-raise', 'reverse-crunch': 'dead-bug', 'dead-bug': 'reverse-crunch',
  'db-bench': 'floor-press', 'incline-press': 'db-bench', 'floor-press': 'push-up', 'push-up': 'floor-press', 'ez-floor-press': 'floor-press', 'close-press': 'triceps', triceps: 'kickback', kickback: 'triceps', 'skull-crusher': 'triceps',
  'seated-ohp': 'ohp', ohp: 'seated-ohp', 'ez-ohp': 'ohp', 'lateral-raise': 'band-lateral-raise', 'lean-lateral-raise': 'lateral-raise', 'band-lateral-raise': 'lateral-raise',
  'pull-up': 'chin-up', 'chin-up': 'cs-row',
  row: 'cs-row', 'cs-row': 'row', 'ez-row': 'row', 'band-row': 'row', 'band-pull-apart': 'rear-delt-fly', 'face-pull': 'band-pull-apart', 'rear-delt-fly': 'band-pull-apart',
  curl: 'hammer-curl', 'hammer-curl': 'curl', 'incline-curl': 'curl', 'ez-curl': 'curl', 'preacher-curl': 'curl', 'band-curl': 'curl', 'ez-reverse-curl': 'hammer-curl',
};

/** The backup for a lift today, or null. @param {string} ex @param {object} kit @param {string[]} [inDay] the lifts the day already has */
export function backupOf(ex, kit, inDay = []) {
  const seen = new Set([ex]);
  for (let to = BACKUP[ex]; to && !seen.has(to); to = BACKUP[to]) {
    if (!inDay.includes(to) && hasKit(EXERCISES[to], kit)) return to;
    seen.add(to);
  }
  return null;
}

/**
 * The backup as an item of the day: the pick's sets, reps and effort, its own weight. Never done: a guess, from what they lift
 * elsewhere or say they usually do. @param {object} item @param {string} to @param {{kit: object, lifts?: object, told?: object, fresh?: object}} o
 */
export function swapItem(item, to, { kit, lifts = {}, told = {}, fresh = told }) {
  const ex = EXERCISES[to];
  const { sets, low, rir, assume, quiet, light, warm } = item;
  const high = item.slotHigh ?? item.high;
  const first = START[to] ?? startFor(ex, kit, EXERCISES[item.ex], item.weight);
  const base = { ex: to, slot: item.slot ?? item.ex, sets, low, high, reps: Math.min(high, Math.max(low, item.reps)), weight: atOrBelow(ex, kit, first), guess: true, ...(rir && { rir, assume }), ...(quiet && { quiet }), ...(light && { light }), ...(warm && ex.load === 'each' && { warm }) };
  return { ...withNumbers(base, {}, { kit, lifts, told, fresh }), sets };
}

/**
 * The steps of a workout under way with one lift's sets to come done as another: the same number, the same places, the same rests.
 * @param {object[]} steps @param {number} at the first step that can still change @param {string} ex the lift that goes @param {object} item swapItem()
 */
export function swapSteps(steps, at, ex, item, kit) {
  const ahead = steps.slice(at).filter((s) => s.ex === ex);
  const old = ahead.filter((s) => s.kind === 'work');
  const fresh = buildSteps({ straight: Boolean(item.warm), items: [{ ...item, sets: old.length }] }, { kit, warmup: ahead.some((s) => s.kind === 'warmup') });
  const work = fresh.filter((s) => s.kind === 'work').map((s, k) => ({ ...s, restSec: old[k].restSec, ...(old[k].pair && { pair: old[k].pair }), set: old[k].set, of: old[k].of }));
  const warm = fresh.filter((s) => s.kind === 'warmup');
  const out = [];
  let n = 0;
  for (const [k, s] of steps.entries()) {
    if (k < at || s.ex !== ex) out.push(s);
    else if (s.kind === 'work') out.push(...(n ? [] : warm), work[n++]);
  }
  return out;
}

/**
 * The day with the backup in it: what was done of the pick stays, and is still counted. `asked` keeps how many sets the plan wanted, so
 * a lift stopped after one of four doesn't move up on that one (progression.js). A lift that comes back is one line of the day, not two.
 * @param {{items: object[]}} workout @param {number} done its sets already done
 */
export function swapDay(workout, ex, item, done) {
  const it = workout.items.find((x) => x.ex === ex);
  const before = workout.items.find((x) => x.ex === item.ex); // its sets from before it was swapped out
  const asked = it.asked ?? it.sets;
  const left = Math.max(1, it.sets - done);
  const to = { ...item, sets: left + (before?.sets ?? 0), ...((done || before) && { asked }) };
  return { ...workout, items: workout.items.flatMap((x) => (x === before ? [] : x !== it ? [x] : done ? [{ ...it, sets: done, asked }, to] : [to])) };
}

/** The day laid out again before its first set (their own weights came in, or an easier day), with the lifts they swapped still swapped. @param {Record<string, object>} swapped the lift each stands in for, by its backup */
export function swapAgain(workout, swapped, o) {
  let day = workout;
  const now = {};
  for (const [to, { ex }] of Object.entries(swapped ?? {})) {
    const mine = day.items.find((it) => it.ex === ex);
    if (!mine) continue;
    now[to] = mine;
    day = swapDay(day, ex, swapItem(mine, to, o), 0);
  }
  return { workout: day, swapped: now };
}
