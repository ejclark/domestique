/**
 * Putting the checked reps into a finished workout (ADR 0042). The page already moved the weights on from the logged
 * reps; if a count changes, that step is taken back and worked out again, so a set the plan called 12 and the watch
 * called 8 doesn't raise the weight. A lift changed by hand, or lifted again since, is left as it is.
 */
import { summarize, sessionLifts } from './summary.ts';
import { heldToday, nextForWorkout, liftUpdates, type Planned } from './progression.ts';
import { forRow, mergeLifts, staysAsWritten, type Saved } from './store.ts';
import { rootOf } from './visits.ts';
import { liftDetail } from './lift-rows.ts';
import { changeTime } from '../saved.ts';
import type { Session } from './session.ts';
import type { Detail, Finished, Kit, Numbers, NumbersByLift, Row } from './shapes.ts';
import type { StrengthStore } from './store.ts';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const copy = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

/** A finished workout that can still be put right: what it was, and what each of its lifts had before it and has after. */
export type Pending = { at: number, end: number|null, name: string, items: Planned[], log: Row[], before: Record<string, Numbers|null>, after: Record<string, Numbers|null>, sore?: boolean, easy?: boolean, earlier?: Record<string, number>, kit?: Kit };
/** Kept when a workout ends: enough to redo its ending as it was. before: the lifts' numbers it started from. kit: the gear it was done with, which can have been another just that day. */
export function pendingFrom({ session, workout, sum, before, after, kit }: { session: Pick<Session, 'startedAt'|'endedAt'|'log'>, workout: { items: Planned[], sore?: boolean, easy?: boolean, earlier?: Record<string, number>|null }, sum: { name: string, at: number }, before: NumbersByLift, after: NumbersByLift, kit: Kit }): Pending {
  const touched = [...new Set([...Object.keys(after).filter((ex: string) => !same(before[ex], after[ex])), ...workout.items.map((it) => it.ex)])]; // every lift of the day: one it left as it was can be changed by hand later too
  const pick = (from: NumbersByLift) => Object.fromEntries(touched.map((ex: string) => [ex, copy(from[ex]) ?? null]));
  return { at: session.startedAt ?? sum.at, end: session.endedAt, name: sum.name, items: copy(workout.items), log: copy(session.log), before: pick(before), after: pick(after), kit: copy(kit), ...(workout.sore && { sore: true }), ...(workout.easy && { easy: true }), ...(workout.earlier && { earlier: workout.earlier }) };
}

/** What the workout itself left these lifts at: a weight set by hand since is none of its work. */
const leftBy = (p: Pending, lifts: string[]) => Object.fromEntries(lifts.flatMap((ex) => { const was = p.after[ex]; return was ? [[ex, was]] : []; }));

/** What putting one right comes to. kept: the lifts left alone; lift: the whole of it, for its row; null: it is off the list. */
type Redone = { sum: ReturnType<typeof summarize>, kept: string[], lift: (Finished & Detail)|null, log: Row[] };
/** One set put right: its place in the log, the reps it gets, and who says so. */
type Right = { i: number, reps: number, told?: boolean, was?: Row, logged?: number };
/** Put sets right in a finished workout: the reps, and what they changed for next time. A lift whose numbers changed since is left alone. */
function redo(d: Saved, p: Pending, rows: Right[], extra?: { counted: string }): Redone {
  const log = p.log.map((r, i: number) => {
    const row = rows.find((x) => x.i === i);
    if (!row) return r;
    if (row.was) return { ...row.was }; // taken back: with its question mark, if it had one
    const { unsure, byCount, ...rest } = r; // somebody has looked at it
    return { ...rest, reps: row.reps, ...(row.told && { toldReps: true }) };
  });
  const workout = { name: p.name, items: p.items, sore: p.sore, easy: p.easy, earlier: p.earlier }, kit = p.kit ?? d.kit; // one that waits from an older version doesn't say
  const kept = Object.keys(p.after).filter((ex: string) => !same(d.lifts[ex] ?? null, p.after[ex]));
  for (const [ex, was] of Object.entries(p.before)) {
    if (kept.includes(ex)) continue;
    if (was) d.lifts[ex] = was;
    else delete d.lifts[ex];
  }
  const next = liftUpdates(workout, nextForWorkout(workout, log, kit), d.lifts); // as they were before it
  mergeLifts(d, Object.fromEntries(Object.entries(next).filter(([ex]) => !kept.includes(ex))));
  const old = d.sessions.find((s) => s.at === p.at);
  const sum = summarize(workout, log, kit, { startedAt: p.at, endedAt: p.end ?? p.at, setsPlanned: old?.setsPlanned ?? 0 });
  if (!old) return { sum, kept, lift: null, log };
  Object.assign(old, { reps: sum.reps, upCount: sum.upCount, lifts: sessionLifts(sum), ...extra, changed: changeTime(old.changed ?? old.at) });
  const detail = { ...liftDetail(workout, { ...d.lifts, ...leftBy(p, kept) }), log };
  forRow(d, p.at, detail);
  return { sum, kept, lift: { ...old, ...detail }, log };
}

/** The lifts' numbers as this left them: the next set put right starts from here. */
const afterOf = (d: Saved, p: Pending, done: { kept: string[] }): Pending['after'] => Object.fromEntries(Object.keys(p.after).map((ex: string) => [ex, done.kept.includes(ex) ? p.after[ex] : copy(d.lifts[ex]) ?? null]));

/**
 * The reps of one set, said or tapped on the finish page. p is brought up to date, so the next set starts from this one; what waits for the watch too.
 * @param i its place in the log @param was the set as it stood before, when this takes a count back @returns null: it couldn't be saved
 */
export function saveSet(store: StrengthStore, p: Pending, i: number, reps: number, was?: Row): (Redone & { after: Pending['after'] })|null {
  let done = null as ReturnType<typeof saveSet>;
  const ok = store.edit((d) => {
    const right = redo(d, p, [{ i, reps, told: true, was }]), after = afterOf(d, p, right);
    if (d.watched?.at === p.at) Object.assign(d.watched, { log: copy(right.log), after });
    done = { ...right, after };
  }, { again: false });
  if (ok === false || !done) return null;
  Object.assign(p, { log: done.log, after: done.after });
  return done;
}

/** Told on the finish page that something hurt: what comes back by itself is taken back (progression.ts heldToday). @returns as saveSet */
export function saveHurt(store: StrengthStore, p: Pending): ReturnType<typeof saveSet> {
  Object.assign(p, { ...heldToday({ items: p.items }, { steps: [], log: p.log, sore: true }) });
  store.edit((d) => { staysAsWritten(d, rootOf(d.sessions.find((s) => s.at === p.at) ?? p)); if (d.watched?.at === p.at) Object.assign(d.watched, { items: copy(p.items), sore: true }); }, { again: false });
  return saveSet(store, p, -1, 0);
}

/**
 * @param rows matchSets rows, as checked
 * @param at the workout the reps were matched to
 * @returns kept: lifts whose next weight was left alone because it changed since; lift: the whole of it, for its row (lift-rows.ts); null: that workout isn't waiting any more
 */
export function saveReps(store: StrengthStore, rows: Right[], at: number|undefined = store.data.watched?.at): ReturnType<typeof saveSet> {
  let done = null as ReturnType<typeof saveSet>;
  store.edit((d) => {
    const p = d.watched;
    if (!p || p.at !== at) return; // another page has finished a newer one, or saved this already
    const right = redo(d, p, rows.filter((r) => r.logged === undefined || r.logged === p.log[r.i].reps), { counted: 'watch' }); // put right on the page since the two were compared: that stands
    done = { ...right, after: afterOf(d, p, right) };
    d.watched = null;
  });
  return done;
}
