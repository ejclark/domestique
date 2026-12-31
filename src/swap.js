/**
 * A newer version picked up in the middle of a ride (ADR 0061). Eric rides on a call, says what is wrong, and the fix goes live
 * while he pedals; the next time he pauses, the pause screen offers it. Taking it loads the page again, and the same ride
 * is back in the same second of the same interval, still paused.
 *
 * The ride itself is in the phone's store already (ride-log.js), written and read back before the page goes. This adds a note, for
 * this tab only, that says to come straight back, with what a closed page would lose: hush and the microphone, or a practice ride
 * whole, which is never saved. The note is read once: if coming back fails, the next opening shows the ride with Resume, as after
 * any closed page (ADR 0052). Pure: storage and the network come in; app.js wires it, update-note.js looks and offers.
 */
import { normal, strip } from './talk.js';
import { K } from './saved-keys.js';

export const SWAP_KEY = K.swap;
/** The ride's own page (ADR 0057: the base address is the list of apps). It is loaded again where it stands, never by the base address. */
export const RIDE_PAGE = 'ride.html';
/** A note older than this is from a swap that never finished: the ride waits to be resumed instead. */
export const BACK_WITHIN_MS = 15 * 60000;

/**
 * Leave the note, just before the page loads again.
 * @param {Storage} session @param {{from: string, now: number, hushed: boolean, mic: boolean, talk?: object|null, practice?: object|null}} o
 *   from: the version left; talk: what was said so far (talk-session.js keep); practice: a practice ride whole ({ data, source, plan, played }), because its log is never stored
 * @returns {boolean} false when it couldn't be kept, and then the page must stay
 */
export function leave(session, { from, now, hushed, mic, talk = null, practice = null }) {
  try {
    const note = JSON.stringify({ from, at: now, hushed, mic, talk, practice });
    session.setItem(SWAP_KEY, note);
    return session.getItem(SWAP_KEY) === note;
  } catch {
    return false; // no room, or no storage
  }
}

/** He rode on while the new version was still loading: no page comes, and nothing waits for one. @param {Storage} session @param {{stop: () => void}} win */
export function stayHere(session, win) {
  win.stop();
  session.removeItem(SWAP_KEY);
}

/** Read the note, once. @param {Storage} session @param {number} now @returns {{from: string, at: number, hushed: boolean, mic: boolean, talk: object|null, practice: object|null}|null} */
export function arrive(session, now) {
  try {
    const note = session.getItem(SWAP_KEY);
    session.removeItem(SWAP_KEY);
    const was = JSON.parse(note ?? 'null');
    const good = was && typeof was.from === 'string' && now - was.at < BACK_WITHIN_MS && (!was.practice || Array.isArray(was.practice.data?.samples));
    return good ? was : null;
  } catch {
    return null;
  }
}

const NAMED = [/<(?:script|link)\b[^>]*?(?:src|href)="([^":]+\.(?:js|css)(?:\?[^"]*)?)"/g, /\b(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g];

/**
 * Is the whole of this version there to be loaded? version.json can be ahead of the pages, and a file can be missing or a signal
 * lost halfway. Every file the ride page loads is fetched before the version is offered; the service worker (sw.js) keeps each
 * one, so the page can open on them even if the signal goes just then.
 * @param {string} sha the version version.json names
 * @param {{fetchImpl: (url: string, o?: object) => Promise<Response>, base: string, settled?: (urls: string[]) => Promise<void>}} o base: this page's
 *   address; settled: resolves once the phone holds these files (onPhone)
 * @returns {Promise<boolean>}
 */
export async function wholeVersion(sha, { fetchImpl, base, settled = async () => {} }) {
  const seen = new Set();
  const get = async (url) => {
    if (seen.has(url)) return;
    seen.add(url);
    const res = await fetchImpl(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const text = await res.text();
    // asked for by a name of its own, so a half-fetched version never takes the place of the page kept for no signal
    if (seen.size === 1 && !text.includes(`?v=${sha}"`)) throw new Error('still the old page');
    if (/\.css(\?|$)/.test(url)) return;
    const names = NAMED.flatMap((re) => [...text.matchAll(re)].map((m) => m[1]));
    await Promise.all(names.map((n) => get(new URL(n, url).href)));
  };
  try {
    await get(new URL(`${RIDE_PAGE}?whole=${sha}`, base).href);
    await fetchImpl(new URL(RIDE_PAGE, base).href, { cache: 'no-cache' }); // now that the rest is there, the page itself, by the name it will be opened by
    await settled([...seen, new URL(RIDE_PAGE, base).href]);
    return true;
  } catch {
    return false; // not all there yet: the next look tries again
  }
}

/** The service worker hands a file over before it has stored it: give it a few seconds to have them all. @param {string[]} urls */
export async function onPhone(urls, { store = globalThis.caches, controlled = Boolean(globalThis.navigator?.serviceWorker?.controller), wait = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  if (!store || !controlled) return; // no worker, nothing to wait for
  for (let i = 0; i < 20; i++) {
    if ((await Promise.all(urls.map((u) => store.match(u)))).every(Boolean)) return;
    await wait(250);
  }
}

const UPDATE = /^(update( (it|this|the app|the page|domestique))?|(install|take|get|do|load|run) the (update|new version|newer version)|put the (update|new version) in)$/;
/** "Update", "coach, update now", "take the update". Whole lines with the word itself, so "do it" to someone in the room changes nothing. @param {string} text */
export const wantsUpdate = (text) => UPDATE.test(strip(normal(text)));

/** Said once a version, over the pause. What to say stands in the middle: the end of a line can come back through the microphone. */
export const READY_SAID = 'A newer version is ready. Say update, or tap it, and you come back to this spot.';
/** On the button. @param {boolean} hears is the microphone on? */
export const readyShown = (hears) => ['New version ready', `Tap${hears ? ' or say “update”' : ' to put it in'}. You come back here, still paused.`];
/** The ride couldn't be written down, so the page stays as it is. */
export const NO_ROOM = ['Can’t update during this ride', 'This phone has no room to keep it safe. Finish it first.'];
/** Back on the new version, in the same place on the screen. */
export const BACK_SHOWN = ['Updated', 'Same spot, still paused. Tap Resume to go on.'];
/** Back on the new version, which no longer has this workout as it was (ride-place.js knownPlace). */
export const CHANGED_SHOWN = ['Updated', 'This workout changed, so it’s a free ride now. Nothing is lost.'];
export const CHANGED_SAID = 'This workout changed in the new version, so it goes on as a free ride.';
/** Back on the old one. When the new one is there after all, it is offered again. */
export const FAILED_SHOWN = ['The new version didn’t load', 'Nothing was lost. This is the one you had.'];

/**
 * What the coach says on coming back. @param {{changed: boolean, place: string, sensors: string}} o place: where the ride stands
 * (ride-place.js placeSaid); sensors: which ones need a tap (sensorsSaid)
 */
export const backSaid = ({ changed, place, sensors }) => [changed ? 'Updated, and still paused.' : 'The new version did not load, so this is the one you had. Nothing was lost.', place, sensors, 'Then tap Resume.'].filter(Boolean).join(' ').replace(/(paused|lost)\. Then tap/, '$1. Tap');
