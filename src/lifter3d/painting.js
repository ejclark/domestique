/**
 * The pictures on his skin (muscles.js), painted on other threads while the rest of him is still on its way over the network. Painting them is
 * the slowest thing a phone has to do before he can stand, and on the page's own thread a tap or the coach's voice would wait for it.
 * Sending them ready made was weighed (Dec 27): about 480 KB more to fetch, over two seconds on a slow phone network, and stale at every change to a muscle.
 *
 *   paintings()   a promise of { relief, parts, grain, plan }; asked again, the same ones
 */
import { PAINT } from './muscles.js';

let made = null;
/** One picture on a thread of its own; where a page can't have one, right here. */
const paint = (name) => new Promise((ok) => {
  const here = () => { worker?.terminate(); ok(PAINT[name]()); }; let worker = null;
  try {
    worker = new Worker(new URL('./painter.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => { worker.terminate(); ok(e.data); }; worker.onerror = here; worker.onmessageerror = here; worker.postMessage(name);
  } catch { here(); }
});
export const paintings = () => (made ??= Promise.all(Object.keys(PAINT).map(async (name) => [name, await paint(name)])).then((all) => Object.fromEntries(all)));
