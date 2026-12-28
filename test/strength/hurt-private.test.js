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
import { TRAVELS, asker, forTheRoad, pack, sync, unpack } from '../../src/home/sync.js';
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
  const lift = { dayId: 'u4a', name: 'Bench and rows', at: 777, coached: true, setsDone: sum.setsDone, lifts: sessionLifts(sum) };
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
  await rows.put({ ...(await rows.get(777)), name: 'Bench and rows, arms hurt' }, { changed: 2_000_000 });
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
    const [set] = forTheRoad('lift', row).log;
    assert.doesNotMatch(JSON.stringify(forTheRoad('lift', row)), /cut|pain|unwell/, said);
    // beside a set where they only got fewer reps: the same fields, so not even a missing one tells
    const other = gym({ workout: resolveDay('u4a', { kit }), superset: true, warmup: false });
    await other.say('ready');
    for (let n = 0; n < 20 && other.session.phase !== 'set'; n++) await other.wait(10);
    await other.wait(20);
    await other.say(`got ${set.reps}`);
    await other.wait(8);
    const [plain] = forTheRoad('lift', { id: 1, log: other.session.log }).log;
    const { t, go, ...same } = set;
    const { t: _t, go: _go, ...like } = plain;
    assert.deepEqual(same, like, said);
  }
  const { workout, session } = (await told()).g;
  const row = { id: 1, at: 1, ...liftDetail(workout, {}, session) };
  assert.ok(row.items.some((it) => it.asIs), 'the device keeps the mark');
  assert.doesNotMatch(JSON.stringify(forTheRoad('lift', row)), /asIs/);
  assert.deepEqual(forTheRoad('lift', { id: 1, items: [{ ex: 'curl', light: true }, { ex: 'row', light: true, asIs: 'light' }], log: [{ ex: 'curl', cut: 'stuck' }] }), { id: 1, items: [{ ex: 'curl', light: true }, { ex: 'row', light: true }], log: [{ ex: 'curl', toldReps: true, told: true }] }, 'a day that is light by plan looks the same sore or not, and a set cut short looks the same whatever cut it');
  const ride = forTheRoad('ride', { id: 1, events: [{ t: 1, type: 'talk-asked', intent: 'unwell' }, { t: 2, type: 'speech-start', text: 'Chest pain is a reason to stop.' }, { t: 3, type: 'coach-cue', text: 'Ease to 165 watts' }] });
  assert.deepEqual(ride.events, [{ t: 2, type: 'speech-start' }, { t: 3, type: 'coach-cue', text: 'Ease to 165 watts' }]);
});

test('nor by a question mark beside its reps: only a set nobody answered for keeps one', () => {
  const log = [{ ex: 'row', kind: 'warmup', reps: 8 }, { ex: 'row', kind: 'work', reps: 10 }, { ex: 'row', kind: 'work', reps: 9, cut: 'pain', unsure: true }, { ex: 'row', kind: 'work', reps: 10, unsure: true }, { ex: 'curl', kind: 'work', reps: 10, unsure: true }];
  const row = { id: 1, log, lifts: [{ ex: 'row', sets: '3 × 10, 9?, 10? at 20 lb' }, { ex: 'curl', sets: '1 × 10? at 12.5 lb each hand' }] };
  const sent = forTheRoad('lift', row);
  assert.deepEqual(sent.lifts.map((l) => l.sets), ['3 × 10, 9, 10? at 20 lb', '1 × 10? at 12.5 lb each hand']);
  assert.deepEqual(sent.log.map((l) => Boolean(l.unsure)), [false, false, false, true, true]);
  assert.equal(row.lifts[0].sets, '3 × 10, 9?, 10? at 20 lb', 'the device keeps its own');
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

/** What differs between two values, as paths. */
const diff = (a, b, at = '') => (a && b && typeof a === 'object' && typeof b === 'object' ? [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => diff(a[k], b[k], `${at}.${k}`)) : a === b ? [] : [`${at}: ${JSON.stringify(a)} > ${JSON.stringify(b)}`]);

test('the cleaning takes out those marks and nothing else: reps, weights, dates, order and readings stay as they were', async () => {
  const h = home();
  const storage = memoryStorage();
  await takeCard(h.card('rider@example.com'), { home: 'http://home.test', storage, get: h.fetch });
  const me = JSON.parse(storage.getItem(K.homeSignIn));
  const rows = { ride: records('ride', { rows: memoryRows() }), lift: records('lift', { rows: memoryRows() }) };
  const round = () => sync({ ask: asker('http://home.test', me.token, h.fetch), storage, person: me.person, rows, busy: () => false });
  const { workout, session } = (await told()).g;
  const sore = { at: 500, dayId: 'u4a', name: 'Upper 1', minutes: 41, setsDone: 9, lifts: [{ ex: 'curl', top: 20 }], ...liftDetail(workout, { curl: { weight: 20, reps: 9 } }, session) };
  sore.log = sore.log.map((r, i) => (i === 2 ? { ...r, cut: 'pain', reps: 6 } : r));
  await rows.lift.put({ id: 500, ...sore }, { changed: 900 });
  await rows.lift.put({ id: 600, at: 600, name: 'Pretend day', items: [{ ex: 'curl', weight: 20, light: true }], log: [{ ex: 'curl', reps: 8, weight: 20 }] }, { changed: 901 });
  await rows.ride.put({ id: 700, sum: { moving: '20:00', np: 171 }, samples: [{ t: 700, watts: 150, hr: 130 }], events: [{ t: 1, type: 'talk-asked', intent: 'unwell' }, { t: 2, type: 'speech-start', text: 'Stop.' }, { t: 3, type: 'pause' }, { t: 4, type: 'coach-cue', text: 'Ease to 165 watts' }] }, { changed: 902 });
  const all = { 500: await rows.lift.get(500), 600: await rows.lift.get(600), 700: await rows.ride.get(700) };
  await round();
  const online = async () => Object.fromEntries(await Promise.all(h.db.prepare('SELECT id, changed, gone, body FROM rows ORDER BY id').all().map(async (r) => [r.id, { stamp: r.changed, gone: r.gone, row: await unpack(new Uint8Array(r.body)) }])));
  // as a page from before this left them
  for (const [kind, id] of [['lift', 500], ['lift', 600], ['ride', 700]]) h.db.prepare('UPDATE rows SET body = ? WHERE id = ?').run(new Uint8Array(await pack(Object.fromEntries(TRAVELS[kind].filter((f) => f in all[id]).map((f) => [f, all[id][f]])))), String(id));
  const mark = JSON.parse(storage.getItem(K.homeMark));
  delete mark.hushed;
  storage.setItem(K.homeMark, JSON.stringify(mark));
  const before = await online();
  assert.equal((await round()).did, 'all');
  const after = await online();
  assert.deepEqual(diff(before[600], after[600]), [], 'one with no such mark isn’t touched, nor sent again');
  assert.deepEqual(diff(before[500], after[500]).filter((d) => !/^\.(stamp|row\.changed): 900 > /.test(d)).map((d) => d.replace(/\.\d+\./, '.#.')).filter((d, i, l) => l.indexOf(d) === i).sort(),
    ['.row.items.#.asIs: true > undefined', '.row.items.#.light: true > undefined', '.row.log.#.cut: "pain" > undefined', '.row.log.#.told: undefined > true', '.row.log.#.toldReps: undefined > true']);
  const { events, changed, ...ride } = after[700].row;
  const { events: _, changed: __, ...was } = before[700].row;
  assert.deepEqual(ride, was);
  assert.deepEqual(events, [{ t: 2, type: 'speech-start' }, { t: 3, type: 'pause' }, { t: 4, type: 'coach-cue', text: 'Ease to 165 watts' }]);
});
