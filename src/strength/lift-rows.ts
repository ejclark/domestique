/**
 * Each finished lift, as a row of its own (records('lift') in saved.ts, ADR 0065): the same words the lifting page keeps in
 * its one value (store.ts), plus what can't be made up later: every set, the plan, and the working weights it left. All of
 * them are kept, where the value holds 60. No screen waits for this: the page reads its value, and the rows follow.
 */
import { changedAt, changeTime } from '../saved.ts';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const adds = (more, row) => Object.keys(more).some((k) => k !== 'changed' && !same(more[k], row[k]));

/** What a row holds beyond the summary. @param lifts the numbers for next time @param session none for a day marked done by hand @param before every lift's numbers as it ended: what goes back if it is left out (settle.ts) */
export function liftDetail(workout: {items: Loose[]}, lifts: Loose, session?: import('./session.ts').Session, before: Loose = null) {
  const weights = Object.fromEntries(workout.items.map(({ ex }) => [ex, lifts[ex]]).filter(([, v]) => v));
  return { items: workout.items, weights, ...(before && { was: Object.fromEntries(Object.keys(weights).map((ex) => [ex, before[ex] ?? null])) }), ...(session && { log: session.log, ...(session.taught && { taught: session.taught }), end: session.endedAt, awayMs: session.awayMs, ...(session.limits?.length && { limits: session.limits }) }) };
}

/**
 * Bring one lift's row up to what the value says. The newer of the two wins. The same time with different content means a
 * page from before the rows changed the value without saying when: the value wins, the row's own extras stay, and both get a new time.
 * A row with more sets than a lift finished a second time (a full phone had stopped writing it down) stays as it is.
 * @param lift from store.sessions, with its detail */
async function follow(store: import('./store.ts').StrengthStore, rows: ReturnType<typeof import('../saved.ts').records>, lift: Loose, row: Loose|null) {
  const when = lift.changed ?? lift.at;
  if (row?.partOf && !lift.partOf) store.edit((d) => { const s = d.sessions.find((x) => x.at === lift.at); if (s) s.partOf = row.partOf; }); // a version from before the goes (visits.ts) made this list
  if (!row) await rows.put({ ...lift, id: lift.at }, { changed: when });
  else if (adds(lift, row) && when >= changedAt(row)) {
    const changed = when > changedAt(row) ? when : changeTime(when);
    const fuller = !lift.changed && row.log?.length > (lift.log?.length ?? Infinity);
    await rows.put(fuller ? row : { ...row, ...lift }, { changed });
    if (changed !== when && !fuller) store.edit((d) => { const s = d.sessions.find((x) => x.at === lift.at); if (s) s.changed = changed; });
  }
}

/** Its row has it: the lift may drop off the end of the list, and what waited for the row can go. */
function done(store, at) {
  store.kept.add(at);
  if (store.data.forRows?.some((x) => x.at === at)) store.edit((d) => { d.forRows = d.forRows?.filter((x) => x.at !== at); });
}

/** One at a time on this page, so a lift finished while the page is still taking in isn't written over. */
let line: Promise<unknown> = Promise.resolve();
const inTurn = <T>(fn: () => Promise<T>): Promise<T> => { const turn = line.then(fn); line = turn; return turn; };

/**
 * A lift just finished, or its reps were put right.
 * @param lift the whole of it: its summary and liftDetail(), so a full phone's value isn't needed
 * @returns false: it has no row yet, and the next open tries again
 */
export const keepLift = (store, rows, lift: Loose): Promise<boolean> => inTurn(async () => {
  if (!rows) return false;
  try {
    await follow(store, rows, lift, await rows.get(lift.at));
    if (store.data.sessions.some((s) => s.at === lift.at)) done(store, lift.at);
    return true;
  } catch {
    return false; // full or blocked: the value has the lift
  }
});

/**
 * As the page opens: every lift the value has gets its row, whatever kept it from one (it is from before the rows, from an
 * older page after a rollback, or the page closed halfway through this). Doing it twice changes nothing.
 * @returns how many lifts of the value have a row now
 */
export const takeIn = (store, rows): Promise<number> => inTurn(async () => {
  if (!rows) return 0;
  try {
    const had = new Map((await rows.all()).map((r) => [r.id, r]));
    for (const s of [...store.data.sessions]) {
      if (!s.at) continue;
      await follow(store, rows, { ...store.data.forRows?.find((x) => x.at === s.at), ...s }, had.get(s.at) ?? (await rows.get(s.at)));
      done(store, s.at);
    }
  } catch {
    /* full or blocked: what has a row has one, the rest waits for the next open */
  }
  return store.kept.size;
});
