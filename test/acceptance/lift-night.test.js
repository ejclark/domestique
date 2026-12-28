/**
 * What the first night shift found on the lifting page (Dec 26): a pause that a loading page forgot, a lift dropped mid-set
 * that left the next one no rest, and a finish time already past. Each is the lifter's question. Numbers are made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';
import { Session } from '../../src/strength/session.js';
import { getInSec } from '../../src/strength/count.js';
import { Pace } from '../../src/strength/pace.js';
import { restFoot } from '../../src/strength/live-ui.js';

const MIN = 60_000;
const lift = (ex, set, of, restSec, more = {}) => ({ kind: 'work', ex, name: ex, load: 'each', set, of, reps: 10, low: 8, high: 12, weight: 20, rir: [1, 2], restSec, ...more });
const curls = () => [lift('curl', 1, 3, 90), lift('curl', 2, 3, 90), lift('curl', 3, 3, 0)];
/** The page closes and loads again two seconds later, as a change to the laptop's version makes it do. */
const loadAgain = (s, now) => Session.restore(JSON.parse(JSON.stringify(s.snapshot())), { now: now + 2000, savedAt: now });
/** What happens while nobody says a word. */
const quiet = (s, from, sec) => { const out = []; for (let t = from; t <= from + sec * 1000; t += 250) out.push(...s.tick(t).map((e) => e.type)); return out; };

test('Q: I said "pause" in a rest and walked off, and the page loaded again. Does the next set start without me?', () => {
  let t = MIN;
  let s = new Session(curls());
  s.start(t);
  s.done((t += 45_000));
  const left = s.view((t += 30_000)).restLeftSec;
  s.pause(t);
  s = loadAgain(s, (t += 5 * MIN));
  assert.equal(s.view(t + 2000).still, true, 'still paused');
  assert.equal(s.view(t + 2000).asked, true, 'and it knows that I asked');
  assert.equal(s.view(t + 2000).restLeftSec, left, 'the clock shows what it showed');
  assert.deepEqual(quiet(s, t + 2000, 600), [], 'nothing starts');
  s.carryOn((t += 10 * MIN));
  assert.equal(s.phase, 'rest');
  assert.equal(s.view(t).restLeftSec, left, 'and the rest goes on with the time it had');
  assert.equal(s.view(t).elapsedSec, 75, 'none of the time away counts');
});

test('Q: I paused in the middle of a set, and the page loaded again. Is it still my pause?', () => {
  let t = MIN;
  let s = new Session(curls());
  s.start(t);
  s.pause((t += 20_000));
  s = loadAgain(s, (t += MIN));
  assert.equal(s.view(t + 2000).still, true);
  assert.deepEqual(quiet(s, t + 2000, 600), [], 'nobody is called back to a paused set');
  assert.deepEqual(s.carryOn(t + 5 * MIN).map((e) => e.type), ['back'], 'the count is gone with the page, so the set starts its own time over');
  assert.equal(s.log.length, 0);
});

test('Q: Nobody moved for six minutes, so it stood still. A change comes in. Does it wake up by itself?', () => {
  let t = MIN;
  let s = new Session(curls());
  s.start(t);
  s.done((t += 45_000));
  s.hold(t, 500); // it waits for "ready", so the rest stands
  while (!s.view(t).still) { s.hold(t, 9); s.tick((t += 1000)); }
  s = loadAgain(s, (t += MIN));
  assert.equal(s.view(t + 2000).still, true);
  assert.deepEqual(quiet(s, t + 2000, 600), []);
  s.carryOn(t + 5 * MIN);
  assert.ok(s.toGo(t + 5 * MIN) >= 20, 'and then a moment to get back to it');
});

test('Q: I closed the page while it was paused and open it an hour later with Carry on. Do I have to say it twice?', () => {
  let t = MIN;
  const s = new Session(curls());
  s.start(t);
  s.done((t += 45_000));
  s.pause((t += 10_000));
  const back = Session.restore(JSON.parse(JSON.stringify(s.snapshot())), { now: t + 60 * MIN, savedAt: t, restSec: 120 });
  assert.equal(back.view(t + 60 * MIN).still, false, 'the tap on Carry on was it');
  assert.equal(back.view(t + 60 * MIN).restLeftSec, 120);
});

test('Q: The page loaded again while I had it paused. What does the coach say, and does it leave me alone after that?', async () => {
  const g = gym({ workout: { name: 'S', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] }, key: null });
  await g.wait(16);
  await g.say('ready');
  await g.wait(60);
  await g.say('done');
  await g.wait(20);
  await g.say('pause');
  await g.wait(5);
  const at = g.now();
  g.b.again(null, false, { gate: false });
  await g.wait(120);
  assert.deepEqual(g.since(at), ['Paused. Say carry on.'], 'not that the rest is still running');
  assert.equal(g.session.phase, 'rest');
  await g.say('carry on');
  await g.wait(3);
  assert.equal(g.session.view(g.now()).still, false);
});

const pairs = () => [lift('bench', 1, 3, 15, { pair: 'A' }), lift('row', 1, 3, 75, { pair: 'B' }), lift('bench', 2, 3, 15, { pair: 'A' }), lift('row', 2, 3, 75, { pair: 'B' }), lift('bench', 3, 3, 15, { pair: 'A' }), lift('row', 3, 3, 0, { pair: 'B' })];

test('Q: Two lifts take turns, and I drop one in the middle of its set. Do I still get a rest between the sets of the other?', () => {
  let t = MIN;
  const s = new Session(pairs());
  s.start(t);
  s.done((t += 45_000));
  s.skipRest((t += 15_000));
  s.dropLift((t += 10_000)); // the row, in its first set
  assert.deepEqual(s.steps.slice(s.i + 1).map((x) => [x.ex, x.restSec]), [['bench', 75], ['bench', 0]], 'a whole rest, not the 15 seconds it takes to change over');
  s.undo(t + 3000);
  assert.deepEqual(s.steps.map((x) => x.restSec), pairs().map((x) => x.restSec), 'back as it was');
});

test('Q: I drop the first lift before I start. Does the other one get its rests?', () => {
  const s = new Session(pairs());
  s.dropLift(MIN);
  assert.deepEqual(s.steps.map((x) => [x.ex, x.restSec]), [['row', 75], ['row', 75], ['row', 0]]);
  const other = new Session([lift('row', 1, 2, 15, { pair: 'A' }), lift('bench', 1, 2, 75, { pair: 'B' }), lift('row', 2, 2, 15, { pair: 'A' }), lift('bench', 2, 2, 0, { pair: 'B' })].slice(1));
  other.dropLift(MIN);
  assert.deepEqual(other.steps.map((x) => [x.ex, x.restSec]), [['row', 0]], 'nothing comes after the last set');
});

test('Q: In the middle of a bench set I say to skip the rows it takes turns with. Is the rest after this set a whole one?', () => {
  let t = MIN;
  const s = new Session(pairs());
  s.start(t);
  s.skipLift('row', (t += 10_000));
  assert.deepEqual(s.steps.map((x) => [x.ex, x.restSec]), [['bench', 75], ['bench', 75], ['bench', 0]]);
  s.done((t += 35_000));
  assert.equal(s.view(t).restLeftSec, 75);
});

test('Q: I\'m behind and say "drop the last lift". It took turns with another one. Does that one keep a real rest?', () => {
  const s = new Session([lift('squat', 1, 1, 90), lift('raise', 1, 2, 15, { pair: 'A' }), lift('band', 1, 2, 75, { pair: 'B' }), lift('raise', 2, 2, 15, { pair: 'A' }), lift('band', 2, 2, 0, { pair: 'B' })]);
  const pace = new Pace([], MIN);
  s.start(MIN);
  pace.choose(s, 'last', MIN);
  assert.deepEqual(s.steps.map((x) => [x.ex, x.restSec]), [['squat', 90], ['raise', 75], ['raise', 0]]);
});

test('Q: "Done by 12:24", and it is 12:26 with a set to go. Can that ever stand there?', () => {
  let t = MIN;
  const s = new Session(curls());
  const pace = new Pace(s.steps, t);
  s.start(t);
  const run = (sec) => { for (const end = t + sec * 1000; t < end;) { t += 250; s.hold(t, 5); pace.tick(s, t); assert.ok(t - pace.view(s, t).doneAt < MIN, `${Math.round(t / 1000)} s: done by ${pace.view(s, t).doneAt / MIN}`); } };
  for (let k = 0; k < 3; k += 1) { run(100); s.done(t); if (s.phase === 'rest') { run(130); s.skipRest(t); } }
});

test('Q: I stopped at 3 of 10 and the page loaded again before it could ask. Are 10 saved?', async () => {
  let t = MIN;
  const s = new Session(curls());
  s.start(t);
  s.done((t += 11_000));
  assert.equal(s.view(t).quick, true);
  const back = loadAgain(s, t);
  assert.equal(back.view(t + 2000).quick, true, 'the question is still open');
  assert.equal(back.got, s.got, 'with how far it had got');
  back.adjust({ reps: 3 });
  assert.equal(back.view(t + 2000).quick, false);
  assert.equal(loadAgain(back, t).view(t + 4000).quick, false, 'answered is answered');

  const g = gym({ workout: { name: 'S', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] }, key: null });
  await g.wait(16);
  await g.say('ready');
  await g.wait(9);
  await g.say('done');
  await g.wait(1);
  g.b.mic('starting');
  g.b.canHear = false;
  g.b.again(null, false, { gate: false });
  const at = g.now();
  g.b.mic('listening');
  g.b.mic('listening'); // opened twice, asked once
  await g.wait(12);
  assert.equal(g.since(at).filter((x) => /Did you get them all\?/.test(x)).length, 1, 'asked once it hears');
  await g.say('no');
  await g.wait(4);
  await g.say('three');
  await g.wait(2);
  assert.equal(g.session.log.at(-1).reps, 3);
});

test('Q: "Did you get them all?" "No." "Two." I had done 8 of 10 and meant two left. Are 2 reps saved, and the weight taken down?', async () => {
  const start = async (sec) => {
    const g = gym({ workout: { name: 'S', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] }, key: null });
    g.session.getIn = (x) => getInSec(x.ex);
    g.session.reached = (less) => Math.floor((sec - getInSec('db-bench') - less) / 4); // the page's own count
    await g.wait(16);
    await g.say('ready');
    await g.wait(sec);
    await g.say('done');
    for (let k = 0; k < 100 && !/Did you get/.test(g.last()); k += 1) await g.wait(0.25);
    assert.match(g.last(), /Did you get them all/);
    await g.wait(2);
    await g.say('no');
    await g.say('two');
    await g.wait(5);
    return g;
  };
  const far = await start(getInSec('db-bench') + 36);
  assert.equal(far.session.log.at(-1).reps, 10, 'the count had got far past two, so it is not taken for the reps');
  assert.match(far.last(), /How many in all\?/);
  assert.equal(far.session.next.weight, 20);
  await far.say('eight');
  await far.wait(2);
  assert.equal(far.session.log.at(-1).reps, 8);
  const short = await start(getInSec('db-bench') + 9);
  assert.equal(short.session.log.at(-1).reps, 2, 'stopped at two, two it is');
});

test('Q: The laptop put its clock right by a second in the middle of a rest. Does the screen still draw?', () => {
  assert.deepEqual(restFoot({ ms: -900, setup: ['Dial both to 20.', 'Bench flat.'] }), { say: 'Dial both to 20.', hint: '' });
});

test('Q: Back after ten minutes, it says "Say ready". Does the next set of the same lift wait for me to?', async () => {
  const g = gym({ workout: { name: 'S', items: [{ ex: 'row', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] }, key: null });
  g.session.getIn = (x) => getInSec(x.ex);
  await g.wait(16);
  await g.say('ready');
  await g.wait(100);
  await g.say('done');
  await g.wait(5);
  await g.say('two left');
  Object.assign(g.session, { restSec: 30, restEnd: g.now() + 30_000, fired: new Set() }); // open-lift.js: the rest a workout comes back to
  g.b.again();
  const tick = g.b.tick.bind(g.b);
  g.b.tick = () => {}; // as on the page: the workout's clock first, then the coach
  for (let k = 0; k < 4 * 180; k += 1) { await g.wait(0.25); tick(); }
  assert.match(g.all(), /One-arm row next\. .*Say ready\.$/m);
  assert.equal(g.session.phase, 'rest', 'for as long as it takes');
  g.b.tick = tick;
  await g.say('ready');
  await g.wait(3);
  assert.equal(g.session.phase, 'set');
});

test('Q: I closed the page in the middle of a set, opened it an hour later, did two and said done. Are ten saved?', () => {
  let t = MIN;
  let s = new Session(curls());
  s.start(t);
  s = Session.restore(JSON.parse(JSON.stringify(s.snapshot())), { now: t + 60 * MIN, savedAt: t + 5000 });
  s.done((t += 60 * MIN + 8000));
  assert.equal(s.quick, true, 'it asks');
  assert.equal(s.log.at(-1).unsure, true, 'and until I say, it stays a question');
  const next = new Session(curls());
  next.start(MIN);
  next.done(MIN + 50_000);
  assert.equal(next.quick, false, 'a set nobody closed the page on is not asked about for that');
});

test('Q: A new version came in two seconds before my rest was over, and the coach says "say ready". Does the set wait for me?', async () => {
  const g = gym({ workout: { name: 'S', items: [{ ex: 'row', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] }, key: null });
  g.session.getIn = (x) => getInSec(x.ex);
  await g.wait(16);
  await g.say('ready');
  await g.wait(100);
  await g.say('done');
  await g.wait(5);
  await g.say('two left');
  Object.assign(g.session, { restSec: 45, restEnd: g.now() + (g.session.leadSec + 2) * 1000, fired: new Set() }); // as open-lift.js brings a rest back
  g.b.again(null, false, { gate: true });
  const tick = g.b.tick.bind(g.b);
  g.b.tick = () => {}; // as on the page: the workout's clock first, then the coach
  for (let k = 0; k < 4 * 180; k += 1) { await g.wait(0.25); tick(); }
  assert.match(g.all(), /Updated\. .*[Ss]ay ready/);
  assert.equal(g.session.phase, 'rest', 'for as long as it takes');
  g.b.tick = tick;
  await g.say('ready');
  await g.wait(3);
  assert.equal(g.session.phase, 'set');
});
