/**
 * Two moments the critics stopped at (K-34): a press that stops before the count is through, on the back with a weight in each hand,
 * and something that starts to hurt in the middle of a set. Each is the lifter's question. Numbers are made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.ts';
import { restFoot } from '../../src/strength/live-ui.ts';
import { handsFull, DOWN_SAY } from '../../src/strength/put-down.ts';

const PRESS = { name: 'S', items: [{ ex: 'db-bench', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }] };
const CURL = { name: 'S', items: [{ ex: 'curl', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }] };

/** In a set, the count at 5 of 10, and they say done. @returns all that was said; quick: each line, and how long after */
async function stopsAtFive(workout: typeof PRESS, o?: { full?: boolean; named?: boolean }): Promise<string>;
async function stopsAtFive(workout: typeof PRESS, o: { full?: boolean; named?: boolean; quick: true }): Promise<{ after: number; text: string }[]>;
async function stopsAtFive(workout, { full = true, named = true, quick = false }: { full?: boolean; named?: boolean; quick?: boolean } = {}) {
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
  const g = gym({ workout: PRESS, room: true, key: null });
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
  const asked = { ms: 1000, voice: true, asked: 'Did you get them all?', reps: 10 };
  assert.deepEqual(restFoot({ ...asked, down: DOWN_SAY }), { say: 'Weights to your chest, then knees up, sit up', hint: '' });
  assert.equal(restFoot(asked).asks, true, 'and then the question');
});

