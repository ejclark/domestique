/** What a run of made-up workouts with things going wrong found in the talk (tools/chaos, Dec 30). Every number is made up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from './buddy-gym.js';
import { HurtAsk } from '../../src/strength/hurt-ask.js';
import { DEFAULT_KIT } from '../../src/strength/library.js';
import { memoryStorage } from '../../src/strength/store.js';

const WORKOUT = { name: 'T', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }, { ex: 'curl', sets: 2, low: 10, high: 15, reps: 12, weight: 8 }] };

/** One set in, "two left", and then this a second later. */
async function rightAfter(line) {
  const g = gym({ workout: WORKOUT, named: true });
  await g.wait(16);
  await g.say('coach ready');
  await g.wait(75);
  await g.say('coach done');
  await g.wait(14);
  await g.say('coach, two left');
  await g.wait(1);
  await g.say(line);
  await g.wait(7);
  return g;
}

test('Q: I say how many were left and, a second later, "coach, pause". Does it pause? The same for back, the end, reps and pounds: none is swallowed by the thought before it', async () => {
  assert.notEqual((await rightAfter('coach, pause')).session.stillFrom, null);
  assert.equal((await rightAfter('coach, go back')).session.phase, 'set');
  assert.match((await rightAfter('coach, finish the workout')).all(), /End the workout here\?/);
  assert.deepEqual(((r) => [r.reps, r.rir])((await rightAfter('coach, take a rep off')).session.log.at(-1)), [9, 2], 'and the two left stay');
  assert.ok((await rightAfter('coach, five pounds lighter')).session.next.weight < 20);
});

test('Q: Halfway a thought, without the coach\'s name, "lighter" and the like stay part of the thought', async () => {
  assert.equal((await rightAfter('five pounds lighter')).session.next.weight, 20);
});

test('Q: "When do your shoulders hurt?" I read out what the button says, without "coach". Does it take it?', async () => {
  for (const [line, how] of [['any time I move them', 'move'], ['any time I move it', 'move'], ['only with weight', 'load'], ["they don't hurt", undefined]]) {
    const hurt = new HurtAsk({ storage: memoryStorage(), workout: WORKOUT, kit: DEFAULT_KIT, onClose: () => {} });
    const g = gym({ workout: WORKOUT, named: true, room: true, hurt });
    await g.wait(20);
    await g.say('my left shoulder');
    await g.wait(5);
    assert.match(g.last(), /When do your shoulders hurt/);
    await g.say(line);
    await g.wait(5);
    assert.notEqual(hurt.step, 'move', line);
    assert.equal(hurt.hurts.shoulders, how, line);
  }
});
