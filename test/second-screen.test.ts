/**
 * The workout open on the phone, on the laptop or the TV (ADR 0128). Eric, Dec 29: "I was looking forward to the workout on my phone ... the one on the laptop
 * actually gets the full screen." A rider's questions: "Does the TV show my set?", "Do both clocks say the same?", "Does it see what hurts?", "What if my phone
 * dies?", "What if I leave the page open all night?". The real server and sessions; made-up lifters.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStorage, StrengthStore } from '../src/strength/store.ts';
import { dayPlan } from '../src/strength/build-up.ts';
import { buildSteps } from '../src/strength/planner.ts';
import { Session } from '../src/strength/session.ts';
import { RepCount } from '../src/strength/count.ts';
import { LiveIn, LiveOut, nextAsk, snapshotOf, standsAs } from '../src/strength/second-screen.ts';
import { asker } from '../src/home/sync.ts';
import { takeCard } from '../src/home/signin.ts';
import { K } from '../src/saved-keys.ts';
import { home } from '../tools/home/stand-in.mts';

const HOME = 'http://home.test', MIN = 60_000;
const T = Date.now();
function workout() {
  const s = new StrengthStore(memoryStorage(), T), kit = s.kit;
  const plan = dayPlan('u4a', { ...s.data, kit, lifts: {}, sessions: [], now: T });
  return { workout: plan, dayId: 'u4a', session: new Session(buildSteps(plan, { superset: true, kit })), count: null };
}
/** A phone and a screen, each with a clock of its own, and a road that takes its time. */
async function pair(h, { phoneOff = 0, roads = 40 }: { phoneOff?: number; roads?: number } = {}) {
  const sign = async (email = 'rider@example.com') => { const s = memoryStorage(); await takeCard(h.card(email), { home: HOME, storage: s, get: h.fetch }); return JSON.parse(s.getItem(K.homeSignIn)).token; };
  const road = { on: true, asked: 0 };
  const get = async (...a) => { road.asked += 1; if (!road.on) throw new TypeError('Failed to fetch'); await new Promise((r) => setTimeout(r, roads)); return h.fetch(...a); };
  const seen: { snap: Loose | null, n: number, partner?: Loose | null } = { snap: null, n: 0 };
  const clock = () => Date.now();
  const other = await sign('partner@example.com');
  return {
    road, seen, phone: () => Date.now() + phoneOff,
    out: new LiveOut({ ask: asker(HOME, await sign(), get) }),
    tv: new LiveIn({ ask: asker(HOME, await sign(), get), clock, onNews: (s) => { seen.snap = s; seen.n += 1; } }),
    partner: new LiveIn({ ask: asker(HOME, other, get), clock, onNews: (s) => { seen.partner = s; } }),
  };
}
const again = (x) => { x.askedAt = -Infinity; return x; };

test('"Does the TV show my set, and do both clocks say the same?" The same lift, set, weight and rest, within a second, with the phone’s clock an hour off', async () => {
  for (const phoneOff of [0, 3600_000, -3600_000]) {
    const h = home(), w = workout(), p = await pair(h, { phoneOff });
    w.session.start(p.phone() - 60_000);
    w.count = new RepCount(w.session.step, { now: p.phone() - 60_000 });
    await p.out.tick(w, p.phone());
    await p.tv.tick(true);
    const { session, count } = standsAs(p.seen.snap);
    const [a, b] = [w.session.view(p.phone()), session.view(Date.now())];
    assert.deepEqual([b.phase, b.step.name, b.step.set, b.step.weight, b.setsTotal], [a.phase, a.step.name, a.step.set, a.step.weight, a.setsTotal]);
    assert.equal(count.view(Date.now()).n, w.count.view(p.phone()).n, 'the figure counts the same rep');
    w.session.done(p.phone());
    w.count = null;
    p.out.sentAt = -Infinity;
    await p.out.tick(w, p.phone());
    await again(p.tv).tick(true);
    const r = standsAs(p.seen.snap).session.view(Date.now()), his = w.session.view(p.phone());
    assert.equal(r.phase, 'rest');
    assert.ok(Math.abs(r.restLeftSec - his.restLeftSec) <= 1, `rest ${r.restLeftSec} beside ${his.restLeftSec}`);
    assert.ok(Math.abs(r.elapsedSec - his.elapsedSec) <= 1);
  }
});

test('"Does it see what hurts?" Neither the words, nor the lift held for it, nor the set cut short', () => {
  const w = workout();
  w.workout = { ...w.workout, items: w.workout.items.map((it) => ({ ...it, light: true, asIs: true })), sore: 'left shoulder' };
  w.session = new Session(w.session.steps.map((s) => ({ ...s, light: true, asIs: true })));
  w.session.start(T); w.session.done(T + 40_000);
  Object.assign(w.session.log[0], { cut: true, unsure: true, note: 'my shoulder' });
  w.session.limits = [{ why: 'day', ex: 'db-bench', took: null, said: 'my knee hurts' }]; w.session.taught = { 'db-bench': { hid: 'x' } };
  const text = JSON.stringify(snapshotOf(w));
  assert.doesNotMatch(text, /asIs|"light"|cut|unsure|shoulder|knee|hurt|sore|taught|limits/);
});

test('"I lift on the laptop and load the page again. Does it think I am my phone?" Its own workout is carried on, never followed; one begun on the phone later still is', async () => {
  const h = home(), w = workout(), p = await pair(h);
  let mine = 0;
  Object.assign(p.out, { onBegun: (at) => { mine = at; } });
  await p.out.tick(w, p.phone()); // nothing lifted yet: the warm-up
  p.tv.own = () => mine;
  await p.tv.tick(true);
  assert.deepEqual([p.seen.n, p.tv.on, mine > 0], [0, null, true], 'it stands on the first screen, with the way to carry on');
  const later = workout(), q = await pair(h);
  later.session.start(p.phone() + 1000);
  await q.out.tick(later, p.phone() + 1000);
  await again(p.tv).tick(true);
  assert.ok(p.seen.snap, 'the phone’s is followed as ever');
});

test('nobody else sees it, and it is gone when the workout is over or the account is deleted', async () => {
  const h = home(), w = workout(), p = await pair(h);
  w.session.start(p.phone());
  await p.out.tick(w, p.phone());
  await p.partner.tick(true);
  assert.equal(p.seen.partner, undefined);
  await p.tv.tick(true);
  assert.ok(p.seen.snap);
  await p.out.tick(null, p.phone());
  await again(p.tv).tick(true);
  assert.equal(p.seen.snap, null, 'back to the plan');
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM live').get().n, 0);
});

test('no signal on the phone: the workout goes on, and the screen catches up with the newest when it is back', async () => {
  const h = home(), w = workout(), p = await pair(h);
  w.session.start(p.phone());
  await p.out.tick(w, p.phone()); await p.tv.tick(true);
  p.road.on = false;
  w.session.done(p.phone() + 1000);
  await p.out.tick(w, p.phone() + 1000);
  await again(p.tv).tick(true);
  assert.equal(p.seen.snap.session.phase, 'set', 'what it knew stays up');
  p.road.on = true;
  assert.equal(p.out.tick(w, p.phone() + 2000), null, 'not a storm of questions');
  await p.out.tick(w, p.phone() + 7000);
  await again(p.tv).tick(true);
  assert.equal(p.seen.snap.session.phase, 'rest');
});

test('a phone left open somewhere doesn’t take the screen from the workout begun after it; once that is silent, it may', async () => {
  const h = home(), old = workout(), w = workout(), p = await pair(h), q = await pair(h);
  old.session.start(T - 40 * MIN); w.session.start(T);
  await p.out.tick(w, p.phone());
  await q.out.tick(old, q.phone());
  assert.equal(h.db.prepare('SELECT begun FROM live').get().begun, T);
  h.db.prepare('UPDATE live SET at = at - 200000').run();
  q.out.sentAt = -Infinity;
  assert.equal(q.out.tick(old, q.phone()), null, 'nothing was done in it: it stays quiet');
  old.session.done(q.phone());
  await q.out.tick(old, q.phone());
  assert.equal(h.db.prepare('SELECT begun FROM live').get().begun, T - 40 * MIN);
});

test('two workouts open: the one begun first asks once, and doesn’t take the screen when the later one is over', async () => {
  const h = home(), old = workout(), w = workout(), p = await pair(h, { roads: 0 }), q = await pair(h, { roads: 0 });
  old.session.start(T - 40 * MIN); w.session.start(T);
  await p.out.tick(w, T);
  q.road.asked = 0;
  for (let s = 0; s < 600; s += 1) await q.out.tick(old, T + s * 1000);
  assert.equal(q.road.asked, 1);
  await p.out.tick(null, T + 601_000);
  await q.out.tick(old, T + 602_000);
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM live').get().n, 0);
});

test('a set nobody lifts in, the page open behind it: its times move along, and that is told less and less often', async () => {
  const h = home(), w = workout(), p = await pair(h, { roads: 0 });
  w.session.start(T);
  p.road.asked = 0;
  for (let s = 0; s < 1200; s += 1) { await p.out.tick(w, T + s * 500); w.session.slip(500); }
  assert.ok(p.road.asked < 45, `${p.road.asked} questions in ten minutes`);
  w.session.done(T + 600_000);
  p.road.asked = 0;
  await p.out.tick(w, T + 600_600);
  assert.equal(p.road.asked, 1, 'and what is done goes at once');
});

test('left in the middle, the page closed, then ended or deleted from the first screen; or signed out: it is off the other screen', async () => {
  const h = home(), w = workout(), p = await pair(h), n = () => h.db.prepare('SELECT count(*) AS n FROM live').get().n;
  await p.out.tick(w, T - 5000); // open before its first set began
  w.session.start(T);
  const anew = new LiveOut({ ask: p.out.ask });
  assert.equal(anew.tick(null, T), null);
  anew.ended(w.session.startedAt);
  await anew.tick(null, T);
  assert.equal(n(), 0);
  Object.assign(p.out, { last: '', sentAt: -Infinity });
  await p.out.tick(w, T);
  assert.equal(n(), 1);
  await p.tv.ask('/signin', { method: 'DELETE' });
  assert.equal(n(), 0);
});

test('a home from before this, or signed out: both sides stop asking for good, and nothing else happens', async () => {
  for (const status of [404, 401]) {
    let n = 0;
    const ask = asker(HOME, 'x', async () => { n += 1; return new Response('{}', { status }); });
    const w = workout(); w.session.start(T);
    const out = new LiveOut({ ask }), tv = new LiveIn({ ask, onNews: () => assert.fail('news') });
    for (let k = 0; k < 5; k += 1) { await out.tick(w, T + k * 60_000); await again(tv).tick(true); }
    assert.equal(n, 2);
  }
});

test('"What if I leave the page open all night?" A few hundred questions, then none until somebody is back; none at all while the page is hidden', async () => {
  let now = T, n = 0;
  const tv = new LiveIn({ clock: () => now, ask: async () => { n += 1; return Response.json({ now }); }, onNews: () => {} });
  for (; now < T + 10 * 60 * MIN; now += 1000) await tv.tick(true);
  assert.ok(n < 400, `${n} in ten hours`);
  const night = n;
  for (; now < T + 11 * 60 * MIN; now += 1000) await tv.tick(true);
  assert.equal(n, night);
  tv.touched();
  await tv.tick(false);
  assert.equal(n, night, 'hidden, or a workout of its own: it doesn’t ask');
  await tv.tick(true);
  assert.equal(n, night + 1);
});

test('a workout left open on a phone that died: slower and slower, and after half an hour the plan is back', async () => {
  let now = T, n = 0, over = 0;
  const w = workout(); w.session.start(T);
  const body = JSON.parse(JSON.stringify(snapshotOf(w)));
  const tv = new LiveIn({ clock: () => now, open: async () => body, onNews: (s) => { if (!s) over += 1; }, ask: async (path) => { n += 1; return Response.json({ now, begun: T, v: 5, at: T, skew: 0, ...(path !== '/live/5' && { body: btoa('x') }) }); } });
  for (; now < T + 40 * MIN; now += 1000) await tv.tick(true);
  assert.equal(over, 1);
  assert.ok(n < 700, `${n} questions`);
  assert.deepEqual([nextAsk({ on: true, quiet: 0, idle: 9e9 }), nextAsk({ on: false, quiet: 0, idle: 9e9 })], [1000, Infinity]);
});

test('"Does the laptop keep up with my phone?" It asks every second, though a browser’s seconds come a few ms early or late', async () => {
  let now = T, n = 0;
  const tv = new LiveIn({ clock: () => now, open: async () => JSON.parse(JSON.stringify(snapshotOf(begun()))), onNews: () => {}, ask: async () => { n += 1; return Response.json({ now, begun: T, v: 5, at: T, skew: 0, body: btoa('x') }); } });
  const begun = () => { const w = workout(); w.session.start(T); return w; };
  for (let s = 0; s < 60; s++) { now = T + s * 1000 + [3, 0, 12, 1][s % 4]; await tv.tick(true); }
  assert.equal(n, 60);
});
