// Q: "Is what's written down what I did?" A set is saved only when somebody lifted it, and a coach in trouble says so
// instead of going quiet. Found by the made-up workouts that go wrong (docs/chaos.md); every line here is invented.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';

test('Q: "I said done just as the rest ran out. Did it save a set I never did?" No: it says the set has only begun', async () => {
  const g = gym({ room: true });
  await g.say('coach ready');
  await g.wait(40);
  await g.say('coach done');
  assert.equal(g.session.log.length, 1);
  while (g.session.phase !== 'set') await g.wait(0.25);
  const at = g.now();
  g.b.heard('coach done', 0.95, true); // said over the coach, a moment before the set came up
  assert.deepEqual([g.session.phase, g.session.log.length], ['set', 1], 'nothing saved');
  await g.wait(3);
  assert.match(g.since(at).join(' '), /just started/i);
  await g.wait(40);
  await g.say('coach done');
  assert.equal(g.session.log.length, 2, 'and the real one is');
});

test('Q: "I told it what I usually lift, then its line dropped. Is it still there?" It answers, both times', async () => {
  const g = gym({ room: true, reply: () => ({ error: 'signin', why: 'Claude is signed out.' }), check: (session) => ({ session, asks: true, onUsual() {} }) });
  g.b.checking = true;
  await g.say('coach I usually bench 30');
  await g.wait(12);
  for (const n of [1, 2]) {
    const at = g.now();
    await g.say('coach what did we do about my grip the last time around');
    await g.wait(20);
    assert.ok(g.since(at).length > 0, `asked ${n} times`);
  }
});

test('Q: "I called ready early, then said done over its Go. Did it save that?" It asks first; done again, and it does', async () => {
  const g = gym({ room: true });
  g.b.counting = () => true;
  g.b.command({ type: 'ready' }, ''); // pressed, so there is time to get in
  await g.wait(12);
  await g.say('coach done');
  assert.equal(g.session.log.length, 0);
  await g.wait(1);
  assert.match(g.all(), /Tell me again/);
  await g.say('coach done');
  assert.equal(g.session.log.length, 1, 'whoever began ahead of the count was right');
});

test('Q: "One rep, too heavy, down it went. It asked how many and I said one." It writes one rep, not ten with one left', async () => {
  const g = gym({ room: true });
  await g.say('coach ready');
  await g.wait(11);
  await g.say('coach done');
  assert.equal(g.session.log.length, 1);
  g.b.askedCount = true;
  g.b.wantReps = true;
  await g.say('coach one');
  assert.equal(g.session.log[0].reps, 1);
});

test('Q: "I only did one." It ends the set with one', async () => {
  const g = gym({ room: true });
  await g.say('coach ready');
  await g.wait(25);
  await g.say('coach I only did 1');
  assert.deepEqual(g.session.log.map((r) => r.reps), [1]);
});
