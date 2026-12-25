/** A made-up lifter's saved workouts, for the finish page's pictures and tests. PRETEND: no one's weights, and no one's body. */
import { DAYS } from '../../src/strength/program.js';
import { EXERCISES } from '../../src/strength/library.js';

const DAY = 86400000, WEEK = ['u4a', 'l4a', 'u4b', 'l4b'], ON = [0, 1, 3, 4];
export const START = new Date(2026, 11, 28, 18).getTime();

/** A rep more each time, then the next weight up from the bottom of the range; now and then a day that gives nothing. */
function lifted(it, n) {
  const ex = EXERCISES[it.ex], steps = Math.max(0, n - Math.floor(n / 5)), span = it.high - it.low + 1, up = ex.load === 'body' || ex.load === 'band' ? 0 : Math.floor(steps / span);
  return { weight: it.weight + up * (it.weight >= 20 ? 5 : 2.5), reps: up || steps < span ? it.low + (steps % span) : it.high };
}
/**
 * @param {number} days since day one, today included @param {number[]} [away] weeks (from 0) with nothing in them
 * @returns {object[]} rows as lift-rows.js keeps them, oldest first, the last one today's
 */
export function pretendRows(days, away = []) {
  const seen = {}, rows = [];
  for (let d = 0; d <= days; d++) {
    const w = Math.floor(d / 7), i = ON.indexOf(d % 7), id = d === 0 ? 'easy' : i < 0 || away.includes(w) ? null : WEEK[i];
    if (!id) continue;
    const items = DAYS[id].items.map((it) => ({ ...it, slot: it.ex }));
    rows.push({ at: START + d * DAY, dayId: id, name: DAYS[id].name, pretend: true, items,
      log: items.flatMap((it) => { const n = (seen[it.ex] = (seen[it.ex] ?? -1) + 1), { weight, reps } = lifted(it, n); return Array.from({ length: it.sets }, (_, s) => ({ kind: 'work', ex: it.ex, weight: weight || null, reps: Math.max(1, reps - (s > 1 ? 1 : 0)) })); }) });
  }
  return rows;
}
