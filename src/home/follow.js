/**
 * On every page with rides or lifts (ADR 0067): once signed in, copies what is finished, a few seconds after the page opens and
 * after each save, and again when the page is looked at after a while. Signed out, or with no home yet, it does nothing at all:
 * the code that copies isn't even loaded. Also fills the page's one line about it, wherever that has a `data-home` place.
 */
import { WHERE } from './where.js';
import { K, phone, records } from '../saved.js';
import { asker, markOf, signedIn, sync } from './sync.js';
import { RideLog } from '../ride-log.js';

/** Long enough for the page to have drawn and said what is under way, or for a save's own work to end. */
const SOON = 4000;
/** Looked at again: ask for news when the last answer is older than this. */
const STALE = 10 * 60_000;

/** Is a ride or lift under way: on this page, or left open on the phone? */
export function busyNow(doc, storage) {
  const lifting = doc.documentElement?.dataset.ready === 'strength' && doc.getElementById('live')?.hidden === false;
  return doc.body?.dataset.riding === 'true' || lifting || Boolean(storage.getItem(K.liftOpen)) || Boolean(RideLog.waiting(storage));
}

/** The page's line, or null for none. @param {{home: string|null}} where @param {object|null} me signedIn() @param {{at: number|null}} mark */
export function homeLine(where, me, mark, now = Date.now()) {
  if (!where.home) return null;
  if (!me) return 'Only on this device. Keep a copy on all of yours';
  if (!mark.at) return 'Copying to all your devices';
  const min = Math.floor((now - mark.at) / 60_000);
  return `On all your devices, checked ${min < 1 ? 'just now' : min < 60 ? `${min} min ago` : min < 48 * 60 ? `${Math.floor(min / 60)} h ago` : `${Math.floor(min / 1440)} days ago`}`;
}

let going = null;
/** One round at a time, across this browser's tabs too. @returns {Promise<{did: string, sent?: number, got?: number, why?: string}>} */
export function copyNow({ doc = document, storage = phone, where = WHERE } = {}) {
  going ??= (async () => {
    const me = signedIn(storage);
    if (!where.home || !me) return { did: 'nothing' };
    if (busyNow(doc, storage)) return { did: 'stopped', sent: 0, got: 0 };
    const rows = { ride: records('ride'), lift: records('lift') };
    const { rideCame, liftCame } = await import('./arrive.js');
    const run = async () => {
      const came = [];
      const r = await sync({
        ask: asker(where.home, me.token), storage, person: me.person, rows,
        busy: () => doc.body?.dataset.riding === 'true' || busyNowCheap(doc, storage) || signedIn(storage)?.token !== me.token,
        came: (kind, row, had) => came.push([kind, row, had]),
      });
      const kept = came.some(([k]) => k === 'ride') ? (await rows.ride.all()).filter((x) => !x.discarded) : [];
      for (const [kind, row, had] of came) {
        if (kind === 'lift') liftCame(storage, row);
        else rideCame(storage, row, had, kept.filter((x) => x.id !== row.id).map((x) => x.sum ?? {}));
      }
      if (r.did === 'signed-out' && signedIn(storage)?.token === me.token) storage.removeItem(K.homeSignIn);
      if (came.length) dispatchEvent(new CustomEvent('domestique:came'));
      return r;
    };
    return navigator.locks ? navigator.locks.request('domestique-home', run) : run();
  })().catch((err) => ({ did: 'later', why: String(err?.message ?? err) })).finally(() => { going = null; });
  return going;
}
/** Asked before each row, so without reading a whole ride's log. */
const busyNowCheap = (doc, storage) => Boolean(storage.getItem(K.liftOpen)) || (doc.documentElement?.dataset.ready === 'strength' && doc.getElementById('live')?.hidden === false);

/** Fill the page's line. */
export function drawLine(doc = document, storage = phone, where = WHERE) {
  const me = signedIn(storage);
  const line = homeLine(where, me, markOf(storage, me?.person));
  for (const at of doc.querySelectorAll('[data-home]')) {
    at.hidden = !line;
    if (!line) continue;
    const a = doc.createElement('a');
    a.href = 'devices.html';
    a.textContent = line;
    at.replaceChildren(a);
  }
}

if (globalThis.document?.querySelector && WHERE.home) {
  let timer = null;
  const soon = () => {
    if (going || !signedIn(phone)) return;
    clearTimeout(timer);
    timer = setTimeout(() => copyNow().then(() => drawLine()), SOON);
  };
  drawLine();
  soon();
  addEventListener('domestique:kept', soon);
  document.addEventListener('visibilitychange', () => {
    const me = signedIn(phone);
    if (me && document.visibilityState === 'visible' && Date.now() - (markOf(phone, me.person).at ?? 0) > STALE) soon();
  });
}
