/**
 * The beaker beside the view's name (ADR 0068): it is there only while an experiment runs, and a tap on it or on the name
 * opens the list of what is being tried, in the room between the top row and Pause. Shut by Back, on the screen or the
 * phone, by Escape or by going to another view. Pause and the coach's strip stay where they are, and the coached numbers
 * stay in sight under the list.
 */

const $ = (id) => document.getElementById(id);

/** The rider's numbers in one line; a sensor that gives none is left out. @param {{watts: number|null, hr: number|null}} live */
export const liveLine = (live) => [Number.isFinite(live?.watts) ? `${Math.round(live.watts)} W` : '', Number.isFinite(live?.hr) ? `${Math.round(live.hr)} bpm` : ''].filter(Boolean).join(' \u00b7 ') || 'No sensor reading';

/** Once a second, while the list is open. @param {{watts: number|null, hr: number|null}} live */
export function showLive(live) {
  if (globalThis.document?.body?.dataset?.labList !== 'open') return;
  const el = $('lab-live');
  const text = liveLine(live);
  if (el && el.textContent !== text) el.textContent = text;
}

/** Wire the beaker, the list and the ways out of it. */
export function setupLabList() {
  const btn = $('lab-open');
  const body = document.body;
  if (!btn) return;
  const open = () => body.dataset.labList === 'open';
  const ours = () => globalThis.history?.state?.labList === true;
  let picking = false; // Stamina switched off while on it moves the rider to Power, and the row stays to be switched on again
  const set = (to, popped = false) => {
    if (open() === to) return;
    if (to) globalThis.dispatchEvent?.(new Event('ride-lab-open')); // lab.js draws what is on
    body.dataset.labList = to ? 'open' : 'shut';
    btn.setAttribute('aria-expanded', String(to));
    // a step of its own in the phone's history, so the phone's Back shuts the list and not the ride
    if (to) globalThis.history?.pushState({ ...globalThis.history.state, labList: true }, '');
    else if (popped) return;
    else if (ours() && body.dataset.riding === 'true') globalThis.history.back();
    else if (ours()) globalThis.history.replaceState({ ...globalThis.history.state, labList: undefined }, ''); // the ride is over and its pages move on: no step back under them
  };
  if (ours()) globalThis.history.replaceState({ ...globalThis.history.state, labList: undefined }, ''); // the page came back with the list shut
  btn.addEventListener('click', () => set(!open()));
  $('lab-back')?.addEventListener('click', () => set(false));
  globalThis.addEventListener?.('popstate', () => set(false, true));
  globalThis.addEventListener?.('keydown', (e) => { if (e.key === 'Escape') set(false); });
  $('lab-rows')?.addEventListener('change', () => { picking = true; setTimeout(() => { picking = false; }, 0); }, { capture: true });
  globalThis.addEventListener?.('ride-view', () => !picking && set(false));
  // a ride that ends takes the list with it, so the next one opens on the ride
  new MutationObserver(() => { if (body.dataset.riding !== 'true') set(false); }).observe(body, { attributes: true, attributeFilter: ['data-riding'] });
}
