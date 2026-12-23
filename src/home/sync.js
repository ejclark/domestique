/**
 * Finished rides and lifts, the same on all of a person's devices (ADR 0067). Each is saved on the device first, always; this
 * sends what the home doesn't have yet, then fetches what the other devices added. Whatever goes wrong, the device keeps what
 * it had and the next time tries again. It never runs beside a ride or a lift.
 */
import { K, changedAt } from '../saved.js';

/** What of a row may leave the device, field by field: a new field stays home until it is added here. What was said to the coach (`talk`) isn't on it. */
export const TRAVELS = {
  ride: ['id', 'form', 'changed', 'discarded', 'sum', 'samples', 'snap', 'inBand', 'totals', 'events'],
  lift: ['id', 'form', 'changed', 'at', 'dayId', 'name', 'coached', 'minutes', 'setsDone', 'setsPlanned', 'reps', 'upCount', 'lifts', 'items', 'weights', 'log', 'end', 'awayMs', 'counted'],
};
/** Of a discarded row only the word that it is gone goes, so nothing it held stays online; each device has its own, to put back. */
const GONE = ['id', 'form', 'changed', 'discarded'];
export const forTheRoad = (kind, row) => Object.fromEntries((row.discarded ? GONE : TRAVELS[kind]).filter((f) => row[f] !== undefined).map((f) => [f, row[f]]));

const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
export const pack = async (row) => through(new TextEncoder().encode(JSON.stringify(row)), new CompressionStream('gzip'));
export const unpack = async (bytes) => JSON.parse(new TextDecoder().decode(await through(bytes, new DecompressionStream('gzip'))));

/** This device's sign-in, or null. @param {Storage} storage @returns {{token: string, person: number, who: string}|null} */
export function signedIn(storage) {
  try {
    const s = JSON.parse(storage.getItem(K.homeSignIn) ?? 'null');
    return s?.token ? s : null;
  } catch {
    return null;
  }
}

/** What went and came so far, for this person: { person, after, sent: { 'ride:1': changed }, at }. Someone else's is not this one's. */
export function markOf(storage, person) {
  try {
    const m = JSON.parse(storage.getItem(K.homeMark) ?? 'null');
    if (m?.person === person) return m;
  } catch { /* unreadable: start over, which sends again what the home turns down as old */ }
  return { person, after: 0, sent: {}, at: null };
}

/** The home turned this device away: signed out elsewhere, deleted, or off the list. */
export class SignedOut extends Error {}

/** Ask the home one thing. @param {string} home @param {string} token @param {typeof fetch} [get] */
export const asker = (home, token, get = globalThis.fetch.bind(globalThis)) => async (path, { headers, ...o } = {}) => {
  const res = await get(home + path, { ...o, headers: { authorization: `Bearer ${token}`, ...headers }, signal: AbortSignal.timeout(20_000), credentials: 'omit' });
  if (res.status === 401) throw new SignedOut('signed out');
  if (!res.ok) throw new Error(`the home said ${res.status}`);
  return res;
};

/**
 * One round: send, then fetch.
 * @param {object} o
 * @param {ReturnType<typeof asker>} o.ask @param {Storage} o.storage @param {number} o.person
 * @param {Record<'ride'|'lift', ReturnType<typeof import('../saved.js').records>>} o.rows null where the browser keeps none
 * @param {() => boolean} o.busy a ride or a lift is on: asked before each row
 * @param {(kind: string, row: object, had: object|null) => void} [o.came] a row from another device was just saved here
 * @returns {Promise<{did: 'all'|'stopped'|'later'|'signed-out', sent: number, got: number, why?: string}>}
 */
export async function sync({ ask, storage, person, rows, busy, came = () => {}, now = Date.now }) {
  const mark = markOf(storage, person);
  const keep = () => storage.setItem(K.homeMark, JSON.stringify(mark));
  const n = { sent: 0, got: 0 };
  const kinds = Object.keys(TRAVELS).filter((k) => rows[k]);
  try {
    for (const kind of kinds) {
      for (const { id } of await rows[kind].all()) {
        const row = await rows[kind].get(id); // as it is now: it may have been discarded, or put back, while the ones before it went
        if (!row) continue;
        const changed = changedAt(row);
        const name = `${kind}:${id}`;
        if (mark.sent[name] >= changed || (row.discarded && !mark.sent[name])) continue; // thrown away before it was ever copied: it never leaves
        if (busy()) return { did: 'stopped', ...n };
        await ask(`/row/${kind}/${row.id}`, { method: 'PUT', headers: { 'x-changed': String(changed), ...(row.discarded && { 'x-gone': String(row.discarded) }) }, body: await pack(forTheRoad(kind, row)) });
        mark.sent[name] = changed;
        n.sent += 1;
        keep();
      }
    }
    for (;;) {
      const news = await (await ask(`/since/${mark.after}`)).json();
      if (!news.length) break;
      for (const { kind, id, changed, seq, gone } of news) {
        if (busy()) return { did: 'stopped', ...n };
        const name = `${kind}:${id}`;
        // a row this device sent, or already took in, isn't news: one since taken off the phone must not come back
        if (rows[kind] && !(mark.sent[name] >= changed)) {
          const mine = await rows[kind].get(Number(id));
          if (!mine || changed > changedAt(mine)) {
            const got = gone ? { discarded: gone } : await unpack(new Uint8Array(await (await ask(`/row/${kind}/${id}`)).arrayBuffer()));
            // discarded since the list was read: only that word came, so what this device has stays whole, to put back
            const row = got.discarded ? mine && { ...mine, discarded: got.discarded } : { ...(mine?.talk && { talk: mine.talk }), ...got };
            if (row && row.id !== Number(id)) throw new Error('a row under another’s name');
            if (row) { // a discard of something this device never had needs nothing
              await rows[kind].put(row, { changed, came: true });
              came(kind, row, mine);
              n.got += 1;
            }
          }
          mark.sent[name] = changed; // also where this device's is newer: the home has the ride, so a discard of it here must go
        }
        mark.after = seq;
        keep();
      }
    }
    mark.at = now();
    keep();
    return { did: 'all', ...n };
  } catch (err) {
    return { did: err instanceof SignedOut ? 'signed-out' : 'later', why: String(err?.message ?? err), ...n };
  }
}
