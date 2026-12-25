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

const withoutBefore = ({ before, ...row }) => row;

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

/**
 * What the home was last seen to hold, for this person: { person, after, sent: { 'ride:1': changed }, had, at, only, unsure, refused }.
 * sent: put there or fetched from there, and still there when last looked; at: when that look was; only: how many workouts were on
 * this device alone then; unsure: when something was saved since; had: the newest version this device ever sent or took in, kept when the
 * home loses it, so what was thrown away here doesn't come back; after: for an older page, after a rollback; refused: rows the home turned down, { 'ride:1': { changed, at, status } }. Someone else's is not this one's.
 */
export function markOf(storage, person) {
  try {
    const m = JSON.parse(storage.getItem(K.homeMark) ?? 'null');
    if (m?.person === person) return m;
  } catch { /* unreadable: start over, which sends again what the home turns down as old */ }
  return { person, after: 0, sent: {}, at: null };
}

/** Is this row, as it is now, known to be online? @param {{sent?: object}} mark @param {string} kind @param {{id: number, changed?: number}} row */
const isOnline = (mark, kind, row) => (mark.sent?.[`${kind}:${row.id}`] ?? 0) >= changedAt(row);

/**
 * The workouts that are on this device and, as far as anyone looked, nowhere else: newest first. One thrown away isn't one.
 * @param {Record<string, object[]>} here each kind's rows @param {object} mark markOf()
 * @returns {{kind: string, id: number, name?: string, moving?: string, why?: number}[]} why: what the home answered when it turned it down
 */
export function onlyHere(here, mark) {
  return Object.entries(here).flatMap(([kind, rows]) => rows.filter((r) => !r.discarded && !isOnline(mark, kind, r)).map((r) => {
    const no = mark.refused?.[`${kind}:${r.id}`];
    return { kind, id: r.id, name: r.name, moving: r.sum?.moving, ...(no?.changed === changedAt(r) && { why: no.status }) };
  })).sort((a, b) => b.id - a.id);
}

/** The home turned this device away: signed out elsewhere, deleted, or off the list. */
export class SignedOut extends Error {}

/** Ask the home one thing. @param {string} home @param {string} token @param {typeof fetch} [get] */
export const asker = (home, token, get = globalThis.fetch.bind(globalThis)) => async (path, { headers, ...o } = {}) => {
  const res = await get(home + path, { ...o, headers: { authorization: `Bearer ${token}`, ...headers }, signal: AbortSignal.timeout(20_000), credentials: 'omit' });
  if (res.status === 401) throw new SignedOut('signed out');
  if (!res.ok) throw Object.assign(new Error(`the home said ${res.status}`), { status: res.status });
  return res;
};

/** A row the home turned down is offered again this much later, or as soon as it changes. */
const AGAIN = 24 * 3600_000;
/** The home's own words for a row it can't keep or hasn't got (home/server.js). Any other no is trouble on the way, and passes. */
const aboutTheRow = (status) => [400, 404, 413].includes(status);
/** So many rows in a row the home fails at is the home, not the rows. */
const ENOUGH = 3;

/** Everything the home holds for this person, by name, without what is in it. @returns {Promise<Map<string, {kind: string, id: string, changed: number, seq: number, gone: number|null}>>} */
async function look(ask) {
  const holds = new Map();
  for (let after = 0; ;) {
    const page = await (await ask(`/since/${after}`)).json();
    if (!Array.isArray(page)) throw new Error('that was no list');
    if (!page.length) return holds;
    for (const r of page) holds.set(`${r.kind}:${r.id}`, r);
    if (!(page.at(-1).seq > after)) throw new Error('a list that goes round');
    after = page.at(-1).seq;
  }
}

/**
 * One round (ADR 0085): look what the home holds, send what it lacks, look again, then fetch what is new. "Copied" is what the home was
 * seen to hold, never what this device remembers sending: a home that was emptied, or put back to an older day, gets it all
 * again. The look itself only ever adds: the home refuses an older copy over a newer one, and where a newer one comes in from
 * another device, what was here stays beside it (`before`, one back, on this device only).
 * @param {object} o
 * @param {ReturnType<typeof asker>} o.ask @param {Storage} o.storage @param {number} o.person
 * @param {Record<'ride'|'lift', ReturnType<typeof import('../saved.js').records>>} o.rows null where the browser keeps none
 * @param {() => boolean} o.busy a ride or a lift is on: asked before each row
 * @param {(kind: string, row: object, had: object|null) => void} [o.came] a row from another device was just saved here
 * @returns {Promise<{did: 'all'|'part'|'stopped'|'later'|'signed-out', sent: number, got: number, why?: string}>} part: all but what the home turned down or can't hand over
 */
export async function sync({ ask, storage, person, rows, busy, came = () => {}, now = Date.now }) {
  const mark = markOf(storage, person);
  mark.had ??= {};
  const met = (name, changed) => { mark.had[name] = Math.max(changed, mark.had[name] ?? 0); };
  for (const [name, changed] of Object.entries(mark.sent)) met(name, changed); // what a page from before this note took in
  let missed = false; // something the home has couldn't be fetched
  const doubted = mark.unsure; // a save during this round leaves a later one, which this round can't settle
  const keep = (settled = false) => {
    const { unsure } = markOf(storage, person);
    mark.unsure = !settled || unsure !== doubted ? unsure : missed ? now() : undefined;
    storage.setItem(K.homeMark, JSON.stringify(mark));
  };
  const n = { sent: 0, got: 0 };
  const kinds = Object.keys(TRAVELS).filter((k) => rows[k]);
  /** What is here: enough of each row to compare, not its readings. @type {Map<string, {kind: string, id: number, discarded?: number, changed: number}>} */
  const here = new Map();
  const count = () => { mark.only = [...here.values()].filter((r) => !r.discarded && !isOnline(mark, r.kind, r)).length; };
  /** What the home was seen to hold is what counts as sent. */
  const believe = (holds) => {
    for (const [name, { changed, discarded }] of here) {
      const there = holds.get(name)?.gone && !discarded ? 0 : holds.get(name)?.changed ?? 0; // thrown away on another device: nothing of it is online
      if (mark.sent[name] > there) delete mark.sent[name];
      if (there < changed) continue;
      mark.sent[name] = Math.max(changed, mark.sent[name] ?? 0); // a newer one there is still to be fetched
      met(name, changed);
    }
    mark.after = Math.min(mark.after, last(holds)); // a home put back counts from lower again
  };
  const last = (holds) => Math.max(0, ...[...holds.values()].map((r) => r.seq));
  const end = (did, why) => {
    count();
    try { keep(did === 'all' || did === 'part'); } catch { /* a full phone: the next round looks again anyway */ }
    return { did, ...n, ...(why && { why }) };
  };
  try {
    for (const kind of kinds) for (const r of await rows[kind].all()) here.set(`${kind}:${r.id}`, { kind, id: r.id, changed: changedAt(r), ...(r.discarded && { discarded: r.discarded }) });
    let holds = await look(ask);
    believe(holds); // also when this round goes no further: what was thought copied, and isn't there, is said
    const left = []; // what the home failed at or turned down
    let soon = false; // some of it was the home's own trouble, not the row's
    let failed = 0;
    let went = false;
    for (const [name, { kind, id }] of here) {
      const there = holds.get(name)?.changed ?? 0;
      if (there >= here.get(name).changed) continue;
      const row = await rows[kind].get(id); // as it is now: it may have been discarded, or put back, while the ones before it went
      if (!row) continue;
      const changed = changedAt(row);
      here.set(name, { kind, id, changed, ...(row.discarded && { discarded: row.discarded }) });
      if (there >= changed || (row.discarded && !there)) continue; // thrown away, and no copy online: it never leaves
      const no = mark.refused?.[name];
      if (no?.changed === changed && Math.abs(now() - no.at) < AGAIN) {
        left.push(no.status);
        continue;
      }
      if (busy()) return end('stopped');
      try {
        await ask(`/row/${kind}/${row.id}`, { method: 'PUT', headers: { 'x-changed': String(changed), ...(row.discarded && { 'x-gone': String(row.discarded) }) }, body: await pack(forTheRoad(kind, row)) });
        n.sent += 1;
        met(name, changed);
        keep(); // now: the page may close before the second look
        failed = 0;
        went = true;
        if (no) delete mark.refused[name];
      } catch (err) {
        if (!err.status || (failed += 1) >= ENOUGH) throw err; // no signal, signed out, or the home itself
        left.push(err.status);
        if (aboutTheRow(err.status)) {
          failed = 0;
          mark.refused = { ...mark.refused, [name]: { changed, at: now(), status: err.status } };
          keep();
        } else soon = true;
      }
    }
    if (went) holds = await look(ask); // sent isn't the same as there
    believe(holds);
    keep();
    /** One row from the home, or null when this one can't be had or read: the ones after it still come. */
    const fetched = async (kind, id) => {
      let bytes;
      try {
        bytes = new Uint8Array(await (await ask(`/row/${kind}/${id}`)).arrayBuffer());
      } catch (err) {
        if (!err.status) throw err; // no signal, or signed out
        left.push(err.status);
        soon ||= !aboutTheRow(err.status);
        missed = true;
        return null;
      }
      const row = await unpack(bytes).catch(() => null);
      if (row?.discarded || row?.id === Number(id)) return row;
      left.push('unreadable');
      missed = true;
      return null;
    };
    for (const [name, { kind, id, changed, gone }] of [...holds].sort(([, a], [, b]) => a.seq - b.seq)) {
      // a version this device sent, or already took in, isn't news: one since taken off the phone must not come back
      if (!rows[kind] || mark.had[name] >= changed) continue;
      if (busy()) return end('stopped');
      const newer = async () => { const mine = await rows[kind].get(Number(id)); return { mine, wins: !mine || changed > changedAt(mine) }; };
      if ((await newer()).wins) {
        const got = gone ? { discarded: gone } : await fetched(kind, id);
        if (!got) continue;
        const { mine, wins } = await newer(); // again: it may have been changed or thrown away here while the home's was on its way
        if (!wins) continue;
        // discarded since the list was read: only that word came, so what this device has stays whole, to put back
        const row = got.discarded ? mine && { ...mine, discarded: got.discarded } : { ...(mine?.talk && { talk: mine.talk }), ...got, ...(mine && !mine.discarded && { before: withoutBefore(mine) }) };
        if (row) { // a discard of something this device never had needs nothing
          await rows[kind].put(row, { changed, came: true });
          here.set(name, { kind, id: Number(id), changed, ...(row.discarded && { discarded: row.discarded }) });
          came(kind, row, mine);
          n.got += 1;
        }
      }
      mark.sent[name] = changed;
      met(name, changed);
      keep();
    }
    if (!missed) mark.after = last(holds);
    mark.at = now();
    return left.length ? end(soon ? 'later' : 'part', left.join(', ')) : end('all');
  } catch (err) {
    return end(err instanceof SignedOut ? 'signed-out' : 'later', String(err?.message ?? err));
  }
}
