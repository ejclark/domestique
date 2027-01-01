/**
 * Where they said they felt a lift, one short row each, in the body log's own value (../body-log.js): on this phone and nowhere
 * else. A joint is never kept here: that is about pain, and hurt-ask.js keeps it. A question let go by is a row with no place.
 *
 *   felt: [{ at, ex, where: 'glutes' | null }]   oldest first
 */
import { K } from '../../saved-keys.js';
import { readBody } from '../body-log.js';
import { LESSONS } from './lines.js';

/** Kept this long: past the two workouts that use it, and no longer. Our own number. */
const KEEP_MS = 60 * 86400000;
const known = (r) => Number.isFinite(r?.at) && LESSONS[r.ex] && (r.where === null || LESSONS[r.ex].felt.some((f) => f.id === r.where && !f.joint));

/** @param {Storage} storage @returns {{at: number, ex: string, where: string|null}[]} */
export const readFelt = (storage) => { const { felt } = readBody(storage); return (Array.isArray(felt) ? felt : []).filter(known).sort((a, b) => a.at - b.at); };

/** @returns {boolean} whether it is on the phone */
export function saveFelt(storage, row) {
  if (!known(row)) return false;
  try {
    const felt = [...readFelt(storage).filter((r) => row.at - r.at < KEEP_MS && !(r.at === row.at && r.ex === row.ex)), { at: row.at, ex: row.ex, where: row.where }];
    const text = JSON.stringify({ ...readBody(storage), felt });
    storage.setItem(K.liftBody, text);
    return storage.getItem(K.liftBody) === text;
  } catch {
    return false; // full or blocked: the answer still counts today
  }
}

/** The last place they named for a lift, or null. */
export const lastFelt = (storage, ex) => readFelt(storage).findLast((r) => r.ex === ex && r.where) ?? null;
/** Did they let the last question go by? Then only the first new lift of a day asks. */
export const letGoBy = (storage) => readFelt(storage).at(-1)?.where === null;
