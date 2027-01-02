/**
 * Lifts from the laptop, on the phone (ADR 0104). The questions are his: "Is Monday's workout on my phone?", "Is it there once?",
 * "I had tried things out: do those count now?", "Who else could get in through this?". The real server, the laptop's real server
 * between them, made-up people and workouts.
 */
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { memoryRows, records } from '../../src/saved.ts';
import { K } from '../../src/saved-keys.ts';
import { memoryStorage, StrengthStore } from '../../src/strength/store.ts';
import { asker, signedIn, sync } from '../../src/home/sync.ts';
import { homeWay } from '../../src/home/follow.ts';
import { pageHtml } from '../../src/home/page.ts';
import { takeCard, cardEmail } from '../../src/home/signin.ts';
import { handOver, signInByWindow } from '../../src/home/laptop.ts';
import { WHERE, whereFor } from '../../src/home/where.ts';
import { tagged, useAnother } from '../../src/home/another.ts';
import { leaveOut, putBack } from '../../src/strength/leave-out.ts';
import { settleLift, settleLifts } from '../../src/strength/settle.ts';
import { home } from '../../tools/home/stand-in.mts';
import { DOOR, PORT, PRACTICE_PORT, createLocal } from '../../tools/local/serve.mts';
import { freePort } from './free-port.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const T = Date.parse('2026-12-28T15:00:00Z');
const DAY = 86400000;
const HOME = 'http://home.test';
const lift = (at, more = {}) => ({ id: at, at, dayId: 'f4a', name: 'Bench day', coached: true, minutes: 40, setsDone: 12, setsPlanned: 13, lifts: [], items: [], weights: { 'db-bench': { weight: 30 } }, log: [{ ex: 'db-bench', reps: 10 }], ...more });
const LAPTOP = { home: 'x', door: DOOR, kinds: ['lift'], place: 'laptop' };

/** Every server a test started: one that fails must say so, not wait for its server for ever. */
const running = new Set<() => void>();
afterEach(() => { for (const stop of running) stop(); running.clear(); });

/** How a test asks: as `fetch` does, with the headers as a plain list. */
type Asking = { method?: string; body?: string; headers?: Record<string, string> };

/** The laptop's server with a home behind it; `net.on = false` is no internet. */
async function laptop(h, o = {}) {
  const net = { on: true, asked: [] };
  const make = (port) => createLocal({ port, keeper: { save: async () => ({}) }, ask: null, home: { url: HOME, door: DOOR, get: async (url, q) => { net.asked.push([q.method, url]); if (!net.on) throw new TypeError('fetch failed'); return h.fetch(url, q); } }, ...o });
  // The server has to know its port beforehand, and the other test files open ports at the same time: a taken one is passed over.
  let port, local;
  for (let i = 0; !local; i += 1) {
    port = await freePort();
    const one = make(port);
    await one.listen().then(() => { local = one; }, (e) => { if (e.code !== 'EADDRINUSE' || i > 20) throw e; });
  }
  const base = `http://localhost:${port}`;
  /** As Chrome sends it from the page itself, over the real port. */
  const get = (url, { method = 'GET', headers = {}, body }: { method?: string; headers?: any; body?: any } = {}) => new Promise<Response>((ok, no) => {
    const u = new URL(url);
    const req = request({ host: '127.0.0.1', port, method, path: u.pathname, headers: { host: u.host, 'sec-fetch-site': 'same-origin', ...headers } }, (res) => {
      const got = [];
      res.on('data', (d) => got.push(d)).on('end', () => ok(new Response(res.statusCode === 204 ? null : Buffer.concat(got), { status: res.statusCode, headers: { 'content-type': res.headers['content-type'] ?? '' } })));
    });
    req.on('error', no).end(body ? Buffer.from(body) : undefined);
  });
  running.add(() => { local.server.closeAllConnections(); local.server.close(); });
  return { base, net, get, at: `${base}/local/home` };
}

/** One device: its browser's storage, its lifts, and one round of copying as the pages do it. */
function device({ at, get, kinds = ['ride', 'lift'] }: { at: string; get?: typeof fetch; kinds?: string[] }) {
  const storage = memoryStorage();
  const rows = { lift: records('lift', { rows: memoryRows() }), ride: records('ride', { rows: memoryRows() }) };
  const used = (person) => Object.fromEntries(kinds.map((k) => [k, kinds.length === 1 ? tagged(rows[k], person) : rows[k]])); // the laptop notes which came from elsewhere
  const store = () => new StrengthStore(storage);
  return {
    storage, rows, store,
    async lifted(row) { store().addSession({ at: row.at, name: row.name, dayId: row.dayId, setsDone: row.setsDone }, row.weights); await rows.lift.put(row); },
    async go() {
      const me = signedIn(storage);
      const here = new Map((await rows.lift.all()).map((r) => [r.id, r]));
      const r = await sync({ ask: asker(at, me.token, get), storage, person: me.person, rows: madeUp(used(me.person)), busy: () => false, came: (kind, row) => { if (kind === 'lift') { here.set(row.id, row); settleLift(storage, row, [...here.values()]); } } });
      settleLifts(storage, await rows.lift.all());
      return r;
    },
    listed: () => store().sessions.map((s) => s.at),
  };
}

/** A phone signed in as ever, and a laptop signed in by its card. */
async function both() {
  const h = home();
  const l = await laptop(h);
  const phone = device({ at: HOME, get: h.fetch });
  const lap = device({ at: l.at, get: l.get, kinds: ['lift'] });
  assert.equal(await takeCard(h.card('rider@example.com'), { home: HOME, storage: phone.storage, get: h.fetch }), '');
  assert.equal(await takeCard(h.card('rider@example.com'), { home: HOME, storage: lap.storage, get: h.fetch }), '');
  return { h, l, phone, lap };
}

test('"Is Monday’s workout on my phone?" Every set of it, once, and it sets the next weights there', async () => {
  const { l, phone, lap } = await both();
  await lap.lifted(lift(T));
  assert.deepEqual(await lap.go(), { did: 'all', sent: 1, got: 0 });
  assert.deepEqual(await phone.go(), { did: 'all', sent: 0, got: 1 });
  assert.deepEqual(await phone.rows.lift.get(T), await lap.rows.lift.get(T));
  assert.deepEqual(phone.listed(), [T]);
  assert.equal(phone.store().lifts['db-bench'].weight, 30);
  for (const d of [lap, phone, lap, phone]) assert.deepEqual(await d.go(), { did: 'all', sent: 0, got: 0 }, 'and nothing goes twice');
  assert.deepEqual(phone.listed(), [T], 'once in the list');
});

test('A season on both: none missing, none twice, on either', async () => {
  const { l, phone, lap } = await both();
  for (let i = 0; i < 24; i += 1) {
    const d = i % 3 ? lap : phone;
    await d.lifted(lift(T + i * DAY, { weights: { 'db-bench': { weight: 30 + i } } }));
    if (i % 4 === 1) await lap.go();
    if (i % 5 === 1) await phone.go();
  }
  await lap.go(); await phone.go(); await lap.go();
  const want = Array.from({ length: 24 }, (_, i) => T + (23 - i) * DAY);
  for (const d of [phone, lap]) {
    assert.deepEqual(d.listed(), want);
    assert.deepEqual((await d.rows.lift.all()).map((r) => r.id).sort((a, b) => b - a), want);
    assert.equal(d.store().lifts['db-bench'].weight, 53, 'the newest lift sets the weights');
  }
});

test('A lift put right afterwards: the newer one wins on both', async () => {
  const { l, phone, lap } = await both();
  await lap.lifted(lift(T)); await lap.go(); await phone.go();
  await lap.rows.lift.put({ ...(await lap.rows.lift.get(T)), reps: 99 });
  await lap.go(); await phone.go();
  assert.equal((await phone.rows.lift.get(T)).reps, 99);
  assert.deepEqual(phone.listed(), [T]);
});

test('"No internet in the gym?" It says that it waits, the lift stays, and it goes later by itself', async () => {
  const { l, phone, lap } = await both();
  await lap.lifted(lift(T));
  l.net.on = false;
  const r = await lap.go();
  assert.equal(r.did, 'later');
  assert.equal(homeWay(LAPTOP, { token: 't' }, { at: Date.now() - 1000, only: 1 }, { did: r.did, at: Date.now() }).note, '1 only on this laptop');
  assert.ok(await lap.rows.lift.get(T));
  l.net.on = true;
  assert.equal((await lap.go()).did, 'all');
  assert.equal((await phone.go()).got, 1);
});

test('"I was trying things out." A try left out never leaves the laptop, and no longer counts there', async () => {
  const { l, phone, lap } = await both();
  await lap.lifted(lift(T - 2 * DAY, { weights: { 'db-bench': { weight: 20 }, curl: { weight: 15 } } }));
  await lap.lifted(lift(T - DAY, { weights: { 'db-bench': { weight: 99 }, row: { weight: 80 } } })); // the try
  await leaveOut(lap.storage, lap.rows.lift, T - DAY);
  assert.deepEqual(lap.listed(), [T - 2 * DAY]);
  assert.deepEqual(lap.store().lifts, { 'db-bench': { weight: 20 }, curl: { weight: 15 } }, 'its weights are taken back, the others stay');
  assert.deepEqual(await lap.go(), { did: 'all', sent: 1, got: 0 });
  await phone.go();
  assert.deepEqual(phone.listed(), [T - 2 * DAY]);
  assert.equal(await phone.rows.lift.get(T - DAY), null);
  assert.ok((await lap.rows.lift.get(T - DAY)).log.length, 'nothing is wiped');
  // unticked by mistake
  await putBack(lap.storage, lap.rows.lift, T - DAY);
  assert.deepEqual(lap.listed(), [T - DAY, T - 2 * DAY]);
  assert.equal(lap.store().lifts['db-bench'].weight, 99);
});

test('A weight changed since, by a later lift or by hand, is left alone when an old try goes', async () => {
  const { l, lap } = await both();
  await lap.lifted(lift(T - 2 * DAY, { weights: { 'db-bench': { weight: 99 }, curl: { weight: 15 } } }));
  await lap.lifted(lift(T - DAY, { weights: { 'db-bench': { weight: 25 } } }));
  lap.store().setLifts({ curl: { weight: 12 } });
  await leaveOut(lap.storage, lap.rows.lift, T - 2 * DAY);
  assert.deepEqual(lap.store().lifts, { 'db-bench': { weight: 25 }, curl: { weight: 12 } });
});

test('I closed the lid on Monday’s bench, did legs on the phone on Wednesday. Does Monday still set my bench?', async () => {
  const { l, phone, lap } = await both();
  await phone.lifted(lift(T - 7 * DAY, { weights: { 'db-bench': { weight: 40 }, squat: { weight: 90 } } }));
  await phone.go(); await lap.go();
  await lap.lifted(lift(T, { weights: { 'db-bench': { weight: 50 } } }));
  await phone.lifted(lift(T + 2 * DAY, { weights: { squat: { weight: 100 } } }));
  await phone.go(); await lap.go(); await phone.go(); await lap.go();
  for (const d of [phone, lap]) assert.deepEqual(d.store().lifts, { 'db-bench': { weight: 50 }, squat: { weight: 100 } });
  // but one I typed on the phone since stays, and so does one a newer workout left, also where only the list knows of it
  await lap.lifted(lift(T + 3 * DAY, { weights: { 'db-bench': { weight: 55 } } }));
  phone.store().setLifts({ 'db-bench': { weight: 45 } });
  await phone.lifted(lift(T + 4 * DAY, { weights: {} }));
  await lap.go(); await phone.go();
  assert.equal(phone.store().lifts['db-bench'].weight, 45);
  const listOnly = device({ at: HOME });
  listOnly.store().addSession({ at: T + DAY, name: 'x', lifts: [{ ex: 'curl' }] }, { curl: { weight: 20 } });
  settleLift(listOnly.storage, lift(T, { weights: { curl: { weight: 10 } } }));
  assert.equal(listOnly.store().lifts.curl.weight, 20);
});

test('A full list: a lift from its own time joins it, one from before all of it has its row only, and it sets nothing', () => {
  const d = device({ at: HOME });
  for (let i = 0; i < 60; i += 1) d.store().addSession({ at: T + 2 * i * DAY, name: 'x', lifts: [{ ex: 'row' }] }, { row: { weight: 80 } });
  assert.equal(settleLift(d.storage, lift(T - DAY, { weights: { curl: { weight: 5 } } })), false);
  assert.equal(settleLift(d.storage, lift(T + DAY, { weights: { curl: { weight: 10 }, row: { weight: 70 } } })), true);
  assert.equal(d.listed().length, 61);
  assert.deepEqual(d.store().lifts, { row: { weight: 80 }, curl: { weight: 10 } }, 'the lift nobody did since is set, the one done since is not');
  assert.equal(settleLifts(d.storage, [lift(T + 3 * DAY)]), true, 'one to add, none to take out');
  d.store().edit((x) => { x.forRows = [{ at: T + 3 * DAY }, { at: 1 }]; });
  settleLift(d.storage, { ...lift(T + 3 * DAY), discarded: 1 });
  assert.deepEqual(d.store().data.forRows, [{ at: 1 }], 'nothing of it waits to be written down');
});

test('An older lift put right on the laptop puts its weight right on the phone', async () => {
  const { l, phone, lap } = await both();
  await lap.lifted(lift(T)); await lap.lifted(lift(T + DAY, { weights: { squat: { weight: 100 } } }));
  await lap.go(); await phone.go();
  await lap.rows.lift.put({ ...(await lap.rows.lift.get(T)), weights: { 'db-bench': { weight: 35 } } });
  await lap.go(); await phone.go();
  assert.equal(phone.store().lifts['db-bench'].weight, 35);
});

test('Unticked by mistake and ticked again: an older workout has its weights back too', async () => {
  const d = device({ at: HOME });
  await d.lifted(lift(T, { weights: { 'db-bench': { weight: 50 } } }));
  await d.lifted(lift(T + DAY, { weights: { squat: { weight: 100 } } }));
  await leaveOut(d.storage, d.rows.lift, T);
  assert.deepEqual(d.store().lifts, { squat: { weight: 100 } });
  await putBack(d.storage, d.rows.lift, T);
  assert.deepEqual(d.store().lifts, { squat: { weight: 100 }, 'db-bench': { weight: 50 } });
  assert.deepEqual(d.listed(), [T + DAY, T]);
});

test('I had set 60 for the bench myself, then tried things out. Without the try, is it 60 again? A guess goes back to a guess', async () => {
  const d = device({ at: HOME });
  d.store().setLifts({ 'db-bench': { weight: 60, reps: 8, guess: false } });
  await d.lifted(lift(T, { items: [{ ex: 'db-bench', weight: 60, reps: 8, guess: false }, { ex: 'curl', weight: 15, reps: 10, guess: true }], weights: { 'db-bench': { weight: 80, reps: 8, guess: false }, curl: { weight: 40, guess: false } } }));
  await leaveOut(d.storage, d.rows.lift, T);
  assert.deepEqual(d.store().lifts, { 'db-bench': { weight: 60, reps: 8, guess: false } });
});

test('A lift thrown away on one device leaves the list on the other', async () => {
  const { l, phone, lap } = await both();
  await lap.lifted(lift(T)); await lap.lifted(lift(T + DAY)); await lap.go(); await phone.go();
  await leaveOut(lap.storage, lap.rows.lift, T);
  await lap.go(); await phone.go();
  assert.deepEqual(phone.listed(), [T + DAY]);
  assert.ok((await phone.rows.lift.get(T)).discarded);
  await phone.go(); await lap.go();
  for (const d of [phone, lap]) assert.deepEqual(d.listed(), [T + DAY], 'and it does not come back');
});

test('My phone was full when the lift came. Once there is room, is it in the list, and does it set my weights?', async () => {
  const { l, phone, lap } = await both();
  await phone.lifted(lift(T - DAY, { weights: { 'db-bench': { weight: 20 } } }));
  await lap.lifted(lift(T)); await lap.go();
  const { setItem } = phone.storage;
  phone.storage.setItem = (k, v) => { if (k === K.strength) throw new Error('full'); setItem(k, v); };
  await phone.go();
  const all = () => phone.rows.lift.all();
  assert.ok(await phone.rows.lift.get(T), 'the workout itself came');
  assert.equal(settleLifts(phone.storage, await all()), false);
  assert.deepEqual(phone.listed(), [T - DAY], 'no room for the list yet');
  phone.storage.setItem = setItem;
  assert.deepEqual((await phone.go()).got, 0, 'it is not sent for again');
  assert.deepEqual(phone.listed(), [T, T - DAY]);
  assert.equal(phone.store().lifts['db-bench'].weight, 30);
  assert.equal(settleLifts(phone.storage, await all()), false, 'and then there is nothing left to do');
});

test('Settling the list never brings back an old one that made room, one thrown away, or the lift still open', async () => {
  const phone = device({ at: HOME });
  for (let i = 0; i < 70; i += 1) await phone.lifted(lift(T + i * DAY));
  const s = phone.store();
  s.edit((d) => { d.sessions = d.sessions.slice(0, 60); });
  const all = () => phone.rows.lift.all();
  assert.equal(settleLifts(phone.storage, await all()), false);
  assert.equal(phone.listed().length, 60);
  await phone.rows.lift.put({ ...(await phone.rows.lift.get(T + 69 * DAY)), discarded: 1 }); // the page closed before the list heard of it
  assert.equal(settleLifts(phone.storage, await all()), true);
  assert.ok(!phone.listed().includes(T + 69 * DAY));
  assert.ok(phone.listed().includes(T + 9 * DAY) && !phone.listed().includes(T), 'the next one back fills the gap, not the first ever');
  assert.equal(phone.listed().length, 60);
  assert.equal(settleLifts(phone.storage, await all()), false, 'and it says nothing changed when nothing did');
  await phone.rows.lift.put(lift(T + 80 * DAY));
  phone.storage.setItem(K.liftOpen, '{}'); // a full phone keeps a finished lift open, to finish again: it adds itself
  assert.equal(settleLifts(phone.storage, await all()), false);
});

test('"Who else could get in through my laptop?" Only its own page, only with a sign-in, and only to the lifts', async () => {
  const { h, l, lap } = await both();
  const authorization = `Bearer ${signedIn(lap.storage).token}`;
  const status = async (path: string, o: Asking = {}) => (await l.get(`${l.at}${path}`, { ...o, headers: { authorization, ...o.headers } })).status;
  assert.equal(await status('/since/0'), 200);
  l.net.asked.length = 0;
  for (const [why, path, o] of [
    ['another site', '/since/0', { headers: { 'sec-fetch-site': 'cross-site' } }], ['another port here', '/since/0', { headers: { 'sec-fetch-site': 'same-site' } }], ['typed in', '/since/0', { headers: { 'sec-fetch-site': 'none' } }],
    ['no sign-in', '/since/0', { headers: { authorization: '' } }], ['the account', '/me', { method: 'DELETE' }], ['a ride', '/row/ride/7', {}], ['a new sign-in', '/signin', { method: 'POST', body: '{}' }],
    ['feedback from another site', '/note', { method: 'POST', body: '{}', headers: { 'sec-fetch-site': 'cross-site' } }], ['elsewhere', '/row/lift/..%2f..', {}], ['a method', '/row/lift/7', { method: 'DELETE' }],
  ] as [string, string, Asking][]) assert.ok([403, 404, 405].includes(await status(path, o)), why);
  assert.deepEqual(l.net.asked, [], 'none of it was passed on');
  assert.equal(await status('/row/lift/7', { method: 'PUT', body: 'x'.repeat(2_000_001), headers: { 'x-changed': '5' } }), 413);
  assert.equal(await status('/signin', { method: 'DELETE' }), 200, 'signing out goes through');
  assert.equal((await lap.go()).did, 'signed-out');
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM devices').get().n, 1, 'the phone stays signed in');
});

test('"And a practice?" It has no way online, on any page, nor has any other address', async () => {
  const h = home();
  const real = await laptop(h);
  const page = async (l, p) => (await l.get(`${l.base}/${p}`)).text();
  for (const p of ['strength.html', 'devices.html', 'index.html', 'ride.html']) {
    assert.match(await page(real, p), /domestiqueHome = \{"home":"http:\/\/localhost:\d+\/local\/home"/, p);
  }
  for (const o of [{ practice: true }, { home: null }]) {
    const l = await laptop(h, o);
    for (const p of ['strength.html', 'devices.html', 'index.html', 'ride.html']) assert.match(await page(l, p), /domestiqueHome = \{"home":null\}/, p);
    assert.equal((await l.get(`${l.at}/since/0`, { headers: { authorization: 'Bearer x' } })).status, 404);
    }
  assert.deepEqual(real.net.asked, []);
  assert.equal(WHERE.laptop, `http://localhost:${PORT}`, 'the public page answers the real address only');
});

test('"Google said no on my laptop." A page there that was told no way in never shows Google’s own button: it says what to do, and that nothing is lost', () => {
  for (const host of [`localhost:${PORT}`, `127.0.0.1:${PORT}`, `localhost:${PRACTICE_PORT}`]) {
    const where = whereFor(host, undefined);
    assert.deepEqual([where.home, where.google], [null, undefined], host);
    const out = pageHtml({ where, me: null, mark: {}, counts: { ride: 0, lift: 2 }, said: '', at: '' });
    assert.match(out, /press Control and C, then start it again/);
    assert.match(out, /Your workouts are safe on this laptop\./);
    assert.doesNotMatch(out, /dv-google/);
  }
  assert.equal(whereFor('ejclark.github.io', undefined).home, WHERE.home);
  assert.equal(whereFor(`localhost:${PORT}`, LAPTOP), LAPTOP);
  assert.equal(whereFor(`localhost.example.com:${PORT}`, undefined).google, WHERE.google);
});

type Hears = (e: { data: unknown; origin: string; source: object }) => void;
/** One made-up window. face: what the window that it opened holds of it; opened: the address it opened. */
type Pane = Pick<Window, 'addEventListener' | 'removeEventListener'> & { origin: string; hears: Set<Hears>; closed: boolean; face?: Pick<Window, 'postMessage'>; postMessage?: Window['postMessage']; open?: Window['open']; opened?: string|URL };
/** Two windows that can send each other messages as browsers do: only to the address named, and signed with where they come from. */
function windows(openerAt) {
  const make = (origin: string): Pane => { const hears = new Set<Hears>(); return { origin, hears, addEventListener: (_, f) => hears.add(f), removeEventListener: (_, f) => hears.delete(f), closed: false }; };
  const [main, small] = [make(openerAt), make('https://ejclark.github.io')];
  const post = (to: Pane, from: Pane) => (data: unknown, target: string | WindowPostMessageOptions) => { if (target === to.origin) queueMicrotask(() => { for (const f of [...to.hears]) f({ data: structuredClone(data), origin: from.origin, source: from === small ? small : main.face }); }); };
  main.face = { postMessage: post(main, small) }; // what the small window holds of the one that opened it
  small.postMessage = post(small, main);
  main.open = (url) => { main.opened = url; return small as Pane & Window; };
  return { main, small };
}

test('"What do I do?" Sign in once in a small window, and the laptop has a sign-in of its own; the window keeps none', async () => {
  const h = home();
  const { main, small } = windows('http://localhost:8765');
  const storage = memoryStorage();
  const waits = signInByWindow({ where: LAPTOP, storage, win: main, get: h.fetch });
  assert.equal(main.opened, DOOR);
  assert.equal(await handOver(h.card('rider@example.com'), { home: HOME, laptop: 'http://localhost:8765', opener: main.face, get: h.fetch, win: small }), '');
  assert.equal(await waits, '');
  assert.ok(signedIn(storage).token);
  assert.equal(main.hears.size + small.hears.size, 0, 'nobody goes on listening');
});

test('Another page opens that window to get at my sign-in: it gets nothing, and the sign-in is void', async () => {
  const h = home();
  const { main, small } = windows('https://evil.example');
  const got = [];
  main.addEventListener('message', (e) => got.push(e.data));
  assert.match(await handOver(h.card('rider@example.com'), { home: HOME, laptop: 'http://localhost:8765', opener: main.face, get: h.fetch, win: small, waitMs: 20 }), /didn’t answer/);
  assert.deepEqual(got, []);
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM devices').get().n, 0);
});

test('The laptop takes a sign-in from the window it opened, and from nobody else', async () => {
  const { main, small } = windows('http://localhost:8765');
  const storage = memoryStorage();
  const waits = signInByWindow({ where: LAPTOP, storage, win: main, every: 5 });
  const data = { domestique: 'sign-in', token: 'f'.repeat(64), person: 9, who: 'x' };
  for (const e of [{ data, origin: 'https://evil.example', source: small }, { data, origin: 'https://ejclark.github.io', source: {} }, { data: { ...data, token: 7 }, origin: 'https://ejclark.github.io', source: small }]) for (const f of [...main.hears]) f(e);
  small.closed = true;
  assert.equal(await waits, null, 'closed without signing in: nothing is said');
  assert.equal(signedIn(storage), null);
  assert.match(await signInByWindow({ where: LAPTOP, storage, win: { ...main, open: () => null } }), /blocked the window/);
});

test('No room on the laptop to keep the sign-in: said, and nobody is left holding it', async () => {
  const h = home();
  const { main, small } = windows('http://localhost:8765');
  const storage = { ...memoryStorage(), setItem() { throw new Error('full'); } };
  const waits = signInByWindow({ where: { ...LAPTOP, home: HOME }, storage, win: main, get: h.fetch });
  assert.match(await handOver(h.card('rider@example.com'), { home: HOME, laptop: 'http://localhost:8765', opener: main.face, get: h.fetch, win: small }), /no room/);
  assert.match(await waits, /no room/);
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM devices').get().n, 0);
});

test('Not invited, or another account than the lifts here belong to: said in the window, and nothing mixes', async () => {
  const h = home();
  const stranger = windows('http://localhost:8765');
  assert.match(await handOver(h.card('stranger@example.com'), { home: HOME, laptop: 'http://localhost:8765', opener: stranger.main.face, get: h.fetch, win: stranger.small }), /invite list/);
  const storage = memoryStorage();
  await takeCard(h.card('rider@example.com'), { home: HOME, storage, get: h.fetch });
  storage.removeItem(K.homeSignIn);
  const { main, small } = windows('http://localhost:8765');
  const waits = signInByWindow({ where: LAPTOP, storage, win: main, get: h.fetch });
  assert.match(await handOver(h.card('partner@example.com'), { home: HOME, laptop: 'http://localhost:8765', opener: main.face, get: h.fetch, win: small }), /another account/);
  assert.match(await waits, /another account/);
  assert.equal(signedIn(storage), null);
});

test('The laptop’s page You: which lifts go, one way in, and no way to delete the account there', () => {
  const s = { where: LAPTOP, me: null, mark: {}, counts: { ride: 0, lift: 2 }, said: '', at: '' as const };
  const out = pageHtml({ ...s, lifts: [lift(T), lift(T - DAY, { name: 'Easy <b>', setsDone: 3, discarded: 1 })] });
  assert.match(out, /data-do="window"/);
  assert.doesNotMatch(out, /dv-google|this phone|rides/);
  assert.equal(out.match(/data-lift="\d+" checked/g).length, 1);
  assert.match(out, /Easy &lt;b&gt;/);
  assert.match(out, /12 of 13 sets/);
  const mine = pageHtml({ ...s, me: { token: 't' }, mark: { at: Date.now() } });
  assert.match(mine, /Sign out on this laptop/);
  assert.doesNotMatch(mine, /Delete my account|this phone|rides/);
  assert.match(mine, /href="strength.html"/);
  assert.equal(homeWay(LAPTOP, null, {}).note, 'See lifts on your phone');
});

/** The laptop signed in by its card, as that made-up person; the page's own words for it come back. */
const signsIn = (h, d, email) => takeCard(h.card(email), { home: HOME, storage: d.storage, get: h.fetch });
/** A wrong pick: the laptop with two lifts of his went to the partner's account, whose phone has a lift of its own. */
async function wrongPick() {
  const h = home();
  const l = await laptop(h);
  const [mine, theirs] = [device({ at: HOME, get: h.fetch }), device({ at: HOME, get: h.fetch })];
  const lap = device({ at: l.at, get: l.get, kinds: ['lift'] });
  assert.equal(await signsIn(h, mine, 'rider@example.com'), '');
  assert.equal(await signsIn(h, theirs, 'partner@example.com'), '');
  await theirs.lifted(lift(T - 5 * DAY, { name: 'Theirs', weights: { 'db-bench': { weight: 10 }, curl: { weight: 7 } } }));
  await theirs.go();
  await lap.lifted(lift(T - DAY)); await lap.lifted(lift(T, { weights: { 'db-bench': { weight: 35 } }, talk: ['ready'] }));
  assert.equal(await signsIn(h, lap, 'partner@example.com'), '');
  assert.deepEqual(await lap.go(), { did: 'all', sent: 2, got: 1 });
  await theirs.go();
  assert.deepEqual(theirs.listed(), [T, T - DAY, T - 5 * DAY], 'it did go wrong');
  assert.deepEqual(lap.listed(), [T, T - DAY, T - 5 * DAY]);
  const another = (o = {}) => useAnother({ ask: asker(l.at, signedIn(lap.storage).token, madeUp(l.get)), storage: lap.storage, rows: lap.rows.lift, ...o });
  return { h, l, mine, theirs, lap, another };
}

test('"I picked the wrong account." Use another: every lift of mine is on my phone, none is left with the other person, and theirs isn’t mixed in', async () => {
  const { h, mine, theirs, lap, another } = await wrongPick();
  assert.deepEqual(await another(), { said: '', lifts: 2 });
  assert.equal(signedIn(lap.storage), null);
  assert.deepEqual(lap.listed(), [T, T - DAY], 'mine stay, theirs left');
  assert.deepEqual((await lap.rows.lift.all()).map((r) => r.id).sort(), [T - DAY, T]);
  assert.deepEqual((await lap.rows.lift.get(T)).talk, ['ready'], 'whole, with what only this laptop has');
  assert.deepEqual(lap.store().lifts, { 'db-bench': { weight: 35 } }, 'no weight of theirs is left');
  assert.equal(await signsIn(h, lap, 'rider@example.com'), '', 'the right account is let in');
  assert.deepEqual(await lap.go(), { did: 'all', sent: 2, got: 0 });
  await mine.go(); await theirs.go();
  assert.deepEqual(mine.listed(), [T, T - DAY]);
  assert.equal(mine.store().lifts['db-bench'].weight, 35);
  assert.deepEqual(theirs.listed(), [T - 5 * DAY]);
  assert.deepEqual(theirs.store().lifts, { 'db-bench': { weight: 10 }, curl: { weight: 7 } }, 'and their weights are as they were');
  for (const d of [lap, mine, theirs, lap]) assert.deepEqual(await d.go(), { did: 'all', sent: 0, got: 0 }, 'and it stays so');
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM rows WHERE person = 2 AND gone IS NULL').get().n, 1, 'their account holds their own lift only');
});

test('It was the right account after all, and I pressed it by mistake. Signing in there again brings everything back', async () => {
  const { h, theirs, lap, another } = await wrongPick();
  await another();
  await theirs.go(); // their phone has already heard that they are gone
  assert.equal(await signsIn(h, lap, 'partner@example.com'), '');
  assert.deepEqual(await lap.go(), { did: 'all', sent: 2, got: 1 });
  await theirs.go();
  for (const d of [lap, theirs]) {
    assert.deepEqual(d.listed(), [T, T - DAY, T - 5 * DAY]);
    assert.equal(d.store().lifts['db-bench'].weight, 35);
  }
});

test('The internet drops halfway through that. No lift is lost, wherever it stopped, and pressing it again finishes', async () => {
  for (let at = 0; at < 6; at += 1) {
    const { h, l, mine, lap, another } = await wrongPick();
    const { token } = signedIn(lap.storage);
    let n = 0;
    const r = await another({ ask: asker(l.at, token, madeUp((...a) => { if ((n += 1) > at) throw new TypeError('fetch failed'); return l.get(...a); })) });
    assert.ok(lap.listed().includes(T) && lap.listed().includes(T - DAY), `after ${at}`);
    for (const id of [T, T - DAY]) assert.ok(!(await lap.rows.lift.get(id)).discarded);
    if (r.said) {
      assert.ok(signedIn(lap.storage), 'still signed in, so it can be tried again');
      await lap.go(); // the page may copy in between
      assert.deepEqual(lap.listed(), [T, T - DAY, T - 5 * DAY], `a round after ${at} takes nothing away`);
      assert.equal((await another()).said, '');
    }
    assert.equal(await signsIn(h, lap, 'rider@example.com'), '');
    await lap.go(); await mine.go();
    assert.deepEqual(mine.listed(), [T, T - DAY], `after ${at}`);
  }
});

test('Another account is not for now while a lift is open, one can’t be read, or a newer version waits there: said, and nothing changed', async () => {
  const { theirs, lap, another } = await wrongPick();
  const as = async () => [lap.listed(), lap.store().lifts, await lap.rows.lift.all(), signedIn(lap.storage)];
  const was = await as();
  lap.storage.setItem(K.liftOpen, '1');
  assert.match((await another()).said, /still open/);
  lap.storage.removeItem(K.liftOpen);
  assert.match((await another({ rows: { ...lap.rows.lift, readable: async () => ({ rows: [], unread: 1 }) } })).said, /can’t be read/);
  await theirs.rows.lift.put({ ...(await theirs.rows.lift.get(T)), reps: 99 }); await theirs.go();
  assert.match((await another()).said, /newer/);
  assert.deepEqual(await as(), was);
});

test('A lift that came from the account and was put right there since is still theirs, one of mine put right there is still mine', async () => {
  const { h, theirs, mine, lap, another } = await wrongPick();
  for (const id of [T, T - 5 * DAY]) await theirs.rows.lift.put({ ...(await theirs.rows.lift.get(id)), reps: 99 });
  await theirs.go(); await lap.go();
  assert.deepEqual(await another(), { said: '', lifts: 2 });
  assert.deepEqual(lap.listed(), [T, T - DAY]);
  await signsIn(h, lap, 'rider@example.com'); await lap.go(); await mine.go();
  assert.equal((await mine.rows.lift.get(T)).reps, 99);
});

test('"Which account is that?" The window asks before anything is copied, and the laptop’s page keeps saying it', async () => {
  const h = home();
  assert.equal(cardEmail(h.card('rider@example.com')), 'rider@example.com');
  assert.equal(cardEmail(h.card('zoë@example.com')), 'zoë@example.com');
  for (const x of ['', 'a.b.c', null, h.card(7)]) assert.equal(cardEmail(x), '');
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM people').get().n, 0, 'reading it asks nobody');
  const { main, small } = windows('http://localhost:8765');
  const storage = memoryStorage();
  const waits = signInByWindow({ where: LAPTOP, storage, win: main, get: h.fetch });
  await handOver(h.card('rider@example.com'), { home: HOME, laptop: 'http://localhost:8765', opener: main.face, get: h.fetch, win: small });
  await waits;
  const me = signedIn(storage);
  assert.equal(me.email, 'rider@example.com');
  const s = { where: LAPTOP, me, mark: { at: Date.now() }, counts: { ride: 0, lift: 2 }, said: '', at: '' as const };
  assert.match(pageHtml(s), /Your lifts go to <b>rider@example\.com<\/b>/);
  assert.match(pageHtml({ ...s, me: { ...me, email: '<img>@x' } }), /&lt;img&gt;@x/);
  assert.match(pageHtml(s), /data-do="other"/);
  const ask = pageHtml({ ...s, at: 'other' });
  assert.match(ask, /stays? on this laptop/);
  assert.match(ask, /data-do="another"/);
  assert.match(ask, /data-do="keep"/);
});

test('One I did since and never copied, and one I threw away here: the first goes to my phone, the second to nobody', async () => {
  const { h, mine, theirs, lap, another } = await wrongPick();
  await lap.lifted(lift(T + DAY, { weights: {} }));
  await leaveOut(lap.storage, lap.rows.lift, T - DAY);
  assert.deepEqual(await another(), { said: '', lifts: 2 });
  await signsIn(h, lap, 'rider@example.com');
  await lap.go(); await mine.go(); await theirs.go();
  assert.deepEqual(mine.listed(), [T + DAY, T]);
  assert.deepEqual(theirs.listed(), [T - 5 * DAY]);
});

test('a note about the app goes through as it was said, and a ride or a new sign-in still does not (ADR 0116)', async () => {
  const h = home({ invited: 'lifter@example.com' });
  const l = await laptop(h);
  const { token } = await (await h.fetch(`${HOME}/signin`, { method: 'POST', body: JSON.stringify({ credential: h.card('lifter@example.com') }) })).json();
  const headers = { authorization: `Bearer ${token}` };
  const note = { op: 'keep', id: 'lift-1000-1', text: 'the rest is too long', last: 1000 };
  const post = (path, more = {}) => l.get(`${l.at}${path}`, { method: 'POST', headers, body: JSON.stringify(note), ...more });
  assert.deepEqual(await (await post('/note')).json(), { ok: true });
  assert.deepEqual(await (await post('/note')).json(), { ok: true }); // asked again: the same one
  assert.deepEqual(h.db.prepare('SELECT body FROM notes').all().map((r) => JSON.parse(r.body as string).text), ['the rest is too long']);
  assert.equal((await post('/note', { body: JSON.stringify({ op: 'add', id: 'ride-note-1', line: 'Bigger text' }) })).status, 403, 'nothing for the public list');
  assert.equal((await post('/note', { body: 'null' })).status, 403);
  assert.equal((await post('/signin')).status, 404);
  assert.equal((await post('/note', { headers: {} })).status, 403);
  assert.equal((await post('/note', { headers: { ...headers, 'sec-fetch-site': 'cross-site' } })).status, 403);
});
