/**
 * "Is it really online?" (ADR 0085). The phone used to remember what it had sent and call that copied. Here the home is emptied, half
 * emptied, put back to an older day, made to refuse, and written to by two devices at once; nothing may be lost on either side, and
 * "copied" must be true each time it is said. The real server, made-up people and workouts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryRows, records } from '../src/saved.ts';
import { K } from '../src/saved-keys.ts';
import { memoryStorage } from '../src/strength/store.ts';
import { asker, markOf, onlyHere, signedIn, sync, unpack } from '../src/home/sync.ts';
import { doubt, homeWay, protect } from '../src/home/follow.ts';
import { onlyHtml, pageHtml } from '../src/home/page.ts';
import { takeCard } from '../src/home/signin.ts';
import { home } from '../tools/home/stand-in.mts';

const HOME = 'http://home.test';
const T = Date.parse('2026-12-20T15:00:00Z');
const ride = (id = T, more = {}) => ({ id, sum: { moving: '15:00' }, events: [], talk: [{ heard: 'pretend' }], samples: Array.from({ length: 30 }, (_, i) => ({ t: id + i * 1000, watts: 150 + i })), ...more });
const lift = (at, more = {}) => ({ id: at, at, name: 'Day A', setsDone: 20, log: [{ reps: 10 }], ...more });

/** One pretend device. What it asks of the home is written down, and answer(method, path) may stand in for the home's answer. Taking a row off the device fails the test: the copying never may. */
async function device(h, { answer = () => null }: { answer?: (...a: any[]) => any } = {}) {
  const storage = memoryStorage();
  const store = { ride: memoryRows(), lift: memoryRows() };
  const off = { ride: store.ride.remove, lift: store.lift.remove };
  for (const s of Object.values(store)) s.remove = () => assert.fail('the copying took a row off the device');
  const rows = { ride: records('ride', { rows: store.ride }), lift: records('lift', { rows: store.lift }) };
  const asked = [];
  let left = Infinity; // answers until this page closes: from then on nothing it does is kept
  for (const [on, fn] of [[storage, 'setItem'], [store.ride, 'put'], [store.lift, 'put']] as const) { const real = on[fn]; on[fn] = (...x) => (left < 0 ? undefined : real(...x)); }
  let d = null;
  const get = async (url, o: Record<string, string> = {}) => {
    const [method, path] = [o.method ?? 'GET', url.slice(HOME.length)];
    if ((left -= 1) < 0) throw new TypeError('the page is gone');
    asked.push(`${method} ${path.replace(/\d{6,}/, 'N')}`);
    return (await answer(method, path)) ?? h.fetch(url, o);
  };
  assert.equal(await takeCard(h.card('rider@example.com'), { home: HOME, storage, get }), '');
  const me = signedIn(storage);
  d = {
    storage, store, rows, asked, clock: Date.now(),
    go: (busy: (...a: any[]) => any = () => false) => sync({ ask: asker(HOME, me.token, get), storage, person: me.person, rows, busy, now: () => d.clock }),
    closeAfter: (n) => { left = n; }, open: () => { left = Infinity; },
    /** What the page does a week after a discard, by itself. */
    purge: (id, kind = 'ride') => off[kind](Number(id)), purged: new Set(),
    mark: () => markOf(storage, me.person),
    only: async () => onlyHere({ ride: await rows.ride.all(), lift: await rows.lift.all() }, d.mark()).map((r) => r.id),
  };
  return d;
}
/** What the home really holds, opened: { 'ride:1': row }, the discarded as null. */
const online = async (h) => Object.fromEntries(await Promise.all(h.db.prepare('SELECT kind, id, gone, body FROM rows').all().map(async (r) => [`${r.kind}:${r.id}`, r.gone ? null : await unpack(r.body)])));
const no = (status) => new Response('{}', { status });

test('"The copy online was wiped. Does my phone notice?" It sends it all again, and says nothing is copied until it is', async () => {
  const h = home();
  const a = await device(h);
  await a.rows.ride.put(ride()); await a.rows.lift.put(lift(T + 1e7));
  await a.go();
  assert.deepEqual(await a.only(), []);
  h.db.exec('DELETE FROM rows');
  assert.equal((await a.go(() => true)).did, 'stopped', 'a ride starts right then');
  assert.deepEqual(await a.only(), [T + 1e7, T], 'and it already says both are only here');
  assert.equal(a.mark().only, 2);
  assert.deepEqual(await a.go(), { did: 'all', sent: 2, got: 0 });
  assert.deepEqual(await a.only(), []);
  assert.equal((await online(h))[`ride:${T}`].samples.length, 30);
});

test('half of it wiped: only what is missing goes, and what is there is left alone', async () => {
  const h = home();
  const a = await device(h);
  for (let i = 0; i < 6; i++) await a.rows.ride.put(ride(T + i * 1e7));
  await a.go();
  const left = h.db.prepare(`SELECT * FROM rows WHERE (CAST(id AS INTEGER) - ${T}) / 10000000 % 2 = 0 ORDER BY id`);
  h.db.exec(`DELETE FROM rows WHERE (CAST(id AS INTEGER) - ${T}) / 10000000 % 2 != 0`);
  const before = left.all();
  assert.equal(before.length, 3);
  a.asked.length = 0;
  assert.equal((await a.go()).sent, 6 - before.length);
  assert.equal(a.asked.filter((x) => x.startsWith('PUT')).length, 6 - before.length);
  assert.deepEqual(left.all(), before, 'not written again');
  assert.equal(Object.keys(await online(h)).length, 6);
});

test('put back to an older day: rides since then go again, and a discard is said again', async () => {
  const h = home();
  const a = await device(h);
  await a.rows.ride.put(ride(T)); await a.rows.ride.put(ride(T + 1e7)); await a.go();
  const old = h.db.prepare('SELECT * FROM rows').all();
  await a.rows.ride.put({ ...(await a.rows.ride.get(T)), discarded: Date.now() }); await a.rows.ride.put(ride(T + 2e7)); await a.go();
  h.db.exec('DELETE FROM rows');
  const back = h.db.prepare('INSERT INTO rows (person, kind, id, changed, seq, gone, body) VALUES (?, ?, ?, ?, ?, ?, ?)');
  for (const r of old) back.run(r.person, r.kind, r.id, r.changed, r.seq, r.gone, r.body);
  assert.equal((await a.go()).did, 'all');
  const there = await online(h);
  assert.deepEqual(Object.entries(there).map(([k, r]) => [k, Boolean(r)]).sort(), [[`ride:${T}`, false], [`ride:${T + 1e7}`, true], [`ride:${T + 2e7}`, true]]);
  assert.ok((await a.rows.ride.get(T)).discarded, 'the older day didn’t bring it back here');
});

/** As the versions before kept them: no time of change, no form, one with a field nobody knows; and their note of what was sent. */
test('workouts and the note of what was sent from older versions: read as they are, copied, and not changed by a letter', async () => {
  const h = home();
  const a = await device(h);
  const old = [{ ...ride(T), odd: 1 }, ride(T + 1e7, { discarded: T + 2e7 }), ride(T + 3e7, { form: 1, changed: T + 4e7 })];
  for (const r of old) await a.store.ride.put(r);
  await a.store.lift.put({ ...lift(T + 5e7), changed: undefined });
  a.storage.setItem(K.homeMark, JSON.stringify({ person: 1, after: 7, sent: { [`ride:${T}`]: T, 'ride:5': 5 }, at: T }));
  const was = JSON.stringify([await a.store.ride.all(), await a.store.lift.all()]);
  assert.deepEqual(await a.go(), { did: 'all', sent: 3, got: 0 }, 'the one it only thought was sent goes too; the one thrown away never');
  assert.equal(JSON.stringify([await a.store.ride.all(), await a.store.lift.all()]), was);
  assert.deepEqual(await a.only(), []);
  assert.equal(a.mark().sent['ride:5'], 5, 'one no longer here stays noted, so it can’t come back');
  // and the version before this one can still read the note, after a step back
  assert.deepEqual(Object.keys(a.mark()).filter((k) => ['person', 'after', 'sent', 'at'].includes(k)).length, 4);
});

test('two devices changed the same lift: the newer is on both, and the older is kept beside it, on the device alone', async () => {
  const h = home();
  const [a, b] = [await device(h), await device(h)];
  await a.rows.lift.put(lift(T), { changed: T + 5 }); await a.go(); await b.go();
  await a.rows.lift.put(lift(T, { log: [{ reps: 1 }] }), { changed: T + 10 });
  await b.rows.lift.put(lift(T, { log: [{ reps: 2 }] }), { changed: T + 20 });
  await a.go(); await b.go(); await a.go();
  for (const d of [a, b]) assert.equal((await d.rows.lift.get(T)).log[0].reps, 2);
  assert.equal((await a.rows.lift.get(T)).before.log[0].reps, 1, 'what this device had is still here');
  assert.equal((await online(h))[`lift:${T}`].log[0].reps, 2);
  assert.doesNotMatch(JSON.stringify(await online(h)), /before/);
  // and an older copy that turns up late takes nothing's place
  await b.rows.lift.put(lift(T, { log: [{ reps: 3 }] }), { changed: T + 30 }); await b.go(); await a.go();
  assert.deepEqual([(await a.rows.lift.get(T)).before.log[0].reps, (await a.rows.lift.get(T)).before.before], [2, undefined], 'one back, not a pile');
  assert.deepEqual(await a.only(), []);
});

test('one the home turns down doesn’t hold up the rest: it is named, and tried again the next day or once it changes', async () => {
  const h = home();
  const a = await device(h, { answer: (m, p) => (m === 'PUT' && p.endsWith(`/${T}`) ? no(413) : null) });
  for (const id of [T, T + 1e7, T + 2e7]) await a.rows.ride.put(ride(id));
  assert.deepEqual(await a.go(), { did: 'part', sent: 2, got: 0, why: '413' });
  assert.deepEqual(onlyHere({ ride: await a.rows.ride.all() }, a.mark()), [{ kind: 'ride', id: T, name: undefined, moving: '15:00', why: 413 }]);
  const tries = () => a.asked.filter((x) => x.startsWith('PUT')).length;
  assert.equal(tries(), 3);
  assert.equal((await a.go()).did, 'part');
  assert.equal(tries(), 3, 'not sent up again at every look');
  a.clock += 25 * 3600_000;
  await a.go();
  assert.equal(tries(), 4);
  await a.rows.ride.put(ride(T, { totals: 1 }));
  await a.go();
  assert.equal(tries(), 5);
});

test('the home failing at one row: the rest go and it is tried soon. Failing at all of them: it stops asking', async () => {
  const h = home();
  let bad = (p) => p.endsWith(`/${T}`);
  const a = await device(h, { answer: (m, p) => (m === 'PUT' && bad(p) ? no(500) : null) });
  for (let i = 0; i < 6; i++) await a.rows.ride.put(ride(T + i * 1e7));
  assert.deepEqual(await a.go(), { did: 'later', sent: 5, got: 0, why: '500' });
  assert.deepEqual(await a.only(), [T]);
  h.db.exec('DELETE FROM rows');
  bad = () => true;
  a.asked.length = 0;
  assert.equal((await a.go()).did, 'later');
  assert.equal(a.asked.filter((x) => x.startsWith('PUT')).length, 3);
  assert.equal((await a.only()).length, 6);
  bad = () => false;
  assert.equal((await a.go()).sent, 6);
});

test('"Sent" isn’t "there": an answer of yes with nothing kept is not called copied', async () => {
  const h = home();
  const a = await device(h, { answer: (m) => (m === 'PUT' ? Response.json({ kept: true }) : null) });
  await a.rows.ride.put(ride());
  await a.go();
  assert.deepEqual(await a.only(), [T]);
});

test('a copy online that can’t be read: the ones after it still come, and what is here isn’t touched', async () => {
  const h = home();
  const [a, b] = [await device(h), await device(h)];
  await a.rows.ride.put(ride(T)); await a.go(); await b.go();
  await a.rows.ride.put(ride(T, { totals: 1 })); await a.rows.ride.put(ride(T + 1e7)); await a.go();
  h.db.prepare('UPDATE rows SET body = ? WHERE id = ?').run(new Uint8Array([1, 2, 3]), String(T));
  const mine = await b.rows.ride.get(T);
  assert.deepEqual(await b.go(), { did: 'part', sent: 0, got: 1, why: 'unreadable' });
  assert.deepEqual(await b.rows.ride.get(T), mine);
});

test('an answer that is no list (a hotel’s sign-in page, a list that goes round) changes nothing', async () => {
  for (const what of [{ hello: 1 }, [{ kind: 'ride', id: '1', changed: 1, seq: 0 }]]) {
    const h = home();
    let odd = false;
    const a = await device(h, { answer: (m, p) => (odd && p.startsWith('/since') ? Response.json(what) : null) });
    await a.rows.ride.put(ride()); await a.go();
    odd = true;
    assert.equal((await a.go()).did, 'later');
    assert.deepEqual(await a.only(), []);
  }
});

/** Found by a second reader: the note that a discard was sent went with the wiped copy, so a second device's old copy brought the ride back. */
test('"I threw that ride away weeks ago." It doesn’t come back: not after a wipe, not from a second device, not when the page closed mid-round', async () => {
  for (const how of ['wiped', 'closed']) {
    const h = home();
    let shut = false;
    const a = await device(h, { answer: (m, p) => { if (shut && p.startsWith('/since')) throw new TypeError('closed'); return null; } });
    const b = await device(h);
    await a.rows.ride.put(ride());
    if (how === 'closed') { // sent, and gone before the second look
      a.closeAfter(2);
      await a.go(); a.open();
    } else { await a.go(); await b.go(); }
    await a.rows.ride.put({ ...(await a.rows.ride.get(T)), discarded: Date.now() });
    if (how === 'wiped') { await a.go(); h.db.exec('DELETE FROM rows'); }
    shut = how === 'closed';
    await a.go();
    a.purge(T); // a week later it leaves the phone (history.ts purge)
    shut = false;
    await b.go(); await a.go(); await a.go();
    assert.equal(await a.rows.ride.get(T), null, how);
  }
});

test('changed or thrown away here while the home’s copy was on its way: what was done here stays', async () => {
  for (const act of [{ totals: 9 }, { discarded: Date.now() }]) {
    const h = home();
    let during = null;
    const [a, b] = [await device(h), await device(h, { answer: async (m, p) => { if (m === 'GET' && p.startsWith('/row')) await during?.(); return null; } })];
    await a.rows.ride.put(ride()); await a.go(); await b.go();
    await a.rows.ride.put(ride(T, { totals: 1 })); await a.go();
    during = async () => { during = null; await b.rows.ride.put({ ...(await b.rows.ride.get(T)), ...act }); };
    await b.go();
    assert.partialDeepStrictEqual(await b.rows.ride.get(T), act);
    await b.go(); await a.go();
    assert.ok(act.discarded ? (await a.rows.ride.get(T)).discarded : (await a.rows.ride.get(T)).totals === 9, 'and it reaches the other device');
  }
});

test('an older version online is not this one: named until it goes, never fetched over it; the coach’s report stays with what comes in', async () => {
  const h = home();
  let full = false;
  const [a, b] = [await device(h, { answer: (m) => (full && m === 'PUT' ? no(413) : null) }), await device(h)];
  await a.rows.ride.put(ride()); await a.go(); await b.go();
  await b.rows.ride.put({ ...(await b.rows.ride.get(T)), talk: [{ heard: 'mine' }] }); await b.go(); await a.go();
  full = true;
  await a.rows.ride.put(ride(T, { totals: 5 }));
  assert.equal((await a.go()).did, 'part');
  assert.deepEqual(await a.only(), [T]);
  assert.equal((await a.rows.ride.get(T)).totals, 5);
  full = false; a.clock += 25 * 3600_000;
  await a.go(); await b.go();
  assert.equal((await b.rows.ride.get(T)).totals, 5);
  assert.deepEqual((await b.rows.ride.get(T)).talk, [{ heard: 'mine' }]);
});

test('a ride starting stops the fetching too, and an older page after a rollback still knows what it hasn’t fetched', async () => {
  const h = home();
  const [a, b] = [await device(h), await device(h)];
  for (let i = 0; i < 3; i++) await a.rows.ride.put(ride(T + i * 1e7));
  await a.go();
  assert.equal((await b.go(() => true)).did, 'stopped');
  assert.equal((await b.rows.ride.all()).length, 0);
  assert.equal(b.mark().after, 0, 'the older page asks from here: none of them was fetched');
  await b.go();
  assert.equal(b.mark().after, 3);
  h.db.exec('DELETE FROM rows'); await b.go(); await b.rows.lift.put(lift(T)); await b.go();
  assert.equal(b.mark().after, 4);
});

test('a save after the look, or in the middle of one, isn’t called copied, also when the page closes right then', async () => {
  const h = home();
  let during = null;
  const a = await device(h, { answer: async (m) => { if (m === 'PUT') { during?.(); during = null; } return null; } });
  const says = () => homeWay({ home: HOME }, { token: 't' }, a.mark(), null, a.mark().at + 1).state;
  await a.rows.ride.put(ride()); await a.go();
  assert.equal(says(), 'copied');
  doubt(a.storage);
  assert.equal(says(), 'going');
  await a.go();
  assert.equal(says(), 'copied');
  await a.rows.ride.put(ride(T + 1e7));
  during = () => { a.clock += 5; const real = Date.now; Date.now = () => a.clock; doubt(a.storage); Date.now = real; };
  await a.go();
  assert.equal(says(), 'going', 'the round that was under way can’t vouch for it');
  await a.go();
  assert.equal(says(), 'copied');
});

/** The second reader's next four. */
test('a no on the way (403) isn’t about the ride: it goes at the next look; and a clock put right doesn’t make one wait for weeks', async () => {
  const h = home();
  let status = 403;
  const a = await device(h, { answer: (m) => (m === 'PUT' && status ? no(status) : null) });
  await a.rows.ride.put(ride());
  assert.equal((await a.go()).did, 'later');
  status = 0;
  assert.equal((await a.go()).sent, 1);
  await a.rows.ride.put(ride(T, { totals: 1 }));
  [status, a.clock] = [413, a.clock + 90 * 86400_000];
  await a.go();
  [status, a.clock] = [0, a.clock - 90 * 86400_000];
  assert.equal((await a.go()).sent, 1);
});

test('thrown away on the other device, and this one hasn’t heard yet: it is only here, and says so', async () => {
  const h = home();
  const [a, b] = [await device(h), await device(h)];
  await a.rows.ride.put(ride()); await a.go(); await b.go();
  await a.rows.ride.put({ ...(await a.rows.ride.get(T)), discarded: Date.now() }); await a.go();
  await b.go(() => true);
  assert.deepEqual([await b.only(), b.mark().only], [[T], 1]);
  await b.go();
  assert.ok((await b.rows.ride.get(T)).discarded);
  assert.deepEqual(await b.only(), []);
});

test('an older page ran for a while in between: what it took in is noted too, and stays away once purged', async () => {
  const h = home();
  const a = await device(h);
  await a.go();
  await a.rows.ride.put(ride()); await a.go();
  const m = a.mark(); delete m.had[`ride:${T}`]; a.storage.setItem(K.homeMark, JSON.stringify(m)); // as the older page leaves it
  a.purge(T);
  await a.go();
  assert.equal(await a.rows.ride.get(T), null);
});

test('another device’s ride couldn’t be read: no tick, also after the page is opened again', async () => {
  const h = home();
  const [a, b] = [await device(h), await device(h)];
  await a.rows.ride.put(ride()); await a.go();
  h.db.exec("UPDATE rows SET body = x'010203'");
  await b.go();
  assert.equal(homeWay({ home: HOME }, { token: 't' }, b.mark(), null, b.mark().at + 1).state, 'going');
  h.db.exec('DELETE FROM rows'); await a.go(); await b.go();
  assert.equal(homeWay({ home: HOME }, { token: 't' }, b.mark(), null, b.mark().at + 1).state, 'copied');
});

/** A small, repeatable shuffle, so a failure can be run again by its number. */
const dice = (seed) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
/** Where a row of each kind has what can't be made up later. */
const HOLDS = { ride: 'samples', lift: 'log' };
const CALLS = /^(GET \/(since\/\d+|since\/N|row\/(ride|lift)\/\w+)|PUT \/row\/(ride|lift)\/\w+|POST \/signin)$/;

/** WEEKS=60-460 runs those, for a wider look than each push needs. */
const [FIRST, LAST] = (process.env.WEEKS ?? '1-15').split('-').map(Number);
test('made-up weeks of two devices: bad signal, pages closing, a home wiped, put back or refusing, old discards purged. No workout is lost, "copied" is true after every whole round', async () => {
  for (let seed = FIRST; seed <= LAST; seed++) {
    const r = dice(seed * 7919);
    const pick = (list) => list[Math.floor(r() * list.length)];
    const h = home();
    let rough = 0;
    const answer = (m, p) => { // some answers never come, some are a no
      if (p === '/signin' || r() >= rough) return null;
      if (r() < 0.4) throw new TypeError('Failed to fetch');
      return m === 'PUT' && r() < 0.5 ? no(413) : no(500);
    };
    const all = [await device(h, { answer }), await device(h, { answer })];
    const made = new Map(); // every workout and what makes it itself
    const touched = new Set(); // ever thrown away by somebody, put back or not
    let kept = [];
    const back = h.db.prepare('INSERT INTO rows (person, kind, id, changed, seq, gone, body) VALUES (?, ?, ?, ?, ?, ?, ?)');
    const whole = async (where) => {
      for (const [name, held] of made) {
        const [kind, id] = name.split(':');
        const on = await Promise.all(all.map((d) => d.rows[kind].get(Number(id))));
        for (const row of on) if (row) assert.equal(JSON.stringify(row[HOLDS[kind]]), held, `${where}: what ${name} holds`);
        if (!touched.has(name)) assert.ok(on.some((x) => x && !x.discarded), `${where}: ${name} is gone, and nobody threw it away`);
        all.forEach((d, i) => assert.ok(!d.purged.has(name) || !on[i], `${where}: ${name} was thrown away here for good, and is back`));
      }
    };
    const true_ = async (d, where) => { // what this device calls copied, opened
      const there = await online(h);
      const only = await d.only();
      assert.equal(d.mark().only, only.length, `${where}: the door gives another number than the page`);
      for (const kind of ['ride', 'lift']) for (const row of await d.rows[kind].all()) {
        if (row.discarded || only.includes(row.id)) continue;
        assert.equal(JSON.stringify(there[`${kind}:${row.id}`]?.[HOLDS[kind]]), JSON.stringify(row[HOLDS[kind]]), `${where}: called copied, and isn't there`);
        assert.equal(there[`${kind}:${row.id}`].changed, row.changed, `${where}: another version is`);
      }
    };
    for (let step = 0; step < 30; step++) {
      const where = `week ${seed}, step ${step}`;
      rough = r() < 0.5 ? 0.3 : 0;
      const d = pick(all);
      const what = r();
      d.clock += Math.floor(r() * 9 * 3600_000);
      if (what < 0.3) {
        const kind = pick(['ride', 'lift']);
        const id = T + step * 1e6;
        const did = Array.from({ length: 5 }, () => ({ n: Math.floor(r() * 300) }));
        await d.rows[kind].put({ id, [HOLDS[kind]]: did });
        made.set(`${kind}:${id}`, JSON.stringify(did));
      } else if (what < 0.42 && made.size) {
        const name = pick([...made.keys()]);
        const [kind, id] = name.split(':');
        const row = await d.rows[kind].get(Number(id));
        if (row?.discarded && r() < 0.6) { // a week on
          d.purge(id, kind);
          // it stays away unless somebody changed it since this device last heard (put back on the other one, say): then it may come back
          const elsewhere = [...all.map((x) => x.rows[kind].get(Number(id))), h.db.prepare('SELECT changed FROM rows WHERE kind = ? AND id = ?').get(kind, id), kept.find((x) => x.kind === kind && x.id === id)];
          if ((await Promise.all(elsewhere)).every((x) => !(x?.changed > (d.mark().had?.[name] ?? 0)))) d.purged.add(name);
        }
        else if (row && !d.purged.has(name) && !all.some((x) => x.purged.has(name))) { await d.rows[kind].put({ ...row, discarded: row.discarded ? undefined : Date.now() }); touched.add(name); }
      } else if (what < 0.46) kept = h.db.prepare('SELECT * FROM rows').all();
      else if (what < 0.5) { h.db.exec('DELETE FROM rows'); for (const x of kept) back.run(x.person, x.kind, x.id, x.changed, x.seq, x.gone, x.body); } // an older day
      else if (what < 0.54) h.db.exec('DELETE FROM rows');
      else if (what < 0.58) h.db.exec(`DELETE FROM rows WHERE CAST(id AS INTEGER) / 1000000 % 2 = ${step % 2}`);
      else {
        const had = h.db.prepare('SELECT kind, id, changed FROM rows').all();
        if (r() < 0.25) d.closeAfter(Math.floor(r() * 5));
        const { did } = await d.go(r() < 0.2 ? () => r() < 0.3 : undefined);
        d.open();
        // online: nothing it held went, and nothing got older
        for (const x of had) assert.ok(h.db.prepare('SELECT changed FROM rows WHERE kind = ? AND id = ?').get(x.kind, x.id)?.changed >= x.changed, `${where}: online lost ${x.id}`);
        if (did === 'all' || did === 'part') await true_(d, where);
      }
      await whole(where);
    }
    rough = 0;
    for (let i = 0; i < 3; i++) for (const d of all) { d.clock += 25 * 3600_000; await d.go(); }
    await whole(`week ${seed}, calm`);
    for (const d of all) {
      assert.deepEqual(await d.only(), [], `week ${seed}: calm again, and still something only here`);
      await true_(d, `week ${seed}, calm`);
      assert.deepEqual(d.asked.filter((x) => !CALLS.test(x)), [], 'it only ever looks, fetches and puts');
    }
    for (const name of made.keys()) {
      const [kind, id] = name.split(':');
      const [x, y] = await Promise.all(all.map((d) => d.rows[kind].get(Number(id))));
      if (!touched.has(name)) assert.ok(x && y && !x.discarded && !y.discarded, `week ${seed}: ${name} isn't on both`);
    }
  }
});

test('"Which ones are only on my phone?" The door gives the number, the page the days, and a lift its name', () => {
  const at = (mark, round?) => homeWay({ home: HOME }, { token: 't' }, { at: T, ...mark }, round, T + 1000);
  assert.deepEqual(at({ only: 2 }), { state: 'waits', title: 'Signed in', note: '2 only on this phone' });
  assert.equal(at({ only: 1 }, { did: 'later', at: T + 500 }).note, '1 only on this phone');
  assert.equal(at({ only: 0 }).state, 'copied');
  assert.equal(at({ only: 0 }, { did: 'later', at: T }).state, 'waits', 'a round’s bad end in the same millisecond as its look');
  assert.equal(at({ only: 0 }, { did: 'part', at: T + 500 }).state, 'waits', 'another device’s ride couldn’t be read: no tick');
  assert.equal(at({ only: 1 }, { did: 'kept', at: T + 500 }).note, 'Syncing…', 'a ride saved a second ago is on its way');
  const only = [{ kind: 'lift', id: T, name: 'Legs <b>', why: 413 }, { kind: 'ride', id: T, moving: '45:00' }];
  const html = onlyHtml(only, 'America/Chicago');
  assert.match(html, /<b>Only on this device<\/b>/);
  assert.match(html, /<li>Legs &lt;b&gt; · Sun, Dec 20, 9:00 AM<br><small>Too big to copy\. Tried again once a day\./);
  assert.match(html, /<li>Ride · Sun, Dec 20, 9:00 AM · 45:00<\/li>/);
  assert.match(onlyHtml(Array.from({ length: 7 }, () => only[1])), /and 2 more/);
  assert.equal(onlyHtml([]), '');
  const page = (o?) => pageHtml({ where: { home: HOME }, me: { token: 't' }, mark: { at: T, only: only.length }, now: T + 60_000, counts: { ride: 1, lift: 1 }, said: '', at: '', only, ...o });
  assert.match(page(), /data-state="waits">2 workouts are only on this device</);
  assert.match(page(), /Legs/);
  assert.doesNotMatch(page(), /Copied online/);
  assert.match(page({ only: [], mark: { at: T, only: 0 } }), /data-state="copied">Copied online, checked 1 min ago/);
  // signed out: said before Google's button, unless someone was signed in here and some may be online
  const out = (o?) => page({ me: null, only: [], ...o });
  assert.match(out(), /1 ride and 1 lift are only on this device/);
  assert.doesNotMatch(out({ was: true }), /only on this device/);
  assert.doesNotMatch(out({ counts: { ride: 0, lift: 0 } }), /only on this device/);
});

test('the browser is asked to protect what is saved, after a lift as after a ride, and not again once it does', async () => {
  let asks = 0;
  const store = (has, gives) => ({ persisted: async () => has, persist: async () => { asks += 1; return gives; } });
  assert.deepEqual([await protect(store(false, true)), await protect(store(false, false)), await protect(store(true, true))], [true, false, true]);
  assert.equal(asks, 2);
  assert.equal(await protect({ persisted: async () => { throw new Error('no'); } }), false);
  assert.equal(await protect(null), false);
});
