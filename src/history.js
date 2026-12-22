/**
 * Ride history (research backlog T3): every real ride kept on the phone, so
 * any past summary can be reopened, and the raw seconds are there for a FIT
 * export later. IndexedDB, since an hour of 1 Hz samples is too big for
 * localStorage; a memory backend stands in for tests.
 */

import { listTitle } from './titles.js';
import { dayLabel } from './format.js';
import { kindOf } from './ride-kind.js';

const DB = 'domestique-history';
const STORE = 'rides';

/** Every ride with a reading in it, however short: a short one is kept as a test (ride-kind.js). A demo never is. @param {{demo: boolean, movingMs: number}} r */
export const shouldKeep = ({ demo, movingMs }) => !demo && movingMs > 0;

/** In-memory backend with the same shape as the IndexedDB one. */
export function memoryBackend() {
  const rows = new Map();
  return {
    put: async (row) => void rows.set(row.id, structuredClone(row)),
    get: async (id) => (rows.has(id) ? structuredClone(rows.get(id)) : null),
    all: async () => [...rows.values()].map((r) => structuredClone(r)),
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
      tx.onerror = () => fail(tx.error);
    });
  };
  return {
    put: (row) => run('readwrite', (s) => s.put(row)).then(() => undefined),
    get: (id) => run('readonly', (s) => s.get(id)).then((r) => r ?? null),
    all: () => run('readonly', (s) => s.getAll()),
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

  /** The rides, newest first, without their samples; kind: test or ride (ride-kind.js). */
  async list() {
    const rows = await this.db.all();
    return rows.map((r) => ({ id: r.id, sum: r.sum, kind: kindOf(r) })).sort((a, b) => b.id - a.id);
  }

  /** The rider says what a ride was. @param {number} id @param {'test'|'ride'} kind */
  async setKind(id, kind) {
    const row = await this.db.get(id);
    if (row) await this.db.put({ ...row, kind });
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
