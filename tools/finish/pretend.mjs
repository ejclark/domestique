/**
 * A made-up lifter's saved workouts, for the finish page's pictures and tests. PRETEND: no one's weights, and no one's body.
 * The weights are not typed in: he lifts what the app's own rule gives him (progression.ts), starting at the program's own
 * first guesses, so a lift goes up only when the plan would really let it.
 */
import { DAYS } from '../../src/strength/program.js';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.js';
import { liftUpdates, nextForWorkout } from '../../src/strength/progression.js';

const DAY = 86400000, WEEK = ['u4a', 'l4a', 'u4b', 'l4b'], ON = [0, 1, 3, 4];
export const START = new Date(2026, 11, 28, 18).getTime();
/** What he can really do on a lift, for one rep, against the program's first guess for it: more than the guess asks, then slowly up. */
const ROOM = 1.7, A_WEEK = 0.03;
/** Two weeks of bad sleep: four reps fewer in him, as real lifters have. */
const ROUGH = [5, 6];

/** @param it the lift as planned today @param weeks training done @param mood reps more or fewer in him on the day */
function doSets(it       , base, weeks        , mood        ) {
  const free = EXERCISES[it.ex].load === 'body' || EXERCISES[it.ex].load === 'band';
  return Array.from({ length: it.sets }, (_, s) => {
    const can = free ? it.low + 4 + weeks * 0.9 : 30 * ((base * ROOM * (1 + A_WEEK * weeks)) / it.weight - 1), left = Math.max(1, Math.floor(can - s * 0.7 + mood));
    const reps = Math.max(1, Math.min(it.high, left - 2));
    return { kind: 'work', ex: it.ex, weight: free ? it.weight || null : it.weight, reps, rir: Math.min(5, left - reps) };
  });
}

/**
 * @param days since day one, today included @param away weeks (from 0) with nothing in them
 * @returns rows as lift-rows.ts keeps them, oldest first, the last one today's
 */
export function pretendRows(days        , away           = [])          {
  const keep        = {}, rows = [];
  let trained = 0;
  for (let d = 0; d <= days; d++) {
    const w = Math.floor(d / 7), i = ON.indexOf(d % 7), id = d === 0 ? 'easy' : i < 0 || away.includes(w) ? null : WEEK[i];
    if (!id) continue;
    const items = DAYS[id].items.map((it) => ({ ...it, slot: it.ex, ...(!it.light && keep[it.ex] && { weight: keep[it.ex].weight, reps: keep[it.ex].reps }) }));
    const log = items.flatMap((it, k) => doSets(it, DAYS[id].items[k].weight, trained / 4, ROUGH.includes(w) ? -4 : ((d * 7 + k * 5) % 5) - 2 > 1 ? -1 : 0));
    rows.push({ at: START + d * DAY, dayId: id, name: DAYS[id].name, pretend: true, items, log });
    if (id !== 'easy') Object.assign(keep, liftUpdates({ items }, nextForWorkout({ items }, log, DEFAULT_KIT), keep));
    trained += 1;
  }
  return rows;
}
