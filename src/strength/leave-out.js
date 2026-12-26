/**
 * Taking one saved lift out again (ADR 0103): off the list, out of the next weights, its row marked as thrown away and kept, so it
 * can be put back. Used on the laptop before its first copy, for tries, and on any device when one was thrown away on another.
 */
import { liftCame, offTheList, weightsBack } from '../home/arrive.js';

/** @param {Storage} storage @param {ReturnType<typeof import('../saved.js').records>} rows @param {number} id */
export async function leaveOut(storage, rows, id, now = Date.now()) {
  const row = await rows.get(id);
  if (!row || row.discarded) return;
  await rows.put({ ...row, discarded: now }); // first: with the row marked, a page closed right here can't send it
  offTheList(storage, id);
  weightsBack(storage, row, (await rows.readable()).rows);
}

/** And back again: in the list, and the weights too if it is the newest. */
export async function putBack(storage, rows, id) {
  const { discarded, ...row } = (await rows.get(id)) ?? {};
  if (!discarded) return;
  await rows.put(row);
  liftCame(storage, row);
}
