/**
 * One link for everyone (ADR 0057): the bare address opens the front door for someone this phone doesn't know, and the
 * ride page for a rider. Known is what the ride page already means by it (start-steps.js entryOf): a strap or pedals once
 * paired, a number of their own, or setup begun. Any page, query or hash in the address was asked for, so it is left alone,
 * and so is a link followed from another page of this site (Today's "Ride page"): only an arrival from outside is a first visit.
 */
import { ENTRY_KEY, entryOf, knownDevice } from '../start-steps.js';
import { ownNumbers } from '../preflight.js';

/** Signs of someone already using it: a ride left open, a key for the coach. */
const STARTED = ['ride-coach:current-log', 'ride-coach:claude'];

/** What apps add to a link when it is shared: not something the visitor asked for. */
const TRACKING = /^(utm_\w+|fbclid|gclid|igshid|igsh|si)$/;
export const asked = (search) => [...new URLSearchParams(search).keys()].some((k) => !TRACKING.test(k));

/** @param {{storage: Storage, path?: string, search?: string, hash?: string, site?: string, referrer?: string}} o @returns {boolean} */
export function toFrontDoor({ storage, path = '/', search = '', hash = '', site = '', referrer = '' }) {
  if (asked(search) || hash || !path.endsWith('/')) return false;
  if (site && referrer.startsWith(site)) return false;
  try {
    if (STARTED.some((k) => storage.getItem(k))) return false;
    const own = ownNumbers(storage);
    return entryOf({ choice: storage.getItem(ENTRY_KEY), known: knownDevice(storage), own: own.power || own.hr }) === 'choose';
  } catch {
    return false; // no storage to read: the ride page still works
  }
}

if (globalThis.document?.getElementById('show-ride')
  && toFrontDoor({ storage: localStorage, path: location.pathname, search: location.search, hash: location.hash, site: new URL('.', location.href).href, referrer: document.referrer })) {
  document.documentElement.style.visibility = 'hidden'; // no flash of a screen they are leaving, and nothing on it to tap
  location.replace('apps.html');
}
