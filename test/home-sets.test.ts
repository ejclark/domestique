/**
 * The rider's numbers and lifting setup online (ADR 0127). A rider's questions: "I cleared my browser: are my FTP, weight, kit, working
 * weights and program back when I sign in?", "Can an empty phone wipe what I had?", "My two phones differ: which counts, and can I take
 * that back?", "What of mine is never sent?". The real server, copying and lifting list; made-up people and numbers.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryRows, records } from '../src/saved.ts';
import { K } from '../src/saved-keys.ts';
import { loadCoach, readNumbers, saveCoach } from '../src/coach-ui.ts';
import { loadWeight, saveWeight } from '../src/weight.ts';
import { memoryStorage, StrengthStore } from '../src/strength/store.ts';
import { keepLift } from '../src/strength/lift-rows.ts';
import { choose, GROUPS, pairKey, plain, putBack, setsNews, setsNote, syncSets, setsPage } from '../src/home/sets.ts';
import { oneRound } from '../src/home/follow.ts';
import { setsHtml, setWords } from '../src/home/sets-words.ts';
import { asker, pack, sync, unpack } from '../src/home/sync.ts';
import { leave } from '../src/home/page.ts';
import { takeCard } from '../src/home/signin.ts';
import { home } from '../tools/home/stand-in.mts';

const HOME = 'http://home.test';
const T = Date.parse('2026-12-01T15:00:00Z');
const ME = 'rider@example.com';

type SetsRound = Awaited<ReturnType<typeof syncSets>>;
/** laptop: it sends no weights. */
type Device = {
  storage: ReturnType<typeof memoryStorage>, h: ReturnType<typeof home>, used: boolean, email: string, busy: boolean, laptop?: boolean, signIn: () => Promise<void>, me: () => { token: string, person: number }, get: typeof fetch,
  round: (o?: Partial<Parameters<typeof syncSets>[0]>) => Promise<Omit<SetsRound, 'toSend' | 'lifts'>>, rows: Record<'ride' | 'lift', ReturnType<typeof records>>, all: (o?: Partial<Parameters<typeof oneRound>[0]>) => ReturnType<typeof oneRound>,
  lift: (at: number, weights: Record<string, number>) => Promise<void>, bench: () => number, news: () => ReturnType<typeof setsNews>, note: () => ReturnType<typeof setsNote>, ftp: (w: number, at?: number) => void,
  numbers: () => ReturnType<typeof loadCoach>['anchors'], store: () => StrengthStore,
};
/** One browser of one person. used: rides or lifts are on it. */
async function device(h, { used = false, email = ME }: { used?: boolean; email?: any } = {}) {
  const d: Device = {
    storage: memoryStorage(), h, used, email, busy: false,
    signIn: async () => assert.equal(await takeCard(h.card(email), { home: HOME, storage: d.storage, get: h.fetch }), ''),
    me: () => JSON.parse(d.storage.getItem(K.homeSignIn)),
    get: h.fetch,
    round: async (o = {}) => {
      const { toSend, lifts, ...r } = await syncSets({ ask: asker(HOME, d.me().token, (...a: Parameters<typeof fetch>) => d.get(...a)), storage: d.storage, person: d.me().person, used: { ride: d.used, lift: d.used }, busy: () => d.busy, ...o });
      assert.deepEqual(toSend, []); // only the look before the rides and lifts leaves something to send
      return r;
    },
    rows: { ride: records('ride', { rows: memoryRows() }), lift: records('lift', { rows: memoryRows() }) },
    /** The whole of it, as every page does it: numbers, rides and lifts, numbers. kinds without the numbers: the laptop. */
    all: (o = {}) => oneRound({ ask: asker(HOME, d.me().token, (...a: Parameters<typeof fetch>) => d.get(...a)), storage: d.storage, person: d.me().person, rows: d.rows, busy: () => d.busy, both: !d.laptop, handheld: true, ...o }),
    /** A workout finished here, that leaves these weights. */
    lift: async (at, weights) => {
      const left = Object.fromEntries(Object.entries(weights).map(([ex, weight]) => [ex, { weight, reps: 8, guess: false }]));
      const sum = { at, dayId: 'f3a', name: 'Pretend day', setsDone: 3, lifts: Object.keys(weights).map((ex) => ({ ex })) };
      const store = d.store();
      store.addSession(sum, left, { weights: left, items: [] });
      await keepLift(store, d.rows.lift, { ...sum, weights: left, items: [] });
    },
    bench: () => d.store().lifts['db-bench']?.weight,
    news: () => setsNews(d.storage, d.me().person),
    note: () => setsNote(d.storage, d.me().person),
    ftp: (w, at = Date.now()) => { const c = loadCoach(d.storage); c.anchors.power = w; c.anchorsAt.power = at; saveCoach(d.storage, c); },
    numbers: () => loadCoach(d.storage).anchors,
    store: () => new StrengthStore(d.storage),
  };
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
  for (const [which, now, back] of [['online', 231, 250], ['here', 250, 231]] as const) {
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

const DAY = 86400000;
const bench = (weight) => ({ 'db-bench': { weight, reps: 8, guess: false } });
const quiet = async (...devices) => { for (let i = 0; i < 4; i++) for (const d of devices) await d.all(); };

test('"I set 45 by hand after that lift" On a cleared browser old lifts join the list and change no weight', async () => {
  const h = home();
  const a = await device(h);
  await a.lift(Date.now() - 5 * DAY, { 'db-bench': 40 });
  await a.lift(Date.now() - 3 * DAY, { 'goblet-squat': 50 });
  a.store().setLifts(bench(45));
  await a.all();
  for (const opened of [false, true]) {
    const b = await device(h);
    if (opened) openPages(b);
    const r = await b.all();
    assert.deepEqual([r.did, r.got, r.sets.did], ['all', 2, 'all']);
    assert.deepEqual([b.bench(), b.store().sessions.length, b.store().lifts['goblet-squat'].weight], [45, 2, 50]);
    assert.deepEqual((await b.all()).sets.sent, []);
  }
});

test('a workout may start as soon as the numbers are here: that is told before the rides and lifts have come', async () => {
  const h = home();
  const a = await device(h);
  setAll(a);
  await a.lift(Date.now() - 5 * DAY, { 'db-bench': 40 });
  await a.all();
  const b = await device(h);
  openPages(b);
  const told = [];
  await b.all({ came: () => told.push([b.bench(), b.store().sessions.length]) });
  assert.deepEqual(told[0], [(await bodyOf(h, 'weights')).set.lifts['db-bench'].weight, 0]);
});

test('a lift on the laptop, which sends no weights, moves them on the phone, also when the phone sent its own meanwhile, and on a third device', async () => {
  const h = home();
  const [a, b] = [await device(h), await device(h)];
  a.store().setLifts(bench(45), Date.now() - 2 * DAY);
  await a.all();
  await b.all();
  const laptop = await device(h);
  laptop.laptop = true;
  await laptop.lift(Date.now() - 3600_000, { 'db-bench': 50 });
  a.store().setLifts({ 'goblet-squat': { weight: 60, reps: 8, guess: false } });
  await a.all(); // stamped later than that lift, and without it
  await laptop.all();
  assert.equal(rowsOf(h).some((r) => r.id === 'weights'), true);
  await quiet(b, a);
  assert.deepEqual([a.bench(), b.bench(), (await bodyOf(h, 'weights')).set.lifts['db-bench'].weight, b.store().lifts['goblet-squat'].weight], [50, 50, 50, 60]);
  const fresh = await device(h);
  await fresh.all();
  assert.equal(fresh.bench(), 50);
});

test('a weight set by hand after a workout stays, though that workout comes from the laptop only later', async () => {
  const h = home();
  const a = await device(h);
  await a.lift(Date.now() - 5 * DAY, { 'db-bench': 40 });
  await a.all();
  const laptop = await device(h);
  laptop.laptop = true;
  await laptop.lift(Date.now() - DAY, { 'db-bench': 50, 'goblet-squat': 60 });
  a.store().setLifts(bench(45));
  await laptop.all();
  await quiet(a);
  assert.deepEqual([a.bench(), a.store().lifts['goblet-squat'].weight, (await bodyOf(h, 'weights')).set.lifts['db-bench'].weight], [45, 60, 45]);
  await laptop.lift(Date.now() + 1000, { 'db-bench': 50 });
  await laptop.all();
  await quiet(a);
  assert.equal(a.bench(), 50);
});

test('a workout came while the phone had no room for its list: it still sets its weight, though the phone’s own weights went online after it', async () => {
  const h = home();
  const a = await device(h);
  await a.lift(Date.now() - 5 * DAY, { 'db-bench': 40 });
  const laptop = await device(h);
  laptop.laptop = true;
  await laptop.lift(Date.now() - DAY, { 'db-bench': 50 });
  await a.all(); // the clock says these weights are newer than that workout
  await laptop.all();
  const { setItem } = a.storage;
  a.storage.setItem = (k, v) => { if (k === K.strength) throw new Error('full'); setItem(k, v); };
  await a.all();
  assert.deepEqual([a.bench(), a.store().sessions.length], [40, 1]);
  a.storage.setItem = setItem;
  a.store().setLifts({ 'goblet-squat': { weight: 60, reps: 8, guess: false } });
  await quiet(a);
  assert.deepEqual([a.bench(), a.store().sessions.length, (await bodyOf(h, 'weights')).set.lifts['db-bench'].weight], [50, 2, 50]);
});

test('a phone with a ride and nothing else has nothing waiting to go', async () => {
  const h = home();
  const a = await device(h);
  await a.rows.ride.put({ id: T, sum: { moving: '15:00' }, samples: [], events: [] });
  assert.equal((await a.all()).did, 'all');
  assert.deepEqual([a.news(), rowsOf(h).length], ['', 0]);
});

test('a damaged copy online breaks no page, is never put in place, and stops nothing else', async () => {
  const bad = {
    numbers: [{}, { anchors: { power: '<img src=x onerror=alert(1)>', hr: 187 } }, { anchors: { power: 231 } }],
    weight: [{}, { value: 'much', unit: 'lb' }, { value: 171, unit: '<b>' }],
    kit: [{}, { kit: { plates: 5 } }, { kit: { ezBar: '15' } }],
    weights: [{}, { lifts: null }, { lifts: { 'db-bench': 5 } }, { lifts: { 'db-bench': { weight: '<b>45' } } }],
    program: [{}, { days: 'constructor', phase: 'build' }, { days: 4, phase: 'build', effort: 5 }],
  };
  for (const [g, sets] of Object.entries(bad)) {
    for (const set of sets) {
      const h = home();
      const a = await device(h);
      setAll(a);
      await a.round();
      const b = await device(h, { used: true });
      openPages(b);
      b.ftp(199);
      saveWeight(b.storage, 150, 'lb');
      const had = [groups(a), groups(b)];
      const changed = Date.now() + 1000;
      await asker(HOME, a.me().token, h.fetch)(`/row/set/${g}?was=${rowsOf(h).find((r) => r.id === g).changed}`, { method: 'PUT', headers: { 'x-changed': String(changed) }, body: await pack({ id: g, form: 1, changed, set }) });
      const r = await a.round();
      assert.deepEqual([r.did, r.why, r.took, groups(a)], ['part', `${g} can't be read there`, [], had[0]], `${g} ${JSON.stringify(set)}`);
      await b.round();
      assert.deepEqual(groups(b)[g], had[1][g]);
      assert.equal(Object.keys(b.note().ask).includes(g), false);
      setsHtml(setsPage(b.storage, b.me().person));
    }
  }
});

test('a row a newer page wrote in a new way is left alone, here and there', async () => {
  const h = home();
  const a = await device(h);
  a.ftp(222);
  await a.round();
  const changed = Date.now() + 1000;
  await asker(HOME, a.me().token, h.fetch)(`/row/set/numbers?was=${rowsOf(h)[0].changed}`, { method: 'PUT', headers: { 'x-changed': String(changed) }, body: await pack({ id: 'numbers', form: 2, changed, set: { ftp: 240 } }) });
  assert.equal((await a.round()).did, 'part');
  a.ftp(223);
  assert.equal((await a.round()).did, 'part');
  assert.deepEqual([a.numbers().power, (await bodyOf(h, 'numbers')).set], [223, { ftp: 240 }]);
});

test('only what is named goes online: a new field beside the numbers stays here', async () => {
  const h = home();
  const a = await device(h);
  setAll(a);
  a.store().edit((d) => { (d.kit as typeof d.kit & { note?: string }).note = 'said'; Object.assign(d, { hand: { ...d.hand, x: 'said' }, hurt: 'said' }); Object.assign(d.usual.weights, { said: 'said' }); Object.assign(d.lifts['db-bench'], { why: 'said' }); });
  await a.round();
  for (const { id } of rowsOf(h)) assert.doesNotMatch(JSON.stringify(await bodyOf(h, id)), /said/, id);
});

test('after an answer and a few quiet rounds every device and the home say the same', async () => {
  const h = home();
  const [a, b] = [await device(h), await device(h)];
  a.store().setLifts(bench(45));
  await quiet(a, b);
  b.store().setLifts({ 'goblet-squat': { weight: 60, reps: 8, guess: false } });
  await b.all();
  await a.lift(Date.now(), { 'db-bench': 50 });
  await a.all();
  assert.equal(a.news(), 'ask');
  choose(a.storage, a.me().person, 'weights', 'online');
  await quiet(a, b);
  const online = plain((await bodyOf(h, 'weights')).set);
  assert.deepEqual([groups(a).weights, groups(b).weights, a.news(), b.news()], [online, online, '', '']);
});

test('lifts came to an empty browser before the numbers could: still no question, and what is online wins', async () => {
  const h = home();
  const a = await device(h);
  await a.lift(T - DAY, { 'db-bench': 30 });
  setAll(a);
  await a.all();
  for (const opened of [false, true]) {
    const b = await device(h);
    if (opened) openPages(b);
    b.get = async (url, o) => (/\/row\/set\//.test(url) ? new Response('no', { status: 500 }) : h.fetch(url, o));
    assert.equal((await b.all()).did, 'part');
    assert.equal(b.store().sessions.length, 1);
    b.get = h.fetch;
    assert.equal((await b.all()).did, 'all');
    assert.deepEqual(groups(b), groups(a));
  }
});

test('taking the lifting plan back doesn’t look like a phone that lost everything', async () => {
  const h = home();
  const a = await device(h, { used: true });
  a.store().setPrefs({ days: 2 }, T);
  a.store().setKit({ legcurl: false });
  await a.round();
  const b = await device(h, { used: true });
  new StrengthStore(b.storage, T + 9 * DAY).setPrefs({ days: 3, phase: 'lean' }, T + 9 * DAY);
  assert.equal((await b.round()).did, 'ask');
  for (const g of ['program', 'kit']) choose(b.storage, b.me().person, g, 'online');
  await b.round();
  putBack(b.storage, b.me().person, 'program');
  b.store().setKit({ preacher: true });
  await b.round();
  await a.round();
  assert.deepEqual([b.store().data.days, b.store().kit.preacher, a.store().data.days, a.store().kit.preacher], [3, true, 3, true]);
});

test('an open question waits, whatever else is changed here or happens there', async () => {
  const h = home();
  const a = await device(h, { used: true });
  a.ftp(231);
  await a.round();
  const old = JSON.parse(a.storage.getItem(K.coach));
  a.storage.setItem(K.coach, JSON.stringify({ mode: 'hr', bands: {}, anchors: { ...old.anchors, power: 200 }, anchorsAt: {} }));
  assert.equal((await a.round()).did, 'ask');
  const c = loadCoach(a.storage);
  [c.anchors.hr, c.anchorsAt.hr] = [181, T];
  saveCoach(a.storage, c);
  assert.equal((await a.round()).did, 'ask');
  assert.equal((await bodyOf(h, 'numbers')).set.anchors.power, 231);
  h.db.exec('DELETE FROM rows');
  await a.round();
  assert.equal(rowsOf(h).length, 0, 'the other value is only in the question now, so it stays one');
  choose(a.storage, a.me().person, 'numbers', 'online');
  await a.round();
  assert.equal((await bodyOf(h, 'numbers')).set.anchors.power, 231);
});

test('a threshold taken back stays away, though another page still has it in mind', () => {
  const s = memoryStorage();
  const one = loadCoach(s);
  [one.anchors.lthr, one.anchorsAt.lthr] = [169, T];
  saveCoach(s, one);
  const two = loadCoach(s);
  delete one.anchors.lthr;
  delete one.anchorsAt.lthr;
  saveCoach(s, one);
  saveCoach(s, two);
  assert.deepEqual([loadCoach(s).anchors.lthr, two.anchors.lthr, two.anchorsAt.lthr], [undefined, undefined, undefined]);
});

test('a full phone that tries again and again keeps the earlier versions it had', async () => {
  const h = home();
  const [a, b] = [await device(h), await device(h)];
  for (const w of [210, 211, 212]) { a.ftp(w); await a.round(); await b.round(); }
  const { setItem } = b.storage;
  a.ftp(213);
  await a.round();
  b.storage.setItem = (k, v) => { if (k === K.coach) throw new Error('full'); setItem(k, v); };
  for (let i = 0; i < 3; i++) assert.equal((await b.round()).did, 'later');
  b.storage.setItem = setItem;
  await b.round();
  assert.deepEqual([b.numbers().power, b.note().earlier.numbers.map((e) => e.set.anchors.power)], [213, [212, 211, 210]]);
});

test('the home emptied, and a phone that was away sends its old number first: the one who knows a newer one is asked', async () => {
  const h = home();
  const [a, b] = [await device(h), await device(h)];
  a.ftp(231);
  await a.round();
  await b.round();
  a.ftp(240);
  await a.round();
  h.db.exec('DELETE FROM rows');
  await b.round();
  assert.equal((await bodyOf(h, 'numbers')).set.anchors.power, 231);
  assert.equal((await a.round()).did, 'ask');
  assert.equal(a.numbers().power, 240);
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
    b.get = async (...o: Parameters<typeof fetch>) => { if ((n += 1) === stop) throw new TypeError('Failed to fetch'); return h.fetch(...o); };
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

/* ---------- a second reader's six ways to end up with another number than the one picked (Dec 27) ---------- */

/** Two devices that were the same at 210, then each set its own: a is asked, its 250 against the 231 online. */
async function differ() {
  const h = home();
  const [a, b] = [await device(h, { used: true }), await device(h, { used: true })];
  a.ftp(210);
  for (const d of [a, b, a]) await d.round();
  b.ftp(231);
  await b.round();
  a.ftp(250);
  assert.equal((await a.round()).did, 'ask');
  return { h, a, b, pick: (d, which, o?) => choose(d.storage, d.me().person, 'numbers', which, o), ways: (d) => (setsPage(d.storage, d.me().person).undo.numbers ?? []).map((u) => u.set.anchors.power) };
}

test('"I picked the weight online" It stays picked: a workout it had not heard of doesn’t bring the other back, on any device', async () => {
  const h = home();
  const [a, b] = [await device(h, { used: true }), await device(h, { used: true })];
  const bench = (d, weight) => d.store().setLifts({ 'db-bench': { weight, reps: 8, guess: false } }, T);
  bench(a, 45);
  for (const d of [a, b, a]) await d.all();
  bench(b, 40);
  await b.all();
  await a.lift(Date.now() - 1000, { 'db-bench': 50 });
  await a.all();
  assert.equal(a.note().ask.weights.set.lifts['db-bench'].weight, 40);
  choose(a.storage, a.me().person, 'weights', 'online');
  for (let i = 0; i < 3; i++) for (const d of [a, b]) await d.all();
  const c = await device(h);
  await c.all();
  assert.deepEqual([a, b, c].map((d) => d.bench()), [40, 40, 40]);
  assert.equal(setsPage(a.storage, a.me().person).undo.weights[0].set.lifts['db-bench'].weight, 50, 'and the way back is there');
});

test('what was turned down can be had back for a week, whatever another device does, and also when the answer to the send is lost', async () => {
  const one = await differ();
  one.pick(one.a, 'here');
  const { fetch } = one.h;
  one.a.get = async (u, o) => { const r = await fetch(u, o); if (o?.method === 'PUT') throw new TypeError('cut'); return r; };
  await one.a.round();
  one.a.get = fetch;
  await one.a.round();
  assert.deepEqual([one.a.numbers().power, ...one.ways(one.a)], [250, 231], 'the send got there, its answer didn’t');
  await one.b.round();
  one.b.ftp(260);
  await one.b.round();
  await one.a.round();
  assert.deepEqual([one.a.numbers().power, ...one.ways(one.a)], [260, 231], 'another device changed it since');
  assert.deepEqual(setsPage(one.a.storage, one.a.me().person, Date.now() + 8 * 86400000).undo, {}, 'for a week');
});

test('a second question about the same thing keeps both that were turned down, each with a button', async () => {
  const { a, b, pick, ways } = await differ();
  pick(a, 'here');
  b.ftp(244);
  await b.round();
  assert.equal((await a.round()).did, 'ask');
  pick(a, 'here');
  assert.deepEqual(ways(a), [244, 231]);
  const p = a.me().person;
  const html = setsHtml(setsPage(a.storage, p));
  assert.deepEqual([...html.matchAll(/Use the other: FTP (\d+)/g)].map((m) => m[1]), ['244', '231']);
  const keys = [...html.matchAll(/data-key="(\w+)"/g)].map((m) => m[1]);
  assert.equal(putBack(a.storage, p, 'numbers', { key: keys[1] }), true);
  assert.deepEqual([a.numbers().power, ...ways(a)], [231, 250, 244]);
  assert.equal(putBack(a.storage, p, 'numbers', { key: keys[1] }), false, 'the same button once more, after what it said has changed');
  assert.equal(a.numbers().power, 231);
});

test('two devices answer the same question the other way round: the second is asked again, never changed unasked', async () => {
  const { h, a, pick } = await differ();
  const c = await device(h, { used: true });
  c.ftp(260);
  await c.round();
  assert.equal(c.note().ask.numbers.set.anchors.power, 231);
  pick(a, 'here');
  await a.round();
  pick(c, 'online');
  await c.round();
  assert.deepEqual([c.numbers().power, c.note().ask.numbers.set.anchors.power], [231, 250]);
});

test('a button gives what it says: tapped after the value online has changed, it does nothing', async () => {
  const { a, b, pick } = await differ();
  const p = a.me().person;
  const [key] = [...setsHtml(setsPage(a.storage, p)).matchAll(/data-key="(\w+)"/g)].map((m) => m[1]);
  const { ask, here } = setsPage(a.storage, p);
  assert.equal(key, pairKey(here.numbers, ask.numbers.set));
  b.ftp(270);
  await b.round();
  await a.round();
  assert.equal(pick(a, 'online', { key }), false);
  assert.deepEqual([a.numbers().power, a.note().ask.numbers.set.anchors.power], [250, 270], 'nothing moved, and it is still a question');
});

test('answered while a round is fetching that very value: the answer holds, with its way back', async () => {
  for (const [which, has, no] of [['here', 250, 231], ['online', 231, 250]] as const) {
    const { h, a, b, pick, ways } = await differ();
    let tapped = false;
    a.get = async (u, o) => { const r = await h.fetch(u, o); if (/set\/numbers$/.test(u) && !tapped) { tapped = true; pick(a, which); } return r; };
    await a.round();
    a.get = h.fetch;
    assert.equal(tapped, true);
    assert.deepEqual([a.numbers().power, a.news() === 'ask', ...ways(a)], [has, false, no], which);
    for (const d of [a, b]) await d.round();
    assert.equal(b.numbers().power, has, which);
  }
});

test('the two sides never read the same, and say nothing that isn’t so', () => {
  const l = (more, usual?) => ({ lifts: { 'db-bench': { weight: 50, reps: 8, ...more } }, usual: usual ? { weights: { 'db-bench': usual } } : null });
  const plan = (days, ease?) => ({ days, phase: 'lean', short: false, superset: true, ...(ease !== undefined && { ease }) });
  const kit = (plates) => ({ kit: { plates, dbWeights: [5, 50] } });
  for (const [g, x, y] of [
    ['weights', l({ tempo: true }), l({ addSets: 1 })], ['weights', l({ high: 20 }), l({})], ['weights', l({}, 50), l({}, 60)], ['weights', l({ to: 'incline-press' }), l({})],
    ['program', plan(4), plan(4, false)], ['kit', kit([5, 10, 45]), kit([2.5, 45])], ['kit', kit([5, 45]), kit([45])],
  ] as const) {
    assert.equal(GROUPS[g].same(x, y), false);
    assert.notEqual(setWords(g, x, y), setWords(g, y, x), setWords(g, x, y));
  }
  for (const [g, x, y] of [
    ['weights', l({ last: 'up', guess: true }), l({ last: 'hold' })], ['program', plan(4), plan(4, true)], ['program', plan(3, false), plan(3)], ['weight', { value: null, unit: 'lb' }, { value: null, unit: 'kg' }],
  ] as const) assert.equal(GROUPS[g].same(x, y), true, `${g}: nothing a person could choose by`);
  assert.doesNotMatch(setWords('program', plan(3, false), plan(4)), /lighter start/, 'a three-day plan has none');
});

test('no room on the phone: an answer or a way back happens whole, or not at all and says so', async () => {
  for (const key of [K.coach, K.comeback]) {
    const { a, pick } = await differ();
    a.storage.setItem(K.comeback, JSON.stringify({ from: 250, to: 240, day: '2026-12-20' }));
    const before = [K.coach, K.comeback].map((k) => a.storage.getItem(k));
    const { setItem } = a.storage;
    let full = true;
    a.storage.setItem = (k, v) => { if (full && k === key) { full = false; throw new Error('full'); } return setItem.call(a.storage, k, v); };
    assert.throws(() => pick(a, 'online'));
    assert.deepEqual([K.coach, K.comeback].map((k) => a.storage.getItem(k)), before, key);
    assert.equal(a.news(), 'ask');
  }
  const d = await device(home(), { used: true });
  const p = d.me().person;
  d.store().setKit({ ezBar: 30 });
  d.storage.setItem(K.homeSets, JSON.stringify({ person: p, undo: { kit: [{ at: Date.now(), set: { kit: { ezBar: 25 } } }] } }));
  const { setItem } = d.storage;
  d.storage.setItem = (k, v) => { if (k === K.strength) throw new Error('full'); return setItem.call(d.storage, k, v); };
  assert.throws(() => putBack(d.storage, p, 'kit'), /no room/);
  assert.equal(setsPage(d.storage, p).undo.kit.length, 1);
});
