/**
 * Putting the checked reps into a finished workout (ADR 0042). The page already moved the weights on from the logged
 * reps; if a count changes, that step is taken back and worked out again, so a set the plan called 12 and the watch
 * called 8 doesn't raise the weight. A lift changed by hand, or lifted again since, is left as it is.
 */
import { summarize, sessionLifts } from './summary.ts';
import { heldToday, nextForWorkout, liftUpdates } from './progression.ts';
import { forRow, mergeLifts, staysAsWritten } from './store.ts';
import { rootOf } from './visits.ts';
import { liftDetail } from './lift-rows.ts';
import { changeTime } from '../saved.ts';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

/** Kept when a workout ends: enough to redo its ending. before: the lifts' numbers it started from. */
export function pendingFrom({ session, workout, sum, before, after }) {
  const touched = [...new Set([...Object.keys(after).filter((ex) => !same(before[ex], after[ex])), ...workout.items.map((it) => it.ex)])]; // every lift of the day: one it left as it was can be changed by hand later too
  const pick = (from) => Object.fromEntries(touched.map((ex) => [ex, copy(from[ex]) ?? null]));
  return { at: session.startedAt, end: session.endedAt, name: sum.name, items: copy(workout.items), log: copy(session.log), before: pick(before), after: pick(after), ...(workout.sore && { sore: true }), ...(workout.earlier && { earlier: workout.earlier }) };
}

/** Put sets right in a finished workout: the reps, and what they changed for next time. A lift whose numbers changed since is left alone. */
function redo(d, p, rows, extra?) {
  const log = p.log.map((r, i) => {
    const row = rows.find((x) => x.i === i);
    if (!row) return r;
    if (row.was) return { ...row.was }; // taken back: with its question mark, if it had one
    const { unsure, byCount, ...rest } = r; // somebody has looked at it
    return { ...rest, reps: row.reps, ...(row.told && { toldReps: true }) };
  });
  const workout = { name: p.name, items: p.items, sore: p.sore, earlier: p.earlier };
  const kept = Object.keys(p.after).filter((ex) => !same(d.lifts[ex] ?? null, p.after[ex]));
  for (const [ex, was] of Object.entries(p.before)) {
    if (kept.includes(ex)) continue;
    if (was) d.lifts[ex] = was;
    else delete d.lifts[ex];
  }
  const next = liftUpdates(workout, nextForWorkout(workout, log, d.kit), d.lifts); // as they were before it
  mergeLifts(d, Object.fromEntries(Object.entries(next).filter(([ex]) => !kept.includes(ex))));
  const old = d.sessions.find((s) => s.at === p.at);
  const sum = summarize(workout, log, d.kit, { startedAt: p.at, endedAt: p.end, setsPlanned: old?.setsPlanned ?? 0 });
  if (!old) return { sum, kept, lift: null, log };
  Object.assign(old, { reps: sum.reps, upCount: sum.upCount, lifts: sessionLifts(sum), ...extra, changed: changeTime(old.changed ?? old.at) });
  const detail = { ...liftDetail(workout, d.lifts), log };
  forRow(d, p.at, detail);
  return { sum, kept, lift: { ...old, ...detail }, log };
}

/** The lifts' numbers as this left them: the next set put right starts from here. */
const afterOf = (d, p, done) => Object.fromEntries(Object.keys(p.after).map((ex) => [ex, done.kept.includes(ex) ? p.after[ex] : copy(d.lifts[ex]) ?? null]));

/**
 * The reps of one set, said or tapped on the finish page. p is brought up to date, so the next set starts from this one; what waits for the watch too.
 * @param i its place in the log @param was the set as it stood before, when this takes a count back @returns null: it couldn't be saved
 */
export function saveSet(store: import('./store.ts').StrengthStore, p: ReturnType<typeof pendingFrom>, i: number, reps: number, was?: {reps: number}): {sum: Loose, lift: Loose|null, log: Loose[]}|null {
  let done = null;
  const ok = store.edit((d) => {
    done = redo(d, p, [{ i, reps, told: true, was }]);
    const after = afterOf(d, p, done);
    if (d.watched?.at === p.at) Object.assign(d.watched, { log: copy(done.log), after });
    done.after = after;
  }, { again: false });
  if (ok === false || !done) return null;
  Object.assign(p, { log: done.log, after: done.after });
  return done;
}

/** Told on the finish page that something hurt: what comes back by itself is taken back (progression.ts heldToday). @returns as saveSet */
export function saveHurt(store: import('./store.ts').StrengthStore, p: ReturnType<typeof pendingFrom>): ReturnType<typeof saveSet> {
  Object.assign(p, { ...heldToday({ items: p.items }, { steps: [], log: p.log, sore: true }) });
  store.edit((d) => { staysAsWritten(d, rootOf(d.sessions.find((s) => s.at === p.at) ?? p)); if (d.watched?.at === p.at) Object.assign(d.watched, { items: copy(p.items), sore: true }); }, { again: false });
  return saveSet(store, p, -1, 0);
}

/**
 * @param rows matchSets rows, as checked
 * @param at the workout the reps were matched to
 * @returns kept: lifts whose next weight was left alone because it changed since; lift: the whole of it, for its row (lift-rows.ts); null: that workout isn't waiting any more
 */
export function saveReps(store: import('./store.ts').StrengthStore, rows: {i: number, reps: number, logged?: number}[], at: number = store.data.watched?.at): {sum: Loose, kept: string[], lift: Loose|null, log: ReturnType<typeof redo>['log'], after: ReturnType<typeof afterOf>}|null {
  let done: ReturnType<typeof redo>|null = null, after = null;
  store.edit((d) => {
    const p = d.watched;
    if (!p || p.at !== at) return; // another page has finished a newer one, or saved this already
    done = redo(d, p, rows.filter((r) => r.logged === undefined || r.logged === p.log[r.i].reps), { counted: 'watch' }); // put right on the page since the two were compared: that stands
    after = afterOf(d, p, done);
    d.watched = null;
  });
  return done && { ...done, after };
}
