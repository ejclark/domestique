/**
 * The one door to what the apps save (ADR 0065); saved-keys.js lists the names. Two shelves:
 *
 * - `phone` and `tab`: small values, read and written at once. They are the browser's localStorage and sessionStorage by
 *   another name, method for method, so a Map-backed stand-in works for tests and an older page finds what a newer one wrote.
 * - `records(kind)`: what the rider collects, a row each: `{ id, changed, discarded?, ...its own fields }`. Always awaited,
 *   so the same calls can one day be answered by a server too.
 */
import { K, kindOf, mayTravel } from './saved-keys.js';
import { bringUp, formOf } from './form.js';

export { K, kindOf, mayTravel };

/** The browser's own store, looked up at each call: tests put one in place late, and a blocked one throws where it is used, not where it is named. */
const shelf = (name, told = []) => ({
  getItem: (k) => globalThis[name]?.getItem(k) ?? null,
  setItem: (k, v) => {
    if (!globalThis[name]) throw new Error(`no ${name} here`);
    const news = told.includes(k) && globalThis[name].getItem(k) !== v;
    globalThis[name].setItem(k, v);
    if (news) globalThis.dispatchEvent?.(new CustomEvent('domestique:set'));
  },
  removeItem: (k) => globalThis[name]?.removeItem(k),
  key: (i) => globalThis[name]?.key(i) ?? null,
  get length() { return globalThis[name]?.length ?? 0; },
});

/** What stays on the phone until it is taken out. A change to the rider's numbers or lifting setup is told to whoever copies them (home/follow.js). */
export const phone = shelf('localStorage', [K.coach, K.comeback, K.weight, K.strength]);
/** What goes when the tab closes. */
export const tab = shelf('sessionStorage');

/**
 * Where each kind of row lives: a database of its own, always at version 1. An older page asks for version 1, so raising
 * one would lock it out after a rollback; a new kind gets a new database instead. steps: how older rows are brought up to
 * today's form (form.js); none yet.
 */
const KINDS = {
  ride: { db: 'domestique-history', store: 'rides', steps: [] },
  lift: { db: 'domestique-lifts', store: 'lifts', steps: [] },
};

/** When a row last changed. A row from before `changed`, or discarded since by an older page, says so by its id or its discard. @param {{id: number, changed?: number, discarded?: number}} row */
export const changedAt = (row) => Math.max(row.changed ?? (Number(row.id) || 0), row.discarded ?? 0);
/** The time for a new change: now, but always after the last one, also when the phone's clock was set back. @param {number} [was] @param {number} [now] */
export const changeTime = (was = 0, now = Date.now()) => Math.max(now, was + 1);

/** Rows held in memory, for tests: the same calls as IndexedDB's. */
export function memoryRows() {
  const rows = new Map();
  return {
    put: async (row) => void rows.set(row.id, structuredClone(row)),
    get: async (id) => (rows.has(id) ? structuredClone(rows.get(id)) : null),
    all: async () => [...rows.values()].map((r) => structuredClone(r)),
    ids: async () => [...rows.keys()],
    remove: async (id) => void rows.delete(id),
  };
}

/** How long the browser's store may stay silent before it is asked again, and how often in all. */
const ASK_AGAIN_MS = 1500, MOST_ASKS = 6;

/** Rows in the phone's IndexedDB. @param {{db: string, store: string}} at @param {IDBFactory} [idb] */
export function idbRows({ db: name, store, durability = 'default' }, idb = globalThis.indexedDB) {
  const open = () =>
    new Promise((ok, fail) => {
      let settled = false;
      const once = (then) => { const first = !settled; settled = true; clearInterval(again); if (first) then(); return first; };
      const ask = () => {
        const req = idb.open(name, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(store, { keyPath: 'id' });
        req.onsuccess = () => { if (!once(() => ok(req.result))) req.result.close?.(); };
        req.onerror = () => once(() => fail(req.error));
      };
      // right after its data was cleared, Chrome now and then never answers the first ask: the sign-in page stayed empty for good (3 of 28 tries, Dec 30)
      let asks = 1;
      const again = setInterval(() => { if ((asks += 1) > MOST_ASKS) clearInterval(again); else ask(); }, ASK_AGAIN_MS);
      ask();
    });
  const run = async (mode, fn) => {
    const db = await open();
    try {
      return await new Promise((ok, fail) => {
        const tx = db.transaction(store, mode, { durability });
        const req = fn(tx.objectStore(store));
        tx.oncomplete = () => ok(req?.result ?? null);
        tx.onerror = tx.onabort = () => fail(tx.error); // a full store can abort at the commit, with no error event
      });
    } finally {
      db.close?.(); // never held: another page may need it to itself
    }
  };
  return {
    put: (row) => run('readwrite', (s) => s.put(row)).then(() => undefined),
    get: (id) => run('readonly', (s) => s.get(id)).then((r) => r ?? null),
    all: () => run('readonly', (s) => s.getAll()),
    ids: () => run('readonly', (s) => s.getAllKeys()),
    remove: (id) => run('readwrite', (s) => s.delete(id)).then(() => undefined),
  };
}

/**
 * Lines said to a coach, on the disk the moment they are heard (words-safe.js): the browser writes localStorage out in its own time, up to half a minute later, and loses it if it is killed
 * before (ADR 0120). A copy in passing, not a record: a line leaves it once it has gone, or after a day. Null where the browser keeps none.
 */
export function saidRows() {
  try { return globalThis.indexedDB ? idbRows({ db: 'domestique-said', store: 'said', durability: 'strict' }) : null; } catch { return null; }
}

/**
 * The rows of one kind, or null where the browser keeps none (private browsing in some, storage blocked). `put` marks when.
 * @param {'ride'|'lift'} kind @param {{rows?: object, now?: () => number}} [o] rows: memoryRows() in tests
 */
export function records(kind, { rows, now = Date.now } = {}) {
  const at = KINDS[kind];
  if (!at) throw new Error(`no such record: ${kind}`);
  let kept = rows;
  try {
    kept ??= globalThis.indexedDB ? idbRows(at) : null;
  } catch {
    kept = null; // blocked outright
  }
  if (!kept) return null;
  const up = (row) => bringUp(row, at.steps);
  const get = async (id) => up(await kept.get(id));
  const all = async () => (await kept.all()).map(up);
  return {
    remove: kept.remove,
    /** Which there are, also where one of them can't be read. @returns {Promise<number[]>} */
    ids: kept.ids,
    get,
    all,
    /** readable(), below. */
    readable: () => readable({ all, ids: kept.ids, get }),
    /** @param {{id: number}} row @param {{changed?: number, came?: boolean}} [o] changed: when it did, for a row that comes from elsewhere; came: it is the home's own copy, so it needn't go back @returns {Promise<object>} the row as kept */
    async put(row, { changed, came = false } = {}) {
      const marked = { ...row, form: Math.max(row.form ?? 1, formOf(at.steps)), changed: changed ?? changeTime(row.changed, now()) };
      await kept.put(marked);
      globalThis.dispatchEvent?.(new CustomEvent('domestique:kept', { detail: { came } })); // the home online copies it once nothing is under way (home/follow.js)
      return marked;
    },
  };
}

/**
 * Every row that can be read. The browser fails the whole list for one that can't: then each is read by itself. Whoever writes a row
 * because it isn't in here must look at `unread` first. @param {{all: Function, ids: Function, get: Function}} rows records() or what is under it
 * @returns {Promise<{rows: object[], unread: number}>} unread: how many are there and can't be read
 */
export async function readable({ all, ids, get }) {
  try {
    return { rows: await all(), unread: 0 };
  } catch {
    const rows = [];
    let unread = 0;
    for (const id of await ids()) {
      try {
        const row = await get(id);
        if (row) rows.push(row);
      } catch {
        unread += 1;
      }
    }
    return { rows, unread };
  }
}
