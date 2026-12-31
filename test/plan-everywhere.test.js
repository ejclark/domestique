/**
 * The same workout on every device (ADR 0127). Eric, Dec 29: "On my phone, I have bench. On the laptop, it looks like an old build", at the same address and
 * signed in on both. A rider's questions: "Is it my workout on this screen?", "Whose plan is that, if I'm not signed in?", "Did the laptop change my phone?".
 * The real server, copying and lifting page's view; made-up lifters.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryRows, records } from '../src/saved.js';
import { K } from '../src/saved-keys.js';
import { memoryStorage, StrengthStore } from '../src/strength/store.js';
import { programView } from '../src/strength/render.js';
import { oneRound } from '../src/home/follow.js';
import { asker } from '../src/home/sync.js';
import { setsNews, setsPage } from '../src/home/sets.js';
import { takeCard } from '../src/home/signin.js';
import { home } from '../tools/home/stand-in.mjs';

const HOME = 'http://home.test', DAY = 86400000;
const now = new Date(2026, 11, 15, 18, 30).getTime(); // a Tuesday evening
/** One device: a phone or a laptop. */
async function device(h, { handheld = false, signedIn = true } = {}) {
  const storage = memoryStorage();
  const rows = { ride: records('ride', { rows: memoryRows() }), lift: records('lift', { rows: memoryRows() }) };
  if (signedIn) assert.equal(await takeCard(h.card('rider@example.com'), { home: HOME, storage, get: h.fetch }), '');
  const me = () => JSON.parse(storage.getItem(K.homeSignIn));
  let on = true;
  const d = { storage, rows, busy: false, signal: (v) => { on = v; },
    store: (at = now) => new StrengthStore(storage, at),
    go: (o = {}) => oneRound({ ask: asker(HOME, me().token, async (...a) => { if (!on) throw new TypeError('Failed to fetch'); return h.fetch(...a); }), storage, person: me().person, rows, busy: () => d.busy, both: true, handheld, ...o }),
    news: () => setsNews(storage, me().person),
    /** What the first screen says: the day, and each lift with its sets, reps and weight. */
    sees: (at = now) => { const s = d.store(at), v = programView({ ...s.data, kit: s.kit, lifts: s.lifts, sessions: s.sessions, now: at }); return [v.today.header, ...v.workout.items.map((i) => `${i.ex} ${i.sets}x${i.reps} at ${i.weight}`), v.note?.title ?? '']; } };
  return d;
}
/** A phone some weeks in: four days, a harder bench, no EZ bar, and a missed day answered. */
function weeksIn(d, began = now - 15 * DAY) {
  const s = d.store(began);
  s.setPrefs({ days: 4, ease: false }, began);
  s.setKit({ ezbar: false });
  s.setUsual({ 'db-bench': 45 }, began);
  s.setLifts({ 'db-bench': { weight: 47.5, reps: 9, guess: false, own: true }, row: { weight: 42.5, reps: 8, guess: false } }, now - DAY);
}

test('"Is it my workout on this screen?" A laptop signed in for the first time shows what the phone shows, with nothing set there', async () => {
  const h = home(), phone = await device(h, { handheld: true }), laptop = await device(h);
  weeksIn(phone);
  assert.notDeepEqual(laptop.sees(), phone.sees(), 'as it was on Dec 29');
  await phone.go(); await laptop.go();
  assert.deepEqual(laptop.sees(), phone.sees());
  assert.equal(laptop.news() + phone.news(), '', 'and nothing to choose');
});

test('the laptop got there first, with four days picked an evening ago: the phone keeps its week, and the laptop follows', async () => {
  const h = home(), phone = await device(h, { handheld: true }), laptop = await device(h);
  weeksIn(phone);
  const was = phone.sees();
  laptop.store(now - DAY / 4).setPrefs({ days: 4 }, now - DAY / 4);
  laptop.store().setLifts({ 'db-bench': { weight: 20, reps: 8, guess: false } }, now);
  await laptop.go(); await phone.go(); await laptop.go();
  assert.deepEqual(phone.sees(), was, 'nothing on the phone moved');
  assert.deepEqual(laptop.sees(), was);
  assert.equal(laptop.news() + phone.news(), '', 'and he isn’t asked');
});

test('the phone got there first: the same', async () => {
  const h = home(), phone = await device(h, { handheld: true }), laptop = await device(h);
  weeksIn(phone);
  const was = phone.sees();
  laptop.store(now - DAY).setPrefs({ days: 2, phase: 'lean' }, now - DAY);
  laptop.store().setLifts({ 'db-bench': { weight: 20, reps: 8, guess: false } }, now);
  await phone.go(); await laptop.go(); await phone.go();
  for (const d of [phone, laptop]) assert.deepEqual([d.sees(), d.news()], [was, '']);
});

test('two phones that differ at the first meeting are asked about, as before: nothing says which is his', async () => {
  const h = home(), a = await device(h, { handheld: true }), b = await device(h, { handheld: true });
  weeksIn(a); weeksIn(b, now - 9 * DAY);
  b.store().setLifts({ 'db-bench': { weight: 30, reps: 8, guess: false } }, now);
  await a.go(); await b.go();
  assert.equal(b.news(), 'ask');
});

test('another day picked on the phone is the day on the laptop; so is a weight, a rest day’s end and the answer to a missed day', async () => {
  const h = home(), phone = await device(h, { handheld: true }), laptop = await device(h);
  weeksIn(phone);
  await phone.go(); await laptop.go();
  const day = phone.store().data.days === 4 ? 'u4b' : 'f3a';
  phone.store().setPrefs({ pick: day }, now);
  phone.store().addMiss('2026-12-14', 'sore', now);
  await phone.go(); await laptop.go();
  assert.deepEqual(laptop.sees(), phone.sees());
  assert.deepEqual(laptop.store().data.misses.map((m) => m.day), ['2026-12-14'], 'it isn’t asked again there');
  assert.doesNotMatch(laptop.storage.getItem(K.strength), /sore/, 'why stays on the phone');
  laptop.store().setPrefs({ pick: null }, now + 1000);
  await laptop.go(); await phone.go();
  assert.equal(phone.store().data.pick, null);
  assert.equal(phone.store().data.misses[0].why, 'sore', 'and the phone keeps its own answer');
});

test('no signal, and back after days: the phone’s change arrives, and nothing older takes its place', async () => {
  const h = home(), phone = await device(h, { handheld: true }), laptop = await device(h);
  weeksIn(phone);
  await phone.go(); await laptop.go();
  phone.signal(false);
  phone.store().setLifts({ row: { weight: 47.5, guess: false } }, now);
  assert.equal((await phone.go()).did, 'later');
  await laptop.go();
  phone.signal(true);
  await phone.go(); await laptop.go();
  assert.equal(laptop.store().lifts.row.weight, 47.5);
  assert.deepEqual(laptop.sees(now + 6 * DAY), phone.sees(now + 6 * DAY));
});

test('a workout open on this device: its plan stays as it was under it', async () => {
  const h = home(), phone = await device(h, { handheld: true }), laptop = await device(h);
  weeksIn(phone);
  await phone.go();
  laptop.busy = true;
  const was = laptop.sees();
  await laptop.go();
  assert.deepEqual(laptop.sees(), was);
});

test('they have been together, and the laptop sets something the phone never had: that is news, not a quarrel', async () => {
  const h = home(), phone = await device(h, { handheld: true }), laptop = await device(h);
  phone.store().addSession({ at: now - DAY, dayId: 'f3a', name: 'Pretend day', setsDone: 3, lifts: [{ ex: 'db-bench' }] }, { 'db-bench': { weight: 40, guess: false } }, { items: [] });
  await phone.go(); await laptop.go(); await phone.go();
  laptop.store().setKit({ ezBar: 15 });
  await laptop.go(); await phone.go(); await laptop.go();
  for (const d of [phone, laptop]) assert.deepEqual([d.store().kit.ezBar, d.news()], [15, '']);
});

/** A workout done on this device, from the plan it showed. */
async function lifted(d, at, weight) {
  const s = d.store(at), before = s.lifts['db-bench'] ?? null;
  const left = { 'db-bench': { weight, reps: 8, guess: false } }, sum = { at, dayId: 'f3a', name: 'Pretend day', setsDone: 3, lifts: [{ ex: 'db-bench' }] };
  s.addSession(sum, left, { items: [] });
  await d.rows.lift.put({ id: at, form: 1, changed: at, ...sum, weights: left, items: [{ ex: 'db-bench', weight: before?.weight ?? 20, reps: 8, guess: !before }] });
}
const has = (d) => { const s = d.store(); return [s.data.days, s.data.phase, s.lifts['db-bench']?.weight, s.lifts.row?.weight, s.kit.ezBar]; };

test('a new phone, one workout into the plan everybody starts with, never takes his plan’s place', async () => {
  const h = home(), phone = await device(h, { handheld: true }), laptop = await device(h);
  weeksIn(phone);
  await phone.go(); await laptop.go();
  laptop.store().setPrefs({ phase: 'lean' }, now); // the last word online is the laptop's
  await laptop.go(); await phone.go();
  const his = has(phone), fresh = await device(h, { handheld: true });
  await lifted(fresh, now, 20);
  await fresh.go(); await laptop.go(); await phone.go();
  assert.deepEqual([has(phone), has(laptop)], [his, his]);
  assert.equal(fresh.news(), 'ask');
});

test('the same, and that new phone got online first: the laptop with his plan is asked, not overwritten', async () => {
  const h = home(), fresh = await device(h, { handheld: true }), laptop = await device(h);
  weeksIn(laptop);
  const his = has(laptop);
  await lifted(fresh, now, 20);
  await fresh.go(); await laptop.go();
  assert.deepEqual([has(laptop), laptop.news()], [his, 'ask']);
});

test('equipment nobody ever set on the phone doesn’t replace what he set on the laptop', async () => {
  const h = home(), phone = await device(h, { handheld: true }), laptop = await device(h);
  await lifted(phone, now - DAY, 45);
  laptop.store().setKit({ ezBar: 15, preacher: true });
  await laptop.go(); await phone.go(); await laptop.go();
  for (const d of [phone, laptop]) assert.deepEqual([d.store().kit.ezBar, d.store().kit.preacher], [15, true]);
});

for (const also of ['a body weight', 'a shirt']) test(`the laptop sent ${also} too, which the phone never had: the phone’s plan still counts, to the day it began`, async () => {
  const h = home(), phone = await device(h, { handheld: true }), laptop = await device(h);
  weeksIn(phone);
  const was = phone.sees(), began = phone.store().data.startAt;
  laptop.store(now - DAY / 4).setPrefs({ days: 4, ease: false }, now - DAY / 4);
  if (also === 'a shirt') laptop.store().setPrefs({ top: 'bare' }, now); else laptop.storage.setItem(K.weight, '{"value":170,"unit":"lb"}');
  await laptop.go(); await phone.go(); await laptop.go();
  for (const d of [phone, laptop]) assert.deepEqual([d.sees(), d.news(), d.store().data.startAt], [was, '', began]);
});

test('what the phone’s plan replaced can be had back for a week', async () => {
  const h = home(), phone = await device(h, { handheld: true }), laptop = await device(h);
  weeksIn(phone);
  laptop.store(now - DAY / 4).setPrefs({ days: 2 }, now - DAY / 4);
  await laptop.go(); await phone.go(); await laptop.go();
  const me = JSON.parse(phone.storage.getItem(K.homeSignIn)).person;
  assert.deepEqual(setsPage(phone.storage, me).undo.program.map((u) => u.set.days), [2]);
});

test('no plan came in time and he lifted from the starter on the laptop: his weights stay his, on both', async () => {
  const h = home(), phone = await device(h, { handheld: true }), laptop = await device(h);
  weeksIn(phone);
  await phone.go();
  laptop.signal(false);
  await laptop.go();
  await lifted(laptop, now - DAY / 2, 20);
  await lifted(laptop, now, 22.5);
  laptop.signal(true);
  await laptop.go(); await phone.go(); await laptop.go();
  for (const d of [phone, laptop]) assert.equal(d.store().lifts['db-bench'].weight, 47.5);
  assert.equal(phone.store().sessions.length, 2, 'the workouts themselves are there');
});

test('a day picked later wins over one picked earlier, whichever arrives last; a workout ended for good stays ended; an answered day is told to the other', async () => {
  const h = home(), phone = await device(h, { handheld: true }), laptop = await device(h);
  weeksIn(phone);
  await phone.go(); await laptop.go();
  laptop.store().setPrefs({ pick: 'u4b' }, now - 3 * DAY);
  await laptop.go();
  phone.store().setPrefs({ pick: 'l4b' }, now);
  phone.store().setPrefs({ letGo: now - DAY }, now);
  phone.store().addMiss('2026-12-14', 'sore', now);
  await phone.go(); await laptop.go(); await phone.go(); await laptop.go();
  for (const d of [phone, laptop]) { const { pick, letGo, misses } = d.store().data; assert.deepEqual([pick, letGo, misses.map((m) => m.day)], ['l4b', now - DAY, ['2026-12-14']]); }
});

for (const [first, order] of [['the laptop', (l, p) => [l, p, l, p]], ['the phone', (l, p) => [p, l, p, l]]]) test(`he lifted on the laptop signed out, at the app's weights, and signs in there for the first time after it, ${first} heard first: the workout goes up and stays, his weights stay his`, async () => {
  const h = home(), phone = await device(h, { handheld: true }), laptop = await device(h, { signedIn: false });
  weeksIn(phone);
  const days = phone.store().data.days;
  laptop.store(now - DAY / 12).setPrefs({ days: 4, ease: false }, now - DAY / 12); // he picked four days there, to find his bench
  laptop.store().setPrefs({ pick: 'u4a' });
  await lifted(laptop, now, 20);
  assert.equal(await takeCard(h.card('rider@example.com'), { home: HOME, storage: laptop.storage, get: h.fetch }), '');
  for (const d of order(laptop, phone)) await d.go();
  for (const d of [phone, laptop]) {
    assert.deepEqual([d.store().sessions.map((s) => s.at), (await d.rows.lift.ids()).length], [[now], 1], 'the workout is on both, once');
    assert.deepEqual([d.store().lifts['db-bench'].weight, d.store().lifts.row.weight, d.store().data.days, d.news()], [47.5, 42.5, days, '']);
  }
  assert.equal(h.db.prepare("SELECT count(*) AS n FROM rows WHERE kind = 'lift'").get().n, 1);
});
