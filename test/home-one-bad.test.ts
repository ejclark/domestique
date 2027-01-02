/**
 * "Does one bad workout hold up the others, and is it copied when it says so?" (ADR 0085). Each test makes one workout go wrong its own
 * way, among good ones that must still go. The real server and copying, made-up people and workouts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryRows, records } from '../src/saved.ts';
import { K } from '../src/saved-keys.ts';
import { memoryStorage } from '../src/strength/store.ts';
import { asker, markOf, mayForget, onlyHere, signedIn, sync } from '../src/home/sync.ts';
import { doubt, homeWay } from '../src/home/follow.ts';
import { leave, pageHtml, roundLine } from '../src/home/page.ts';
import { takeCard } from '../src/home/signin.ts';
import { home } from '../tools/home/stand-in.mts';

const HOME = 'http://home.test';
const T = Date.parse('2026-12-25T15:00:00Z');
const at = (i) => T + i * 1e7;
const ride = (i, more = {}) => ({ id: at(i), sum: { moving: '15:00' }, samples: [{ t: at(i), watts: 150 + i }], ...more });
const no = (status) => new Response('{}', { status });
const dead = () => { throw new TypeError('Failed to fetch'); };

/** A pretend device with rides 0 to n-1; answer(method, which) may stand in for the home's answer, which: the ride's number. Taking a row off fails the test. */
async function device(h, n = 0, answer: (...a: any[]) => any = () => null) {
  const storage = memoryStorage();
  const store = { ride: memoryRows(), lift: memoryRows() };
  const purge = store.ride.remove;
  for (const s of Object.values(store)) s.remove = () => assert.fail('the copying took a row off the device');
  const rows = { ride: records('ride', { rows: store.ride }), lift: records('lift', { rows: store.lift }) };
  const d = { storage, store, rows, answer, purge, asked: [] };
  const get = async (url, o: Record<string, string> = {}) => {
    const [, kind, id] = url.slice(HOME.length).match(/^\/row\/(\w+)\/(\d+)/) ?? [];
    const which = id && (Number(id) - T) / 1e7;
    if (id) d.asked.push(`${o.method ?? 'GET'} ${kind} ${which}`);
    return (await d.answer(o.method ?? 'GET', id ? which : url.slice(HOME.length))) ?? h.fetch(url, o);
  };
  assert.equal(await takeCard(h.card('rider@example.com'), { home: HOME, storage, get }), '');
  let me = signedIn(storage);
  const phone = Object.assign(d, {
    token: () => { me = signedIn(storage); },
    mark: () => markOf(storage, me.person),
    go: () => sync({ ask: asker(HOME, me.token, get), storage, person: me.person, rows, busy: () => false }),
    list: async () => ({ ride: await rows.ride.all(), lift: await rows.lift.all() }),
    only: async () => onlyHere(await phone.list(), phone.mark()).map((r) => (r.id - T) / 1e7).sort(),
    /** The door's button and the page, as opened after that round, or later without one. */
    /** The browser gives this site no more room: a note may be written over, but never longer than it was then. bare: also none was kept free before. */
    full: ({ bare = false }: { bare?: boolean } = {}) => { if (bare) { const { spare, ...m } = phone.mark(); storage.setItem(K.homeMark, JSON.stringify(m)); } const set = storage.setItem.bind(storage); const most = (storage.getItem(K.homeMark) ?? '').length; storage.setItem = (k: string, v: string) => { if (v.length > Math.max(most, (storage.getItem(k) ?? '').length)) throw new DOMException('no room', 'QuotaExceededError'); set(k, v); }; },
    door: (round = null) => homeWay({ home: HOME }, me, phone.mark(), round, (phone.mark().at ?? 0) + 1000),
    page: async (o) => { const l = await phone.list(); return pageHtml({ where: { home: HOME }, me, mark: phone.mark(), counts: { ride: l.ride.length, lift: l.lift.length }, said: '', at: '', only: onlyHere(l, phone.mark()), ...o }); },
  });
  for (let i = 0; i < n; i++) await rows.ride.put(ride(i));
  return phone;
}
const online = (h) => h.db.prepare('SELECT id FROM rows WHERE gone IS NULL ORDER BY id').all().map((r) => (Number(r.id) - T) / 1e7);

test('two workouts keep failing and the next is too big: every one behind them is copied, at the first round', async () => {
  const h = home();
  const a = await device(h, 8, (m, i) => (m === 'PUT' && i < 2 ? no(500) : m === 'PUT' && i === 2 ? no(413) : null));
  assert.equal((await a.go()).did, 'later');
  assert.deepEqual(online(h), [3, 4, 5, 6, 7]);
  assert.deepEqual(await a.only(), [0, 1, 2]);
  assert.equal(a.mark().refused[`ride:${at(2)}`].status, 413, 'and the big one is known to be too big');
});

test('three or more keep failing, at every round: the next rounds start with the others, so they are copied too', async () => {
  const h = home();
  const a = await device(h, 9, (m, i) => (m === 'PUT' && i < 4 ? no(500) : null));
  for (let i = 0; i < 3; i++) assert.equal((await a.go()).did, 'later');
  assert.deepEqual(online(h), [4, 5, 6, 7, 8]);
  assert.deepEqual(await a.only(), [0, 1, 2, 3]);
  a.answer = () => null;
  assert.equal((await a.go()).did, 'all', 'and the bad ones go as soon as they can');
  assert.equal(a.mark().failed, undefined, 'nothing is held against them any more');
});

test('one that never gets through (it takes longer than the wait): the others go, and what other devices added still comes', async () => {
  const h = home();
  const b = await device(h); await b.rows.ride.put(ride(9)); await b.go();
  const a = await device(h, 4, (m, i) => (m === 'PUT' && i === 0 ? dead() : null));
  for (let i = 0; i < 2; i++) assert.equal((await a.go()).did, 'later');
  assert.deepEqual(online(h), [1, 2, 3, 9]);
  assert.ok(await a.rows.ride.get(at(9)));
  assert.deepEqual(await a.only(), [0]);
});

test('one from another device that never gets here, or doesn’t fit on this one: the ones after it still come', async () => {
  for (const how of ['slow', 'full']) {
    const h = home();
    const b = await device(h, 5); await b.go();
    const a = await device(h, 0, (m, i) => (how === 'slow' && m === 'GET' && i === 0 ? dead() : null));
    const put = a.store.ride.put;
    if (how === 'full') a.store.ride.put = async (row) => { if (row.id === at(0)) throw new DOMException('no room', 'QuotaExceededError'); return put(row); };
    for (let i = 0; i < 2; i++) assert.equal((await a.go()).did, 'later', how);
    assert.deepEqual((await a.rows.ride.all()).map((r) => r.id).sort(), [1, 2, 3, 4].map(at), how);
    assert.notEqual(a.door().state, 'copied', `${how}: no tick while one is missing, also when the page is opened again`);
    a.answer = () => null; a.store.ride.put = put;
    assert.equal((await a.go()).did, 'all', how);
    assert.equal((await a.rows.ride.all()).length, 5);
    assert.equal(a.door().state, 'copied');
  }
});

test('one that can’t be packed, or read again: the others go, and it is said to be only here', async () => {
  for (const how of ['odd', 'unread']) {
    const h = home();
    const a = await device(h, 3);
    const get = a.store.ride.get;
    if (how === 'odd') await a.rows.ride.put(ride(0, { totals: { odd: 1n } }));
    else a.store.ride.get = async (id) => { if (id === at(0)) throw new DOMException('Failed to read', 'DataError'); return get(id); };
    assert.notEqual((await a.go()).did, 'all');
    assert.deepEqual(online(h), [1, 2], how);
    assert.deepEqual(await a.only(), [0], how);
  }
});

test('failing ones take turns: good ones that failed twice go too, however many fail for good', async () => {
  const h = home();
  let rough = true;
  const a = await device(h, 7, (m, i) => (m === 'PUT' && (rough || i < 3) ? no(500) : null));
  for (let i = 0; i < 5; i++) await a.go();
  rough = false;
  for (let i = 0; i < 4; i++) await a.go();
  assert.deepEqual(online(h), [3, 4, 5, 6]);
});

/** Found by a reader who hadn't built it: the note of what failed didn't fit, and the round ended there each time. */
test('no room left for notes: one that fails still holds up nothing, up or down, and nothing gets a tick', async () => {
  const h = home();
  const a = await device(h, 6, (m, i) => (m === 'PUT' && i === 0 ? no(500) : null));
  await a.go(); h.db.exec('DELETE FROM rows'); // it has a note, with a tick in it
  a.full({ bare: true });
  assert.equal((await a.go()).did, 'later');
  assert.deepEqual(online(h), [1, 2, 3, 4, 5]);
  assert.notEqual(a.door().state, 'copied');
  const b = await device(h); b.full({ bare: true });
  assert.equal((await b.go()).did, 'later');
  assert.equal((await b.rows.ride.all()).length, 5);
  assert.notEqual(b.door().state, 'copied');
  // one that never gets through: which failed can't be noted, so the order is another each time
  const s = await device(home(), 4, (m, i) => (m === 'PUT' && i === 0 ? dead() : null));
  s.full({ bare: true });
  for (let i = 0; i < 80 && s.asked.filter((x) => /PUT ride [123]/.test(x)).length < 3; i++) await s.go();
  assert.deepEqual([...new Set(s.asked)].filter((x) => /PUT ride [123]/.test(x)).length, 3);
  // and a save that can't be noted
  const c = await device(home(), 2); await c.go();
  assert.equal(c.door().state, 'copied');
  c.full({ bare: true }); doubt(c.storage);
  assert.equal(c.door().state, 'going');
});

test('no room, a note already there, and the first one never gets through: the others still get their turn', async () => {
  const h = home();
  const a = await device(h, 1); await a.go();
  for (const i of [0, 1, 2, 3]) await a.rows.ride.put(ride(i, { totals: 1 }));
  a.full({ bare: true });
  a.answer = (m, i) => (m === 'PUT' && i === 0 ? dead() : null);
  for (let i = 0; i < 80 && online(h).length < 4; i++) await a.go();
  assert.deepEqual(online(h), [0, 1, 2, 3]);
});

test('a ride saved while a round is going, on a full phone: that round can’t call it copied, with room kept free or not', async () => {
  for (const bare of [false, true]) for (const edit of [false, true]) {
    const a = await device(home(), 2); await a.go();
    a.full({ bare });
    if (bare) doubt(a.storage); // no room for that either: its time is out already when the round starts
    let once = true;
    a.answer = async (m, path) => { if (once && /since/.test(path)) { once = false; await a.rows.ride.put(edit ? ride(0, { totals: 2 }) : ride(7)); doubt(a.storage); } return null; };
    await a.go();
    assert.notEqual(a.door().state, 'copied', JSON.stringify({ bare, edit }));
    if (bare) continue;
    assert.equal((await a.go()).did, 'all', 'the note has room kept free, so the next one settles it');
    assert.equal(a.door().state, 'copied');
  }
});

test('the phone fills up, and what was sent since is noted all the same: thrown away and purged, it stays away', async () => {
  const a = await device(home(), 1); await a.go();
  a.full();
  for (let i = 1; i < 6; i++) await a.rows.ride.put(ride(i));
  await a.go();
  a.answer = dead;
  for (let i = 1; i < 6; i++) await a.rows.ride.put({ ...(await a.rows.ride.get(at(i))), discarded: Date.now() });
  await a.go();
  for (let i = 1; i < 6; i++) await a.purge(at(i)); // a week on, and the word never got out
  a.answer = () => null;
  await a.go();
  assert.deepEqual((await a.rows.ride.all()).map((r) => r.id), [at(0)]);
});

test('no room for any note: then nothing thrown away leaves the phone until there is one, so no copy online can come back in its place', async () => {
  const a = await device(home(), 2);
  assert.equal(mayForget(a.storage), false, 'signed in, and nobody has looked yet');
  a.full({ bare: true }); await a.go();
  assert.equal(mayForget(a.storage), false);
  const b = await device(home(), 2); await b.go();
  assert.equal(mayForget(b.storage), true);
  b.full(); await b.go();
  assert.equal(mayForget(b.storage), true, 'the room kept free holds it');
  await b.rows.ride.put({ ...(await b.rows.ride.get(at(0))), discarded: Date.now() }); doubt(b.storage);
  b.answer = (m) => (m === 'PUT' ? no(500) : null); await b.go();
  assert.equal(mayForget(b.storage), false, 'the word of a discard hasn’t reached the home');
  b.answer = () => null; await b.go();
  assert.equal(mayForget(b.storage), true);
  assert.equal(mayForget(memoryStorage()), true, 'signed out, nobody else has it');
});

/** Found by a third reader; the version live then had it too. */
test('thrown away while signed out: it stays on the phone until somebody could look, and signing in again shows no tick before that', async () => {
  const h = home();
  const a = await device(h, 2); await a.go();
  await leave('out', { home: HOME, storage: a.storage, get: h.fetch });
  await a.rows.ride.put({ ...(await a.rows.ride.get(at(0))), discarded: Date.now() }); doubt(a.storage);
  assert.equal(mayForget(a.storage), false);
  assert.equal(await takeCard(h.card('rider@example.com'), { home: HOME, storage: a.storage, get: h.fetch }), '');
  assert.equal(a.door().state, 'going');
  assert.equal(mayForget(a.storage), false);
  a.token(); assert.equal((await a.go()).did, 'all');
  assert.deepEqual(online(h), [1]);
  assert.equal(mayForget(a.storage), true);
  assert.equal(a.door().state, 'copied');
});

test('the room kept free in the note stays its own, however often it grows on a full phone', async () => {
  const a = await device(home(), 1); await a.go();
  const size = () => a.storage.getItem(K.homeMark).length;
  const was = size();
  const set = a.storage.setItem.bind(a.storage); // every character given back is taken by something else at once
  a.storage.setItem = (k: string, v: string) => { if (v.length > (a.storage.getItem(k) ?? '').length) throw new DOMException('no room', 'QuotaExceededError'); set(k, v); };
  for (let i = 1; i < 40; i++) { await a.rows.ride.put(ride(i)); doubt(a.storage); assert.equal((await a.go()).did, 'all', `ride ${i}`); }
  assert.equal(size(), was);
  assert.equal(a.door().state, 'copied');
});

test('the copy online was emptied, and the page closes after the first is sent again: the door doesn’t call them copied', async () => {
  const h = home();
  const a = await device(h, 5); await a.go();
  h.db.exec('DELETE FROM rows');
  const set = a.storage.setItem.bind(a.storage);
  let shut = false;
  a.storage.setItem = (k: string, v: string) => { if (!shut) set(k, v); };
  a.answer = (m, i) => { if (m === 'PUT' && i === 1) { shut = true; dead(); } return null; };
  await a.go();
  assert.deepEqual(a.door(), { state: 'waits', title: 'Signed in', note: '5 only on this phone' });
});

test('one ride can’t be read, so the browser lists none: the others go and come, and nobody says that all is copied', async () => {
  const h = home();
  const b = await device(h); await b.rows.ride.put(ride(9)); await b.go();
  const a = await device(h, 4);
  const { all, get } = a.store.ride;
  const broken = () => { throw new DOMException('Failed to read large IndexedDB value', 'DataError'); };
  a.store.ride.all = async () => broken();
  a.store.ride.get = async (id) => (id === at(0) ? broken() : get(id));
  assert.equal((await a.go()).did, 'later');
  assert.deepEqual(online(h), [1, 2, 3, 9]);
  assert.ok(await a.rows.ride.get(at(9)));
  assert.notEqual(a.door().state, 'copied');
  assert.partialDeepStrictEqual(await a.rows.ride.readable(), { unread: 1, rows: [1, 2, 3, 9].map((i) => ({ id: at(i) })) }, 'the page names and counts from these');
  a.store.ride.all = all; a.store.ride.get = get;
  assert.equal((await a.go()).did, 'all');
});

test('no ride can be read on this device: the lifts are still copied, and nobody says that all is', async () => {
  const h = home();
  const a = await device(h, 2); await a.go();
  assert.equal(a.door().state, 'copied');
  await a.rows.lift.put({ id: at(5), at: at(5), log: [] });
  const all = a.store.ride.all;
  a.store.ride.all = a.store.ride.ids = async () => { throw new DOMException('Failed to open', 'UnknownError'); };
  assert.equal((await a.go()).did, 'later');
  assert.deepEqual(online(h), [0, 1, 5]);
  assert.notEqual(a.door().state, 'copied');
  assert.equal(a.mark().only, 0, 'and it makes no number of what it can’t see');
  a.store.ride.all = all;
  assert.equal((await a.go()).did, 'all');
  assert.equal(a.door().state, 'copied');
});

test('sent, and the check afterwards doesn’t find it: the round says so, and counts only what was seen', async () => {
  const h = home();
  const a = await device(h, 3, (m, i) => (m === 'PUT' && i === 1 ? Response.json({ kept: true }) : null));
  const r = await a.go();
  assert.deepEqual([r.did, r.sent], ['part', 2]);
  assert.doesNotMatch(roundLine(r), /Everything is copied|copied online/);
  assert.deepEqual(await a.only(), [1]);
  assert.deepEqual(a.door(), { state: 'waits', title: 'Signed in', note: '1 only on this phone' });
  // thrown away, and the word of it didn't stick: its copy is still online
  const b = await device(home(), 1); await b.go();
  await b.rows.ride.put({ ...(await b.rows.ride.get(at(0))), discarded: Date.now() });
  b.answer = (m) => (m === 'PUT' ? Response.json({ kept: true }) : null);
  assert.equal((await b.go()).did, 'part');
  assert.notEqual(b.door().state, 'copied');
  for (const [status, did] of [[500, 'later'], [413, 'part'], [413, 'part']]) { // or was turned down, also while it waits for the next try
    b.answer = (m) => (m === 'PUT' ? no(status) : null);
    assert.equal((await b.go()).did, did);
    assert.notEqual(b.door().state, 'copied');
  }
});

test('the page never says that everything is copied beside a workout that is only here, whatever the last round said', async () => {
  const h = home();
  const a = await device(h, 1);
  const { did } = await a.go();
  const mark = a.mark();
  const all = { did, sent: 0, got: 0, at: mark.at + 5 };
  assert.match(await a.page({ round: all, now: mark.at + 60_000, copied: all }), /Everything is copied\./, 'when it is');
  // a save since, still to go; and one another tab's round left behind
  const later = [() => doubt(a.storage), () => a.storage.setItem(K.homeMark, JSON.stringify({ ...mark, only: 1 }))];
  await a.rows.ride.put(ride(1));
  for (const f of later) {
    f();
    for (const round of [all, null, { did: 'later', at: mark.at + 9 }, { did: 'part', at: mark.at + 9 }, { did: 'kept', at: mark.at + 9 }]) {
      const html = await a.page({ round, copied: all, now: mark.at + 60_000 });
      assert.match(html, /1 workout is only on this device/);
      assert.doesNotMatch(html, /Everything is copied|copied online\b.*\.<\/p>|Copied online/, JSON.stringify(round));
    }
  }
});
