/**
 * Lifts where the screen is out of sight (critics, Dec 24): on a bench the eyes are on the ceiling, so the count is heard.
 * Each is the lifter's question. Numbers are made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';
import { RepCount } from '../../src/strength/count.js';
import { OUT_OF_SIGHT, countSay, GOES_UNDER, GET_DOWN } from '../../src/strength/out-of-sight.js';
import { STUCK_SAY, outLine } from '../../src/strength/put-down.js';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.js';
import { questionOf } from '../../src/strength/ask-ui.js';

/** Every word the count says over one set, a tenth of a second at a time. */
function heard(step) {
  const c = new RepCount(step, { now: 0 });
  let was = null;
  const out = [];
  for (let t = 0; t < 400e3; t += 100) {
    const v = c.view(t);
    const w = countSay(v, was, step.ex);
    if (w) out.push(w);
    was = v;
  }
  return out;
}

test('Q: I lie on the bench and look at the ceiling. When do I start, and which rep am I on?', () => {
  assert.deepEqual(heard({ ex: 'db-bench', reps: 8 }), ['Go.', '1.', '2.', '3.', '4.', '5.', '6.', '7.', '8.']);
  assert.deepEqual(heard({ ex: 'row', reps: 3, side: true }), ['Go.', '1.', '2.', '3.', 'Go.', '1.', '2.', '3.'], 'what to do between the arms comes after the number: lift-changeover.test.js');
  assert.deepEqual(heard({ ex: 'goblet-squat', reps: 8 }), [], 'standing up I can see it');
  for (const ex of OUT_OF_SIGHT) assert.ok(EXERCISES[ex], ex);
});

const workout = { name: 'S', items: [{ ex: 'db-bench', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }] };
async function onTheBench(o = {}) {
  const g = gym({ workout, room: true, key: null, ...o });
  g.b.counting = () => true;
  await g.wait(16);
  await g.say('coach ready');
  await g.wait(13); // all of it is said two seconds before Go
  return g;
}

test('Q: Does the count talk over me, or over the coach, or get taken for me?', async () => {
  const g = await onTheBench();
  assert.match(g.all(), /Follow my count\./);
  g.b.beat('3.');
  assert.equal(g.last(), '3.');
  g.b.heard('three', 0.9, true);
  assert.equal(g.session.phase, 'set');
  await g.wait(2);
  const n = g.spoken.length;
  g.b.words('coach hang on');
  g.b.beat('4.');
  assert.equal(g.spoken.length, n, 'I am talking');
  await g.wait(6);
  assert.notEqual(g.b.view().answer, '3.', 'a number is not an answer that stays up');
  await g.say('coach done');
  g.b.beat('5.');
  assert.notEqual(g.last(), '5.', 'the set is over');
});

test('Q: The count is through and I forgot to say done. Does it wait three quarters of a minute?', async () => {
  const g = await onTheBench();
  await g.wait(6);
  g.b.countedOut();
  g.b.countedOut();
  await g.wait(3);
  assert.equal(g.all().match(/That's 10\. Say done/g)?.length, 1);
});

test('Q: It asks what I usually lift. Is the question on the screen, and what if I don\'t know?', async () => {
  const g = gym({ workout: { name: 'S', items: [{ ...workout.items[0], guess: true }] }, room: true, key: null, check: () => ({ asks: true, onUsual() {}, onEasy() {}, onEffort: () => null }) });
  await g.wait(12);
  assert.match(g.all(), /What do you usually lift for ten reps\?/);
  const ready = { session: { phase: 'ready' }, kit: DEFAULT_KIT };
  const q = questionOf(ready, { view: g.b.view(), hears: true });
  assert.equal(q.line, 'What do you usually lift for 10 reps, in each hand?');
  assert.deepEqual(q.buttons, [['usual', 'Not sure, start light']]);
  g.b.checked('not sure');
  await g.wait(4);
  assert.match(g.all(), /Bench press starts at 20 .*a guess\. Too heavy\?/);
  assert.equal(questionOf(ready, { view: g.b.view(), hears: true }), null);
});

test('Q: On my back with the weights up, I said ready, and it is quiet for twelve seconds. Wait, or start?', async () => {
  const g = await onTheBench();
  await g.wait(40);
  await g.say('coach done');
  await g.wait(1);
  const n = g.spoken.length;
  for (let i = 0; i < 200 && g.session.phase !== 'set'; i += 1) await g.wait(1);
  await g.wait(3);
  assert.match(g.spoken.slice(n).map((x) => x.text).join(' '), /I'll count you in\./, 'the next set says what the quiet is for');
});

test('Q: I was told to stay standing and said ready. When do I lie down, and what are the fifteen seconds for?', async () => {
  for (const ex of GOES_UNDER) assert.ok(GET_DOWN[ex], `${ex} says how to get there`);
  for (const line of Object.values(GET_DOWN)) assert.ok(line.split(' ').length <= 6 && !/\bback\b/.test(line), `${line}: short, and no word the coach takes for an order`);
  const g = await onTheBench();
  assert.match(g.all(), /Stay standing\..*Sit, kick, lie down, weights up\. Follow my count\./s);
  await g.wait(40);
  await g.say('coach done');
  const n = g.spoken.length;
  for (let i = 0; i < 200 && g.session.phase !== 'set'; i += 1) await g.wait(1);
  await g.wait(3);
  assert.match(g.spoken.slice(n).map((x) => x.text).join(' '), /Sit, kick, lie down, weights up\. I'll count you in\./, 'before the next set too: that one starts by itself');
});

test('Q: It guesses 20 pounds and I am new. What do I say when that is too much?', async () => {
  const g = gym({ workout: { name: 'S', items: [{ ...workout.items[0], guess: true }] }, room: true, key: null, check: () => ({ asks: true, onUsual() {}, onEasy() {}, onEffort: () => null }) });
  await g.wait(12);
  g.b.checked('not sure');
  await g.wait(4);
  assert.match(g.all(), /Too heavy\? Say lighter/);
});

test('Q: I need longer to get under the 20s than it gives me. Does anybody tell me how to get it? While the lift is new; not for good', async () => {
  for (const isNew of [true, false]) {
    const g = await onTheBench({ fresh: () => isNew });
    await g.wait(40);
    await g.say('coach done');
    await g.wait(1);
    const n = g.spoken.length;
    for (let i = 0; i < 200 && g.session.phase !== 'set'; i += 1) await g.wait(1);
    await g.wait(3);
    const said = g.spoken.slice(n).map((x) => x.text).join(' ');
    assert.match(said, /I'll count you in\./);
    assert.equal(/count you in\. Say wait if you need longer\./.test(said), isNew);
  }
});

test('Q: It told me the way out from under the weights once, out loud. Can I read it? In step with the voice, what to try first ahead of letting go, and the look at the plates comes back', () => {
  const at = (sec, plates) => outLine(sec * 1000, plates);
  assert.equal(`${at(6, 'P')} ${at(11, 'P')}`, STUCK_SAY);
  assert.deepEqual([at(0, 'P'), at(4, 'P'), at(15, 'P')], ['P', 'P', 'P']);
  assert.deepEqual([at(0), at(9)], [at(5), at(5)], 'nothing was dialed: the first of it stands longer');
});

test('Q: I say "I failed the last rep" once I am sitting up, not under the weights. Does it still count as stuck? Yes: that set never sends the weight up', async () => {
  const g = await onTheBench();
  await g.wait(40);
  await g.say('coach done');
  await g.wait(3);
  await g.say('I failed the last rep');
  await g.wait(3);
  assert.equal(g.session.log.at(-1).cut, 'stuck');
});
