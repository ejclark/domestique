/**
 * Every lifting screen has a place in the address (strength.html#week), so the browser's Back, a refresh, a bookmark and a link
 * all work, the way the ride page's own pages do (start-pages.js): nothing is loaded again, and each step in is marked `inside`,
 * so a screen's own Close is the same step back as the browser's.
 *
 * A whole workout is one place. Its sets and rests are moved on by the clock and by what is done, never by the address, so Back
 * can leave the workout but can't step from a rest into the set before it: no logged set is ever undone by it.
 * An address names a screen and nothing else: no weight, set or note is ever in one, so a link shows its reader their own.
 * Where there is no address bar (tests), the same steps are kept in a list.
 */
import { moveFor } from './technique.js';
import { teaches } from './position.js';
import { backTo, letGo, spotLeft } from './spot.js';

/** Each place but the start screen (no hash), a lift's how-to (#how-goblet-squat), a lift large on a phone's first screen (#lift-db-bench) and the practice of its position (#position-split-squat). */
export const PLACES = ['plan', 'workout', 'demo', 'done', 'week', 'settings', 'usual', 'progress', 'measure', 'body', 'gear'];
const HOW = 'how-';
export const howHash = (id) => `#${HOW}${id}`;
const LIFT = 'lift-';
/** One of today's lifts, large on the first screen of a phone (front.js). */
export const liftHash = (id) => `#${LIFT}${id}`;
const POSITION = 'position-';
export const positionHash = (id) => `#${POSITION}${id}`;

/** The place an address names; the start screen for one that was made up or is no longer there. @param {string} hash @returns {{name: string, lift: string|null}} */
export function placeOf(hash) {
  const key = String(hash ?? '').replace(/^#/, '');
  if (key.startsWith(HOW) && /^[a-z0-9-]+$/.test(key) && moveFor(key.slice(HOW.length))?.cards) return { name: 'how', lift: key.slice(HOW.length) };
  if (key.startsWith(LIFT) && /^[a-z0-9-]+$/.test(key) && moveFor(key.slice(LIFT.length))) return { name: 'lift', lift: key.slice(LIFT.length) };
  if (key.startsWith(POSITION) && teaches(key.slice(POSITION.length))) return { name: 'position', lift: key.slice(POSITION.length) };
  return { name: PLACES.includes(key) ? key : 'start', lift: null };
}

/**
 * The place shown for the one asked for. A workout with a set begun is never left behind another screen, only behind the start
 * screen, which has the way back in; and a workout, a made-up one or a summary is only shown where there is one.
 * @param {string} name @param {{run: 'ready'|'on'|'demo'|null, done: boolean}} is run: before its first set, under way, the made-up one; done: a summary to show
 */
export function placeFor(name, { run, done }) {
  if (['start', 'plan', 'how', 'lift'].includes(name)) return name;
  if (run === 'on') return 'workout';
  if (name === 'workout') return run === 'ready' ? name : 'start';
  return name === 'done' && !done ? 'start' : name;
}

const list = [{ hash: '', state: null }]; // the steps, with no address bar
const bar = () => (globalThis.location && globalThis.history ? globalThis : null);
/** The address now, as '#week' or ''. */
export const here = () => (bar() ? location.hash : list.at(-1).hash);
/** What the step this place was reached by keeps. */
export const stateHere = () => (bar() ? history.state : list.at(-1).state);

const looks = [];
/** Called at every change of place, in the order they were added. @param {() => void} fn */
export const onPlace = (fn) => looks.push(fn);
export const look = () => { for (const fn of [...looks]) fn(); settle(); };
globalThis.addEventListener?.('hashchange', look);

/**
 * Where Back is to land is kept with the step that is left (spot.js), so it is still there after the page has loaded again. Here it is taken up, once.
 */
let toTop = false;
const note = (state) => history.replaceState(state, '', here() || `${location.pathname}${location.search}`);
export function settle() {
  const { spot, ...rest } = stateHere() ?? {};
  if (!spot) return;
  if (bar()) { note(rest); history.scrollRestoration = 'auto'; } else list.at(-1).state = rest;
  backTo(toTop ? { y: 0 } : spot);
  toTop = false;
}
/** @param {object} spot the step we are at, left from here */
function leaveFrom(spot) {
  const state = { ...stateHere(), spot };
  if (!bar()) return void (list.at(-1).state = state);
  note(state);
  history.scrollRestoration = 'manual'; // for this step alone: Chrome would do it before the screen is back
}

/**
 * To a place. replace: in the stead of the one we are at, so Back doesn't come through it again.
 * @param {string} hash '' is the start screen @param {{replace?: boolean, state?: object, fresh?: boolean}} [o] state: kept with the step; fresh: Back comes to another screen than was left, so to its top
 */
export function go(hash, { replace = false, state = {}, fresh = false } = {}) {
  const b = bar();
  if (hash !== here() || replace) {
    letGo(); toTop = false;
    const { spot, ...was } = (replace && stateHere()) || {};
    if (!replace) leaveFrom(fresh ? { y: 0 } : spotLeft());
    const kept = { ...was, ...(spot && hash === here() && { spot }), ...(!replace && { inside: true }), ...state };
    if (!b) list.splice(replace ? -1 : list.length, replace ? 1 : 0, { hash, state: kept });
    else if (replace) history.replaceState(kept, '', hash || `${location.pathname}${location.search}`);
    else { history.pushState(kept, '', hash || `${location.pathname}${location.search}`); history.scrollRestoration = 'auto'; }
  }
  look();
}

/** Out of a place: the browser's own step back, or the start screen for someone who came straight here. @param {{up?: boolean}} [o] up: to its top, not to where it was left */
export function leave({ up = false } = {}) {
  if (!stateHere()?.inside) return go('', { replace: true });
  toTop = up;
  if (bar()) return history.back(); // hashchange looks
  list.pop();
  look();
}
