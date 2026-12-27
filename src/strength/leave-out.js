/**
 * Taking one saved lift out again (ADR 0104), as the lifter says so: a try left out on the laptop before its first copy, or a workout deleted
 * that a full phone had kept a row of, or a lift they don't count (not-counted.js). The row stays, marked as thrown away, so it can be put back.
 */
import { settleLift } from './settle.js';

const kept = async (rows) => (await rows.readable()).rows;

/** @param {Storage} storage @param {ReturnType<typeof import('../saved.js').records>} rows @param {number} id @param {object} [why] kept on the row with it, until it is put back: notCounted, watched (not-counted.js) */
export async function leaveOut(storage, rows, id, now = Date.now(), why = {}) {
  const row = await rows.get(id);
  if (!row || row.discarded) return;
  const gone = await rows.put({ ...row, ...why, discarded: now }); // first: with the row marked, a page closed right here can't send it, and the next round settles the list
  settleLift(storage, gone, await kept(rows));
}

/** And back again: in the list, and its weights where nothing newer has them. */
export async function putBack(storage, rows, id) {
  const { discarded, notCounted, watched, ...row } = (await rows.get(id)) ?? {};
  if (!discarded) return;
  settleLift(storage, await rows.put(row), await kept(rows));
}
