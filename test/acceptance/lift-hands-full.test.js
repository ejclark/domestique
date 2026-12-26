/**
 * Two moments the critics stopped at (K-34): a press that stops before the count is through, on the back with a weight in each hand,
 * and something that starts to hurt in the middle of a set. Each is the lifter's question. Numbers are made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';
import { restFoot } from '../../src/strength/live-ui.js';
import { handsFull, DOWN_SAY } from '../../src/strength/put-down.js';
import { danger, painLine, HURT_TELL } from '../../src/strength/buddy-safety.js';

const PRESS = { name: 'S', items: [{ ex: 'db-bench', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }] };
const CURL = { name: 'S', items: [{ ex: 'curl', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }] };

/** In a set, the count at 5 of 10, and they say done. */
async function stopsAtFive(workout, { full = true, named = true, quick = false } = {}) {
  const g = gym({ workout, named, key: null });
  Object.assign(g.b, { counting: () => !quick, handsUp: () => full });
  await g.wait(16);
  await g.say(named ? 'coach ready' : 'ready');
  await g.wait(quick ? 9 : 40);
  g.spoken.length = 0;
  await g.say(named ? 'coach done' : 'done');
  const at = g.b.now();
  await g.wait(9);
  assert.equal(g.session.phase, 'rest');
  return quick ? g.spoken.map((s) => ({ after: s.at - at, text: s.text })) : g.all();
}

test('Q: I stop at five of ten, flat on my back with a weight in each hand. How do I get up?', async () => {
  for (const named of [true, false]) assert.match(await stopsAtFive(PRESS, { named }), /^Weights to your chest, then knees up, sit up\. Rest \d+\.$/, 'how they come down, how long there is, and not a word more while they land (land.js)');
  assert.doesNotMatch(await stopsAtFive(PRESS, { full: false }), /chest/, 'counted through, it was said already');
});

test('Q: Am I asked how many I got while I am still sitting up with them?', async () => {
  const asked = (lines) => lines.find((s) => /Did you get them all/.test(s.text))?.after;
  assert.ok(asked(await stopsAtFive(PRESS, { quick: true })) >= 5000, 'not before I am up');
  assert.ok(asked(await stopsAtFive(PRESS, { quick: true, full: false })) < 5000, 'hands free: at once, as before');
});

test('Q: It asked me late. Do I still get as long to answer before it writes a number down itself?', async () => {
  const g = gym({ workout: PRESS, named: true, key: null });
  g.b.handsUp = () => true;
  await g.wait(16);
  await g.say('coach ready');
  await g.wait(9);
  await g.say('coach done');
  await g.wait(9);
  const { at } = g.spoken.find((s) => /Did you get them all/.test(s.text));
  assert.ok(g.b.quickBy - at >= 24000, 'counted from the question, not from the rest');
});

test('Q: Is it only for the lifts where both hands are full over me, and only while they are up?', () => {
  const v = (state) => ({ state });
  for (const ex of ['db-bench', 'incline-press', 'close-press', 'floor-press']) assert.equal(handsFull(ex, v('follow')), true, ex);
  assert.equal(handsFull('db-bench', null), true, 'nothing counted the set: nothing has said it either');
  assert.equal(handsFull('db-bench', v('finished')), false, 'said after the last number');
  assert.equal(handsFull('db-bench', v('lead')), false, 'not begun: the weights are not up yet');
  assert.equal(handsFull('curl', v('follow')), false);
});

test('Q: Can I read it too, before the screen asks me anything about the set?', () => {
  const asked = { ms: 1000, voice: true, named: true, asked: 'Did you get them all?', reps: 10 };
  assert.deepEqual(restFoot({ ...asked, down: DOWN_SAY }), { say: 'Weights to your chest, then knees up, sit up', hint: '' });
  assert.equal(restFoot(asked).asks, true, 'and then the question');
});

test('Q: My shoulder goes in the middle of a press. Does stopping me also say how the weights come down?', async () => {
  assert.match(painLine('bench press', true), /^Stop there\. Weights to your chest, then knees up, sit up\. Is it sharp/);
  assert.match(painLine('curl'), /^Stop there\. Put it down\. Is it sharp/);
  for (const [workout, down] of [[PRESS, /Weights to your chest/], [CURL, /Put it down/]]) {
    const g = gym({ workout, named: true, key: null });
    await g.wait(16);
    await g.say('coach ready');
    await g.wait(20);
    await g.say('my shoulder hurts');
    await g.wait(4);
    assert.match(g.all(), down);
  }
});

test('Q: Does anybody tell me I can stop a set by saying it hurts? Once, before my first lift, without a magic word', async () => {
  const hurt = { open: true, sore: [], line: () => 'Anything hurting?', hear: () => '', view: () => null };
  const g = gym({ hurt, named: true, key: null });
  let told = 0;
  g.b.tellHurt = () => (told++ ? '' : HURT_TELL);
  await g.wait(6);
  hurt.open = false;
  g.b.hurtDone();
  await g.wait(16);
  assert.match(g.all(), /If anything hurts, say so and we stop\.[^]*First up/);
  assert.equal(told, 1);
  assert.doesNotMatch(HURT_TELL, /coach/i, 'it works without the name');
  assert.equal(danger(HURT_TELL, { lifting: true }), null, 'its own words, heard back from the speakers, stop nothing');
  for (const w of ['it hurts', 'my knee hurts', 'that hurts', 'coach it hurts']) assert.equal(danger(w, { lifting: true }), 'pain', w);
});

test('Q: And if it can’t hear me? Then it doesn’t promise that it will', async () => {
  const g = gym({ mic: false, named: true, key: null });
  g.b.tellHurt = () => HURT_TELL;
  g.b.mic('blocked');
  g.b.hurtDone();
  await g.wait(16);
  assert.doesNotMatch(g.all(), /If anything hurts/);
});
