/**
 * Putting the checked reps into a finished workout (ADR 0042). The page already moved the weights on from the logged
 * reps; if a count changes, that step is taken back and worked out again, so a set the plan called 12 and the watch
 * called 8 doesn't raise the weight. A lift changed by hand, or lifted again since, is left as it is.
 */
import { summarize, sessionLifts } from './summary.js';
import { nextForWorkout, liftUpdates } from './progression.js';
import { forRow, mergeLifts } from './store.js';
import { liftDetail } from './lift-rows.js';
import { changeTime } from '../saved.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

/** Kept when a workout ends: enough to redo its ending. before: the lifts' numbers it started from. */
export function pendingFrom({ session, workout, sum, before, after }) {
  const touched = Object.keys(after).filter((ex) => !same(before[ex], after[ex]));
  const pick = (from) => Object.fromEntries(touched.map((ex) => [ex, copy(from[ex]) ?? null]));
  return { at: session.startedAt, end: session.endedAt, name: sum.name, items: copy(workout.items), log: copy(session.log), before: pick(before), after: pick(after) };
}

/**
 * @param {import('./store.js').StrengthStore} store @param {{i: number, reps: number}[]} rows matchSets rows, as checked
 * @param {number} [at] the workout the reps were matched to
 * @returns {{sum: object, kept: string[], lift: object|null}|null} kept: lifts whose next weight was left alone because it changed since; lift: the whole of it, for its row (lift-rows.js); null: that workout isn't waiting any more
 */
export function saveReps(store, rows, at = store.data.watched?.at) {
  let kept = [];
  let sum = null;
  let lift = null;
  store.edit((d) => {
    const p = d.watched;
    if (!p || p.at !== at) return; // another page has finished a newer one, or saved this already
    const log = p.log.map((r, i) => ({ ...r, reps: rows.find((x) => x.i === i)?.reps ?? r.reps }));
    const workout = { name: p.name, items: p.items };
    const next = liftUpdates(workout, nextForWorkout(workout, log, d.kit));
    kept = Object.keys(p.after).filter((ex) => !same(d.lifts[ex] ?? null, p.after[ex]));
    for (const [ex, was] of Object.entries(p.before)) {
      if (kept.includes(ex)) continue;
      if (was) d.lifts[ex] = was;
      else delete d.lifts[ex];
    }
    mergeLifts(d, Object.fromEntries(Object.entries(next).filter(([ex]) => !kept.includes(ex))));
    const old = d.sessions.find((s) => s.at === at);
    sum = summarize(workout, log, d.kit, { startedAt: at, endedAt: p.end, setsPlanned: old?.setsPlanned ?? 0 });
    d.watched = null;
    if (!old) return;
    Object.assign(old, { reps: sum.reps, upCount: sum.upCount, lifts: sessionLifts(sum), counted: 'watch', changed: changeTime(old.changed ?? old.at) });
    const detail = { ...liftDetail(workout, d.lifts), log };
    forRow(d, at, detail);
    lift = { ...old, ...detail };
  });
  return sum && { sum, kept, lift };
}
