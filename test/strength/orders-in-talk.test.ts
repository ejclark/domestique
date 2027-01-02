/** What a run of made-up workouts with things going wrong found in the talk (tools/chaos, Dec 30). Every number is made up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym, says } from './buddy-gym.ts';
import { HurtAsk } from '../../src/strength/hurt-ask.ts';
import { DEFAULT_KIT } from '../../src/strength/library.ts';
import { memoryStorage } from '../../src/strength/store.ts';

const WORKOUT = { name: 'T', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }, { ex: 'curl', sets: 2, low: 10, high: 15, reps: 12, weight: 8 }] };

/** One set in, a thought, and then this so many seconds later. */
async function rightAfter(line: string, { first = 'coach, two left', gap = 1, ...o }: {first?: string, gap?: number, reply?: () => Loose, replyMs?: number} = {}) {
  const g = gym({ workout: WORKOUT, named: true, ...o });
  await g.wait(16);
  await g.say('coach ready');
  await g.wait(75);
  await g.say('coach done');
  await g.wait(14);
  await g.say(first);
  await g.wait(gap);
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

test('Q: Its answer to what I said before comes in after my order, and wants to do something too. Is anything done twice, or undone?', async () => {
  const first = 'coach, honestly this one feels way too much for me today';
  for (const gap of [0.25, 1]) {
    const after = async (line, more) => (await rightAfter(line, { first, gap, replyMs: 2500, reply: () => says('Okay.', more) })).session;
    const skipped = await after('coach, skip this lift', { act: 'skip' });
    assert.deepEqual([...new Set(skipped.steps.map((s) => s.ex))], ['db-bench', 'curl'], `${gap} s: the curl was never named`);
    assert.equal(skipped.next.ex, 'curl');
    const light = await after('coach, five pounds lighter', { weight: 'lighter' });
    assert.equal(light.next.weight, 15, `${gap} s: five pounds is five pounds`);
    assert.equal((await after('coach, go back', { act: 'done' })).phase, 'set', `${gap} s: back in the set, and it stays open`);
    assert.equal((await after('coach, take a rep off', { sets: [{ n: 1, reps: 10, left: 2 }] })).log.at(-1).reps, 9, `${gap} s`);
  }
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

test('Q: Somebody beside me says "it doesn\'t hurt" while it asks what hurts. Is that taken for my all clear? And does "nowhere else" end it?', async () => {
  const open = () => { const hurt = new HurtAsk({ storage: memoryStorage(), workout: WORKOUT, kit: DEFAULT_KIT, onClose: () => {} }); return [hurt, gym({ workout: WORKOUT, named: true, room: true, hurt })] as const; };
  const [hurt, g] = open();
  await g.wait(20);
  await g.say("it doesn't hurt");
  await g.wait(5);
  assert.equal(hurt.step, 'ask');
  const [mine, h] = open();
  await h.wait(20);
  for (const line of ['my left shoulder', 'any time', 'nowhere else']) { await h.say(line); await h.wait(12); }
  assert.deepEqual([mine.step, mine.hurts], [null, { shoulders: 'move' }]);
});

test('Q: "Add a rep", and the rest runs out as I say it. Is that rep lost, or put on the set I am about to do?', async () => {
  for (const [line, reps] of [['coach, add a rep', 11], ['coach, take a rep off', 9]]) {
    const g = gym({ workout: WORKOUT, named: true });
    await g.wait(16);
    await g.say('coach ready');
    await g.wait(75);
    await g.say('coach done');
    for (let n = 0; n < 400 && g.session.phase !== 'set'; n += 1) await g.wait(0.5);
    await g.wait(1);
    await g.say(line);
    await g.wait(3);
    assert.deepEqual([g.session.log.at(-1).reps, g.session.phase, g.session.step.reps], [reps, 'set', 10], `${line}: the set I did`);
    assert.ok(g.all().includes(`${reps} for the last set.`), 'and it says which one');
    await g.wait(20);
    await g.say(line);
    await g.wait(3);
    assert.equal(g.session.log.at(-1).reps, reps, 'well into a set it is no longer about the one before');
  }
});

/** A set of ten done in 20 s with the count at 3, and "did you get them all?" unanswered. */
async function unanswered() {
  const g = gym({ workout: WORKOUT, room: true, key: null });
  Object.assign(g.session, { getIn: () => 10, reached: () => 3 });
  await g.wait(16);
  await g.say('coach ready');
  await g.wait(25);
  await g.say('coach done');
  await g.wait(34);
  assert.deepEqual([g.session.log[0].reps, g.session.log[0].unsure], [10, true]);
  return g;
}

test('Q: Nobody knows how many I did, and I tap how many I had left. Are ten called certain, and does the next weight go up on them?', async () => {
  const g = await unanswered();
  g.session.pending = 0;
  g.session.rir(4, g.now());
  assert.deepEqual([g.session.log[0].rir, g.session.log[0].unsure], [4, true]);
});

test('Q: I say "yes, all of them" a moment late, as the next set is counted in. Does it count for the set I did, and for no later one (issue 334)?', async () => {
  const late = async (sec: number) => {
    const g = await unanswered();
    for (let i = 0; i < 200 && g.session.phase !== 'set'; i++) await g.wait(1);
    assert.deepEqual([g.session.phase, g.session.log[0].unsure], ['set', true]);
    await g.wait(sec);
    await g.say('yes');
    await g.wait(3);
    return [g.session.log[0].reps, Boolean(g.session.log[0].unsure), g.session.phase];
  };
  assert.deepEqual(await late(1), [10, false, 'set'], 'while they are still getting in');
  assert.deepEqual(await late(16), [10, true, 'set'], 'with the set under way a yes is nobody\'s answer');
});

test('Q: I say "no" once the question has gone, and then no number. Do the ten I denied still stand?', async () => {
  const g = await unanswered();
  await g.say('coach, no');
  await g.wait(3);
  assert.match(g.all(), /How many did you get/);
  await g.wait(40);
  assert.deepEqual([g.session.log[0].reps, g.session.log[0].unsure], [3, true], 'the count knows how far it got, and the last screen still asks');
  assert.equal(g.all().match(/I'll put 3 reps for that set/g).length, 1, 'said once');
  const told = await unanswered();
  await told.say('coach, no');
  await told.wait(3);
  await told.say('coach, eight');
  await told.wait(40);
  assert.deepEqual([told.session.log[0].reps, told.session.log[0].unsure], [8, undefined]);
});
