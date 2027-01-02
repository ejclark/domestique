/** "Don't count this workout": untouched it counts; one tap takes it out of everything that counts and keeps it, and "Count it" puts all of it back. */
import { beforeEach, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, storage } from './page-dom.ts';
import { gym } from './buddy-gym.ts';
import { KEY, StrengthStore, memoryStorage } from '../../src/strength/store.ts';
import { BuddyLog, KEEP_NOT_COUNTED, KEEP_WORKOUTS, reportText } from '../../src/strength/buddy-log.ts';
import { WORDS, finishLeaving, notCountedIn, setNotCounted } from '../../src/strength/not-counted.ts';
import { memoryRows, records } from '../../src/saved.ts';
import { K } from '../../src/saved-keys.ts';
import { progressView } from '../../src/strength/finish-line.ts';
import { forTheRoad } from '../../src/home/sync.ts';
import { seedOf } from '../../tools/finish/seed.mts';
import { START } from '../../tools/finish/pretend.mts';
import { madeUp } from '../../tools/types/made-up.mts';
import type { Pending } from '../../src/strength/watch-save.ts';

const kept = new Map();
const later = <T,>(result: T) => { const r: { result: T, onsuccess?: () => void } = { result }; queueMicrotask(() => r.onsuccess?.()); return r; };
const shelf = { put: (v) => { kept.set(v.id, structuredClone(v)); return {}; }, get: (id) => ({ result: structuredClone(kept.get(id)) }), getAll: () => ({ result: [...kept.values()].map((v) => structuredClone(v)) }), getAllKeys: () => ({ result: [...kept.keys()] }), delete: (id) => { kept.delete(id); return {}; } };
globalThis.indexedDB = madeUp({ open: () => later({ transaction: () => { const tx: { objectStore: () => typeof shelf, oncomplete?: () => void } = { objectStore: () => shelf }; queueMicrotask(() => queueMicrotask(() => tx.oncomplete())); return tx; }, close() {} }) });
globalThis.cancelAnimationFrame = () => {};
globalThis.fetch = madeUp(async () => ({ ok: false }));
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: START - 3_600_000 });
const bench = { weight: 37.5, reps: 9, guess: false }; // set by hand
storage.set(KEY, JSON.stringify({ days: 4, startAt: 1, planAt: START - 11 * 3_600_000, ease: false, buddy: false, gearSeen: true, usual: { at: 0, weights: {} }, lifts: { 'db-bench': bench } }));
await import('../../src/strength/main.ts');
const $ = (id) => byId[id];
const settle = async () => { for (let i = 0; i < 400; i++) await Promise.resolve(); };
const value = () => JSON.parse(storage.get(KEY));
/** What counts, whatever else is kept: the list, the numbers for next time, the next workout. */
const counts = () => { const { sessions, lifts } = value(); return { sessions: sessions.map(({ changed, ...s }) => s), lifts, next: $('sum-next').textContent }; };
/** A workout the page closed on, and how they end it. */
function reopened(how = 'open-done') {
  const { open, now } = seedOf({ days: 0 });
  mock.timers.setTime(now);
  storage.set(K.liftOpen, JSON.stringify(open));
  $('again').click(); // the first screen, drawn again
  $(how).click();
  return open;
}
const press = async () => { mock.timers.tick(1000); $('sum-not').click(); await settle(); };
beforeEach(() => { kept.clear(); storage.set(KEY, JSON.stringify({ ...value(), sessions: [], lifts: { 'db-bench': bench }, forRows: [] })); for (const _ of [1, 2]) $('buddy-row').click(); }); // the page reads its value again

test('I just trained and press nothing: it counts, and nothing asks', async () => {
  reopened(); await settle();
  assert.equal($('sum-not').textContent, 'Don’t count this workout');
  assert.equal($('sum-not-said').textContent, '');
  assert.equal(value().sessions.length, 1);
  assert.notDeepEqual(value().lifts['db-bench'], bench, 'the weights moved on');
  $('again').click(); await settle();
  assert.equal(value().sessions.length, 1);
  assert.equal([...kept.values()][0].notCounted, undefined);
});

test('One tap: my weights are what they were, to the pound, it is off the list, and its sets are kept', async () => {
  reopened(); await settle();
  const as = counts();
  await press();
  assert.equal($('sum-not-said').textContent, 'Not counted. Your weights and progress stay as they were. What you said is kept.');
  assert.equal($('sum-not').textContent, 'Count it');
  assert.deepEqual(value().sessions, []);
  assert.deepEqual(value().lifts, { 'db-bench': bench }, 'also the one I had set by hand');
  assert.ok($('hard').hidden && $('sum-climb').hidden && $('sum-more').hidden, 'nothing on the page takes it for a workout');
  const [row] = kept.values();
  assert.ok(row.notCounted && row.discarded && row.log.length > 5);
  // and back: everything as it was
  await press();
  assert.deepEqual(counts(), as);
  assert.equal($('sum-not').textContent, 'Don’t count this workout');
  assert.ok(!$('hard').hidden && !$('sum-climb').hidden && !$('sum-more').hidden);
  assert.ok(!('discarded' in kept.get(row.id)) && !('notCounted' in kept.get(row.id)));
});

test('The tail of a double tap on End workout presses nothing', async () => {
  reopened(); await settle();
  $('sum-not').click(); await settle();
  assert.equal(value().sessions.length, 1);
});

test('I closed the page on it: the same button stands where I come back, and ends it that way', async () => {
  reopened('open-not'); await settle();
  assert.equal($('open-not').textContent, 'Don’t count this workout');
  assert.deepEqual(value().lifts, { 'db-bench': bench });
  assert.deepEqual(value().sessions, []);
  assert.equal(storage.get(K.liftOpen) ?? null, null, 'it isn’t open any more');
  assert.match($('sum-not-said').textContent, /^Not counted/);
  assert.equal(kept.size, 1);
  await press();
  assert.equal(value().sessions.length, 1, 'and it can still count');
});

test('Later, or by mistake: under Your progress each of the last workouts has the button, both ways', async () => {
  reopened(); await settle();
  const as = counts();
  await press();
  $('again').click(); await settle();
  assert.equal($('progress-row').hidden, false, 'also with no workout that counts');
  $('progress-row').click(); await settle();
  const button = () => $('progress-last').all().find((e) => e.tagName === 'BUTTON');
  assert.match($('progress-last').textContent, /Last workouts.*not counted/);
  assert.equal(button().textContent, 'Count it');
  button().click(); await settle();
  assert.deepEqual(value().lifts, as.lifts);
  assert.equal(button().textContent, 'Don’t count it');
  button().click(); await settle();
  assert.deepEqual(value().lifts, { 'db-bench': bench });
  $('progress-close').click();
});

/* the rows by themselves */

const T = START, DAY = 86400000;
const lift = (at, weights, was?) => ({ id: at, at, name: 'Bench day', dayId: 'f4a', coached: true, setsDone: 12, setsPlanned: 13, lifts: [], items: [], weights, ...(was && { was }), log: [{ ex: 'db-bench', kind: 'work', weight: 40, reps: 9 }], end: at + 3_600_000 });
async function device(...lifts) {
  const st = memoryStorage(), rows = records('lift', { rows: memoryRows() }), store = new StrengthStore(st, 1);
  for (const l of lifts) { await rows.put(l); store.addSession({ at: l.at, name: l.name, dayId: l.dayId, setsDone: 12, setsPlanned: 13, lifts: [] }, l.weights); }
  return { storage: st, rows, store, set: (id, on) => setNotCounted({ storage: st, rows, store }, id, on) };
}
const w = (weight) => ({ weight, reps: 8 });

test('Two looks at the app one after the other, taken out in either order: back to the real weight', async () => {
  for (const order of [[1, 2], [2, 1]]) {
    const d = await device(lift(T, { 'db-bench': w(40) }), lift(T + DAY, { 'db-bench': w(45) }, { 'db-bench': w(40) }), lift(T + 2 * DAY, { 'db-bench': w(50) }, { 'db-bench': w(45) }));
    for (const n of order) assert.ok(await d.set(T + n * DAY, true));
    assert.deepEqual(d.store.lifts, { 'db-bench': w(40) }, `order ${order}`);
    for (const n of order) await d.set(T + n * DAY, false);
    assert.deepEqual(d.store.lifts, { 'db-bench': w(50) }, `and back, order ${order}`);
  }
});

test('A weight I changed since is mine, whichever way the button goes', async () => {
  const d = await device(lift(T, { 'db-bench': w(45) }, { 'db-bench': null }));
  await d.set(T, true);
  assert.deepEqual(d.store.lifts, {}, 'it had none before');
  d.store.setLifts({ 'db-bench': w(30) });
  await d.set(T, false);
  assert.deepEqual(d.store.lifts, { 'db-bench': w(30) });
  await d.set(T, true);
  assert.deepEqual(d.store.lifts, { 'db-bench': w(30) });
});

test('A real workout since then keeps its weights', async () => {
  const d = await device(lift(T, { 'db-bench': w(45) }, { 'db-bench': w(40) }), lift(T + DAY, { 'db-bench': w(45) }, { 'db-bench': w(45) }));
  await d.set(T, true);
  assert.deepEqual(d.store.lifts, { 'db-bench': w(45) });
  await d.set(T, false);
  assert.deepEqual(d.store.lifts, { 'db-bench': w(45) });
});

test('It goes back to what a real workout before it left, also with a leg day or an older look at the app about', async () => {
  const d = await device(lift(T - DAY, { row: w(20) }), lift(T, { 'db-bench': w(40) }, { 'db-bench': w(35) }), lift(T + DAY, { 'db-bench': w(45) }, { 'db-bench': w(40) }), lift(T + 2 * DAY, { squat: w(90) }, { squat: null }));
  await d.set(T - DAY, true); // one from before rows knew what they began from
  await d.set(T + DAY, true);
  assert.deepEqual(d.store.lifts['db-bench'], w(40));
  assert.deepEqual(d.store.lifts.squat, w(90));
});

test('No trend moves: progress reads the same as if it had never been done, how hard it was too', () => {
  const real = [lift(T, { 'db-bench': w(40) })], out = { ...lift(T + DAY, { 'db-bench': w(90) }), notCounted: 1, discarded: 1, log: [{ ex: 'db-bench', kind: 'work', weight: 90, reps: 9 }], items: [{ ex: 'db-bench', low: 8 }] };
  const see = (rows, hard) => progressView({ rows, sessions: real, days: 4, body: { tape: [], energy: [], hard }, now: T + 2 * DAY });
  assert.deepEqual(see([...real, out], [{ at: T, n: 7 }, { at: T + DAY, n: 10 }]), see(real, [{ at: T, n: 7 }]));
});

test('The page closed right after the mark: the list and the weights follow as it opens', async () => {
  const d = await device(lift(T, { 'db-bench': w(45) }, { 'db-bench': w(40) }));
  await d.rows.put({ ...(await d.rows.get(T)), discarded: T + 1, notCounted: T + 1 });
  assert.equal(await finishLeaving(d.storage, d.rows, d.store), true);
  assert.deepEqual([d.store.sessions, d.store.lifts], [[], { 'db-bench': w(40) }]);
  assert.equal(await finishLeaving(d.storage, d.rows, d.store), false);
});

test('A lift that waits for its reps from the watch stops waiting, and waits again when it counts', async () => {
  const d = await device(lift(T, {}));
  const waiting = (at: number, reps: number): Pending => madeUp({ at, log: [{ reps }] });
  d.store.setPrefs({ watched: waiting(T, 1) });
  await d.set(T, true);
  assert.equal(d.store.data.watched, null);
  await d.set(T, false);
  assert.deepEqual(d.store.data.watched, { at: T, log: [madeUp({ reps: 1 })] });
  await d.set(T, true);
  d.store.setPrefs({ watched: waiting(T + DAY, 2) }); // a newer one waits now
  await d.set(T, false);
  assert.equal(d.store.data.watched.at, T + DAY);
  await d.set(T, true);
  assert.equal(d.store.data.watched.at, T + DAY);
});

test('Online only the word that it is gone goes, as for one thrown away: no set, no weight, no reason', () => {
  assert.deepEqual(Object.keys(forTheRoad('lift', { ...lift(T, {}, {}), form: 1, changed: 2, discarded: 2, notCounted: 2 })).sort(), ['changed', 'discarded', 'form', 'id']);
  assert.ok(!('was' in forTheRoad('lift', lift(T, {}, {}))));
});

/* what was said */

test('What I said is marked, in both halves of a workout the page closed on, and a week of training doesn’t push it out', () => {
  let now = T;
  const log = new BuddyLog({ storage: memoryStorage(), now: () => now });
  const workout = (name, note) => { log.begin({ name, build: 'b' }); now += 1000; log.add('heard', { text: note }); now += 60_000; };
  workout('first half', 'the rests are too long'); workout('second half', 'and too loud');
  log.markNotCounted(T + 500, now, true);
  now += DAY;
  for (let i = 0; i < KEEP_WORKOUTS + 1; i += 1) workout(`real ${i}`, 'fine');
  assert.deepEqual(log.workouts.map((x) => x.name), ['first half', 'second half', 'real 1', 'real 2', 'real 3']);
  const text = reportText(log.workouts, { build: 'b', now });
  assert.equal(text.match(/not counted by the lifter/g).length, 2);
  assert.match(text, /the rests are too long/);
  log.markNotCounted(T + 500, T + 70_000, false);
  assert.doesNotMatch(reportText(log.workouts, { build: 'b', now }), /not counted/);
  for (let i = 0; i < 9; i += 1) { const from = now + 1; workout(`look ${i}`, 'x'); log.markNotCounted(from, now, true); }
  assert.equal(log.workouts.length, KEEP_WORKOUTS + KEEP_NOT_COUNTED);
});

test('The words, as they come: only as the whole of what is said', () => {
  for (const t of ["Don't count this workout", 'dont count this', 'um, do not count that one please', 'Coach, don’t count this workout.']) assert.equal(notCountedIn(t), true, t);
  for (const t of ['count it', 'Count this workout', 'okay, count it again', 'count it as a workout']) assert.equal(notCountedIn(t), false, t);
  for (const t of ["don't count this set out loud, it annoys me", 'you miscounted', "why don't you count", 'count', 'nothing', 'seven']) assert.equal(notCountedIn(t), null, t);
});

const ONE = { name: 'S', items: [{ ex: 'curl', sets: 1, low: 8, high: 12, reps: 10, weight: 20 }] };
for (const room of [false, true]) {
  test(`Out loud${room ? ', across a room' : ''}: said once at the end, it is done, answered, and my next words are still heard`, async () => {
    const did = [], g = gym({ workout: ONE, room }), { finished } = g.buddy;
    g.buddy.finished = (line) => finished.call(g.buddy, line, { rate: () => ({ kept: true }), rated: () => false, not: async (on) => { did.push(on); return true; } });
    await g.wait(16); await g.say('ready'); await g.wait(50); await g.say('done'); await g.wait(12); await g.say('two left'); await g.wait(16);
    assert.equal(g.session.phase, 'done', g.all());
    assert.doesNotMatch(g.all(), /count this/, 'nobody asks');
    await g.wait(9);
    await g.say("don't count this workout");
    await g.wait(8);
    assert.deepEqual(did, [true]);
    assert.equal(g.last(), `${WORDS.kept} Anything to change next time?`);
    await g.say('count it');
    await g.wait(6);
    assert.deepEqual(did, [true, false]);
    assert.equal(g.last(), `${WORDS.back} Anything to change next time?`);
    await g.wait(4);
    await g.say('the rests are too long');
    await g.wait(8);
    assert.ok(g.log.workouts.at(-1).lines.some(([, , d]) => /too long/.test(d.text) && d.act === 'told'), JSON.stringify(g.log.workouts.at(-1).lines.slice(-6)));
  });
}
