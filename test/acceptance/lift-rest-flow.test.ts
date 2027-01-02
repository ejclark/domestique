/**
 * The rest between two sets as one flow (ADR 0136): one clock from the last rep to the first, a word that stops it, and nothing counted over somebody talking.
 * Each is the lifter's question. Every name, number and word is made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { countedGym } from '../strength/counted-gym.ts';
import { AFTER_GEAR, MORE_SEC, OVER_SEC, moreSec, restSums } from '../../src/strength/rest-flow.ts';
import { memoryStorage } from '../../src/strength/store.ts';
import { OPEN_KEY, briefly, keepOpen } from '../../src/strength/open-lift.ts';
import { micLook } from '../../src/strength/mic-look.ts';
import { waitsFor } from '../../src/strength/due-word.ts';
import { reportText } from '../../src/strength/buddy-log.ts';
import { many } from '../../tools/rest/run.mts';
import { madeUp } from '../../tools/types/made-up.mts';

const PRESS = { ex: 'db-bench', sets: 4, low: 8, high: 12, reps: 10, weight: 40 }, ROW = { ex: 'row', sets: 3, low: 8, high: 12, reps: 10, weight: 35 };
/** In the rest after set n (from 1), with what the coach asks answered. */
async function rest(n, o: Record<string, string|boolean> = {}) {
  const g = countedGym({ workout: { name: 'P', items: [PRESS, ...(o.pair ? [ROW] : [])] }, superset: Boolean(o.pair), key: null, ...o });
  await g.wait(12); await g.say('ready');
  for (let k = 0; k < 2400 && !(g.session.phase === 'rest' && g.session.log.length === n); k += 1) {
    await g.wait(1);
    if (g.session.phase === 'set' && g.count().view(g.now()).state === 'finished') await g.say('done');
    else if (g.b.view().waiting) await g.say('ready');
  }
  assert.equal(g.session.log.length, n);
  return g;
}

test('Q: I say wait. Does it wait, or only add some seconds?', async () => {
  const g = await rest(1); await g.wait(20);
  await g.say('wait'); await g.wait(1);
  assert.equal(g.b.view().waiting, true, 'the screen says so at once, not in the last seconds'); assert.match(g.last(), /waits for you\. Say ready\.$/);
  await g.wait(200);
  assert.equal(g.session.phase, 'rest', 'however long it takes');
  await g.say('ready'); assert.equal(g.session.phase, 'set', 'ready is ready, by voice as by tap');
  const h = await rest(1); await h.wait(20); const left = h.session.toGo(h.now()); await h.say('wait'); await h.wait(90); await h.say('carry on'); await h.wait(1);
  assert.equal(h.session.phase, 'rest'); assert.equal(h.b.view().waiting, false); assert.ok(Math.abs(h.session.toGo(h.now()) - left) < 5, 'nothing of the rest was used up'); await h.wait(80); assert.equal(h.session.phase, 'set');
});

test('Q: It is counting me in and I’m not there. Does “wait” stop that too?', async () => {
  const g = await rest(1);
  for (let k = 0; k < 400 && g.session.phase === 'rest'; k += 1) await g.wait(0.25);
  await g.wait(1); await g.say('hold on');
  assert.equal(g.session.phase, 'rest', 'back to the rest, and it stands there'); assert.equal(g.b.view().waiting, true);
  await g.wait(60); assert.equal(g.session.phase, 'rest');
  await g.say('ready'); assert.equal(g.session.phase, 'set', 'the rest was over: one short count and it goes');
  assert.equal(g.session.leadIn, 5);
});

test('Q: And before the very first set?', async () => {
  const g = countedGym({ workout: { name: 'P', items: [PRESS] }, key: null });
  await g.wait(12); await g.say('ready'); await g.say('wait'); await g.wait(1); assert.equal(g.session.phase, 'ready'); assert.match(g.last(), /waits for you/);
});

test('Q: I only want a little more. What do I say, and how much is it?', async () => {
  const g = await rest(1); await g.wait(10);
  const left = () => g.session.toGo(g.now()), was = left();
  await g.say('more time'); await g.wait(1); assert.ok(left() > was + MORE_SEC - 5 && left() < was + MORE_SEC, `${was} to ${left()}`); assert.equal(g.last(), '15 more seconds.');
  assert.equal(g.b.view().waiting, false, 'an amount never stops the clock');
  for (const [text, sec] of [['more time', 15], ['thirty more seconds', 30], ['another minute', 60], ['add 30', 30]] as const) assert.equal(moreSec(text), sec, text);
  for (const text of ['wait', 'hold on', 'hang on', 'not ready', 'not yet', 'one second', 'wait up']) assert.equal(waitsFor(text), true, text);
  for (const text of ['wait 30 seconds', 'more time', 'more rest', 'another minute']) assert.equal(waitsFor(text), false, text);
});

test('Q: From the row back to the bench there is hardly a rest. Does it run on into the count, or does a second one begin?', async () => {
  const g = await rest(3, { pair: true }), from = g.now(); // the row has been done once
  assert.equal(g.session.next.ex, 'row');
  const lead = g.session.leadSec, plan = g.session.step.restSec;
  assert.ok(lead > 0); assert.equal(g.session.restSec, Math.max(plan, lead + OVER_SEC), 'the way over and the getting in are on the one clock, and it is no longer than that');
  const n = g.first.length; await g.wait(45);
  assert.equal(g.first.length, n + 1); assert.ok(g.now() - from > 0);
});

test('Q: I answer the coach near the end. Does the clock start over for it?', async () => {
  const g = await rest(3, { pair: true }); await g.wait(6);
  const was = g.session.toGo(g.now()); await g.say('two left'); await g.wait(1);
  assert.ok(g.session.toGo(g.now()) <= was, `${was} before I answered, ${g.session.toGo(g.now())} after`);
});

test('Q: I’m talking as it runs out. Do the beeps come over me?', async () => {
  const g = await rest(1), { session } = g;
  session.getIn = () => 0; // the last seconds are the rest's own here
  for (let k = 0; k < 400 && session.toGo(g.now()) > 6; k += 1) await g.wait(0.25);
  const seen = g.events.length, words = 'and then we drove all the way back again because of the rain';
  for (let k = 2; k <= 12; k += 2) { g.b.words(words.split(' ').slice(0, k).join(' ')); await g.wait(0.75); }
  assert.deepEqual(g.events.slice(seen).filter((e) => e.type === 'tick'), []); assert.equal(session.phase, 'rest');
  g.b.heard(words, 0.95); await g.wait(9); assert.equal(session.phase, 'set', 'and once I stop it goes on by itself');
});

test('Q: After new weights, does it stand until I’m set? And could that be the other way round tomorrow?', async () => {
  assert.equal(AFTER_GEAR, 'hold', 'the one value (rest-flow.js)');
  for (const [afterGear, gate] of [['hold', true], ['count', false]] as const) {
    const g = await rest(1, { pair: true, afterGear }); // the row for the first time
    assert.equal(Boolean(g.b.rest.gate), gate, afterGear); await g.wait(120);
    assert.equal(g.session.phase, gate ? 'rest' : 'set', afterGear);
  }
});

test('Q: How long did each way keep me? Can the report say?', async () => {
  const g = await rest(4, { pair: true }), text = reportText(g.log.workouts, { build: 'test', now: g.now() });
  const line = JSON.parse(/### rests.*\n(.*)/.exec(text)[1]);
  assert.equal(line.afterGear, 'hold'); assert.equal(line.held.n + line.countedIn.n, 3); assert.ok(line.held.n >= 1 && line.countedIn.n >= 1); assert.ok(line.countedIn.middle <= 3, JSON.stringify(line));
  assert.deepEqual(restSums([{ past: 4, held: true, why: 'wait' }, { past: 9, held: true }, { past: 0, held: false }]), { afterGear: 'hold', held: { n: 2, middle: 4, longest: 9 }, countedIn: { n: 1, middle: 0, longest: 0 }, waits: 1 });
});

test('Q: Over whole workouts, how much of my time goes by with me ready and nothing happening?', async () => {
  const usual = await many(8), slow = await many(6, { slow: 1.5 }), deaf = await many(6, { deaf: 0.3 }), talker = await many(6, { talks: 0.8 });
  for (const [who, m, most] of [['usual', usual, 2.5], ['slow hands', slow, 3.8], ['deaf', deaf, 3.4], ['talker', talker, 2.8]] as const) {
    assert.ok(m.wasted <= most, `${who}: ${m.wasted} s a rest (6.2 before)`); assert.ok(m.early <= 2, `${who}: ${m.early}% of first reps came too soon`); assert.equal(m.stuck, 0, who);
  }
  assert.ok(usual.countedIn < 1, `${usual.countedIn} s where nothing changed`); assert.ok(usual.words < 2.8);
});

test('Q: I was looking away. Can I read what it heard me say, all of it, and only while I rest?', () => {
  const said = 'my left shoulder clicked a little on the last two but it does not hurt', v = { rest: 1000, heard: said, heardAt: 5000, took: true };
  assert.deepEqual(micLook(madeUp({ rest: 1000, coming: 'my left shoulder clicked' }), 4000), { sign: 'you', title: '“my left shoulder clicked”', moving: true, whole: true }, 'as it comes in');
  assert.equal(micLook(madeUp(v), 6000).title, `“${said}”`); assert.equal(micLook(madeUp(v), 60000).title, `“${said}”`, 'and it stays'); assert.equal(micLook(madeUp(v), 60000).sign, '');
  assert.equal(micLook(madeUp({ ...v, rest: 8000 }), 8500).title, 'Got that', 'the last rest\'s words are not this one\'s');
  assert.equal(micLook(madeUp({ ...v, rest: null }), 6000).title, 'Got that', 'in a set there is no time to read');
  assert.equal(micLook(madeUp({ ...v, secret: true }), 6000).title, 'Got that', 'a number or a code in it is not put on a television');
  const long = micLook(madeUp({ rest: 0, coming: `${said} and ${said} and ${said}` }), 1).title; assert.ok(long.length < 120 && long.startsWith('“… ') && long.endsWith('hurt”'), long);
});

test('Q: The app updates itself while it waits for me. Does it still wait, with the same time left?', async () => {
  const g = await rest(1); await g.wait(20); await g.say('wait'); await g.wait(2);
  const storage = memoryStorage(), left = g.b.view().still; assert.ok(left > 40);
  keepOpen(storage, { session: g.session, workout: {}, dayId: null, watch: false, gate: true, still: left }, g.now());
  const kept = JSON.parse(storage.getItem(OPEN_KEY)), brief = briefly(kept, g.now() + 900);
  assert.deepEqual(brief, { gate: true, still: left, answer: '' });
  g.b.again(brief); await g.wait(120); assert.equal(g.session.phase, 'rest'); assert.equal(g.b.view().waiting, true);
  await g.say('carry on'); await g.wait(1); assert.ok(Math.abs(g.session.toGo(g.now()) - left) < 20, `${left}, then ${g.session.toGo(g.now())}`);
});
