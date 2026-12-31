/**
 * Lifting on the owner's laptop went to another account than the one on his phone (ADR 0104): take it out of there again and let him sign in
 * with the right one, with every lift of his whole. For that each lift that comes from an account says so, on this laptop only.
 */
import { changedAt } from '../saved.js';
import { K } from '../saved-keys.js';
import { forTheRoad, look, pack, signedIn, SignedOut } from './sync.js';
import { settleLift } from '../strength/settle.js';

/**
 * This laptop's lifts, where one that comes in from the account is marked as its own. The mark never travels (TRAVELS in sync.js).
 * @param {ReturnType<typeof import('../saved.js').records>} rows @param {number} person whose account it is
 */
export const tagged = (rows, person) => ({
  ...rows,
  async put(row, o = {}) {
    const was = o.came ? await rows.get(row.id) : null;
    const from = was ? was.cameFrom : person; // one of this laptop's own stays its own, also when it was put right elsewhere
    const { cameFrom, ...plain } = row;
    return rows.put(!o.came ? row : from ? { ...plain, cameFrom: from } : plain, o);
  },
});

/**
 * Out of this account, so that another may sign in. What was done on this laptop stays and is taken out of the account; what came from the account
 * leaves the laptop and stays online. First every lift here gets a newer time than the word that it is gone gets there: wherever this stops, a next
 * round brings it back to the account rather than taking it from here, and so does signing in there again.
 * @param {{ask: ReturnType<typeof import('./sync.js').asker>, storage: Storage, rows: ReturnType<typeof import('../saved.js').records>, now?: number}} o
 * @returns {Promise<{said: string, lifts?: number}>} said: '' when done, else why not
 */
export async function useAnother({ ask, storage, rows, now = Date.now() }) {
  if (!signedIn(storage)) return { said: 'You’re signed out here already.' };
  if (storage.getItem(K.liftOpen)) return { said: 'A lift is still open. Save or finish it first.' };
  const all = await rows.readable().catch(() => ({ rows: [], unread: 1 }));
  if (all.unread) return { said: 'A lift on this laptop can’t be read just now. Nothing was changed.' };
  const mine = all.rows.filter((r) => !r.cameFrom);
  let there;
  try {
    there = await look(ask);
  } catch (err) {
    if (!(err instanceof SignedOut)) return { said: 'No answer, so nothing was changed. Try again in a minute.' };
    storage.removeItem(K.homeSignIn);
    return { said: 'You were signed out. Sign in with that account once more, then change it.' };
  }
  const held = (r) => there.get(`lift:${r.id}`);
  if (mine.some((r) => held(r)?.changed > changedAt(r))) return { said: 'That account has a newer version of a lift from here. Wait until this page says copied, then try again.' };
  const copied = mine.filter((r) => held(r) && !held(r).gone);
  const gone = Math.max(now, ...all.rows.map(changedAt), ...[...there.values()].map((r) => r.changed)) + 1;
  try {
    for (const r of copied) await rows.put(r, { changed: gone + 1, came: true });
    for (const r of copied) {
      const word = { ...r, changed: gone, discarded: gone };
      await ask(`/row/lift/${r.id}`, { method: 'PUT', headers: { 'x-changed': String(gone), 'x-gone': String(gone) }, body: await pack(forTheRoad('lift', word)) });
    }
    const theirs = all.rows.filter((r) => r.cameFrom);
    for (const r of theirs) {
      if (!settleLift(storage, { ...r, discarded: gone }, mine)) throw new Error('no room for the list');
      await rows.remove(r.id);
    }
  } catch {
    return { said: 'That didn’t finish. Your lifts are all still here. Try again in a minute.' };
  }
  await ask('/signin', { method: 'DELETE' }).catch(() => {}); // signed out here either way
  for (const k of [K.homeSignIn, K.homeMark, K.homeWas, K.homeSets]) storage.removeItem(k);
  return { said: '', lifts: mine.filter((r) => !r.discarded).length };
}
