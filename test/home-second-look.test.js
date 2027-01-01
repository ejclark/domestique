/**
 * What a second look at the home online asked (ADR 0067). A rider's questions: "Is everything gone when I delete it?", "Can I
 * still delete once I'm off the list?", "I closed the page while my new phone was copying: are my lifts there?", "Does the app
 * open with no signal after a bad moment at the host?". The real server, copying and service worker; made-up people and rides.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import vm from 'node:vm';
import { K } from '../src/saved-keys.js';
import { memoryStorage, StrengthStore } from '../src/strength/store.js';
import { asker, pack, signedIn } from '../src/home/sync.js';
import { copyNow } from '../src/home/follow.js';
import { leave } from '../src/home/page.js';
import { takeCard } from '../src/home/signin.js';
import { loadBests } from '../src/summary.js';
import { home } from '../tools/home/stand-in.mjs';
import { liveCheckout } from '../tools/e2e/from-live.mjs';

const HOME = 'http://home.test';
const T = Date.parse('2026-12-01T15:00:00Z');
const count = (h, table) => h.db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n;
const signIn = async (h, email = 'rider@example.com') => {
  const storage = memoryStorage();
  assert.equal(await takeCard(h.card(email), { home: HOME, storage, get: h.fetch }), '');
  return { storage, token: signedIn(storage).token };
};
const put = (h, token, path, o) => h.fetch(HOME + path, { method: 'PUT', body: 'x', ...o, headers: { authorization: `Bearer ${token}`, 'x-changed': '9', ...o?.headers } });

test('"Is everything gone?" A ride still on its way when the account is deleted isn’t kept', async () => {
  const h = home();
  const { token } = await signIn(h);
  let up;
  const going = put(h, token, '/row/ride/5', { body: new ReadableStream({ start(c) { up = c; } }), duplex: 'half' });
  up.enqueue(new Uint8Array([1]));
  await new Promise((r) => setTimeout(r, 20)); // the server knows who sends it, and waits for the rest
  assert.equal((await h.fetch(`${HOME}/me`, { method: 'DELETE', headers: { authorization: `Bearer ${token}` } })).status, 200);
  up.close();
  assert.deepEqual(await (await going).json(), { kept: false });
  assert.deepEqual(['rows', 'people', 'devices'].map((t) => count(h, t)), [0, 0, 0]);
});

test('"Can I still delete once I’m off the list?" Yes, and sign out; nothing else', async () => {
  const h = home();
  const [a, b] = [await signIn(h, 'partner@example.com'), await signIn(h, 'partner@example.com')];
  await put(h, a.token, '/row/ride/5');
  h.env.INVITED = 'rider@example.com';
  assert.equal((await put(h, a.token, '/row/ride/6')).status, 401);
  for (const path of ['/since/0', '/row/ride/5']) assert.equal((await h.fetch(HOME + path, { headers: { authorization: `Bearer ${a.token}` } })).status, 401, path);
  assert.equal((await h.fetch(`${HOME}/signin`, { method: 'DELETE', headers: { authorization: `Bearer ${b.token}` } })).status, 200);
  assert.equal(await leave('delete', { home: HOME, storage: a.storage, get: h.fetch, tried: true }), '');
  assert.deepEqual(['rows', 'people', 'devices'].map((t) => count(h, t)), [0, 0, 0], 'it says deleted, and it is');
});

test('one person’s delete and weekly clean-up leave the other’s alone', async () => {
  const h = home();
  const [a, b] = [await signIn(h), await signIn(h, 'partner@example.com')];
  await put(h, b.token, '/row/ride/5');
  h.db.exec('UPDATE rows SET gone = 1'); // as an older server kept it: discarded, with its readings
  h.db.exec("INSERT INTO notes (id, person, day, at) VALUES ('a', 1, 'x', 1), ('b', 2, 'x', 1)");
  await h.fetch(`${HOME}/since/0`, { headers: { authorization: `Bearer ${a.token}` } });
  assert.ok(h.db.prepare('SELECT body FROM rows').get().body, 'only its own person’s look cleans it');
  await h.fetch(`${HOME}/me`, { method: 'DELETE', headers: { authorization: `Bearer ${a.token}` } });
  assert.deepEqual(h.db.prepare('SELECT id FROM notes').all().map((r) => r.id), ['b']);
});

/** Just enough of the browser's row store for idbRows() in saved.js. A row whose id is `bad` can't be read, and then nor can the whole list, as in Chrome. */
function rowStore() {
  const dbs = new Map();
  const soon = (f) => setTimeout(f, 0);
  const open = (name) => {
    const req = {};
    soon(() => {
      if (!dbs.has(name)) dbs.set(name, new Map());
      const rows = dbs.get(name);
      const transaction = () => {
        const tx = {};
        const done = (result) => { soon(() => tx.oncomplete()); return { result }; };
        const failed = () => { tx.error = new Error('Failed to read'); soon(() => tx.onerror()); return {}; };
        tx.objectStore = () => ({
          put: (r) => done(void rows.set(r.id, structuredClone(r))), get: (id) => (id === rows.bad ? failed() : done(structuredClone(rows.get(id)))),
          getAll: () => (rows.bad ? failed() : done([...rows.values()].map((r) => structuredClone(r)))), getAllKeys: () => done([...rows.keys()]), delete: (id) => done(void rows.delete(id)),
        });
        return tx;
      };
      req.result = { transaction, close() {} };
      req.onsuccess();
    });
    return req;
  };
  return { open, dbs };
}

/** Found by a second reader: the round went on past the ride that can't be read, and what follows it did not. */
test('a ride discarded on the other device takes its bests along; while another one here can’t be read that waits, so no best is lost', async () => {
  const was = [globalThis.indexedDB, globalThis.localStorage, globalThis.fetch, globalThis.dispatchEvent];
  try {
    const h = home();
    const other = asker(HOME, (await signIn(h)).token, h.fetch);
    const send = async (row, changed, headers) => other(`/row/ride/${row.id}`, { method: 'PUT', headers: { 'x-changed': String(changed), ...headers }, body: await pack({ ...row, changed }) });
    const [mine, theirs, odd] = [200, 300, 250].map((w, i) => ({ id: T + i, sum: { bests: [{ sec: 60, w }] } }));
    for (const r of [mine, theirs, odd]) await send(r, r.id);
    const { storage } = await signIn(h);
    const store = rowStore();
    const heard = [];
    [globalThis.indexedDB, globalThis.localStorage, globalThis.dispatchEvent, globalThis.fetch] = [store, storage, (e) => void heard.push(e.type), h.fetch];
    const go = () => copyNow({ doc: { body: { dataset: {} }, getElementById: () => null }, storage, where: { home: HOME } });
    assert.equal((await go()).did, 'all');
    assert.equal(loadBests(storage)[60], 300);
    await send(theirs, T + 100, { 'x-gone': String(T + 100) });
    store.dbs.get('domestique-history').bad = odd.id;
    heard.length = 0;
    assert.equal((await go()).did, 'later');
    assert.equal(loadBests(storage)[60], 300, 'nothing is worked out from half the rides');
    delete store.dbs.get('domestique-history').bad;
    assert.equal((await go()).did, 'all');
    assert.ok(store.dbs.get('domestique-history').get(theirs.id).discarded);
    assert.equal(loadBests(storage)[60], 250);
    assert.ok(heard.includes('domestique:came'));
  } finally {
    [globalThis.indexedDB, globalThis.localStorage, globalThis.fetch, globalThis.dispatchEvent] = was;
  }
});

test('"I deleted my account and pressed Sign in again." A round still going then says nothing of being signed out elsewhere', async () => {
  for (const [here, did] of [[true, 'nothing'], [false, 'signed-out']]) {
    const h = home();
    const { storage, token } = await signIn(h);
    let onItsWay, answer;
    const [asked, answered] = [new Promise((ok) => { onItsWay = ok; }), new Promise((ok) => { answer = ok; })];
    const was = [globalThis.indexedDB, globalThis.localStorage, globalThis.fetch, globalThis.dispatchEvent];
    try {
      [globalThis.indexedDB, globalThis.localStorage, globalThis.dispatchEvent] = [rowStore(), storage, () => {}];
      globalThis.fetch = async (url, o) => { onItsWay(); await answered; return h.fetch(url, o); };
      const round = copyNow({ doc: { body: { dataset: {} }, getElementById: () => null }, storage, where: { home: HOME } });
      await asked;
      if (here) assert.equal(await leave('delete', { home: HOME, storage, get: h.fetch }), '');
      else await h.fetch(`${HOME}/me`, { method: 'DELETE', headers: { authorization: `Bearer ${token}` } }); // on another device
      answer();
      assert.equal((await round).did, did);
      assert.equal(signedIn(storage), null);
    } finally {
      [globalThis.indexedDB, globalThis.localStorage, globalThis.fetch, globalThis.dispatchEvent] = was;
    }
  }
});

test('"I closed the page while my new phone was copying." What had come is in the lifting list and the bests already', async () => {
  const was = [globalThis.indexedDB, globalThis.localStorage, globalThis.fetch, globalThis.dispatchEvent];
  try {
    const h = home();
    const old = asker(HOME, (await signIn(h)).token, h.fetch);
    const send = async (kind, row) => old(`/row/${kind}/${row.id}`, { method: 'PUT', headers: { 'x-changed': String(row.id) }, body: await pack({ ...row, changed: row.id }) });
    for (let i = 0; i < 3; i++) await send('lift', { id: T + i, at: T + i, name: `Day ${i}`, weights: { 'db-bench': { lb: 30 + i } } });
    await send('ride', { id: T + 5, sum: { bests: [{ sec: 60, w: 240 }] } });
    await send('ride', { id: T + 6, sum: { bests: [{ sec: 60, w: 200 }] } });
    const { storage } = await signIn(h);
    const store = rowStore();
    [globalThis.indexedDB, globalThis.localStorage, globalThis.dispatchEvent] = [store, storage, () => {}];
    let asked = 0;
    let reached;
    const last = new Promise((r) => { reached = r; });
    // the fifth row never comes: the page is closed while it is on its way
    globalThis.fetch = (url, o) => (url.includes('/row/') && (asked += 1) === 5 ? new Promise(() => reached()) : h.fetch(url, o));
    copyNow({ doc: { body: { dataset: {} }, getElementById: () => null }, storage, where: { home: HOME } });
    await last;
    const lifting = new StrengthStore(storage);
    assert.equal(store.dbs.get('domestique-lifts').size, 3);
    assert.deepEqual(lifting.sessions.map((s) => s.at), [T + 2, T + 1, T], 'every lift that is on the phone is in its list');
    assert.equal(lifting.lifts['db-bench'].lb, 32, 'and the newest one’s weight');
    assert.equal(loadBests(storage)[60], 240);
    assert.ok(storage.getItem(K.homeMark));
  } finally {
    [globalThis.indexedDB, globalThis.localStorage, globalThis.fetch, globalThis.dispatchEvent] = was;
  }
});

test('"Does it open with no signal?" Also after the host answered with an error: that never takes the good copy’s place', async () => {
  const kept = new Map();
  const on = {};
  let net;
  const caches = { open: async (name) => ({ put: async (r, res) => void (name === 'domestique-v5' && kept.set(r.url, res)), match: async () => undefined }), match: async (r) => kept.get(r.url)?.clone() };
  vm.runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), { self: { addEventListener: (n, f) => { on[n] = f; }, registration: { scope: 'https://site.test/' }, clients: { matchAll: async () => [] } }, caches, URL, Response, fetch: () => net() });
  const open = async (path) => {
    const after = [];
    let answer;
    on.fetch({ request: { url: `https://site.test/${path}`, method: 'GET', headers: new Headers() }, respondWith: (a) => { answer = a; }, waitUntil: (w) => after.push(w) });
    const res = await answer;
    await Promise.all(after);
    return res && `${res.status} ${await res.text()}`;
  };
  const says = (words, status) => async () => new Response(words, { status });
  const noSignal = async () => { throw new TypeError('Failed to fetch'); };
  net = says('lifting', 200);
  assert.equal(await open('strength.html'), '200 lifting');
  net = says('down', 503);
  assert.equal(await open('strength.html'), '200 lifting', 'the copy, while the host is down');
  assert.equal(await open('never-opened.html'), '503 down');
  net = says('no such file', 404);
  assert.equal(await open('strength.html'), '404 no such file', 'a file that is gone says so');
  net = noSignal;
  assert.equal(await open('strength.html'), '200 lifting');
  net = says('newer', 200);
  assert.equal(await open('strength.html'), '200 newer');
  net = noSignal;
  assert.equal(await open('strength.html'), '200 newer');
});

test('getting the live version’s files holds up none of the browser checks beside it, two at once included (lesson 158)', async () => {
  const was = process.env.LIVE_SHA;
  process.env.LIVE_SHA = 'HEAD'; // no network
  let turns = 0;
  const beside = setInterval(() => { turns += 1; }, 1);
  try {
    const both = await Promise.all([liveCheckout(), liveCheckout()]);
    assert.ok(turns > 0, 'nothing else ran until it was done');
    for (const { dir } of both) assert.ok(existsSync(`${dir}/ride.html`));
    assert.notEqual(both[0].dir, both[1].dir);
    for (const { dir } of both) rmSync(dir, { recursive: true, force: true });
  } finally {
    clearInterval(beside);
    if (was === undefined) delete process.env.LIVE_SHA; else process.env.LIVE_SHA = was;
  }
});
