/**
 * Ride history (research backlog T3): every real ride kept on the phone, so
 * any past summary can be reopened, and the raw seconds are there for a FIT
 * export later. IndexedDB, since an hour of 1 Hz samples is too big for
 * localStorage; a memory backend stands in for tests.
 */

import { listTitle } from './titles.js';
import { dayLabel } from './format.js';

const DB = 'domestique-history';
const STORE = 'rides';

/** How long a discarded ride can be put back: our own pick, long enough to miss it. */
export const GONE_MS = 7 * 24 * 3600000;

/** Every ride the rider keeps, however short, if a sensor read anything. A demo never is. @param {{demo: boolean, movingMs: number}} r */
export const shouldKeep = ({ demo, movingMs }) => !demo && movingMs > 0;

/** In-memory backend with the same shape as the IndexedDB one. */
export function memoryBackend() {
  const rows = new Map();
  return {
    put: async (row) => void rows.set(row.id, structuredClone(row)),
    get: async (id) => (rows.has(id) ? structuredClone(rows.get(id)) : null),
    all: async () => [...rows.values()].map((r) => structuredClone(r)),
    remove: async (id) => void rows.delete(id),
  };
}

/** IndexedDB backend. @param {IDBFactory} idb */
export function idbBackend(idb = globalThis.indexedDB) {
  const open = () =>
    new Promise((ok, fail) => {
      const req = idb.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
      req.onsuccess = () => ok(req.result);
      req.onerror = () => fail(req.error);
    });
  const run = async (mode, fn) => {
    const db = await open();
    return new Promise((ok, fail) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => ok(req?.result ?? null);
      tx.onerror = tx.onabort = () => fail(tx.error); // a full store can abort at the commit, with no error event
    });
  };
  return {
    put: (row) => run('readwrite', (s) => s.put(row)).then(() => undefined),
    get: (id) => run('readonly', (s) => s.get(id)).then((r) => r ?? null),
    all: () => run('readonly', (s) => s.getAll()),
    remove: (id) => run('readwrite', (s) => s.delete(id)).then(() => undefined),
  };
}

export class History {
  constructor(backend) {
    this.db = backend;
  }

  /** Keep a ride. @param {{startedAt: number, sum: object, samples: object[], extra?: object}} r */
  async save({ startedAt, sum, samples, extra = {} }) {
    await this.db.put({ id: startedAt, sum, samples, ...extra });
  }

  /** The rides, newest first, without their samples. Discarded ones are left out: nothing counts or compares with them. */
  async list() {
    return (await this.both()).kept;
  }

  /** The rides kept and the ones discarded this week, each newest first, without their samples. */
  async both() {
    const rows = (await this.db.all()).map(({ id, sum, discarded }) => ({ id, sum, ...(discarded && { discarded }) })).sort((a, b) => b.id - a.id);
    return { kept: rows.filter((r) => !r.discarded), gone: rows.filter((r) => r.discarded) };
  }

  /**
   * Discard a ride: out of everything now, off the phone a week later (purge).
   * @param {number} id @param {number|null} at null puts it back
   * @param {object[]} [talk] its part of the coach's report (talk-log.js), for a ride kept before rides had their own
   */
  async discard(id, at, talk = []) {
    const { discarded, ...row } = (await this.db.get(id)) ?? {};
    if (row.id) await this.db.put({ ...row, talk: row.talk?.length ? row.talk : talk, ...(at && { discarded: at }) });
  }

  /** Take a ride off the phone at once. @param {number} id */
  async remove(id) {
    await this.db.remove(id);
  }

  /** Delete what was discarded more than a week ago. @param {number} now */
  async purge(now) {
    for (const r of await this.db.all()) if (r.discarded && now - r.discarded > GONE_MS) await this.db.remove(r.id);
  }

  /** One ride, whole, or null. @param {number} id */
  async get(id) {
    return this.db.get(id);
  }
}

/** One line for the list: "Fri, Dec 18 · Moderate ride (feels 3–4 of 10) · Load 53 · 60:00 · 60 steady minutes · brisk group-ride pace · 33 min in Z3, tempo". @param {{id: number, sum: object}} r @param {string} [timeZone] */
export function listLine({ id, sum }, timeZone) {
  const day = dayLabel(id, timeZone, { weekday: true });
  const load = Number.isFinite(sum.tss) ? `Load ${sum.tss}` : sum.hrLoad ? `Load ${sum.hrLoad.value}` : null;
  const v = sum.verdict;
  // F-39: the plain effort word on its basis leads, so easy and hard rides tell apart at a glance; then load and
  // time, the title, what it trained in plain words, zone detail last, the summary headline's own parts
  if (v?.label) return [day, `${v.word} (${v.basis})`, load, sum.moving, listTitle(sum.title), v.what, v.zone].filter(Boolean).join(' · ');
  // a ride saved before plain verdicts: its word with what it rests on (F-20), or the plain effort word before verdicts
  const verdict = v ? `${v.word} (${v.basis})` : sum.effort;
  return [day, listTitle(sum.title), sum.moving, load, verdict].filter(Boolean).join(' · ');
}
