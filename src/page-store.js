/**
 * What the two pages with a listener of their own share (two-mics.html, how-said.html; ADR 0140, 0144): the worker that holds the engine, what it keeps in the
 * browser, and the two headers its threads need, which a small helper adds because GitHub Pages can't send them.
 */
const SITE = new URL('../', import.meta.url).href;
export const ENGINE = `${SITE}two-mics/voice/index.js`;
export const worker = () => new Worker(`${SITE}two-mics-worker.js`, { type: 'module' });
/** The small reader that knows when each word was said, for how-said.html. */
export const second = () => new Worker(`${SITE}two-mics-reader.js`, { type: 'module' });
/** The model's store is the worker's: is it there, or away with it. @param {'have'|'drop'} k @returns {Promise<boolean>} */
export const store = (k) => new Promise((ok) => { const w = worker(), end = (yes) => { w.terminate(); ok(yes); }; w.onmessage = ({ data }) => { if (data.k === k) end(data.is); }; w.onerror = () => end(false); w.postMessage({ k }); });

/** Loaded for the second time, with its helper in place. */
const AGAIN = '?again';
async function helper(scope) {
  const reg = await navigator.serviceWorker.register('two-mics-sw.js', { scope }), w = reg.installing ?? reg.waiting;
  if (!reg.active) await new Promise((ok, no) => { w.addEventListener('statechange', () => { if (w.state === 'activated') ok(); if (w.state === 'redundant') no(new Error('its helper was refused')); }); });
}
/** Threads come from the second load on. A worker is served by the helper of its own address, so "two-mics" is always among them. @param {string} [page] the page's own name, when it is another @returns {Promise<boolean>} false: it is about to load again */
export async function ready(page = 'two-mics') {
  const plain = () => { history.replaceState(null, '', location.pathname); return true; };
  if (globalThis.crossOriginIsolated && (page === 'two-mics' || await navigator.serviceWorker.getRegistration('two-mics-worker.js').then((r) => /two-mics$/.test(r?.scope ?? '')).catch(() => false))) return plain();
  if (!('serviceWorker' in navigator) || location.search === AGAIN) return plain(); // it was tried, and the headers didn't come
  for (const scope of new Set(['two-mics', page])) await helper(scope);
  location.replace(`${location.pathname}${AGAIN}`);
  return false;
}
