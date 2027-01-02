/**
 * The service worker (sw.ts, docs/adr/0131) against a made-up site and phone, with releases, dead spots and damage at the worst moments. What has to hold: a page is
 * never half one version and half another; an update in the middle of a ride keeps the ride; with no signal it opens; only what changed is fetched; a damaged copy heals; an older
 * release takes over like a newer one. The real thing in a real Chrome: tools/e2e/swap.mts, update.mts, from-live.mts.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { js } from '../../tools/ts/js.mts';
import { readFileSync } from 'node:fs';
import { hashOf } from '../../tools/weight/list.mts';
import { TAKE } from '../../src/worker-here.ts';

const SW = js(readFileSync(new URL('../../sw.ts', import.meta.url), 'utf8')), HOME = 'https://x.test/app/', bytes = (t) => new TextEncoder().encode(t);

/** One release: its page names its files; each file says what is in it. */
const release = (version, files, { page = 'ride.html', later = [], list = true }: { page?: string; later?: any; list?: boolean } = {}) => {
  const all = { ...files, [page]: `<link href="b/a.css?v=${version}">${Object.keys(files).join()}` };
  return { version, all, ...(list && { json: JSON.stringify({ version, files: Object.fromEntries(Object.entries(all).map(([f, t]) => [f, hashOf(bytes(t))])), pages: { [page]: later } }) }) };
};
/** What the phone of a test goes through. edge: what a machine on the way still has; down: the site answers with this; waits: what the worker asked time for. */
type Carried = { signal: boolean, asked: string[], loadedAgain: number, claimed: number, on: Loose, now: number, edge: Record<string, ReturnType<typeof release>>, site: ReturnType<typeof release> | null, down?: number, waits?: Promise<unknown>[], ask?: (id: string, name: string) => Promise<string | number> };
/** A phone: what it has stored outlives its worker. */
function phone(src = SW) {
  const stores = new Map(), windows = new Map(), p: Carried = { signal: true, asked: [], loadedAgain: 0, claimed: 0, on: {}, now: Date.now(), edge: {}, site: null };
  const key = (r) => new URL(typeof r === 'string' ? r : r.url, HOME).href, plain = (u) => u.split('?')[0];
  const store = (m) => ({ match: async (r, o) => (o?.ignoreSearch ? [...m].find(([k]) => plain(k) === plain(key(r)))?.[1] : m.get(key(r)))?.clone(), put: async (r, res) => { m.set(key(r), res); }, delete: async (r) => m.delete(key(r)), keys: async () => [...m.keys()].map((url) => ({ url })) });
  const caches = { open: async (n) => { if (!stores.has(n)) stores.set(n, new Map()); return store(stores.get(n)); }, keys: async () => [...stores.keys()], delete: async (n) => stores.delete(n), match: async (r, o) => { for (const m of stores.values()) { const x = await store(m).match(r, o); if (x) return x; } } };
  const fetch = async (r, o: Record<string, string> = {}) => {
    const url = new URL(key(r)), f = decodeURIComponent(url.pathname.slice('/app/'.length)); if (!p.signal) throw new TypeError('Failed to fetch');
    p.asked.push(f); if (p.down) return new Response('down', { status: p.down }); const old = o.cache !== 'reload' && p.edge[f], from = old || p.site; // edge: a machine on the way that still has the last release's file
    const text = f === 'files.json' ? from.json : from.all[f]; return text === undefined ? new Response('no such page', { status: 404 }) : new Response(text, { headers: { 'content-type': f.endsWith('.html') ? 'text/html' : 'text/javascript' } });
  };
  const wake = () => {
    p.on = {}; const self = { registration: { scope: HOME }, skipWaiting() {}, addEventListener: (n, h) => { p.on[n] = h; }, clients: { claim: async () => { p.claimed += 1; }, get: async (id) => windows.get(id), matchAll: async () => [...windows.values()] } };
    vm.runInNewContext(src, { self, caches, fetch, crypto, URL, Response, TextDecoder, Promise, Map, Set, Uint8Array, Object, JSON, String, Date: { now: () => p.now }, btoa, decodeURIComponent, setTimeout: (f) => setImmediate(f), console });
  };
  wake();
  const settle = async (l) => { for (let i = 0; i < l.length; i++) await l[i]; };
  let ids = 0;
  const send = async (f, o) => { let res; const waits = []; p.on.fetch({ request: { url: HOME + f, method: 'GET', mode: 'cors', cache: 'default', headers: new Headers(), clientId: '', ...o.request }, clientId: '', resultingClientId: '', waitUntil: (w) => waits.push(w), respondWith: (r) => { res = r; }, ...o }); const r = await (res ?? fetch(f, {})); p.waits = waits; return r; };
  return Object.assign(p, {
    stores, sleep: wake, settle: () => settle(p.waits ?? []),
    /** Open a page and everything it names. */
    async open(f = 'ride.html', { during, idle = true }: { during?: any; idle?: boolean } = {}): Promise<{id: string, says: string, got: Loose}> {
      const id = `w${ids += 1}`; windows.set(id, { id, url: HOME + f, navigate: async () => { p.loadedAgain += 1; } });
      const page = await send(f, { resultingClientId: id, request: { url: HOME + f, method: 'GET', mode: 'navigate', cache: 'default', headers: new Headers() } }), w = p.waits, says = page.type === 'error' ? null : await page.text(), got: Loose = {};
      during?.(); if (says?.startsWith('<link')) for (const name of says.split('>')[1].split(',')) got[name] = await p.ask(id, name);
      if (idle) await settle(w); return { id, says, got };
    },
    async ask(id, name, cache = 'default') { const r = await send(name, { clientId: id, request: { url: HOME + name, method: 'GET', mode: 'cors', cache, headers: new Headers() } }); return r.type === 'error' ? 'NO SIGNAL' : r.ok ? r.text() : r.status; },
    adopt: (id) => windows.set(id, { id, url: `${HOME}ride.html` }), close: (id) => windows.delete(id),
  });
}
const A = release('aaaaaaa', { 'b/main-1.js': 'main one', 'b/lift-1.js': 'lifter', 'src/man.bin': 'the man' }), B = release('bbbbbbb', { 'b/main-2.js': 'main two', 'b/lift-1.js': 'lifter', 'src/man.bin': 'the man' });
const whole = (r, got) => Object.entries(got).every(([f, t]) => r.all[f] === t);

test('after a release only the page and what changed are fetched; the same release again, only the page', async () => {
  const p = phone(); p.site = A; await p.open(); p.asked.length = 0;
  p.sleep(); let v = await p.open(); assert.deepEqual(p.asked, ['ride.html']); assert.ok(whole(A, v.got));
  p.site = B; p.asked.length = 0; v = await p.open(); assert.deepEqual(p.asked.sort(), ['b/main-2.js', 'files.json', 'ride.html']); assert.ok(whole(B, v.got));
});
test('a phone that skipped five releases gets today\'s, whole, and fetches only what differs; what nobody needs any more goes', async () => {
  const p = phone(); p.site = A; const { id } = await p.open(); p.close(id); p.now += 9 * 86400000;
  p.site = release('fffffff', { 'b/main-9.js': 'main nine', 'src/man.bin': 'the man' }); p.asked.length = 0; const v = await p.open();
  assert.deepEqual(p.asked.sort(), ['b/main-9.js', 'files.json', 'ride.html']); assert.ok(whole(p.site, v.got));
  assert.equal(p.stores.get('domestique-files').size, 3, 'the page, main and the man'); assert.deepEqual([...p.stores.get('domestique-lists').keys()].filter((k) => k.includes('/list/')).length, 1);
});
test('an update in the middle of a ride: the next version is fetched whole beside the running one, which goes on getting its own files', async () => {
  const p = phone(), a2 = release('aaaaaaa', { 'b/main-1.js': 'main one', 'src/same-name.js': 'as it was' }), b2 = release('bbbbbbb', { 'b/main-2.js': 'main two', 'src/same-name.js': 'as it is now' });
  p.site = a2; const { id } = await p.open(); p.site = b2; p.sleep();
  assert.match(await p.ask(id, 'ride.html?whole=bbbbbbb', 'no-cache'), /v=bbbbbbb/); assert.equal(await p.ask(id, 'src/same-name.js', 'no-cache'), 'as it is now'); assert.equal(await p.ask(id, 'b/main-2.js', 'no-cache'), 'main two');
  assert.equal(await p.ask(id, 'src/same-name.js'), 'as it was'); p.sleep(); assert.equal(await p.ask(id, 'src/same-name.js'), 'as it was');
  await p.ask(id, 'ride.html', 'no-cache'); await p.settle(); p.signal = false; const v = await p.open(); // the tap on Update, just as the signal goes
  assert.match(v.says, /v=bbbbbbb/); assert.ok(whole(b2, v.got));
});
test('a version that is not all there is refused, and the running one is not touched', async () => {
  const p = phone(); p.site = A; const { id } = await p.open(); p.site = { ...B, all: { ...B.all, 'b/main-2.js': undefined } };
  await p.ask(id, 'ride.html?whole=bbbbbbb', 'no-cache'); assert.equal(await p.ask(id, 'b/main-2.js', 'no-cache'), 409); assert.equal(await p.ask(id, 'b/main-1.js'), 'main one');
  p.signal = false; assert.match((await p.open()).says, /v=aaaaaaa/);
});
test('an update in the middle of a ride brings what the page asks for later too, and isn\'t offered while a piece of that is missing', async () => {
  const p = phone(), b2 = release('bbbbbbb', { 'b/main-2.js': 'main two' }, { later: ['b/lesson-2.js'] }); b2.all['b/lesson-2.js'] = 'lesson two'; const l = JSON.parse(b2.json); l.files['b/lesson-2.js'] = hashOf(bytes('lesson two')); b2.json = JSON.stringify(l);
  p.site = A; const { id } = await p.open(); p.site = { ...b2, all: { ...b2.all, 'b/lesson-2.js': undefined } }; await p.ask(id, 'ride.html?whole=bbbbbbb', 'no-cache'); await p.ask(id, 'b/main-2.js', 'no-cache');
  assert.equal(await p.ask(id, 'ride.html', 'no-cache'), 409); p.site = b2; assert.match(await p.ask(id, 'ride.html', 'no-cache'), /v=bbbbbbb/); await p.settle();
  p.signal = false; const v = await p.open(); assert.match(v.says, /v=bbbbbbb/); assert.equal(await p.ask(v.id, 'b/lesson-2.js'), 'lesson two');
});
test('never half and half: a release that goes out while a page is loading makes it load once more, whole; code it can no longer get later on is no signal', async () => {
  const one = release('aaaaaaa', { 'src/x.js': 'x one', 'src/y.js': 'y one' }), two = release('bbbbbbb', { 'src/x.js': 'x two', 'src/y.js': 'y two' }), p = phone(); p.site = one;
  const v = await p.open('ride.html', { during: () => { p.site = two; } }); assert.deepEqual(v.got, { 'src/x.js': 'NO SIGNAL', 'src/y.js': 'NO SIGNAL' }); assert.equal(p.loadedAgain, 1, 'once, not once a file');
  assert.ok(whole(two, (await p.open()).got));
  const q = phone(); q.site = one; const w = await q.open('ride.html', { idle: false }); q.site = release('ccccccc', { 'src/late.js': 'late' }); q.now += 60000; q.stores.get('domestique-files').clear();
  assert.equal(await q.ask(w.id, 'src/x.js'), 'NO SIGNAL'); assert.equal(q.loadedAgain, 0, 'a page in use is never loaded again by itself');
});
test('a release that is only half there yet: an old file from a machine on the way is not taken for the new one', async () => {
  const p = phone(), one = release('aaaaaaa', { 'src/x.js': 'x one' }), two = release('bbbbbbb', { 'src/x.js': 'x two' }); p.site = one; await p.open(); p.site = two;
  p.edge = { 'src/x.js': one }; assert.ok(whole(two, (await p.open()).got)); p.edge = { 'ride.html': one }; assert.match((await p.open()).says, /v=aaaaaaa|v=bbbbbbb/);
  const q = phone(); q.site = two; q.edge = { 'files.json': one }; const v = await q.open(); assert.ok(whole(two, v.got), 'no list for it yet: as it was before there were lists');
});
test('no signal: the page opens as it was last opened, with all of its own files, also those it had not asked for yet', async () => {
  const p = phone(); p.site = release('aaaaaaa', { 'b/main-1.js': 'main one' }, { later: ['b/lesson-1.js'] }); p.site.all['b/lesson-1.js'] = 'lesson'; const l = JSON.parse(p.site.json); l.files['b/lesson-1.js'] = hashOf(bytes('lesson')); p.site.json = JSON.stringify(l);
  await p.open(); p.signal = false; p.sleep(); const v = await p.open(); assert.ok(whole({ all: p.site.all }, v.got)); assert.equal(await p.ask(v.id, 'b/lesson-1.js'), 'lesson');
  assert.equal((await p.open('never-opened.html')).says, null);
});
test('the 3D man asked for after a release that changed him: the one this page was made with, from what the last releases left', async () => {
  const p = phone(), a = release('aaaaaaa', { 'src/man.bin': 'old man' }, { later: ['src/man.bin'] }), b = release('bbbbbbb', { 'src/man.bin': 'new man' }); p.site = a; const v = await p.open('ride.html', { idle: false });
  p.stores.get('domestique-files').delete([...p.stores.get('domestique-files').keys()].find((k) => k.endsWith(hashOf(bytes('old man'))))); b.all[`b/is/${hashOf(bytes('old man'))}.bin`] = 'old man'; p.site = b;
  assert.equal(await p.ask(v.id, 'src/man.bin'), 'old man'); assert.equal(p.loadedAgain, 0);
});
test('a damaged file on the phone is thrown away and fetched; with no signal it is "no signal", never the damaged one', async () => {
  const p = phone(); p.site = A; await p.open(); const files = p.stores.get('domestique-files'), at = [...files.keys()].find((k) => k.endsWith(hashOf(bytes('main one'))));
  files.set(at, new Response('main o')); p.sleep(); assert.ok(whole(A, (await p.open()).got)); assert.equal(await (files.get(at).clone()).text(), 'main one');
  files.set(at, new Response('main o')); p.signal = false; assert.equal((await p.open()).got['b/main-1.js'], 'NO SIGNAL');
  p.signal = true; for (const k of [...p.stores.get('domestique-lists').keys()]) p.stores.get('domestique-lists').set(k, new Response('{"half')); p.sleep(); assert.ok(whole(A, (await p.open()).got), 'our own notes damaged');
});
test('no room on the phone: everything still works, and is fetched again', async () => {
  const p = phone(SW.replaceAll('kept.put(', '(() => Promise.reject(new Error("full")))(')); p.site = A; assert.ok(whole(A, (await p.open()).got)); p.site = B; assert.ok(whole(B, (await p.open()).got));
});
test('going back to an older release: one with a list like any other, one from before lists as it always worked', async () => {
  const p = phone(); p.site = A; await p.open(); p.site = B; await p.open(); p.site = A; p.asked.length = 0; assert.ok(whole(A, (await p.open()).got)); assert.deepEqual(p.asked, ['ride.html'], 'its files are still here');
  p.site = release('0000000', { 'src/app.js': 'old app', 'src/man.bin': 'old man' }, { list: false }); assert.ok(whole(p.site, (await p.open()).got)); p.signal = false; assert.ok(whole(p.site, (await p.open()).got));
});
test('the site itself is down (its machine answers, with an error): the kept page opens, and an error never takes the place of a file', async () => {
  const q = phone(); q.site = release('0000000', { 'src/app.js': 'old app' }, { list: false }); const v = await q.open(); q.down = 500; assert.equal(await q.ask(v.id, 'src/app.js'), 'old app'); assert.equal((await q.open()).says, v.says);
  const r = phone(); r.site = A; await r.open(); r.down = 500; assert.ok(whole(A, (await r.open()).got)); r.stores.get('domestique-files').clear(); r.down = 503; assert.equal((await r.open()).says, 'down');
});
test('a painter beside the page has no page of its own: it gets the version of the pages that are open, if they agree, else what the site has', async () => {
  const one = release('aaaaaaa', { 'src/x.js': 'x one' }), two = release('bbbbbbb', { 'src/x.js': 'x two' }), p = phone(); p.site = one; const a = await p.open(); await p.open(); p.site = two; p.asked.length = 0;
  assert.equal(await p.ask('a-worker', 'src/x.js'), 'x one'); assert.deepEqual(p.asked, []); await p.open(); assert.equal(await p.ask('a-worker', 'src/x.js'), 'x two'); assert.deepEqual(p.asked.slice(-1), ['src/x.js']);
  p.adopt('old-page'); assert.equal(await p.ask('old-page', 'src/x.js'), 'x two', 'a page from before this worker goes by the site'); p.close(a.id);
});
test('loading again is for once: a site that keeps changing under a page does not send it round and round', async () => {
  const p = phone(); let n = 0; const next = () => { p.site = release(`${(n += 1)}`.padStart(7, 'a'), { 'src/x.js': `x ${n}` }); }; next();
  await p.open('ride.html', { during: next }); await p.open('ride.html', { during: next }); assert.equal(p.loadedAgain, 1); p.now += 59000; await p.open('ride.html', { during: next }); assert.equal(p.loadedAgain, 1); p.now += 2000; await p.open('ride.html', { during: next }); assert.equal(p.loadedAgain, 2);
});
test('two pages open on two versions each get their own; the hearing test, films asked for in pieces and the version itself are left alone', async () => {
  const p = phone(), one = release('aaaaaaa', { 'src/x.js': 'x one' }), two = release('bbbbbbb', { 'src/x.js': 'x two' }); p.site = one; const a = await p.open(); p.site = two; const b = await p.open(); p.sleep();
  assert.deepEqual([await p.ask(a.id, 'src/x.js'), await p.ask(b.id, 'src/x.js')], ['x one', 'x two']);
  for (const [url, headers] of [['version.json', {}], ['voice/big.bin', {}], ['src/a.mp4', { range: 'bytes=0-' }]] as const) { let taken = false; p.on.fetch({ request: { url: HOME + url, method: 'GET', mode: 'cors', headers: new Headers(headers) }, respondWith: () => { taken = true; }, waitUntil() {} }); assert.equal(taken, false, url); }
});

test('a page that was still on its way as the worker got ready is taken when it asks, and nothing else it may be told does that', async () => {
  const p = phone(), tell = async (data: string) => { const waits: Promise<void>[] = []; p.on.message({ data, waitUntil: (w: Promise<void>) => waits.push(w) }); await Promise.all(waits); };
  await tell('something else'); assert.equal(p.claimed, 0);
  await tell(TAKE); assert.equal(p.claimed, 1);
});
