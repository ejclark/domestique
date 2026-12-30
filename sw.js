/**
 * Service worker: makes Domestique installable and lets it open without
 * signal. Network first, so every deploy shows up on the next open; the
 * cache is only a fallback. version.json always comes from the network.
 * Requests skip the browser's own HTTP cache (GitHub Pages lets it keep
 * files ten minutes), so a new page never loads with old styles or code.
 */
const CACHE = 'domestique-v5';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  ),
);

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('version.json') || url.pathname.includes('/voice/')) return; // the hearing test's 60 MB aren't kept (ADR 0119)
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        // an answer that isn't the file never takes the good copy's place, and while the host itself is down the copy answers
        if (!res.ok) return res.status >= 500 ? caches.match(e.request).then((kept) => kept ?? res) : res;
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {})); // or the phone may stop the worker with a file half stored
        return res;
      })
      .catch(() => caches.match(e.request)),
  );
});
