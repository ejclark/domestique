/**
 * "A newer Domestique is ready": the page a phone has open keeps running the version it loaded, however many have
 * gone live since (Eric tested one three versions old, Dec 21). Looked for when the page comes back into view and
 * every few minutes, never during a ride, and it never reloads by itself.
 */
export const LOOK_MS = 180000;

/** Show it? @param {{running: string, live: string|null, riding: boolean}} s 'dev' and a failed read say nothing */
export const updateReady = ({ running, live, riding }) => !riding && Boolean(live) && running !== 'dev' && live !== running;

/** @param {{running: () => string, isRiding: () => boolean, fetchImpl?: typeof fetch, doc?: Document, reload?: () => void}} o @returns {() => Promise<void>} look now */
export function setupUpdateNote({ running, isRiding, fetchImpl = (...a) => fetch(...a), doc = document, reload = () => location.reload() }) {
  const btn = doc.getElementById('update-note');
  if (!btn) return async () => {};
  let live = null;
  const draw = () => { btn.hidden = !updateReady({ running: running(), live, riding: isRiding() }); };
  const look = async () => {
    if (doc.hidden || isRiding()) return draw();
    try {
      const res = await fetchImpl('version.json', { cache: 'no-store' });
      if (res.ok) live = (await res.json()).version ?? null;
    } catch {
      /* no signal: say nothing */
    }
    draw();
  };
  btn.addEventListener('click', () => {
    btn.textContent = 'Updating…';
    reload();
  });
  doc.addEventListener('visibilitychange', look);
  setInterval(look, LOOK_MS);
  return look;
}
