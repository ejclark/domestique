/**
 * Ride views, each answering one rider question (charters: src/view-charters.js;
 * Eric, Dec 19 10:34-10:42 PM: "a more explicit purpose defined for each view",
 * "one view should revolve around the workout", "one view should be raw data"):
 * - focus: what do I do this second? (a rest turns it into the rest view, rest-view.js)
 * - all (shown as "Workout"): how is this workout going, and what's left?
 * - data: every number, raw: the lanes, zone times, ride so far
 * - lab: the experiments, their switches and readouts
 *
 * Workout and Data share the scrolling layout (body[data-view="all"]); which
 * of them is showing is body[data-lens] ("workout" or "data"), and
 * view-charters.css shows each one's own sections.
 *
 * Switch with the pills in the ride bar or by swiping sideways on the
 * ride screen (not on the dial, which drags). The choice is remembered.
 */

export const VIEWS = ['focus', 'all', 'data', 'lab'];
const KEY = 'ride-coach:view';
const SWIPE_PX = 60;

/**
 * The view one swipe away.
 * @param {string} view
 * @param {1|-1} dir 1 = next (swipe left), -1 = previous
 * @returns {string}
 */
export function neighbor(view, dir) {
  const i = Math.max(0, VIEWS.indexOf(view));
  return VIEWS[Math.min(VIEWS.length - 1, Math.max(0, i + dir))];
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
  const set = (view) => {
    if (!VIEWS.includes(view)) view = 'all';
    const layout = view === 'data' ? 'all' : view;
    const lens = view === 'data' ? 'data' : view === 'all' ? 'workout' : '';
    if (body.dataset.view === layout && (body.dataset.lens ?? '') === lens) return;
    body.dataset.view = layout;
    body.dataset.lens = lens;
    storage.setItem(KEY, view);
    pills.forEach((p) => p.setAttribute('aria-selected', String(p.dataset.viewPill === view)));
    if (main) main.scrollTop = 0; // each view opens at its top
    main?.classList.remove('view-enter');
    void main?.offsetWidth; // restart the entrance animation
    main?.classList.add('view-enter');
    globalThis.dispatchEvent?.(new Event('ride-view')); // views that draw on demand draw now, not a second later
  };
  pills.forEach((p) => p.addEventListener('click', () => set(p.dataset.viewPill)));
  // Data's live row goes back to Focus, where the step's controls are
  document.getElementById('story')?.addEventListener('click', (e) => {
    if (e.target.closest?.('[data-state="now"]')) set('focus');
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
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) set(neighbor(body.dataset.lens === 'data' ? 'data' : body.dataset.view, dx < 0 ? 1 : -1));
  });
  set(storage.getItem(KEY) ?? 'focus');
  return set;
}
