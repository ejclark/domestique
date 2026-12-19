/**
 * The after-workout summary: time, sets, and what goes up next time.
 */
import { EXERCISES } from './library.js';
import { nextForWorkout } from './progression.js';
import { nextText, weightText } from './words.js';

/** "3 × 12, 12, 11 at 35 lb dumbbell" for one lift's logged sets. */
function setsText(rows, ex) {
  const reps = rows.map((r) => r.reps).join(', ');
  const ws = [...new Set(rows.map((r) => r.weight))];
  const at = ex.load === 'body' ? 'bodyweight' : ws.map((w) => weightText({ load: ex.load, weight: w })).join(' / ');
  return `${rows.length} × ${reps} ${ex.load === 'band' ? 'with the' : 'at'} ${at}`;
}

/**
 * @param {{name?: string, items: object[]}} workout
 * @param {object[]} log Session.log
 * @param {object} kit
 * @param {{startedAt: number, endedAt: number, setsPlanned: number}} t
 */
export function summarize(workout, log, kit, { startedAt, endedAt, setsPlanned }) {
  const work = log.filter((l) => l.kind === 'work');
  const next = nextForWorkout(workout, log, kit);
  const lifts = workout.items.map((it, k) => {
    const ex = EXERCISES[it.ex];
    const rows = work.filter((l) => l.ex === it.ex);
    const rirs = rows.map((r) => r.rir).filter((r) => r != null);
    return {
      ex: it.ex, name: ex.name, done: rows.length, planned: it.sets,
      sets: rows.length ? setsText(rows, ex) : 'not done',
      rir: rirs.length ? rirs.join(', ') : null,
      next: next[k], nextText: nextText(next[k], { ...ex, high: it.high }),
    };
  });
  return {
    name: workout.name ?? 'Workout',
    at: startedAt,
    minutes: Math.max(1, Math.round((endedAt - startedAt) / 60000)),
    setsDone: work.length,
    setsPlanned,
    reps: work.reduce((t, l) => t + l.reps, 0),
    upCount: next.filter((n) => n.action === 'up').length,
    lifts,
    next,
  };
}
