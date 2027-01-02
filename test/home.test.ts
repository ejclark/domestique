/**
 * The home online (ADR 0067). A rider's questions: "Is my ride on my laptop too?", "What if I have no signal?", "What did it
 * send?", "Who else can see it?", "Can I take it back?". The real server and the real door, made-up people and rides.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { memoryRows, records } from '../src/saved.ts';
import { K } from '../src/saved-keys.ts';
import { memoryStorage, StrengthStore } from '../src/strength/store.ts';
import { liftDetail } from '../src/strength/lift-rows.ts';
import { TRAVELS, asker, forTheRoad, markOf, signedIn, sync, unpack } from '../src/home/sync.ts';
import { rideCame } from '../src/home/arrive.ts';
import { settleLift } from '../src/strength/settle.ts';
import { busyNow, homeLine, homeWay, wayHtml } from '../src/home/follow.ts';
import { leave, pageHtml, roundLine, TAP_MS } from '../src/home/page.ts';
import { whereFor } from '../src/home/where.ts';
import { takeCard } from '../src/home/signin.ts';
import { loadBests } from '../src/summary.ts';
import { home } from '../tools/home/stand-in.mts';
import { madeUp } from '../tools/types/made-up.mts';

const HOME = 'http://home.test';
const T = Date.parse('2026-12-20T15:00:00Z');
const ride = (id = T, more = {}) => ({ id, sum: { np: 171, moving: '15:00', bests: [{ sec: 60, w: 240 }] }, snap: { movingMs: 9e5 }, inBand: 80, totals: null, events: [{ type: 'ride-start', t: id }], talk: [{ heard: 'pretend words' }], samples: Array.from({ length: 900 }, (_, i) => ({ t: id + i * 1000, watts: 150 + (i % 60), hr: 140, rpm: 85, mph: 16.4 })), ...more });
const lift = (at, more = {}) => ({ id: at, at, dayId: 'f3a', name: 'Day A', coached: true, minutes: 40, setsDone: 20, lifts: [], items: [], weights: { 'db-bench': { weight: 45 } }, log: [{ reps: 10 }], ...more });

/** One pretend device. */
function device(h, { signal = () => true }: { signal?: (...a: any[]) => any } = {}) {
  const storage = memoryStorage();
  const rows = { ride: records('ride', { rows: memoryRows() }), lift: records('lift', { rows: memoryRows() }) };
  const sent = [];
  const get = async (url, o) => {
    if (!signal()) throw new TypeError('Failed to fetch');
    if (o?.method === 'PUT') sent.push({ url, body: o.body, headers: o.headers });
    return h.fetch(url, o);
  };
  const came = [];
  return {
    storage, rows, sent, came, get,
    signin: (email = 'rider@example.com', o?) => takeCard(h.card(email, o), { home: HOME, storage, get }),
    go: (busy: (...a: any[]) => any = () => false) => { const me = signedIn(storage); return sync({ ask: asker(HOME, me.token, get), storage, person: me.person, rows, busy, came: (...a) => came.push(a) }); },
    leave: (how) => leave(how, { home: HOME, storage, get }),
  };
}
async function pair(o?) {
  const h = home();
  const [a, b] = [device(h, o), device(h)];
  assert.deepEqual([await a.signin(), await b.signin()], ['', '']);
  return { h, a, b };
}

test('"Is my ride on my laptop too?" Every reading of it, and the lift, and nothing goes twice', async () => {
  const { a, b } = await pair();
  await a.rows.ride.put(ride());
  await a.rows.lift.put(lift(T + 9e6));
  assert.deepEqual(await a.go(), { did: 'all', sent: 2, got: 0 });
  assert.deepEqual(await b.go(), { did: 'all', sent: 0, got: 2 });
  const { talk, ...said } = await a.rows.ride.get(T);
  assert.deepEqual(await b.rows.ride.get(T), said, 'the same ride, but for what was said to the coach');
  assert.deepEqual(await b.rows.lift.get(T + 9e6), await a.rows.lift.get(T + 9e6));
  for (const d of [a, b]) assert.deepEqual(await d.go(), { did: 'all', sent: 0, got: 0 });
});

test('two devices add up: each ends with both rides', async () => {
  const { a, b } = await pair();
  await a.rows.ride.put(ride(T));
  await b.rows.ride.put(ride(T + 1e8));
  await a.go(); await b.go(); await a.go();
  for (const d of [a, b]) assert.deepEqual((await d.rows.ride.all()).map((r) => r.id).sort(), [T, T + 1e8]);
});

test('"What did it send?" Only what is on the list: never the coach’s report, never a field nobody listed', async () => {
  const { a } = await pair();
  await a.rows.ride.put(ride(T, { newThing: 'private' }));
  await a.go();
  const row = await unpack(a.sent[0].body);
  assert.deepEqual(Object.keys(row).filter((k) => !TRAVELS.ride.includes(k)), []);
  assert.doesNotMatch(JSON.stringify(row), /pretend words|private/);
  // and nothing a ride or a lift needs is left behind: a field added there must be put on the list, or kept off it on purpose
  assert.deepEqual(Object.keys(ride()).filter((k) => !TRAVELS.ride.includes(k)), ['talk']);
  const detail = liftDetail({ items: [] }, {}, madeUp({ log: [], endedAt: 1, awayMs: 0 }));
  assert.deepEqual(Object.keys({ ...lift(1), ...detail }).filter((k) => !TRAVELS.lift.includes(k)), []);
  assert.deepEqual(forTheRoad('ride', { id: 1, talk: [1] }), { id: 1 });
});

test('"What if I have no signal?" The ride is safe here, and goes later', async () => {
  let on = true;
  const h = home();
  const [c, d] = [device(h, { signal: () => on }), device(h)];
  await c.signin(); await d.signin();
  await c.rows.ride.put(ride());
  on = false;
  assert.equal((await c.go()).did, 'later');
  assert.equal((await c.rows.ride.get(T)).samples.length, 900);
  on = true;
  assert.equal((await c.go()).sent, 1);
  assert.equal((await d.go()).got, 1);
});

test('a ride or lift that starts stops it before the next row', async () => {
  const { a } = await pair();
  await a.rows.ride.put(ride(T)); await a.rows.ride.put(ride(T + 1e8));
  assert.deepEqual(await a.go(() => true), { did: 'stopped', sent: 0, got: 0 });
  let asked = 0;
  assert.deepEqual(await a.go(() => (asked += 1) > 1), { did: 'stopped', sent: 1, got: 0 });
  assert.equal((await a.go()).sent, 1);
});

test('a discard reaches the other device, putting it back does too, and each keeps its own coach report', async () => {
  const { a, b } = await pair();
  await a.rows.ride.put(ride()); await a.go(); await b.go();
  await b.rows.ride.put({ ...(await b.rows.ride.get(T)), discarded: Date.now() });
  await b.go(); await a.go();
  const there = await a.rows.ride.get(T);
  assert.ok(there.discarded && there.talk.length === 1 && there.samples.length === 900);
  const { discarded, ...back } = there;
  await a.rows.ride.put(back);
  await a.go(); await b.go();
  assert.equal((await b.rows.ride.get(T)).discarded, undefined);
});

test('a ride taken off this phone doesn’t come back from the home, and a new device never gets a discarded one', async () => {
  const { h, a } = await pair();
  await a.rows.ride.put(ride()); await a.go();
  await a.rows.ride.put(ride(T, { discarded: Date.now() }));
  await a.go();
  await a.rows.ride.remove(T);
  await a.go();
  assert.equal(await a.rows.ride.get(T), null);
  const { a: x } = await pair();
  await x.rows.ride.put(ride()); await x.rows.ride.remove(T); await x.rows.ride.put(ride(T + 1));
  await x.go(); await x.rows.ride.remove(T + 1); x.storage.setItem(K.homeMark, JSON.stringify({ ...markOf(x.storage, 1), after: 0 }));
  await x.go();
  assert.equal(await x.rows.ride.get(T + 1), null, 'one it sent itself is no news, whatever number it asks from');
  const c = device(h);
  await c.signin();
  assert.deepEqual(await c.go(), { did: 'all', sent: 0, got: 0 });
  // a week on, the home lets go of what was in it
  h.db.exec(`UPDATE rows SET gone = ${Date.now() - 8 * 86400000}`);
  await c.go();
  assert.equal(h.db.prepare('SELECT body FROM rows').get().body, null);
});

/** The owner, Dec 23: what becomes of a ride is said once, as it ends. Before, a ride thrown away at the finish was sent online with every reading in it. */
test('"I threw that ride away." One never copied is never sent; one that was loses its readings online at once, and can still come back', async () => {
  const { h, a, b } = await pair();
  await a.rows.ride.put(ride(T, { discarded: Date.now() }));
  assert.deepEqual(await a.go(), { did: 'all', sent: 0, got: 0 });
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM rows').get().n, 0, 'thrown away at the finish: nothing left the phone');
  // Undo before anyone copied it: now it is a ride like any other
  await a.rows.ride.put(ride()); await a.go(); await b.go();
  await a.rows.ride.put({ ...(await a.rows.ride.get(T)), discarded: Date.now() });
  assert.equal((await a.go()).sent, 1);
  assert.deepEqual(Object.keys(await unpack(a.sent.at(-1).body)).sort(), ['changed', 'discarded', 'form', 'id'], 'the word that it is gone, and nothing it held');
  await b.go();
  assert.ok((await b.rows.ride.get(T)).discarded);
  assert.equal((await b.rows.ride.get(T)).samples.length, 900, 'the other device can still put it back');
  const { discarded, ...back } = await a.rows.ride.get(T);
  await a.rows.ride.put(back); await a.go();
  const c = device(h);
  await c.signin(); await c.go();
  assert.equal((await c.rows.ride.get(T)).samples.length, 900, 'put back, a new device gets it whole');
});

test('a discard still gets there when this device has lost its note of what it sent', async () => {
  const { h, a } = await pair();
  await a.rows.ride.put(ride()); await a.go();
  await a.rows.ride.put({ ...(await a.rows.ride.get(T)), discarded: Date.now() });
  a.storage.removeItem(K.homeMark);
  await a.go(); await a.go();
  assert.ok(h.db.prepare('SELECT gone FROM rows').get().gone);
  assert.ok((await a.rows.ride.get(T)).discarded, 'and it didn’t come back here');
});

/** Found by a second reader: the word that a ride is gone, saved over the ride itself, would have emptied it on every device. */
test('a ride discarded between "what is new?" and fetching it leaves every other device’s readings alone', async () => {
  const { h, a, b } = await pair();
  await a.rows.ride.put(ride()); await a.go(); await b.go();
  await a.rows.ride.put(ride(T, { totals: 1 })); // changed again, so the other device has it to fetch
  await a.go();
  const real = h.fetch;
  h.fetch = async (url, o) => {
    if (o?.method !== 'PUT' && url.endsWith(`/row/ride/${T}`)) { // just before the fetch, it is discarded, and an older server would hand over what was sent
      h.fetch = real;
      await a.rows.ride.put({ ...(await a.rows.ride.get(T)), discarded: Date.now() });
      await a.go();
      return new Response(a.sent.at(-1).body);
    }
    return real(url, o);
  };
  await b.go(); await b.go();
  const there = await b.rows.ride.get(T);
  assert.ok(there.discarded);
  assert.equal(there.samples.length, 900);
  assert.ok(there.sum);
});

test('a discard made while earlier rides are still going is heard before its turn comes', async () => {
  const { h, a } = await pair();
  await a.rows.ride.put(ride(T)); await a.rows.ride.put(ride(T + 1e8));
  let turn = 0;
  const busy = () => { turn += 1; return false; };
  const put = a.rows.ride.get;
  a.rows.ride.get = async (id) => { if (id === T + 1e8 && turn === 1) { turn = 9; await a.rows.ride.put(ride(id, { discarded: Date.now() })); } return put(id); };
  assert.equal((await a.go(busy)).sent, 1);
  assert.deepEqual(h.db.prepare('SELECT id FROM rows').all().map((r) => r.id), [String(T)]);
});

test('whatever an older page sends along with a discard, the home keeps nothing of it', async () => {
  const { h, a } = await pair();
  await h.fetch(`${HOME}/row/ride/7`, { method: 'PUT', body: 'every reading', headers: { authorization: `Bearer ${signedIn(a.storage).token}`, 'x-changed': '5', 'x-gone': '5' } });
  assert.deepEqual({ ...h.db.prepare('SELECT gone, body FROM rows').get() }, { gone: 5, body: null });
});

test('"Did it delete?" Signed out before the tap: no, and it says so. An answer lost on the way: the next try settles it', async () => {
  const { h, a, b } = await pair();
  await b.rows.ride.put(ride()); await b.go();
  h.db.exec('DELETE FROM devices WHERE since = (SELECT min(since) FROM devices) AND rowid = 1');
  assert.match(await a.leave('delete'), /^Not deleted: this phone was signed out/);
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM rows').get().n, 1);
  assert.equal(signedIn(a.storage), null);
  const deaf = async (url, o) => { await b.get(url, o); throw new TypeError('Failed to fetch'); };
  assert.match(await leave('delete', { home: HOME, storage: b.storage, get: deaf }), /may not be deleted/);
  assert.equal(await leave('delete', { home: HOME, storage: b.storage, get: b.get, tried: true }), '');
  assert.equal(signedIn(b.storage), null);
});

test('of two copies the newer wins, whichever arrives last', async () => {
  const { a, b } = await pair();
  await a.rows.lift.put(lift(T), { changed: T + 5 }); await a.go(); await b.go();
  await a.rows.lift.put(lift(T, { reps: 1 }), { changed: T + 10 });
  await b.rows.lift.put(lift(T, { reps: 2 }), { changed: T + 20 });
  await b.go(); await a.go(); await b.go();
  for (const d of [a, b]) assert.equal((await d.rows.lift.get(T)).reps, 2);
});

test('more than one answer’s worth of changes all arrive', async () => {
  const { a, b } = await pair();
  for (let i = 0; i < 230; i++) await a.rows.lift.put(lift(T + i));
  await a.go();
  assert.equal((await b.go()).got, 230);
});

test('"Who else can see it?" Not the other person, not a stranger, not without a sign-in, not a card made for another site', async () => {
  const { h, a } = await pair();
  await a.rows.ride.put(ride()); await a.go();
  const p = device(h);
  assert.equal(await p.signin('partner@example.com'), '');
  assert.deepEqual(await p.go(), { did: 'all', sent: 0, got: 0 });
  assert.equal((await h.fetch(`${HOME}/row/ride/${T}`, { headers: { authorization: `Bearer ${signedIn(p.storage).token}` } })).status, 404);
  for (const path of ['/since/0', `/row/ride/${T}`]) assert.equal((await h.fetch(HOME + path)).status, 401, path);
  const signin = async (credential) => (await h.fetch(`${HOME}/signin`, { method: 'POST', body: JSON.stringify({ credential }) })).status;
  const other = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  const me = 'rider@example.com';
  assert.equal(await signin(h.card('stranger@example.com')), 403);
  for (const [why, o] of Object.entries({ forged: { key: other }, 'another site': { aud: 'x' }, stale: { exp: 1 }, 'another signer': { iss: 'https://x.test' }, 'email not checked': { email_verified: false }, 'no signature': { alg: 'none' }, 'unknown key': { kid: 'k2' } })) assert.equal(await signin(h.card(me, o)), 401, why);
  for (const junk of ['', 'a.b.c', null, 7]) assert.equal(await signin(junk), 401);
  // no list, or no client set up: nobody gets in
  h.env.INVITED = '';
  assert.equal(await signin(h.card(me)), 403);
  h.env.GOOGLE_CLIENT = undefined;
  assert.equal(await signin(h.card(me, { aud: undefined })), 401);
});

test('taken off the list, or signed out elsewhere: the device is told and keeps what it has', async () => {
  const { h, a } = await pair();
  await a.rows.ride.put(ride()); await a.go();
  h.env.INVITED = 'partner@example.com';
  assert.equal((await a.go()).did, 'signed-out');
  assert.ok(await a.rows.ride.get(T));
});

test('"Can I take it back?" Deleting empties the home of this person only; devices keep theirs; signing in again sends it all again', async () => {
  const { h, a, b } = await pair();
  const p = device(h);
  await p.signin('partner@example.com'); await p.rows.lift.put(lift(5)); await p.go();
  await a.rows.ride.put(ride()); await a.go(); await b.go();
  assert.equal(await a.leave('delete'), '');
  assert.equal(signedIn(a.storage), null);
  assert.deepEqual(['rows', 'people', 'devices'].map((t) => h.db.prepare(`SELECT count(*) AS n FROM ${t}`).get().n), [1, 1, 1], 'the partner’s');
  assert.equal((await b.go()).did, 'signed-out');
  for (const d of [a, b]) assert.ok(await d.rows.ride.get(T));
  b.storage.removeItem(K.homeSignIn);
  assert.equal(await b.signin(), '', 'the same person on the other device');
  assert.equal((await b.go()).sent, 1, 'nothing counts as sent from before');
});

test('a delete that didn’t get through says so and leaves the device signed in', async () => {
  let on = true;
  const h = home();
  const a = device(h, { signal: () => on });
  await a.signin();
  on = false;
  assert.match(await a.leave('delete'), /may not be deleted/);
  assert.ok(signedIn(a.storage));
  assert.equal(await a.leave('out'), '');
  assert.equal(signedIn(a.storage), null);
});

test('someone else’s sign-in on the same device doesn’t mix two people’s rides', async () => {
  const { h, a } = await pair();
  await a.leave('out');
  assert.match(await a.signin('partner@example.com'), /belong to another account/);
  assert.equal(signedIn(a.storage), null);
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM devices').get().n, 1, 'and it left no sign-in behind');
  assert.equal(await a.signin(), '');
});

test('the home turns down what it can’t keep', async () => {
  const { h, a } = await pair();
  const put = async (path, o?) => (await h.fetch(HOME + path, { method: 'PUT', body: 'x', ...o, headers: { authorization: `Bearer ${signedIn(a.storage).token}`, 'x-changed': '5', ...o?.headers } })).status;
  assert.equal(await put('/row/ride/1'), 200);
  assert.equal(await put('/row/key/1'), 404);
  assert.equal(await put('/row/ride/1/2'), 404);
  assert.equal(await put('/row/ride/1', { headers: { 'x-changed': 'soon' } }), 400);
  assert.equal(await put('/row/ride/1', { body: '' }), 400);
  assert.equal(await put('/row/ride/1', { body: new Uint8Array(1_500_001) }), 413);
  assert.equal((await h.fetch(`${HOME}/since/0`, { method: 'OPTIONS' })).headers.get('access-control-allow-origin'), 'http://site.test', 'only our site may ask from a browser');
});

test('a ride from another device counts for bests, once, and is taken back when discarded', () => {
  const s = memoryStorage();
  const r = ride();
  rideCame(s, r, null);
  assert.equal(loadBests(s)[60], 240);
  rideCame(s, { ...r, sum: { ...r.sum, bests: [{ sec: 60, w: 200 }] } }, null);
  assert.equal(loadBests(s)[60], 240, 'a lower one never lowers it');
  rideCame(s, { ...r, discarded: 1 }, r, [{ bests: [{ sec: 60, w: 210 }] }]);
  assert.equal(loadBests(s)[60], 210);
});

test('a lift from another device joins the lifting page’s list; only the newest sets the weights', () => {
  const s = memoryStorage();
  new StrengthStore(s).addSession({ at: T, name: 'here', dayId: 'f3a' }, { 'db-bench': { weight: 50 } });
  settleLift(s, lift(T - 1e9));
  assert.equal(new StrengthStore(s).lifts['db-bench'].weight, 50);
  settleLift(s, lift(T + 1e9));
  settleLift(s, lift(T + 1e9));
  const { sessions, lifts } = new StrengthStore(s);
  assert.deepEqual(sessions.map((x) => x.at), [T + 1e9, T, T - 1e9]);
  assert.equal(lifts['db-bench'].weight, 45);
  assert.equal(sessions[0].log, undefined, 'the list keeps the summary, the row the rest');
});

test('with no home yet no page mentions it, and the live site has none until it is opened on purpose', () => {
  assert.equal(homeWay({ home: null }, null, {}), null);
  assert.match(pageHtml({ where: { home: null }, counts: { ride: 1, lift: 0 } }), /Not open yet/);
  for (const f of ['ride.html', 'strength.html', 'index.html']) assert.match(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), /<p data-home hidden><\/p>/, f);
  assert.match(readFileSync(new URL('../src/home/where.ts', import.meta.url), 'utf8'), /\{ home: null, google: '[\w.-]+\.apps\.googleusercontent\.com', notes: false \}|https:\/\/[\w.-]+\.workers\.dev/);
});

/** Eric, Dec 22: "I'm not seeing sign in", "shouldn't this sign in be part of the front door?" The only way was a line at the foot that never said it. */
test('"Where do I sign in?" At the top of the front door, in those words, and it says a stranger needs an invite', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(page.indexOf('<p data-home') < page.indexOf('<h1>'), 'above the title');
  assert.equal(page.match(/data-home/g).length, 1, 'one way, not two');
  const html = wayHtml(homeWay({ home: HOME }, null, {}));
  assert.match(html, /^<a href="devices\.html" data-state="out">.*<b>Sign in<\/b><small>By invite<\/small>/);
  assert.match(pageHtml({ where: { home: HOME }, me: null, mark: {}, counts: { ride: 0, lift: 0 }, said: '' }), /by invite.*id="dv-google"/is, 'said again before Google’s button');
});

test('"Am I signed in, and is it copied?" The same place says so in words, never with an email', () => {
  const min = 60_000;
  const at = (ago, did?, since = 0) => homeWay({ home: HOME }, { token: 't', person: 1, who: 'rider@example.com' }, { at: ago === null ? null : T - ago }, did && { did, at: T - since }, T);
  assert.deepEqual(at(null), { state: 'going', title: 'Signed in', note: 'Syncing…' });
  assert.deepEqual(at(4 * min), { state: 'copied', title: 'Signed in', note: 'Synced 4 min ago' });
  assert.deepEqual(at(10 * min).state, 'copied');
  assert.deepEqual(at(10 * min + 1).state, 'going', 'an old answer isn’t ticked before it is asked again');
  assert.equal(at(3 * 60 * min).note, 'Synced 3 h ago');
  for (const did of ['later', 'stopped']) assert.deepEqual(at(4 * min, did), { state: 'waits', title: 'Signed in', note: 'Will sync later' }, did);
  assert.equal(at(1, 'all').state, 'copied');
  assert.deepEqual(at(1 * min, 'later', 2 * min).state, 'copied', 'another tab’s copy since then counts');
  assert.equal(at(null, 'later').note, 'Will sync later');
  assert.deepEqual(at(4 * min, 'kept'), { state: 'going', title: 'Signed in', note: 'Syncing…' }, 'a ride just saved isn’t copied yet');
  assert.doesNotMatch(wayHtml(at(0)), /@|rider/);
});

test('the lines say what happened, when, and that nothing is lost', () => {
  const where = { home: HOME };
  assert.equal(homeLine({ at: null }), 'Copying…');
  assert.equal(homeLine({ at: 1000 }, 1000 + 5 * 60_000), 'Copied online, checked 5 min ago');
  assert.equal(homeLine({ at: 0 + 1 }, 3 * 3600_000 + 1), 'Copied online, checked 3 h ago');
  assert.equal(roundLine({ did: 'all', sent: 2, got: 1 }), 'Done: 2 copied online, 1 came from your other devices.');
  assert.equal(roundLine({ did: 'all', sent: 0, got: 0 }), 'Everything is copied.');
  assert.match(roundLine({ did: 'later' }), /on this device stays here/);
  const out = pageHtml({ where, me: null, at: '', mark: {}, counts: { ride: 1, lift: 2 }, said: '', sure: false });
  assert.match(out, /1 ride and 2 lifts/);
  assert.match(out, /What you say to the coach/);
  assert.match(out, /could technically read it/);
});

const ME = { token: 't', person: 1, who: 'x' };
const page = (o?) => pageHtml({ where: { home: HOME }, me: ME, mark: { at: T }, now: T + 60_000, counts: { ride: 3, lift: 0 }, said: '', at: '', ...o });

/** The owner, Dec 23: "Delete the copies online" cleared three test rides, he thought. It deleted his account, and small print was the only warning. */
test('"What does this button delete?" It says account, asks on a screen of its own, and says what goes and what stays', () => {
  const calm = page();
  assert.match(calm, /<button[^>]* data-do="sure"[^>]*>Delete my account…<\/button>/);
  assert.doesNotMatch(calm, /Delete the copies|data-do="delete"/, 'one tap never deletes, and nothing calls it copies');
  const ask = page({ at: 'sure' });
  assert.match(ask, /<h1[^>]*>Delete your account\?<\/h1>/);
  assert.match(ask, /every ride and lift copied online/i);
  assert.match(ask, /signed out on all your devices/i);
  assert.match(ask, /3 rides and 0 lifts on this phone/);
  assert.match(ask, /can’t be undone/);
  assert.match(ask, /href="ride\.html#past"/, 'the way to clear a single ride is right there');
  assert.deepEqual([...ask.matchAll(/data-do="(\w+)"/g)].map((m) => m[1]), ['keep', 'delete'], 'nothing else to tap, and keeping comes first');
  assert.match(ask, /data-do="delete"[^>]*>Delete my account</);
  assert.ok(TAP_MS >= 500, 'a double tap on the first button doesn’t answer the question');
});

test('"Am I still signed in?" Deleted or signed out, the page says so in its title, before it offers Google again', () => {
  for (const [at, says] of [['deleted', /Your account is deleted/], ['out', /You’re signed out/], ['elsewhere', /You’re signed out/]] as const) {
    const html = page({ me: null, at });
    assert.match(html.match(/<h1[^>]*>(.*?)<\/h1>/)[1], says, at);
    assert.match(html, /signed out/i, at);
    assert.match(html, /Still on this phone:<\/b> 3 rides/, at);
    assert.doesNotMatch(html, /dv-google/, `${at}: not asked to sign in in the same breath`);
    assert.match(html, /data-do="again"/, at);
  }
});

test('"Am I signed in?" First thing on the page; a copy that worked needs no button, one that didn’t has Try again', () => {
  assert.match(page(), /<h1[^>]*>You’re signed in<\/h1>/);
  assert.match(page(), /Copied online, checked 1 min ago/);
  assert.doesNotMatch(page(), /Copy now|data-do="copy"|dv-google/);
  const failed = page({ round: { did: 'later', at: T + 50_000 } });
  assert.match(failed, /on this device stays here/);
  assert.match(failed, /data-do="copy"[^>]*>Try again</);
  assert.doesNotMatch(page({ round: { did: 'stopped', at: T + 50_000 } }), /data-do="copy"/, 'a ride under way isn’t a failure');
});

/** Dec 26: Google's button showed the name of someone who wasn't signed in, and the page read as signed in. */
test('"Am I signed in here?" Signed out, the page says no and that nothing is copied, before Google’s button, which names nobody', () => {
  const html = page({ me: null });
  assert.ok(html.indexOf('You’re not signed in') < html.indexOf('Nothing is being copied') && html.indexOf('Nothing is being copied') < html.indexOf('dv-google'));
  assert.doesNotMatch(html, /You’re signed in/);
  assert.match(html, /data-in="out"/);
  assert.match(page(), /data-in="in"/);
  const src = readFileSync(new URL('../src/home/page.ts', import.meta.url), 'utf8');
  assert.ok(Number(/PLAIN_PX = (\d+)/.exec(src)[1]) < 200 && /renderButton\([^)]*width: PLAIN_PX/.test(src), 'from 200 px up Google writes a name and an address on it');
});

test('"Can a ride stay on this phone only?" One switch, said where it shows; signed out has none', () => {
  assert.match(page(), /role="switch" data-do="auto" checked/);
  const off = page({ off: true });
  assert.match(off, /role="switch" data-do="auto" data-part="atom.switch">/);
  assert.match(off, /stay on this phone only/);
  assert.equal(homeWay({ home: HOME }, ME, { at: T }, null, T, { off: true }).note, 'Copying is off');
  assert.doesNotMatch(page({ me: null }), /role="switch"/);
});

test('a device that was signed out says what that means at the door, not "By invite" as to a stranger', () => {
  assert.equal(homeWay({ home: HOME }, null, {}, null, T, { was: true }).note, 'Nothing is copied');
  assert.equal(homeWay({ home: HOME }, null, {}, null, T).note, 'By invite');
});

test('busy: riding, a ride waiting to be saved, or a lift under way', () => {
  const doc = (riding, ready?, live?) => ({ body: { dataset: { riding } }, documentElement: { dataset: { ready } }, getElementById: () => (live === undefined ? null : { hidden: !live }) });
  const s = memoryStorage();
  assert.equal(busyNow(doc('false'), s), false);
  assert.equal(busyNow(doc('true'), s), true);
  assert.equal(busyNow(doc(undefined, 'strength', true), s), true);
  assert.equal(busyNow(doc(undefined, 'strength', false), s), false);
  s.setItem(K.liftOpen, '{}');
  assert.equal(busyNow(doc('false'), s), true);
  s.removeItem(K.liftOpen);
  s.setItem(K.rideLog, JSON.stringify({ startedAt: new Date(T).toISOString(), open: true, samples: [{ t: T, watts: 200 }, { t: T + 1000, watts: 200 }], events: [] }));
  assert.equal(busyNow(doc('false'), s), true);
});

test('what went so far belongs to one person, and an unreadable note starts over', () => {
  const s = memoryStorage();
  s.setItem(K.homeMark, JSON.stringify({ person: 1, after: 9, sent: { 'ride:1': 1 }, at: 1 }));
  assert.equal(markOf(s, 1).after, 9);
  assert.equal(markOf(s, 2).after, 0);
  s.setItem(K.homeMark, '{');
  assert.equal(markOf(s, 1).after, 0);
});

test('putting it live: the database’s id goes in at deploy time only, and the address is read back', async () => {
  const { withDatabase, addressIn, invitedCount } = await import('../tools/home/deploy.mts');
  const toml = readFileSync(new URL('../home/wrangler.toml', import.meta.url), 'utf8');
  const id = '0'.repeat(8) + '-0000-0000-0000-' + '0'.repeat(12);
  assert.match(withDatabase(toml, id), new RegExp(`database_id = "${id}"`));
  assert.throws(() => withDatabase(toml, undefined), /no id/);
  assert.equal(addressIn('Uploaded\n  https://domestique-home.pretend.workers.dev\nCurrent'), 'https://domestique-home.pretend.workers.dev');
  assert.equal(addressIn('nothing'), null);
  assert.doesNotMatch(toml, /[0-9a-f]{32}|account_id/, 'no account detail in a public repository');
  // An invite list that lets nobody in stops the release, before anything changes, and the public log never shows what it held
  assert.equal(invitedCount('rider@pretend.com'), 1);
  assert.equal(invitedCount(' rider@pretend.com,\n two@pretend.co.uk '), 2);
  for (const none of [undefined, '', ' , \n']) assert.throws(() => invitedCount(none), /missing or empty/);
  for (const bad of ['Sam', 'sam@', '@pretend.com', 'Sam <sam@pretend.com>', '"sam@pretend.com"', 'sam@pretend', 'sam@example.com', 'rider@pretend.com;sam@pretend.com', 'a@pretend.com, sam']) {
    assert.throws(() => invitedCount(bad), (err: Error) => /entry \d of \d is not an email/.test(err.message) && !/sam|pretend/i.test(err.message), bad);
  }
});

test('a release with no usable invite list stops at once, saying so, with a failed run', () => {
  for (const HOME_INVITED of ['', 'sam-pretend']) {
    const { status, stderr, stdout } = spawnSync(process.execPath, ['tools/home/deploy.mts'], { cwd: new URL('..', import.meta.url), encoding: 'utf8', env: { ...process.env, HOME_INVITED, GITHUB_ACTIONS: 'true' } });
    assert.equal(status, 1);
    assert.match(stderr, /^::error::HOME_INVITED.*Nothing was changed/);
    assert.doesNotMatch(stderr + stdout, /sam-pretend/);
  }
  assert.doesNotMatch(readFileSync(new URL('../.github/workflows/home.yml', import.meta.url), 'utf8'), /-z "\$HOME_INVITED"/, 'a missing list is a failed run, not a quiet skip');
});

// Eric, Dec 29: signed in, "synced just now", and the laptop showed another workout than his phone.
test('"Is all my data in there?" It says synced where all he sets goes; the laptop\u2019s own page, which copies lifts alone, says what doesn\u2019t', () => {
  const now = T + 60_000, mark = { at: T, only: 0 }, me = { person: 1, email: 'rider@example.com' };
  const page = (where) => pageHtml({ where, me, mark, counts: { ride: 1, lift: 1 }, said: '', at: '', now });
  assert.match(homeWay({ home: HOME }, me, mark, null, now).note, /^Synced/);
  assert.match(page({ home: HOME }), /Copied too:<\/b> your lifting plan, days, weights and equipment/);
  assert.match(page({ home: HOME }), /Passed on while it lasts:<\/b> a workout you have open/);
  assert.doesNotMatch(page({ home: HOME }), /lift still open/, 'since the second screen (ADR 0128) an open workout leaves the phone');
  assert.match(page({ home: HOME }), /Stays here:.*body or health.*still open.*ride screens, sensors and dinner picks/, 'and what stays is named');
  const own = { home: HOME, door: 'https://site.test/devices.html#laptop', kinds: ['lift'] };
  assert.match(homeWay(own, me, mark, null, now).note, /^Past workouts synced/, 'never "synced" alone');
  assert.match(page(own).replace(/<details[\s\S]*?<\/details>/g, ''), /Not copied yet:<\/b> your lifting plan, weights, equipment and settings/, 'in the open, not in the fold');
});

test('"It offered me Google on my own copy, and Google said no." A copy on his own machine says where signing in works instead', () => {
  for (const host of ['127.0.0.1:8000', 'localhost:8000', 'localhost']) {
    const out = pageHtml({ where: whereFor(host, undefined), me: null, mark: {}, counts: { ride: 0, lift: 0 }, said: '' });
    assert.match(out, /can’t sign in on this copy.*href="https:\/\/ejclark\.github\.io\/domestique\/devices\.html"/s, host);
    assert.doesNotMatch(out, /dv-google/, host);
  }
  assert.match(pageHtml({ where: whereFor('ejclark.github.io', undefined), me: null, mark: {}, counts: { ride: 0, lift: 0 }, said: '' }), /dv-google/);
});
