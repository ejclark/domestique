/**
 * What hurts before a workout stays on the phone. A whole workout is walked with it answered by voice, then everything that
 * leaves the phone is searched: the lift's row and the copy sent online, the report the lifter can share, every request to
 * Claude. Each has a planted leak beside it, so a search that finds nothing is known to be able to find something.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym, says } from './buddy-gym.js';
import { HurtAsk } from '../../src/strength/hurt-ask.js';
import { readBody } from '../../src/strength/body-log.js';
import { DEFAULT_KIT as kit } from '../../src/strength/library.js';
import { buildSteps } from '../../src/strength/planner.js';
import { resolveDay } from '../../src/strength/program.js';
import { StrengthStore, memoryStorage } from '../../src/strength/store.js';
import { keepLift, liftDetail } from '../../src/strength/lift-rows.js';
import { reportText } from '../../src/strength/buddy-log.js';
import { nextForWorkout, liftUpdates } from '../../src/strength/progression.js';
import { summarize, sessionLifts } from '../../src/strength/summary.js';
import { K, mayTravel, memoryRows, records } from '../../src/saved.js';
import { asker, forTheRoad, sync, unpack } from '../../src/home/sync.js';
import { home } from '../../tools/home/stand-in.mjs';
import { takeCard } from '../../src/home/signin.js';

/** What was said, and every word the app has for it. The lifts' own cues say "elbows" and "arms", so those alone are no leak. */
const TOLD = /left elbow|hurt|\bpain|sore|running, so|looked at|to move your|out today/i;

/** A workout with the elbow told first, then lifted and talked through. */
async function told() {
  const storage = memoryStorage();
  const workout = resolveDay('u4a', { kit });
  let g;
  const hurt = new HurtAsk({ storage, workout, kit, now: 1_000_000,
    onDay: (w) => { g.session.replan(buildSteps(w, { superset: true, kit })); g.workout = w; g.limits.plan(w); g.limits.sore = hurt.sore; },
    onClose: ({ go }) => g.b.hurtDone(go) });
  g = gym({ workout, superset: true, warmup: true, hurt, reply: () => says('Fair enough.') });
  await g.wait(6);
  await g.say('yeah my left elbow hurts');
  await g.wait(6);
  await g.say('no only when I lift');
  await g.wait(9);
  await g.say('no');
  await g.wait(12);
  await g.say('ready');
  for (let n = 0; n < 60 && g.session.phase !== 'done' && g.session.log.length < 9; n++) {
    if (g.session.phase === 'set') { await g.wait(30); await g.say('done'); await g.wait(14); }
    else await g.say('ready');
  }
  await g.say('that felt slow today and I am not sure why');
  await g.wait(8);
  return { g, hurt, storage };
}

test('told by voice, and the day fits: lighter arms, nothing asked again', async () => {
  const { g, hurt, storage } = await told();
  assert.deepEqual([hurt.open, hurt.hurts], [false, { arms: 'load' }], g.all());
  assert.deepEqual(readBody(storage).hurt, [{ at: 1_000_000, where: { arms: 'load' } }]);
  assert.match(g.all(), /When do your arms hurt\?/);
  assert.match(g.all(), /First up, bench press/);
  assert.equal(g.session.steps.find((s) => s.ex === 'hammer-curl').weight, 10);
  await g.say('make it 15');
  await g.wait(2);
});

test('not in the report, and not on the way to Claude', async () => {
  const { g } = await told();
  assert.ok(g.calls.length > 0, 'something was sent, so there is something to search');
  const sent = JSON.stringify(g.calls.map((c) => c.body.messages));
  assert.doesNotMatch(sent, TOLD);
  const report = reportText(g.log.workouts, { build: 'test', now: g.now() });
  assert.match(report, /kept out of the report/, 'it says that something was left out');
  assert.doesNotMatch(report.replace(/\(what hurts: kept out of the report\)/g, ''), TOLD);
  assert.doesNotMatch(JSON.stringify(g.log.workouts).replace(/\(what hurts: kept out of the report\)/g, ''), TOLD);
  // the search can find it
  g.log.add('heard', { text: 'yeah my left elbow hurts' });
  assert.match(reportText(g.log.workouts, { build: 'test', now: g.now() }), TOLD);
});

test('not in the lift, its row, or the copy that goes online', async () => {
  const { g, storage } = await told();
  assert.equal(mayTravel(K.liftBody), false);
  const { workout, session } = g;
  const sum = summarize(workout, session.log, kit, { startedAt: 777, endedAt: 999777, setsPlanned: 12 });
  const next = liftUpdates(workout, nextForWorkout(workout, session.log, kit));
  const store = new StrengthStore(storage, 1);
  const rows = records('lift', { rows: memoryRows() });
  const lift = { dayId: 'u4a', name: 'Upper 1', at: 777, coached: true, setsDone: sum.setsDone, lifts: sessionLifts(sum) };
  const detail = liftDetail(workout, next, session);
  store.addSession(lift, next, detail);
  await keepLift(store, rows, { ...lift, ...detail });
  const kept = JSON.stringify([storage.getItem(K.strength), await rows.all()]);
  const send = async () => {
    const sent = [];
    const ask = async (path, o) => { if (o?.body) sent.push(await unpack(o.body)); return { json: async () => [] }; };
    await sync({ ask, storage, person: 1, rows: { ride: null, lift: rows }, busy: () => false });
    return JSON.stringify(sent);
  };
  const online = await send();
  assert.match(online, /hammer-curl/);
  for (const text of [kept, online]) assert.doesNotMatch(text, /elbow|hurt|pain|sore|"where"|"arms"/i);
  // a leak would be seen: the same answer put in a field that travels
  storage.removeItem(K.homeMark);
  await rows.put({ ...(await rows.get(777)), name: 'Upper 1, arms hurt' }, { changed: 2_000_000 });
  assert.match(await send(), /hurt/);
});

/** What an independent reader found on Dec 26: no word of it went online, but marks that only pain or feeling unwell leaves did. */
test('nor by a mark that only a sore part leaves: a set cut short, a lift held light, a question asked on a ride, the coach’s answer', async () => {
  for (const said of ['ow my shoulder hurts', 'I feel dizzy']) {
    const workout = resolveDay('u4a', { kit });
    const g = gym({ workout, superset: true, warmup: false });
    await g.say('ready');
    for (let n = 0; n < 20 && g.session.phase !== 'set'; n++) await g.wait(10);
    await g.say(said);
    assert.ok(g.session.log.some((r) => r.cut === 'pain' || r.cut === 'unwell'), `${said}: the device knows`);
    const row = { id: 1, at: 1, ...liftDetail(workout, {}, g.session) };
    assert.doesNotMatch(JSON.stringify(forTheRoad('lift', row)), /cut|pain|unwell/, said);
  }
  const { workout, session } = (await told()).g;
  const row = { id: 1, at: 1, ...liftDetail(workout, {}, session) };
  assert.ok(row.items.some((it) => it.asIs), 'the device keeps the mark');
  assert.doesNotMatch(JSON.stringify(forTheRoad('lift', row)), /asIs/);
  assert.deepEqual(forTheRoad('lift', { id: 1, items: [{ ex: 'curl', light: true }], log: [{ ex: 'curl', cut: 'stuck' }] }), { id: 1, items: [{ ex: 'curl', light: true }], log: [{ ex: 'curl', cut: 'stuck' }] }, 'a light day and a set that got stuck are no secret');
  const ride = forTheRoad('ride', { id: 1, events: [{ t: 1, type: 'talk-asked', intent: 'unwell' }, { t: 2, type: 'speech-start', text: 'Chest pain is a reason to stop.' }, { t: 3, type: 'coach-cue', text: 'Ease to 165 watts' }] });
  assert.deepEqual(ride.events, [{ t: 2, type: 'speech-start' }, { t: 3, type: 'coach-cue', text: 'Ease to 165 watts' }]);
});

test('a copy an older page sent with such a mark is replaced online, once; the device keeps its own', async () => {
  const h = home();
  const storage = memoryStorage();
  assert.equal(await takeCard(h.card('rider@example.com'), { home: 'http://home.test', storage, get: h.fetch }), '');
  const me = JSON.parse(storage.getItem(K.homeSignIn));
  const rows = { ride: records('ride', { rows: memoryRows() }), lift: records('lift', { rows: memoryRows() }) };
  const round = () => sync({ ask: asker('http://home.test', me.token, h.fetch), storage, person: me.person, rows, busy: () => false });
  await rows.lift.put({ id: 777, at: 777, name: 'Pretend day', items: [{ ex: 'curl' }], log: [{ ex: 'curl' }] });
  await round();
  const { packed } = { packed: async (o) => new Uint8Array(await new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()) };
  const old = { id: 777, at: 777, name: 'Pretend day', items: [{ ex: 'curl', light: true, asIs: true }], log: [{ ex: 'curl', cut: 'pain' }] };
  h.db.prepare('UPDATE rows SET body = ? WHERE id = ?').run(await packed(old), '777');
  await rows.lift.put({ ...(await rows.lift.get(777)), ...old }, { changed: (await rows.lift.get(777)).changed });
  const mark = JSON.parse(storage.getItem(K.homeMark));
  delete mark.hushed; // as an older page left it
  storage.setItem(K.homeMark, JSON.stringify(mark));
  const online = async () => JSON.stringify(await unpack(new Uint8Array(h.db.prepare("SELECT body FROM rows WHERE id = '777'").get().body)));
  assert.match(await online(), /pain/);
  assert.equal((await round()).did, 'all');
  assert.doesNotMatch(await online(), /pain|asIs/);
  assert.deepEqual([(await rows.lift.get(777)).log[0].cut, (await rows.lift.get(777)).items[0].asIs], ['pain', true]);
  assert.equal((await round()).sent, 0, 'once');
});
