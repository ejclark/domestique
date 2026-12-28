/**
 * Each finished lift, as a row of its own (records('lift') in saved.js, ADR 0065): the same words the lifting page keeps in
 * its one value (store.js), plus what can't be made up later: every set, the plan, and the working weights it left. All of
 * them are kept, where the value holds 60. No screen waits for this: the page reads its value, and the rows follow.
 */
import { changedAt, changeTime } from '../saved.js';
import { isOf, toFile } from './said.js';
import { sortTalk } from './sort-talk.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const adds = (more, row) => Object.keys(more).some((k) => k !== 'changed' && !same(more[k], row[k]));

/** What a row holds beyond the summary. @param {{items: object[]}} workout @param {object} lifts the numbers for next time @param {import('./session.js').Session} [session] none for a day marked done by hand @param {object} [before] every lift's numbers as it ended: what goes back if it is left out (settle.js) */
export function liftDetail(workout, lifts, session, before = null) {
  const weights = Object.fromEntries(workout.items.map(({ ex }) => [ex, lifts[ex]]).filter(([, v]) => v));
  return { items: workout.items, weights, ...(before && { was: Object.fromEntries(Object.keys(weights).map((ex) => [ex, before[ex] ?? null])) }), ...(session && { log: session.log, ...(session.taught && { taught: session.taught }), end: session.endedAt, awayMs: session.awayMs, ...(session.limits?.length && { limits: session.limits }) }) };
}

/**
 * Bring one lift's row up to what the value says. The newer of the two wins. The same time with different content means a
 * page from before the rows changed the value without saying when: the value wins, the row's own extras stay, and both get a new time.
 * A row with more sets than a lift finished a second time (a full phone had stopped writing it down) stays as it is.
 * @param {import('./store.js').StrengthStore} store @param {ReturnType<typeof import('../saved.js').records>} rows
 * @param {object} lift from store.sessions, with its detail @param {object|null} row
 */
async function follow(store, rows, lift, row) {
  const when = lift.changed ?? lift.at;
  if (row?.partOf && !lift.partOf) store.edit((d) => { const s = d.sessions.find((x) => x.at === lift.at); if (s) s.partOf = row.partOf; }); // a version from before the goes (visits.js) made this list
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
let line = Promise.resolve();
const inTurn = (fn) => (line = line.then(fn));

/**
 * A lift just finished, or its reps were put right.
 * @param {object} lift the whole of it: its summary and liftDetail(), so a full phone's value isn't needed
 * @returns {Promise<boolean>} false: it has no row yet, and the next open tries again
 */
export const keepLift = (store, rows, lift) => inTurn(async () => {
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
 * What was said goes into its workout's row: when the workout ends, once more when the coach has stopped listening, and as the page opens, for one
 * that closed in between. Doing it twice changes nothing.
 * @param {{workouts: object[]}} log buddy-log.js @returns {Promise<number>} how many rows changed
 */
export const fileSaid = (rows, log) => inTurn(async () => {
  if (!rows || !log.workouts.length) return 0;
  let n = 0;
  try {
    const all = (await rows.readable()).rows;
    const gone = all.filter((r) => r.said?.off);
    if (log.workouts.some((w) => gone.some((r) => isOf(w, r)))) log.forget((w) => gone.some((r) => isOf(w, r))); // deleted on another device
    for (const { id, said } of toFile(log.workouts, all)) {
      const row = await rows.get(id);
      if (!row || row.discarded || row.said?.off) continue;
      await rows.put({ ...row, said });
      n += 1;
    }
  } catch { /* full or blocked: the coach's log still has it, and the next open tries again */ }
  return n;
});

/** What became of one mark: the issue it is now, and the reference its words are kept under. */
export const markFiled = (rows, id, mark, { issue, ref }) => inTurn(async () => {
  const row = await rows.get(id);
  if (!row?.said?.marks) return;
  await rows.put({ ...row, said: { ...row.said, marks: row.said.marks.map((m) => (m.id === mark ? { ...m, issue, ref } : m)) } });
});

/**
 * Which lines of each new transcript may be copied is settled once, after the workout (sort-talk.js). Until then, and without anybody to ask, none may.
 * @param {(text: string) => Promise<{text?: string}>} think @returns {Promise<number>} how many were settled
 */
export async function sortSaid(rows, think) {
  let n = 0;
  try {
    const waits = ((await rows?.readable())?.rows ?? []).filter((r) => r.said?.whole && r.said.words && !r.said.sorted && !r.discarded);
    for (const { id, said } of waits) {
      const done = await sortTalk(said, think); // asked outside the line: a lift finished meanwhile doesn't wait for it
      if (!done) break;
      n += await inTurn(async () => {
        const row = await rows.get(id);
        if (!row?.said?.whole || row.discarded || !same(row.said.lines, said.lines)) return 0; // deleted, or longer by now: the next look
        await rows.put({ ...row, said: { ...row.said, lines: done.lines, sorted: 1 } });
        return 1;
      });
    }
  } catch { /* full or blocked: nothing is copied that nobody looked at */ }
  return n;
}

/** "Save pain notes" switched off, and the stored ones taken out: every copy lets go of them; the words stay where they were said. @returns {Promise<number>} */
export const dropPain = (rows, now = Date.now()) => inTurn(async () => {
  let n = 0;
  for (const { id, said } of (await rows.readable()).rows) {
    if (!(said?.pain > 0)) continue;
    const { before, ...row } = await rows.get(id);
    await rows.put({ ...row, said: { ...row.said, ...(!row.said.whole && { lines: row.said.lines.filter((l) => l[6] !== 2) }), pain: -now } });
    n += 1;
  }
  return n;
});
/** Are any stored? */
export const painStored = async (rows) => ((await rows?.readable().catch(() => null))?.rows ?? []).some((r) => r.said?.pain > 0 && r.said.lines.some((l) => l[6] === 2));

/** The words of one workout, deleted: the row says so, and that travels, so no other device brings them back. */
export const dropSaid = (rows, id, now = Date.now()) => inTurn(async () => {
  const row = await rows.get(id);
  if (!row) return;
  const { before, ...rest } = row;
  await rows.put({ ...rest, said: { off: now } });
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
