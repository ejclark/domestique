/**
 * Service worker: makes Domestique installable, lets it open without signal, and after an update fetches only the files that changed (ADR 0131).
 *
 * A release brings files.json: the version, and a short hash of every file. A page names its version on its own style sheets (?v=), and is held to that
 * version's list as long as it is open. A file is kept by what is in it, so one that is the same in the next release, or has two names, comes once.
 *   - The page itself always comes from the network first, so every release shows on the next open. No signal: the page as it was last opened, whole.
 *   - Never half old, half new: bytes that don't have the listed hash are not handed out as that file. When a release goes out just while a page is loading, the
 *     page is loaded once more, all of it new. Later on, code this phone never had and the site no longer has is "no signal", as in a tunnel.
 *   - What is kept is checked again each time it is read: a damaged file is thrown away and fetched.
 *   - No list (a laptop's own server, a release from before it, somebody's first visit): network first, file by file, as it always was.
 * An update in the middle of a ride (src/swap.ts) asks for `<page>?whole=<version>`, and then for every file with { cache: 'no-cache' }: those are for the next
 * version, everything else that page asks for is still for its own.
 */
const LOOSE = 'domestique-v5', FILES = 'domestique-files', LISTS = 'domestique-lists';
const MINE = [LOOSE, FILES, LISTS], CODE = /\.(js|css|json|bin|webmanifest)$/, YOUNG_MS = 20000, DAY_MS = 86400000;
const at = (name) => new URL(name, self.registration.scope).href;
const lists = new Map(), pages = new Map(), coming = new Map(), again = new Map(); // what this worker already read; the phone may stop it at any moment, so nothing here is the only copy

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => !MINE.includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', (e: MessageEvent & { waitUntil: (done: Promise<void>) => void }) => { if (e.data === 'take this page') e.waitUntil(self.clients.claim()); }); // one that was still on its way just then (src/worker-here.ts)

/** A small note of our own. */
const read = async (key) => (await (await caches.open(LISTS)).match(at(key)))?.json().catch(() => null) ?? null;
const write = async (key, value) => (await caches.open(LISTS)).put(at(key), new Response(JSON.stringify(value))).catch(() => {});

/** @returns as tools/weight/list.mts writes it */
const hashOf = async (bytes: ArrayBuffer): Promise<string> => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)).subarray(0, 9))).replace(/\+/g, '-').replace(/\//g, '_');

/** A version's list, or null when the site has none for it. */
async function listOf(sha) {
  if (!sha) return null;
  if (!lists.has(sha)) {
    let list = await read(`list/${sha}`);
    if (!list) {
      const got = await fetch(at('files.json'), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (got?.version !== sha || !got.files) return null;
      list = { ...got, since: Date.now() };
      await write(`list/${sha}`, list);
    }
    lists.set(sha, list);
  }
  return lists.get(sha);
}
/** What we know of an open page: { sha, since, next }. next: the version it is getting ready to change to. */
async function pageOf(id) {
  if (!id) return null;
  if (!pages.has(id)) pages.set(id, await read(`page/${id}`));
  return pages.get(id);
}
const setPage = (id, is) => (id ? (pages.set(id, is), write(`page/${id}`, is)) : null);

/** A file with exactly these bytes: the kept one, or fetched and kept. Null when the site doesn't have it any more. Throws with no signal. */
function file(path, hash) {
  if (!coming.has(hash)) coming.set(hash, (async () => {
    const kept = await caches.open(FILES), key = at(`is/${hash}`), have = await kept.match(key);
    if (have) {
      const bytes = await have.arrayBuffer().catch(() => null);
      if (bytes && (await hashOf(bytes)) === hash) return [bytes, have.headers.get('content-type')];
      await kept.delete(key);
    }
    for (const [name, cache] of [[path, 'no-cache'], [`${path}?is=${hash}`, 'reload'], ...(path.endsWith('.bin') ? [[`b/is/${hash}.bin`, 'default']] : [])]) { // the second goes past every store on the way, the third is the last releases' (tools/weight/keep.mts)
      const res = await fetch(at(name), { cache });
      if (!res.ok) continue;
      const bytes = await res.arrayBuffer(), type = res.headers.get('content-type') ?? '';
      if ((await hashOf(bytes)) !== hash) continue;
      await kept.put(key, new Response(bytes, { headers: { 'content-type': type } })).catch(() => {}); // no room: it works, and is fetched again next time
      return [bytes, type];
    }
    return null;
  })().finally(() => coming.delete(hash)));
  // an answer of its own for everyone who asked, without the address it came from: a script finds its neighbors by the address it was asked for
  return coming.get(hash).then((got) => got && new Response(got[0], { headers: { 'content-type': got[1] } }));
}

/** Network first, and what came is the copy for no signal. */
async function loose(e, request = e.request) {
  try {
    const res = await fetch(request, { cache: 'no-cache' });
    // an answer that isn't the file never takes the good copy's place, and while the host itself is down the copy answers
    if (!res.ok) return res.status >= 500 ? (await caches.match(request)) ?? res : res;
    keepLoose(e, request, res.clone());
    return res;
  } catch {
    return (await caches.match(request)) ?? Response.error();
  }
}
const keepLoose = (e, request, res) => e.waitUntil(caches.open(LOOSE).then((c) => c.put(request, res)).catch(() => {})); // or the phone may stop the worker with a file half stored

const pathOf = (url) => decodeURIComponent(url.pathname.slice(new URL(self.registration.scope).pathname.length)) || 'index.html';

/** A page is opened. */
async function open(e, path) {
  const id = e.resultingClientId;
  for (const cache of ['no-cache', 'reload'] as const) {
    let res;
    try { res = await fetch(e.request, { cache }); } catch { return offline(e, path, id); }
    if (res.status >= 500) return offline(e, path, id, res);
    if (!res.ok) return res;
    const bytes = await res.clone().arrayBuffer(), sha = /\?v=([0-9a-f]+)"/.exec(new TextDecoder().decode(bytes))?.[1], list = await listOf(sha);
    if (!list) { keepLoose(e, e.request, res.clone()); await (await caches.open(LISTS)).delete(at(`last/${path}`)); return res; }
    if ((await hashOf(bytes)) !== list.files[path]) continue; // the release is only half there: look once more, past every store
    await Promise.all([setPage(id, { sha, since: Date.now() }), write(`last/${path}`, { sha }), caches.open(FILES).then((c) => c.put(at(`is/${list.files[path]}`), new Response(bytes, { headers: { 'content-type': 'text/html; charset=utf-8' } }))).catch(() => {})]);
    e.waitUntil(ahead(list, path).then(tidy).catch(() => {}));
    return res;
  }
  return loose(e);
}
/** No signal: the page as it was last opened, with its own version's files. */
async function offline(e, path, id, res = null) {
  const last = await read(`last/${path}`), list = last && await listOf(last.sha), page = list && await file(path, list.files[path]).catch(() => null);
  if (page) { await setPage(id, { sha: last.sha, since: Date.now() }); return page; }
  return (await caches.match(e.request, { ignoreSearch: true })) ?? res ?? Response.error();
}
/** The scripts this page may ask for later (the 3D lifter, a lift's lesson): fetched once it is quiet, so a release in the middle of a workout, or no signal, takes none of them away. */
async function ahead(list, path) {
  await new Promise((ok) => setTimeout(ok, 8000));
  await later(list, path).catch(() => {});
}
/** @returns whether the site had them all. Throws with no signal. */
async function later(list, path): Promise<boolean> {
  const have = await kept(), want = (list.pages?.[path] ?? []).filter((f) => list.files[f] && !have.has(list.files[f])); let whole = true;
  await Promise.all([1, 2, 3, 4].map(async () => { while (want.length) { const f = want.shift(); if (!(await file(f, list.files[f]).catch((e) => { want.length = 0; throw e; }))) whole = false; } }));
  return whole;
}
const kept = async () => new Set((await (await caches.open(FILES)).keys()).map((r) => r.url.split('/is/')[1]));

/** What no page can still need goes: lists older than a day that no open page and no page's last visit is held to, and files on no list that is left. */
async function tidy() {
  const store = await caches.open(LISTS), names = (await store.keys()).map((r) => r.url.slice(at('').length)), open = new Map((await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).map((c) => [c.id, c]));
  const held = new Set();
  for (const n of names.filter((x) => /^(page|last)\//.test(x))) { const is = await read(n); if (n.startsWith('page/') && !open.has(n.slice(5))) await store.delete(at(n)); else if (is) { held.add(is.sha); held.add(is.next); } }
  const used = new Set(); let broken = false;
  for (const n of names.filter((x) => x.startsWith('list/'))) { const l = await read(n); if (!l) broken = true; else if (held.has(l.version) || Date.now() - l.since < DAY_MS) Object.values(l.files).forEach((h) => used.add(h)); else { await store.delete(at(n)); lists.delete(l.version); } }
  if (!broken) for (const h of await kept()) if (!used.has(h)) await (await caches.open(FILES)).delete(at(`is/${h}`));
  if ((await Promise.all([...open.keys()].map(pageOf))).every(Boolean)) await caches.delete(LOOSE); // copies by address, from before there were lists
}

/** The version a request is for: its page's own, or the next one, when that page is getting ready to change. A worker of a page has no page id: it goes by its page, where all open ones agree. */
async function versionFor(e, whole) {
  const is = await pageOf(e.clientId);
  if (whole) { await setPage(e.clientId, { ...is, next: whole }); return whole; }
  if (is) return e.request.cache === 'no-cache' && is.next ? is.next : is.sha;
  const open = await Promise.all((await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).map((c) => c.id).filter((id) => id !== e.clientId).map(pageOf));
  const own = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).some((c) => c.id === e.clientId);
  return !own && open.length && open.every((o) => o?.sha && o.sha === open[0].sha) ? open[0].sha : null;
}

/** Anything a page asks for. */
async function part(e, path, whole) {
  const sha = await versionFor(e, whole), list = await listOf(sha), hash = list?.files[path];
  if (!hash) return loose(e);
  let res;
  try { res = await file(path, hash); } catch { return Response.error(); }
  const is = await pageOf(e.clientId), next = is?.next === sha && is.sha !== sha;
  if (next) { // getting ready: also by address, which is how swap.ts sees that it is on the phone. The page itself comes last: from then on this version opens with no signal
    const page = path.endsWith('.html') && !whole;
    if (!res || (page && !(await later(list, path).catch(() => false)))) return new Response(null, { status: 409 }); // not all there, what it asks for later included
    keepLoose(e, e.request, res.clone());
    if (page) await write(`last/${path}`, { sha });
  }
  if (res) return res;
  if (!CODE.test(path)) return loose(e); // a newer picture is a picture
  await onceMore(e.clientId, is);
  return Response.error();
}
/** The site moved on while this page was loading: load it again, whole. Only a page just opened, and once a minute at most. */
async function onceMore(id, is) {
  const page = await self.clients.get(id); if (!page || !is || Date.now() - is.since > YOUNG_MS || Date.now() - (again.get(page.url) ?? 0) < 60000) return;
  again.set(page.url, Date.now()); page.navigate(page.url).catch(() => {});
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url), scope = new URL(self.registration.scope);
  if (e.request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname) || /(version|files)\.json$/.test(url.pathname) || url.pathname.includes('/voice/') || e.request.headers.has('range')) return; // the hearing test's 60 MB aren't kept (ADR 0119)
  const path = pathOf(url);
  e.respondWith(e.request.mode === 'navigate' ? open(e, path) : part(e, path, url.searchParams.get('whole')));
});
