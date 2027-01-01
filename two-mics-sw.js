/**
 * For the pages with a listener of their own (two-mics.html, ADR 0140; how-said.html, 0144; how-said-talk.html, 0151). That one works on several threads, and a page gets those only with these two headers,
 * which GitHub Pages can't send. Its scopes are every address that begins with "two-mics" or "how-said": the pages, its workers and the engine's, since a worker is served by the
 * helper of its own address, not by its page's. The app's own worker (sw.js), its files and its updates are none of its business. It keeps nothing.
 * The day both trials end, this file stays one release longer as `self.registration.unregister()`, or the browser holds on to it.
 */
self.addEventListener('install', () => self.skipWaiting());
// the app's helper wrote down which release this page was last opened with, before this one took over; nobody would renew that note, and its release would be kept for good
self.addEventListener('activate', (e) => e.waitUntil(caches.open('domestique-lists').then((c) => Promise.all(['two-mics', 'how-said', 'how-said-talk'].map((page) => c.delete(new URL(`last/${page}.html`, self.location.href).href)))).catch(() => {}).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(fetch(e.request, e.request.mode === 'navigate' ? { cache: 'no-cache' } : {}).then((r) => {
    const headers = new Headers(r.headers);
    headers.set('Cross-Origin-Opener-Policy', 'same-origin');
    headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
    return new Response([204, 205, 304].includes(r.status) ? null : r.body, { status: r.status, statusText: r.statusText, headers });
  }));
});
