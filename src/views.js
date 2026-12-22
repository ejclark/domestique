/**
 * Ride views, each answering one rider question (charters: src/view-charters.js;
 * Eric, Dec 19 10:34-10:42 PM: "a more explicit purpose defined for each view",
 * "one view should revolve around the workout", "one view should be raw data"):
 * - focus: what do I do this second? (a rest turns it into the rest view, rest-view.js)
 * - all (shown as "Workout"): how is this workout going, and what's left?
 * - data: every number, raw: the lanes, zone times, ride so far
 * - lab: the last stop, a showcase of the experiments and the views to add (lab-stop.js); the Lab itself is a mode over
 *   every view (lab-state.js, ADR 0064)
 * - power ("Power trial"): an experiment, in the line only while the Lab runs it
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
 * The line is short, and riders add to it (lineOf). Switch with the arrows in the ride bar or by swiping sideways on the
 * ride screen (not on the dial, which drags). The choice is remembered.
 */

import { CHARTERS } from './view-charters.js';
import { loadLab } from './lab-state.js';
import { viewTilesHtml } from './lab-stop.js';

/**
 * Every view in swipe order; the first is what a new phone opens on. Which of them are in a rider's line: lineOf. Heart rate
 * is listed before power, all things equal; on a ride coached by power, lineOf puts power first (Eric, Dec 22).
 */
export const VIEWS = ['overview', 'heart', 'pwr', 'power', 'focus', 'dial', 'riders', 'lap', 'all', 'data', 'lab'];
const POWER_FIRST = ['overview', 'pwr', 'power', 'heart', ...VIEWS.slice(4)];
/**
 * Finished views a rider adds to the line from the Lab stop (ADR 0064). The line itself is short, Overview, Heart
 * rate, Power, Data, Lab, so someone going through it comes to the Lab (Eric, Dec 22: "custom views that people can add over time").
 */
export const ADDABLE = ['focus', 'dial', 'lap', 'all'];
const ADDED_KEY = 'domestique:views-added';
/** Views drawn in the one-screen layout as its lenses: the glance drawings, the Power trial and the cluster views. */
const FOCUS_LENSES = ['dial', 'riders', 'lap', 'power', 'overview', 'pwr', 'heart'];
const KEY = 'ride-coach:view';
/** Set once the phone has been moved to the new first view, so a rider who then picks Bars keeps it. */
const MOVED_KEY = 'ride-coach:view-first';
const SWIPE_PX = 60;

/**
 * The views in the line now. Riders only on a group ride, the Power trial only while the Lab runs it, the ADDABLE ones
 * once added. The view on screen always is, so nobody is stranded on one that left.
 * @param {string} view the one on screen
 * @param {{group?: boolean, trial?: boolean, added?: string[], lead?: 'hr'|'power'}} [has] lead: the number the ride is coached by
 */
export function lineOf(view, { group = false, trial = false, added = [], lead = 'hr' } = {}) {
  const inLine = (v) => (v === 'riders' ? group : v === 'power' ? trial : !ADDABLE.includes(v) || added.includes(v));
  return (lead === 'power' ? POWER_FIRST : VIEWS).filter((v) => v === view || inLine(v));
}

/**
 * The views this phone has added. A phone from before views were added keeps the one it was on, whichever that was: it
 * is what its rider opens on, so it stays in the line without being asked for.
 * @param {Storage} storage @returns {string[]}
 */
export function addedViews(storage) {
  let list = null;
  try { list = JSON.parse(storage.getItem(ADDED_KEY) ?? 'null'); } catch { /* unreadable: as on a new phone */ }
  if (!Array.isArray(list)) {
    list = [storage.getItem(KEY)];
    storage.setItem(ADDED_KEY, JSON.stringify(ADDABLE.filter((v) => list.includes(v))));
  }
  return ADDABLE.filter((v) => list.includes(v));
}

/**
 * The view one swipe away.
 * @param {string} view
 * @param {1|-1} dir 1 = next (swipe left), -1 = previous
 * @param {{group?: boolean, trial?: boolean, added?: string[], lead?: 'hr'|'power'}} [has] what else is in the line (lineOf)
 * @returns {string}
 */
export function neighbor(view, dir, has) {
  const list = lineOf(view, has);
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
  let added = addedViews(storage); // before firstView, which moves a phone on Bars to Overview
  const beside = (view, dir) => neighbor(view, dir, { group: body.dataset.group === 'on', trial: loadLab(storage).trial, added, lead: body.dataset.lead });
  /** Say on each arrow where it goes; again when a group ride starts or ends, because Riders comes and goes. */
  const nameSteps = (view) => steps.forEach((b) => {
    const to = beside(view, Number(b.dataset.viewStep));
    b.disabled = to === view; // the ends stop, as swipes do
    b.setAttribute('aria-label', to === view ? 'No more views this way' : `${Number(b.dataset.viewStep) < 0 ? 'Previous' : 'Next'} view: ${CHARTERS[to]?.pill ?? to}`);
  });
  globalThis.addEventListener?.('ride-group', () => nameSteps(current()));
  globalThis.addEventListener?.('ride-lead', () => nameSteps(current())); // a ride begins, coached by heart rate or by power (app.js)
  // the Lab switched on or off: the Power trial joins or leaves, and a rider who is on it goes to the view it is a trial of
  globalThis.addEventListener?.('ride-lab', () => (current() === 'power' && !loadLab(storage).trial ? set('pwr') : nameSteps(current())));
  // the Lab stop's finished views, each a button that adds it to the line or takes it out
  const shelf = document.getElementById('lab-views');
  if (shelf) shelf.innerHTML = viewTilesHtml(ADDABLE, added);
  shelf?.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-add-view]');
    if (!b) return;
    const v = b.dataset.addView;
    added = ADDABLE.filter((x) => (x === v ? !added.includes(v) : added.includes(x)));
    storage.setItem(ADDED_KEY, JSON.stringify(added));
    b.setAttribute('aria-pressed', String(added.includes(v)));
    nameSteps(current());
  });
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
  const first = firstView(storage);
  set(first === 'power' && !loadLab(storage).trial ? 'pwr' : first);
  return set;
}
