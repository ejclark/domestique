/**
 * The beaker over the view's name (ADR 0064): on every ride screen it says
 * whether the Lab is on, and a tap on it or on the name opens the list of
 * experiments in the room between the top row and Pause. Shut by a second
 * tap, Done, Escape or going to another view. Pause and the coach's strip stay where they
 * are, and the coached numbers stay in sight under the list.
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
  const name = () => {
    const on = body.dataset.lab === 'on';
    btn.setAttribute('aria-label', `Lab is ${on ? 'on' : 'off'}. Experiments`);
  };
  const set = (open) => {
    if ((body.dataset.labList === 'open') === open) return;
    body.dataset.labList = open ? 'open' : 'shut';
    btn.setAttribute('aria-expanded', String(open));
  };
  btn.addEventListener('click', () => set(body.dataset.labList !== 'open'));
  $('lab-done')?.addEventListener('click', () => set(false));
  globalThis.addEventListener?.('keydown', (e) => { if (e.key === 'Escape') set(false); });
  globalThis.addEventListener?.('ride-view', () => set(false));
  globalThis.addEventListener?.('ride-lab', name);
  // a ride that ends takes the list with it, so the next one opens on the ride
  new MutationObserver(() => { if (body.dataset.riding !== 'true') set(false); }).observe(body, { attributes: true, attributeFilter: ['data-riding'] });
  name();
}
