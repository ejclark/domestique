/** What a lifter in a great mood said to the coach and what went wrong (a fresh reader playing one), each held here. Made-up lifter. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from './buddy-gym.js';
import { parseHeard } from '../../src/strength/heard.js';
import { resolveDay } from '../../src/strength/program.js';
import { DEFAULT_KIT as kit } from '../../src/strength/library.js';

/** In the rest after the first working set of the bench, the row next: a weight said now is for the row. */
async function resting({ left = 0, reps = 8, next } = {}) {
  const g = gym({ key: null, workout: resolveDay('u4a', { kit }), superset: true, history: next && { best: {}, most: {}, past: {}, week: {}, next } });
  await g.say('ready');
  await g.wait(30);
  g.play(g.session.done(g.now()));
  g.session.adjust({ reps });
  g.left(left);
  await g.wait(12);
  return g;
}
const weightOf = (g, ex) => g.session.steps.slice(g.session.i + 1).find((s) => s.ex === ex && s.kind === 'work').weight;

test('"40 anyway" counts whenever it is said, over the coach or right after it', async () => {
  for (const wait of [0, 1, 2, 3, 4, 6]) {
    const g = await resting();
    await g.say('make it 40');
    await g.wait(wait);
    await g.say('40 anyway');
    await g.wait(3);
    assert.equal(weightOf(g, 'row'), 40, `${wait} s after`);
  }
});

test('the coach hearing its own line back answers nothing', async () => {
  for (const echo of ['40 is a big jump from 20', 'or say 40 anyway', 'say 40 anyway', 'take 22 5 or say 40 anyway']) {
    const g = await resting({ left: 3 });
    await g.say('make it 40');
    await g.wait(5);
    g.b.heard(echo, 0.8, true);
    assert.ok(g.limits.open, echo);
    assert.equal(weightOf(g, 'row'), 20);
  }
});

test('it names the lift when the screen shows another, and measures from what was really lifted, not from a weight it just lowered', async () => {
  const g = await resting({ reps: 7 });
  assert.equal(weightOf(g, 'db-bench'), 17.5, 'eased after seven with nothing left');
  g.session.adjust({ weight: 40 });
  g.tap(() => g.limits.follow(g.session.log.at(-1)));
  assert.equal(g.limits.open.line, 'Bench press: 40 is a big jump from 20. Go back to 20, or say 40 anyway.');
  assert.match(g.limits.take('anyway'), /^Bench press: 40 next\. Stop with 2 left\.$/);
});

test('the offer of easy sets comes after the weight is settled, once, and a question is not a yes', async () => {
  const g = await resting({ left: 3 });
  await g.say('make it 40');
  await g.wait(5);
  assert.doesNotMatch(g.last(), /calves|core/);
  await g.say('okay');
  await g.wait(6);
  assert.match(g.last(), /^22\.5 next\. Got more in you\? Say calves for two sets at the end\.$/);
  await g.say('calves? what calves');
  assert.equal(g.session.steps.some((s) => s.ex === 'calf-raise-bw'), false);
  await g.say('sure');
  assert.equal(g.session.steps.filter((s) => s.ex === 'calf-raise-bw').length, 2);
  await g.wait(5);
  await g.say('make it 45');
  await g.say('okay');
  await g.wait(6);
  assert.doesNotMatch(g.last(), /Got more/);
});

test('a hard day looks ahead to the day that part is trained again', async () => {
  const g = await resting({ left: 1, next: { chest: new Date(2030, 0, 10).getTime() } });
  await g.say('ready'); await g.wait(30); await g.say('done'); await g.wait(2);
  await g.say('ready'); await g.wait(30);
  g.play(g.session.done(g.now()));
  g.left(0);
  assert.equal(g.limits.open.line, 'Two hard sets for your chest already. Leave 2 in the tank. Chest again Thursday. Got more in you? Say calves for two sets at the end.');
});

test('a weight for a lift they name, in the words people use; what is not understood is not called done', async () => {
  for (const [line, want] of [['give me 35 for the curls', { weight: 35, lift: 'curl' }], ['put thirty on the rows', { weight: 30, lift: 'row' }], ['can we do like the 35s', { weight: 35 }], ['go 45', { weight: 45 }], ['give me 40s again', { weight: 40 }], ['make the bench 40', { weight: 40, lift: 'bench' }], ['put 40 back on the bench', { weight: 40, lift: 'bench' }], ['30 on the row', { weight: 30, lift: 'row' }], ['15 on the close grip', { weight: 15, lift: 'close-grip' }]]) assert.deepEqual(parseHeard(line), { type: 'weight', ...want }, line);
  const g = await resting({ left: 3 });
  await g.say('put 15 on the curls');
  await g.wait(3);
  assert.equal(weightOf(g, 'hammer-curl'), 15);
  assert.equal(weightOf(g, 'db-bench'), 20);
  await g.say('how about thirty then buddy');
  await g.wait(3);
  assert.match(g.last(), /^Still .*20 pounds\. Say 30 on the row to change it\.$/);
  await g.wait(3);
  await g.say('30 on the row');
  await g.wait(3);
  assert.equal(weightOf(g, 'row'), 30, 'and those very words do it, though the coach just said them');
  await g.wait(9);
  await g.say('bump it up 5 pounds');
  await g.wait(3);
  assert.match(g.last(), /Say 35 on the row to change it\.$/);
});

test('it never sends them under what the day planned, and names a hard part of the body once a workout', async () => {
  const g = await resting({ reps: 5 });
  assert.ok(weightOf(g, 'db-bench') < 20, 'eased');
  g.session.adjust({ weight: 40 });
  g.tap(() => g.limits.follow(g.session.log.at(-1)));
  assert.match(g.limits.open.line, /Go back to 20, or say 40 anyway\.$/);
  assert.match(g.limits.take('safe'), /^Bench press: back to 20\./);
  assert.equal(weightOf(g, 'db-bench'), 20);
  for (let n = 0; n < 40 && g.session.phase !== 'done' && g.session.phase !== 'checkin'; n++) {
    if (g.session.phase === 'set') { g.play(g.session.done(g.now())); g.left(0); g.limits.take('no'); } else g.play(g.session.skipRest(g.now()));
  }
  assert.equal(g.session.limits.filter((x) => x.why === 'hard').length, 1);
});

test('on the laptop, where they may be on the phone: a bare answer counts right after the question, small talk never does', async () => {
  const { HurtAsk } = await import('../../src/strength/hurt-ask.js');
  const { memoryStorage } = await import('../../src/strength/store.js');
  const start = async () => {
    const workout = resolveDay('u4a', { kit });
    let g;
    const hurt = new HurtAsk({ storage: memoryStorage(), workout, kit, now: 1e6, onClose: ({ go }) => g.b.hurtDone(go) });
    g = gym({ key: null, workout, superset: true, named: true, hurt });
    await g.wait(8);
    return { g, hurt };
  };
  for (const [line, open] of [['no', false], ['yeah sounds good', true], ['my back is killing this deal', true], ['coach, no', false]]) {
    const { g, hurt } = await start();
    await g.say(line);
    assert.equal(hurt.open, open, line);
    assert.deepEqual(hurt.hurts, {});
  }
  const { g } = await start();
  await g.say('no');
  await g.say('coach, ready');
  await g.wait(30);
  await g.say('coach, done');
  await g.wait(12);
  await g.say('coach, make it 40');
  await g.wait(5);
  assert.ok(g.limits.open);
  await g.say('forty percent of the budget');
  assert.ok(g.limits.open, 'the call goes on');
  await g.say('40 anyway');
  assert.equal(g.limits.open, null);
  assert.equal(weightOf(g, 'row'), 40);
});
