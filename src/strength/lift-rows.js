/**
 * Each finished lift, as a row of its own (records('lift') in saved.js, ADR 0065): the same words the lifting page keeps in
 * its one value (store.js), plus what can't be made up later: every set, the plan, and the working weights it left. All of
 * them are kept, where the value holds 60. No screen waits for this: the page reads its value, and the rows follow.
 */
import { changedAt, changeTime } from '../saved.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const adds = (more, row) => Object.keys(more).some((k) => k !== 'changed' && !same(more[k], row[k]));

/** What a row holds beyond the summary. @param {{items: object[]}} workout @param {object} lifts the numbers for next time @param {import('./session.js').Session} [session] none for a day marked done by hand */
export function liftDetail(workout, lifts, session) {
  const weights = Object.fromEntries(workout.items.map(({ ex }) => [ex, lifts[ex]]).filter(([, v]) => v));
  return { items: workout.items, weights, ...(session && { log: session.log, end: session.endedAt, awayMs: session.awayMs }) };
}

/**
 * Bring one lift's row up to what the value says. The newer of the two wins. The same time with different content means a
 * page from before the rows changed the value without saying when: the value wins, the row's own extras stay, and both get a new time.
 * @param {import('./store.js').StrengthStore} store @param {ReturnType<typeof import('../saved.js').records>} rows
 * @param {object} lift from store.sessions @param {object|null} row @param {object} [detail] liftDetail()
 */
async function follow(store, rows, lift, row, detail = {}) {
  const mine = { ...lift, ...detail };
  const when = lift.changed ?? lift.at;
  if (!row) await rows.put({ ...mine, id: lift.at }, { changed: when });
  else if (adds(mine, row) && when >= changedAt(row)) {
    const changed = when > changedAt(row) ? when : changeTime(when);
    await rows.put({ ...row, ...mine }, { changed });
    if (changed !== when) store.edit((d) => { const s = d.sessions.find((x) => x.at === lift.at); if (s) s.changed = changed; });
  }
  store.kept.add(lift.at);
}

/** One at a time on this page, so a lift finished while the page is still taking in isn't written over. */
let line = Promise.resolve();
const inTurn = (fn) => (line = line.then(fn));

/** A lift just finished, or its reps were put right: its row, with the detail. @returns {Promise<boolean>} false: it has no row yet, and the next open tries again */
export const keepLift = (store, rows, at, detail) => inTurn(async () => {
  const lift = store.sessions.find((s) => s.at === at);
  if (!rows || !lift) return false;
  try {
    await follow(store, rows, lift, await rows.get(at), detail);
    return true;
  } catch {
    return false; // full or blocked: the value has the lift
  }
});

/**
 * As the page opens: every lift the value has gets its row, whatever kept it from one (it is from before the rows, from an
 * older page after a rollback, or the page closed halfway through this). Doing it twice changes nothing.
 * @returns {Promise<number>} how many lifts of the value have a row now
 */
export const takeIn = (store, rows) => inTurn(async () => {
  if (!rows) return 0;
  try {
    const had = new Map((await rows.all()).map((r) => [r.id, r]));
    for (const lift of [...store.sessions]) if (lift.at) await follow(store, rows, lift, had.get(lift.at) ?? (await rows.get(lift.at)));
  } catch {
    /* full or blocked: what has a row has one, the rest waits for the next open */
  }
  return store.kept.size;
});
