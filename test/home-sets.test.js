/**
 * The rider's numbers and lifting setup online (ADR 0108). A rider's questions: "I cleared my browser: are my FTP, weight, kit, working
 * weights and program back when I sign in?", "Can an empty phone wipe what I had?", "My two phones differ: which counts, and can I take
 * that back?", "What of mine is never sent?". The real server, copying and lifting list; made-up people and numbers.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { K, memoryRows, records } from '../src/saved.js';
import { loadCoach, readNumbers, saveCoach } from '../src/coach-ui.js';
import { loadWeight, saveWeight } from '../src/weight.js';
import { memoryStorage, StrengthStore } from '../src/strength/store.js';
import { settleLift } from '../src/strength/settle.js';
import { choose, GROUPS, plain, putBack, setsNews, setsNote, settled, syncSets, weightsSince } from '../src/home/sets.js';
import { asker, sync, unpack } from '../src/home/sync.js';
import { leave, takeCard } from '../src/home/page.js';
import { home } from '../tools/home/stand-in.mjs';

const HOME = 'http://home.test';
const T = Date.parse('2026-12-01T15:00:00Z');
const ME = 'rider@example.com';

/** One browser of one person. used: rides or lifts are on it. */
async function device(h, { used = false, email = ME } = {}) {
  const d = { storage: memoryStorage(), h, used, email, busy: false };
  d.signIn = async () => assert.equal(await takeCard(h.card(email), { home: HOME, storage: d.storage, get: h.fetch }), '');
  d.me = () => JSON.parse(d.storage.getItem(K.homeSignIn));
  d.get = h.fetch;
  d.round = (o = {}) => syncSets({ ask: asker(HOME, d.me().token, (...a) => d.get(...a)), storage: d.storage, person: d.me().person, used: { ride: d.used, lift: d.used }, busy: () => d.busy, ...o });
  d.news = () => setsNews(d.storage, d.me().person);
  d.note = () => setsNote(d.storage, d.me().person);
  d.ftp = (w, at = Date.now()) => { const c = loadCoach(d.storage); c.anchors.power = w; c.anchorsAt.power = at; saveCoach(d.storage, c); };
  d.numbers = () => loadCoach(d.storage).anchors;
  d.store = () => new StrengthStore(d.storage);
  await d.signIn();
  return d;
}
/** As a page's opening leaves an untouched browser. */
const openPages = (d, now = Date.now()) => { saveCoach(d.storage, loadCoach(d.storage)); return new StrengthStore(d.storage, now); };
/** Everything set, with nothing like the app's own numbers. */
function setAll(d) {
  const c = loadCoach(d.storage);
  Object.assign(c.anchors, { power: 231, hr: 187, lthr: 169 });
  Object.assign(c.anchorsAt, { power: T, hr: T, lthr: T });
  saveCoach(d.storage, c);
  saveWeight(d.storage, 171.5, 'lb');
  const s = new StrengthStore(d.storage, T);
  s.setKit({ preacher: true, legcurl: false, ezBar: 15 });
  s.setLifts({ 'db-bench': { weight: 45, reps: 9, guess: false }, 'goblet-squat': { weight: 50, reps: 12, guess: false } });
  s.setUsual({ 'db-bench': 45 }, T);
  s.setPrefs({ days: 3, phase: 'lean', superset: false, ease: false, effort: [1, 2] }, T);
}
const groups = (d) => Object.fromEntries(Object.entries(GROUPS).map(([g, at]) => [g, plain(at.read(d.storage))]));
const rowsOf = (h) => h.db.prepare("SELECT id, changed, length(body) AS bytes FROM rows WHERE kind = 'set' ORDER BY id").all();
const bodyOf = async (h, id) => unpack(new Uint8Array(h.db.prepare("SELECT body FROM rows WHERE kind = 'set' AND id = ?").get(id).body));

test('"I cleared my browser: is it all back?" Every number, the kit, the weights and the program, with nothing asked', async () => {
  const h = home();
  const a = await device(h);
  setAll(a);
  assert.equal(a.news(), 'going');
  assert.deepEqual(await a.round(), { did: 'all', took: [], sent: ['numbers', 'weight', 'kit', 'weights', 'program'] });
  assert.equal(a.news(), '');
  const before = groups(a);
  for (const pages of ['never opened', 'opened first']) {
    const b = await device(h);
    if (pages === 'opened first') openPages(b);
    const r = await b.round();
    assert.deepEqual([r.did, r.took.length, r.sent], ['all', 5, []], pages);
    assert.deepEqual(groups(b), before, pages);
    assert.deepEqual([b.numbers().power, loadWeight(b.storage).value, b.store().lifts['db-bench'].weight, b.store().kit.preacher, b.store().data.phase, b.store().data.startAt], [231, 171.5, 45, true, 'lean', T]);
    assert.deepEqual(await b.round(), { did: 'all', took: [], sent: [] }, 'and it is quiet then');
    assert.equal(b.news(), '');
  }
  assert.deepEqual(await a.round(), { did: 'all', took: [], sent: [] });
});

test('"Can an empty phone wipe what I had?" No: not signed in first, not with its pages open, not when a page writes the app’s numbers again', async () => {
  const h = home();
  const b = await device(h);
  openPages(b);
  assert.deepEqual(await b.round(), { did: 'all', took: [], sent: [] }, 'the app’s own guesses are nobody’s numbers');
  assert.equal(rowsOf(h).length, 0);
  const a = await device(h);
  setAll(a);
  await a.round();
  const online = rowsOf(h);
  openPages(b);
  await b.round();
  assert.deepEqual(rowsOf(h), online);
  assert.equal(b.numbers().power, 231);
  // everything saved here is lost but the note: the pages make their own again, and it is had back
  b.storage.removeItem(K.coach);
  b.storage.removeItem(K.weight);
  b.storage.setItem(K.strength, '{broken');
  openPages(b, T + 5e9);
  const r = await b.round();
  assert.deepEqual([r.did, r.sent], ['all', []]);
  assert.deepEqual(groups(b), groups(a));
  assert.deepEqual(rowsOf(h), online);
});

test('the server itself refuses one that doesn’t name the version it replaces', async () => {
  const h = home();
  const a = await device(h);
  a.ftp(231);
  await a.round();
  const [{ changed }] = rowsOf(h);
  const put = async (id, was, when, body = 'x') => { const r = await h.fetch(`${HOME}/row/set/${id}${was === null ? '' : `?was=${was}`}`, { method: 'PUT', headers: { authorization: `Bearer ${a.me().token}`, 'x-changed': String(when) }, body }); return [r.status, (await r.json()).kept]; };
  assert.deepEqual(await put('numbers', 0, changed + 10), [200, false]);
  assert.deepEqual(await put('numbers', changed - 1, changed + 10), [200, false]);
  assert.deepEqual(await put('numbers', null, changed + 10), [400, undefined]);
  assert.deepEqual(await put('numbers', changed, changed), [400, undefined]);
  assert.deepEqual(await put('body', 0, changed), [404, undefined], 'what hurts has no place there');
  assert.deepEqual(await put('kit', 0, changed, 'x'.repeat(20_001)), [413, undefined]);
  assert.equal((await bodyOf(h, 'numbers')).set.anchors.power, 231);
  assert.deepEqual(await put('numbers', changed, changed + 10), [200, true]);
});

test('a change on one device is on the other, both ways, and clearing the weight is a change too', async () => {
  const h = home();
  const [a, b] = [await device(h), await device(h)];
  setAll(a);
  await a.round();
  await b.round();
  b.ftp(240);
  b.store().setKit({ preacher: false });
  assert.equal(b.news(), 'going');
  assert.deepEqual((await b.round()).sent, ['numbers', 'kit']);
  assert.deepEqual((await a.round()).took, ['numbers', 'kit']);
  assert.deepEqual([a.numbers().power, a.store().kit.preacher], [240, false]);
  assert.equal(a.note().earlier.numbers[0].set.anchors.power, 231, 'what it had is kept');
  assert.equal((await bodyOf(h, 'numbers')).earlier[0].set.anchors.power, 231, 'online too');
  saveWeight(a.storage, null, 'lb');
  await a.round();
  await b.round();
  assert.equal(loadWeight(b.storage), null);
  // back to the app's own kit by hand is his word as well
  a.store().setKit({ preacher: false, legcurl: true, ezBar: 20 });
  await a.round();
  await b.round();
  assert.equal(b.store().kit.legcurl, true);
});

test('"My two phones differ" Nothing moves on either side until he chooses; the choice reaches both, and can be taken back', async () => {
  for (const [which, now, back] of [['online', 231, 250], ['here', 250, 231]]) {
    const h = home();
    const a = await device(h, { used: true });
    a.ftp(231);
    await a.round();
    const b = await device(h, { used: true });
    b.ftp(250);
    const online = rowsOf(h);
    for (let i = 0; i < 2; i++) assert.deepEqual(await b.round(), { did: 'ask', took: [], sent: [] });
    assert.equal(b.news(), 'ask');
    assert.deepEqual([b.numbers().power, rowsOf(h)], [250, online]);
    assert.equal(b.note().ask.numbers.set.anchors.power, 231);
    const p = b.me().person;
    assert.equal(choose(b.storage, p, 'numbers', which), true);
    assert.equal(choose(b.storage, p, 'numbers', 'online'), false, 'a second tap finds nothing to answer');
    assert.equal((await b.round()).did, 'all');
    await a.round();
    assert.deepEqual([b.numbers().power, a.numbers().power], [now, now], which);
    putBack(b.storage, p, 'numbers');
    assert.equal(b.numbers().power, back);
    assert.equal((await b.round()).did, 'all');
    await a.round();
    assert.equal(a.numbers().power, back, which);
    putBack(b.storage, p, 'numbers');
    assert.equal(b.numbers().power, now, 'and back again');
  }
});

test('a phone with rides on it that never set its numbers is asked, not overwritten; the same numbers on both are no question', async () => {
  const h = home();
  const a = await device(h, { used: true });
  a.ftp(231, T);
  await a.round();
  const b = await device(h, { used: true });
  b.storage.setItem(K.coach, JSON.stringify({ mode: 'hr', bands: {}, anchors: { hr: 190, power: 200 }, anchorsAt: {} })); // as every page wrote it until now, his or not
  assert.equal((await b.round()).did, 'ask');
  assert.equal(b.numbers().power, 200);
  const c = await device(h, { used: true });
  c.ftp(231, T + 5000);
  assert.deepEqual(await c.round(), { did: 'all', took: [], sent: [] });
});

test('both changed since they agreed: asked, also when the other one goes up between the look and the send', async () => {
  const h = home();
  const [a, b] = [await device(h), await device(h)];
  a.ftp(231);
  await a.round();
  await b.round();
  b.ftp(240);
  a.ftp(222);
  b.get = async (url, o) => {
    if (o?.method === 'PUT') await a.round();
    return h.fetch(url, o);
  };
  assert.equal((await b.round()).did, 'part');
  b.get = h.fetch;
  assert.equal((await bodyOf(h, 'numbers')).set.anchors.power, 222, 'the first one there stays');
  assert.equal((await b.round()).did, 'ask');
  assert.equal(b.numbers().power, 240);
});

test('an open page of before this writes old numbers over newer ones: asked, never sent by itself', async () => {
  const h = home();
  const a = await device(h, { used: true });
  a.ftp(231);
  await a.round();
  const { anchorsAt, anchors, ...rest } = JSON.parse(a.storage.getItem(K.coach));
  a.storage.setItem(K.coach, JSON.stringify({ mode: rest.mode, bands: rest.bands, anchors: { ...anchors, power: 200 }, anchorsAt: {} })); // as saveCoach was
  assert.equal((await a.round()).did, 'ask');
  assert.equal((await bodyOf(h, 'numbers')).set.anchors.power, 231);
  choose(a.storage, a.me().person, 'numbers', 'here');
  assert.equal((await a.round()).did, 'all');
  assert.equal((await bodyOf(h, 'numbers')).set.anchors.power, 200, 'his own word on it goes');
});

test('a page that is open doesn’t write back the numbers it read before', () => {
  const s = memoryStorage();
  const [one, two] = [loadCoach(s), loadCoach(s)];
  one.anchors.power = 231;
  one.anchorsAt.power = T;
  saveCoach(s, one);
  two.setBand?.('hr', 120, 140);
  saveCoach(s, two); // only its target was moved
  assert.deepEqual([loadCoach(s).anchors.power, loadCoach(s).anchorsAt.power, two.anchors.power], [231, T, 231]);
  two.anchors.hr = 180;
  two.anchorsAt.hr = T;
  saveCoach(s, two);
  readNumbers(s, one);
  assert.deepEqual([one.anchors.hr, one.anchors.power], [180, 231]);
});

test('a home put back to an older day gets the newer numbers again, and one that was emptied all of them', async () => {
  const h = home();
  const a = await device(h);
  a.ftp(231);
  await a.round();
  const old = h.db.prepare('SELECT * FROM rows').get();
  a.ftp(240);
  await a.round();
  h.db.prepare('UPDATE rows SET changed = ?, body = ?').run(old.changed, old.body);
  assert.deepEqual((await a.round()).sent, ['numbers']);
  assert.deepEqual([a.numbers().power, (await bodyOf(h, 'numbers')).set.anchors.power], [240, 240]);
  h.db.exec('DELETE FROM rows');
  assert.deepEqual((await a.round()).sent, ['numbers']);
  assert.equal((await bodyOf(h, 'numbers')).set.anchors.power, 240);
});

const lift = (id, lb, ex = 'db-bench') => ({ id, at: id, name: 'Pretend day', dayId: 'f3a', lifts: [{ ex }], weights: { [ex]: { weight: lb, reps: 8, guess: false } }, changed: id });
/** A lift that comes from another device, as follow.js settles it. */
const arrives = (d, row, all = [row]) => settled(d.storage, d.me().person, () => settleLift(d.storage, row, all, weightsSince(d.storage, d.me().person)));

test('"I set 45 by hand after that lift" An older lift that comes in after the weights joins the list and changes none; a newer one does', async () => {
  const h = home();
  const a = await device(h);
  a.store().setLifts({ 'db-bench': { weight: 45, reps: 8, guess: false } });
  await a.round();
  const b = await device(h);
  await b.round();
  const old = lift(Date.now() - 5 * 86400000, 40);
  arrives(b, old);
  assert.deepEqual([b.store().lifts['db-bench'].weight, b.store().sessions.length], [45, 1]);
  assert.deepEqual((await b.round()).sent, ['program'], 'begun now, so its first day counts; no weights');
  arrives(b, lift(Date.now() + 1000, 50), [old]);
  assert.equal(b.store().lifts['db-bench'].weight, 50);
  // it isn't his change here: the other device's word on the weights still comes in without a question
  a.store().setLifts({ 'db-bench': { weight: 52.5, reps: 8, guess: false } });
  await a.round({ clock: () => Date.now() + 2000 });
  b.used = true;
  assert.deepEqual((await b.round()).took, ['weights']);
  assert.equal(b.store().lifts['db-bench'].weight, 52.5);
});

test('lifts came to an empty browser before the numbers could: still no question, and what is online wins', async () => {
  const h = home();
  const a = await device(h);
  setAll(a);
  await a.round();
  for (const opened of [false, true]) {
    const b = await device(h);
    if (opened) openPages(b);
    b.get = async (url, o) => (/\/row\/set\//.test(url) ? new Response('no', { status: 500 }) : h.fetch(url, o));
    assert.equal((await b.round()).did, 'part');
    arrives(b, lift(T - 86400000, 30));
    b.used = true;
    b.get = h.fetch;
    assert.equal((await b.round()).did, 'all');
    assert.deepEqual(groups(b), groups(a));
  }
});

test('stopped at any request, or as any value is written, the next round ends the same', async () => {
  const h = home();
  const a = await device(h);
  setAll(a);
  await a.round();
  const want = groups(a);
  for (let stop = 1; stop < 60; stop++) {
    const b = await device(h);
    if (stop % 2) openPages(b);
    let n = 0;
    b.get = async (...o) => { if ((n += 1) === stop) throw new TypeError('Failed to fetch'); return h.fetch(...o); };
    await b.round();
    b.get = h.fetch;
    const c = await device(h);
    if (stop % 2) openPages(c);
    const write = c.storage.setItem;
    let w = 0;
    c.storage.setItem = (k, v) => { if ((w += 1) >= stop) throw new Error('closed'); write(k, v); };
    await c.round();
    c.storage.setItem = write;
    for (const d of [b, c]) {
      const r = await d.round();
      assert.equal(r.did, 'all', `${stop}: ${r.did} ${r.why ?? ''}`);
      assert.deepEqual(groups(d), want, `stop ${stop}`);
    }
    assert.equal(rowsOf(h).length, 5);
  }
});

test('only what is on the list goes: no key, no pain or energy, no missed day’s reason, no bands, nothing a new field adds', async () => {
  const h = home();
  const a = await device(h);
  setAll(a);
  const s = JSON.parse(a.storage.getItem(K.strength));
  a.storage.setItem(K.strength, JSON.stringify({ ...s, misses: [{ day: '2026-12-02', why: 'sore', at: T }], secret: 'S3', lifts: { ...s.lifts, 'db-row': { weight: 40, reps: 8, hurts: 'S3' } } }));
  a.storage.setItem(K.liftBody, '{"hurt":"S3"}');
  a.storage.setItem(K.claude, 'S3');
  a.storage.setItem(K.coach, JSON.stringify({ ...JSON.parse(a.storage.getItem(K.coach)), note: 'S3' }));
  await a.round();
  for (const { id } of rowsOf(h)) assert.doesNotMatch(JSON.stringify(await bodyOf(h, id)), /S3|sore|misses|"bands":\{|hurt/, id);
});

test('never beside a ride or lift, and one a ride began under is left as it was', async () => {
  const h = home();
  const a = await device(h);
  setAll(a);
  await a.round();
  const b = await device(h);
  openPages(b);
  b.busy = true;
  assert.equal((await b.round()).did, 'stopped');
  assert.equal(b.numbers().power, 200);
});

test('deleting the account takes them out online and leaves them here; signing in again sends them; nobody else’s come', async () => {
  const h = home();
  const a = await device(h);
  setAll(a);
  await a.round();
  const other = await device(h, { email: 'partner@example.com' });
  assert.deepEqual(await other.round(), { did: 'all', took: [], sent: [] });
  const had = groups(a);
  assert.equal(await leave('delete', { home: HOME, storage: a.storage, get: h.fetch }), '');
  assert.equal(rowsOf(h).length, 0);
  assert.deepEqual([groups(a), a.storage.getItem(K.homeSets)], [had, null]);
  await a.signIn();
  assert.equal((await a.round()).sent.length, 5);
});

test('a page of before this copies rides and lifts beside the new rows as ever', async () => {
  const h = home();
  const a = await device(h);
  setAll(a);
  await a.round();
  const rows = { ride: records('ride', { rows: memoryRows() }), lift: records('lift', { rows: memoryRows() }) };
  await rows.ride.put({ id: T, sum: {}, samples: [], events: [] });
  const r = await sync({ ask: asker(HOME, a.me().token, h.fetch), storage: a.storage, person: a.me().person, rows, busy: () => false });
  assert.deepEqual([r.did, r.sent, r.got], ['all', 1, 0]);
});
