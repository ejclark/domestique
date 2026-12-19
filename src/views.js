/**
 * Ride views (Eric, Dec 18: one glance view, one view for everything
 * else, one for experiments):
 * - focus: the trace and plan on one screen, nothing to scroll
 * - all (shown as "Workout"): the lanes, then the ride's story in one scroll:
 *   interval by interval, the last 10 minutes, time in zones, ride totals.
 *   Focus keeps the trace, the workout card and the controls.
 * - lab: the experiments, their switches and readouts
 *
 * Switch with the pills in the ride bar or by swiping sideways on the
 * ride screen (not on the dial, which drags). The choice is remembered.
 */

export const VIEWS = ['focus', 'all', 'lab'];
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
    if (body.dataset.view === view) return;
    body.dataset.view = view;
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
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) set(neighbor(body.dataset.view, dx < 0 ? 1 : -1));
  });
  set(storage.getItem(KEY) ?? 'focus');
  return set;
}
