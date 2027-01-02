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

/**
 * A finished workout that can still be put right: what it was, and the numbers every lift had before it and has after. All that the ending was worked out from
 * is in here, so that working it out again with one count changed gives the same for everything else. One saved by an older version has less: no gear, and only its own lifts.
 */
export type Pending = { at: number, end: number|null, name: string, items: Planned[], log: Row[], before: Record<string, Numbers|null>, after: Record<string, Numbers|null>, sore?: boolean, easy?: boolean, earlier?: Record<string, number>, kit?: Kit, awayMs?: number };
/** Kept when a workout ends: enough to redo its ending. before: the lifts' numbers it started from; kit: the gear it was done with, which can have been another just that day. */
export function pendingFrom({ session, workout, sum, before, after, kit }: { session: Pick<Session, 'startedAt'|'endedAt'|'log'> & { awayMs?: number }, workout: { items: Planned[], sore?: boolean, easy?: boolean, earlier?: Record<string, number>|null }, sum: { name: string, at: number }, before: NumbersByLift, after: NumbersByLift, kit: Kit }): Pending {
  const all = [...new Set([...Object.keys(before), ...Object.keys(after), ...workout.items.map((it) => it.ex)])];
  const pick = (from: NumbersByLift) => Object.fromEntries(all.map((ex: string) => [ex, copy(from[ex]) ?? null]));
  return { at: session.startedAt ?? sum.at, end: session.endedAt, name: sum.name, items: copy(workout.items), log: copy(session.log), before: pick(before), after: pick(after), kit: copy(kit), awayMs: session.awayMs ?? 0, ...(workout.sore && { sore: true }), ...(workout.easy && { easy: true }), ...(workout.earlier && { earlier: workout.earlier }) };
}

/** The lifts it can speak for: every one there is, or only its own where an older version saved it. */
const knownTo = (d: Saved, p: Pending) => [...new Set([...Object.keys(p.after), ...(p.kit ? Object.keys(d.lifts) : [])])];
/** Those whose numbers are no longer what it left them at: set by hand since, or lifted again. */
const movedSince = (d: Saved, p: Pending) => knownTo(d, p).filter((ex) => !same(d.lifts[ex] ?? null, p.after[ex] ?? null));
/** These numbers, with those lifts as they stand in `from`: gone where it has none. */
function withThose(lifts: NumbersByLift, those: string[], from: Record<string, Numbers|null>): NumbersByLift {
  const out = { ...lifts };
  for (const ex of those) { const had = from[ex]; if (had) out[ex] = copy(had); else delete out[ex]; }
  return out;
}

/** What putting one right comes to. kept: its lifts that were left alone; moved: those, and every other lift changed since; lift: the whole of it, for its row; null: it is off the list. */
type Redone = { sum: ReturnType<typeof summarize>, kept: string[], moved: string[], lift: (Finished & Detail)|null, log: Row[] };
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
  const workout = { name: p.name, items: p.items, sore: p.sore, easy: p.easy, earlier: p.earlier }, kit = p.kit ?? d.kit;
  const moved = movedSince(d, p), ours = Object.keys(p.after).filter((ex) => !moved.includes(ex));
  d.lifts = withThose(d.lifts, ours, p.before);
  const next = liftUpdates(workout, nextForWorkout(workout, log, kit), withThose(d.lifts, Object.keys(p.before), p.before)); // as they were before it
  mergeLifts(d, Object.fromEntries(Object.entries(next).filter(([ex]) => !moved.includes(ex))));
  const old = d.sessions.find((s) => s.at === p.at);
  const sum = summarize(workout, log, kit, { startedAt: p.at, endedAt: p.end ?? p.at, setsPlanned: old?.setsPlanned ?? 0, awayMs: p.awayMs }), kept = moved.filter((ex) => p.items.some((it) => it.ex === ex));
  if (!old) return { sum, kept, moved, lift: null, log };
  Object.assign(old, { reps: sum.reps, upCount: sum.upCount, lifts: sessionLifts(sum), ...extra, changed: changeTime(old.changed ?? old.at) });
  const { at, ...waits } = d.forRows?.find((x) => x.at === p.at) ?? { at: p.at }; // what its row hasn't got yet: the weights before it, when it ended
  const detail = { ...waits, ...liftDetail(workout, withThose(d.lifts, moved, p.after)), log };
  forRow(d, p.at, detail);
  return { sum, kept, moved, lift: { ...old, ...detail }, log };
}

/** The lifts' numbers as this left them: the next set put right starts from here. One moved since keeps what the workout had left it, so it goes on counting as moved. */
function afterOf(d: Saved, p: Pending, moved: string[]): Pending['after'] {
  return Object.fromEntries(knownTo(d, p).filter((ex) => ex in p.after || !moved.includes(ex)).map((ex) => [ex, moved.includes(ex) ? p.after[ex] : copy(d.lifts[ex]) ?? null]));
}

/**
 * The reps of one set, said or tapped on the finish page. p is brought up to date, so the next set starts from this one; what waits for the watch too.
 * @param i its place in the log @param was the set as it stood before, when this takes a count back @returns null: it couldn't be saved
 */
export function saveSet(store: StrengthStore, p: Pending, i: number, reps: number, was?: Row): (Redone & { after: Pending['after'] })|null {
  let done = null as ReturnType<typeof saveSet>;
  const ok = store.edit((d) => {
    const right = redo(d, p, [{ i, reps, told: true, was }]), after = afterOf(d, p, right.moved);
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
    done = { ...right, after: afterOf(d, p, right.moved) };
    d.watched = null;
  });
  return done;
}
