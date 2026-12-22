/**
 * Ride views, each answering one rider question (charters: src/view-charters.js;
 * Eric, Dec 19 10:34-10:42 PM: "a more explicit purpose defined for each view",
 * "one view should revolve around the workout", "one view should be raw data"):
 * - focus: what do I do this second? (a rest turns it into the rest view, rest-view.js)
 * - all (shown as "Workout"): how is this workout going, and what's left?
 * - data: every number, raw: the lanes, zone times, ride so far
 * - lab: the experiments, their switches and readouts
 * - focus ("Bars"), lap ("Loop"): one-screen glance views drawn from one model (glance.js)
 * - overview, pwr, heart, dial: one-screen views built from the clusters (cluster-views.js)
 * - riders: who is working how hard on a group ride; riding alone, swipes pass it by
 *
 * "Focus" is a setting a view has, not one view (Eric, Dec 21: "by making
 * focus a feature, the view becomes generic"): a view whose charter says
 * focus: true fits one screen with no scrolling; body[data-fit="one"] says so.
 *
 * Workout and Data share the scrolling layout (body[data-view="all"]); which
 * of them is showing is body[data-lens] ("workout" or "data"), and
 * view-charters.css shows each one's own sections.
 *
 * Switch with the pills in the ride bar or by swiping sideways on the
 * ride screen (not on the dial, which drags). The choice is remembered.
 */

import { CHARTERS } from './view-charters.js';
import { K } from './saved.js';

/** In swipe order; the first is what a new phone opens on (Eric, Dec 22: Overview in place of Bars, which is one swipe on). */
export const VIEWS = ['overview', 'focus', 'pwr', 'heart', 'dial', 'riders', 'lap', 'power', 'all', 'data', 'lab'];
/** Views drawn in the one-screen layout as its lenses: the glance drawings, the Power trial and the cluster views. */
const FOCUS_LENSES = ['dial', 'riders', 'lap', 'power', 'overview', 'pwr', 'heart'];
const KEY = K.view;
/** Set once the phone has been moved to the new first view, so a rider who then picks Bars keeps it. */
const MOVED_KEY = K.viewFirst;
const SWIPE_PX = 60;

/**
 * The view one swipe away.
 * @param {string} view
 * @param {1|-1} dir 1 = next (swipe left), -1 = previous
 * @param {boolean} [group] a group ride is on, so Riders is one of the views
 * @returns {string}
 */
export function neighbor(view, dir, group = false) {
  const list = VIEWS.filter((v) => group || v !== 'riders' || v === view);
  const i = Math.max(0, list.indexOf(view));
  return list[Math.min(list.length - 1, Math.max(0, i + dir))];
}

/**
 * The view a phone opens on: the one last used, except that a phone still on Bars from when Bars was first is moved to the
 * new first view, once.
 * @param {Storage} storage
 */
export function firstView(storage) {
  const kept = storage.getItem(KEY);
  const moved = storage.getItem(MOVED_KEY) === VIEWS[0];
  storage.setItem(MOVED_KEY, VIEWS[0]);
  return !kept || (kept === 'focus' && !moved) ? VIEWS[0] : kept;
}

/**
 * Wire the view pills and swipes.
 * @param {Storage} storage
 * @returns {(view: string) => void} set the view
 */
export function setupViews(storage) {
  const body = document.body;
  const pills = document.querySelectorAll('[data-view-pill]');
  const main = document.querySelector('main.ride');
  /** The view showing now (Data and Track are lenses of a shared layout). */
  const current = () => (body.dataset.lens === 'data' || FOCUS_LENSES.includes(body.dataset.lens) ? body.dataset.lens : body.dataset.view);
  const beside = (view, dir) => neighbor(view, dir, body.dataset.group === 'on');
  /** Say on each arrow where it goes; again when a group ride starts or ends, because Riders comes and goes. */
  const nameSteps = (view) => steps.forEach((b) => {
    const to = beside(view, Number(b.dataset.viewStep));
    b.disabled = to === view; // the ends stop, as swipes do
    b.setAttribute('aria-label', to === view ? 'No more views this way' : `${Number(b.dataset.viewStep) < 0 ? 'Previous' : 'Next'} view: ${CHARTERS[to]?.pill ?? to}`);
  });
  globalThis.addEventListener?.('ride-group', () => nameSteps(current()));
  const set = (view) => {
    if (!VIEWS.includes(view)) view = 'all';
    // a view shares a layout and differs by lens: Data is the scrolling layout's data lens; the
    // one-screen views are lenses of the one-screen layout (glance.css, cluster-view.css)
    const layout = view === 'data' ? 'all' : FOCUS_LENSES.includes(view) ? 'focus' : view;
    const lens = view === 'data' ? 'data' : view === 'all' ? 'workout' : FOCUS_LENSES.includes(view) ? view : '';
    if (body.dataset.view === layout && (body.dataset.lens ?? '') === lens) return;
    body.dataset.view = layout;
    body.dataset.lens = lens;
    body.dataset.fit = CHARTERS[view]?.focus ? 'one' : '';
    if (view !== 'riders') storage.setItem(KEY, view); // the next ride may be alone, so it never opens on Riders
    pills.forEach((p) => p.setAttribute('aria-selected', String(p.dataset.viewPill === view)));
    nameSteps(view);
    if (main) main.scrollTop = 0; // each view opens at its top
    main?.classList.remove('view-enter');
    void main?.offsetWidth; // restart the entrance animation
    main?.classList.add('view-enter');
    globalThis.dispatchEvent?.(new Event('ride-view')); // views that draw on demand draw now, not a second later
  };
  pills.forEach((p) => p.addEventListener('click', () => set(p.dataset.viewPill)));
  // the arrows beside the name step one view, as a swipe does, and say where they go
  const steps = document.querySelectorAll('[data-view-step]');
  steps.forEach((b) => b.addEventListener('click', () => set(beside(current(), Number(b.dataset.viewStep)))));
  // Data's live row goes back to the first view, where the step and its target are
  document.getElementById('story')?.addEventListener('click', (e) => {
    if (e.target.closest?.('[data-state="now"]')) set(VIEWS[0]);
  });
  let start = null;
  main?.addEventListener('pointerdown', (e) => {
    start = e.target.closest?.('.gauge, button') ? null : { x: e.clientX, y: e.clientY };
  });
  main?.addEventListener('pointerup', (e) => {
    if (!start || body.dataset.riding !== 'true') return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) set(beside(current(), dx < 0 ? 1 : -1));
  });
  set(firstView(storage));
  return set;
}
