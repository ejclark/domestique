/** The questions before the first set, on the screen as they are asked out loud: what can be said, what was heard, and the same by tap. Made-up lifter. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gym } from './buddy-gym.js';
import { questionOf, usualLine } from '../../src/strength/ask-ui.js';
import { HurtAsk } from '../../src/strength/hurt-ask.js';
import { DEFAULT_KIT as kit } from '../../src/strength/library.js';
import { ASKED, resolveDay } from '../../src/strength/program.js';
import { usualRows } from '../../src/strength/usual-ui.js';
import { usualIn } from '../../src/strength/heard.js';
import { commands } from '../../src/strength/buddy-commands.js';
import { hurt as hurtMethods } from '../../src/strength/buddy-hurt.js';
import { memoryStorage } from '../../src/strength/store.js';

/** A first workout, asked what they usually lift; what the screen asks, from what the coach shows. */
function first({ named = true, key = null, reply } = {}) {
  const seen = [];
  const g = gym({ key, named, reply, workout: resolveDay('u4a', { kit }), check: () => ({ asks: true, onUsual: (w) => seen.push({ ...w }), onEasy: () => {}, onEffort: () => null }) });
  return Object.assign(g, { seen, q: (o = {}) => questionOf({ session: g.session, kit, ...o }, { view: g.b.view(), hears: true }) });
}

test('Q: "I missed what it asked." The question about usual weights stands on the screen, with answers that work', async () => {
  const g = first();
  await g.wait(2);
  assert.match(g.last(), /^What do you usually lift for ten reps\?/);
  assert.deepEqual([g.q().line, g.q().say], ['What do you usually lift for 10 reps, in each hand?', 'Say “coach, bench press 40” or “coach, not sure”']);
  assert.equal(first({ named: false }).q().say, 'Say “bench press 40” or “not sure”');
  assert.match(g.all(), /the pounds in each hand\. Or say “coach, not sure”\.$/, 'the voice asks for one hand, and teaches the words on the screen');
  assert.match(g.q().buttons[0][1], /^Not sure/, 'and so does the button');
  assert.equal(g.q().lifts.at(-1).name, 'Romanian deadlift', 'the lift it is, as on the touch page');
  assert.deepEqual(g.q().lifts.map((l) => l.ex), ASKED);
  assert.equal(questionOf({ session: g.session, kit }, { view: g.b.view(), hears: false }).say, 'Tap your answer');
});

test('Q: "Did it hear me?" The words show as they come in, then the weight as it was taken, with room for another and the way on', async () => {
  const g = first();
  await g.wait(12);
  g.b.words('coach bench press 40');
  assert.equal(g.q().hearing, 'bench press 40');
  g.b.heard('coach bench press 40', 0.9);
  await g.wait(0.25);
  assert.deepEqual([g.q().told, g.q().hearing, g.q().buttons], [{ 'db-bench': 40 }, '', [['usual', 'That’s all, start']]]);
  assert.equal(g.q().say, 'Got it. Say another lift, or “coach, that’s all”');
  await g.wait(3);
  assert.match(g.last(), /^Bench press 40 each hand\. Another lift\? Or say “coach, that's all”\./);
  await g.wait(12);
  assert.deepEqual([g.q(), /First up/.test(g.all())], [null, true], 'and with nothing more said it goes on to the first lift');
  await g.say('coach ready');
  assert.equal(g.session.phase, 'set');
});

test('Q: "Bench 40, row 35, that\'s it." One after another, then the words it taught, called or not', async () => {
  for (const [named, end] of [[true, "coach, that's all"], [true, "that's all"], [false, "that's it"], [true, 'coach ready']]) {
    const g = first({ named });
    await g.wait(12);
    await g.say(named ? 'coach bench press 40' : 'bench press 40');
    await g.wait(5);
    await g.say('row 35');
    await g.wait(5.5);
    assert.deepEqual(g.q().told, { 'db-bench': 40, row: 35 });
    await g.say(end);
    await g.wait(1);
    assert.deepEqual([g.q(), g.seen.at(-1)], [null, { 'db-bench': 40, row: 35 }], end);
    await g.wait(12);
    assert.match(g.all(), /First up/);
    assert.equal(g.session.phase, 'ready', 'it says what to set up, and waits');
  }
});

test('by tap, everything picked is in the answer: it does not ask for more', async () => {
  const g = first();
  await g.wait(12);
  g.b.checked(usualLine({ 'db-bench': 40 }), true);
  await g.wait(1);
  assert.deepEqual([g.q(), g.seen], [null, [{ 'db-bench': 40 }]]);
});

test('Q: "Where does my speech go?" While the microphone hears, the note says who turns it into words', () => {
  const hurt = new HurtAsk({ storage: memoryStorage(), workout: resolveDay('u4a', { kit }), kit, now: 1_000_000 });
  hurt.tap('yes');
  const sub = (hears) => questionOf({ hurt }, { view: { named: true, hearing: '' }, hears }).sub;
  assert.deepEqual([sub(false), sub(true)], ['Your answers stay on this device.', 'What you say goes to Google to become words. Only the answer is saved, on this device.']);
  assert.equal(questionOf({ hurt }).main, null, '"Just tired" takes the answer back: never the bright one');
});

test('a weight told keeps the rest of the coach whole: a trouble is still said, once', async () => {
  const g = first({ key: 'k', reply: () => ({ error: 'limit' }) });
  await g.wait(12);
  await g.say('coach bench press 40');
  await g.wait(12);
  await g.say('coach what muscles does this one work');
  await g.wait(6);
  assert.match(g.all(), /I'll keep running the sets/);
});

test('picked by tap, the coach is told the line they could have said: every lift on the screen, at any weight of the kit', () => {
  const picks = Object.fromEntries(ASKED.map((ex, k) => [ex, [40, 22.5, 35, 17.5, 5, 45][k]]));
  assert.deepEqual(usualIn(usualLine(picks)), picks);
  for (const ex of ASKED) assert.deepEqual(usualIn(usualLine({ [ex]: 12.5 })), { [ex]: 12.5 });
  assert.equal(usualLine({}), 'not sure');
  for (const name of ['Romanian deadlift', 'deadlift', 'dumbbell deadlift', 'dumbbell Romanian deadlift']) assert.deepEqual(usualIn(`${name} 45`), { rdl: 45 }, name);
  assert.equal(usualRows(kit).find((r) => r.ex === 'rdl').name, 'Romanian deadlift', 'and the touch page calls it that');
});

test('Q: "I said ready and nothing happened." Said over its own "say ready", it can\'t be told apart: the screen asks once more', async () => {
  const g = gym({ key: null, named: true });
  for (let n = 0; n < 200 && !(g.voice.active() && g.now() >= g.b.taughtAt); n += 1) await g.wait(0.25);
  g.b.heard('coach ready', 0.9, true);
  assert.deepEqual([g.session.phase, g.b.view().again], ['ready', true]);
  await g.wait(7);
  assert.equal(g.b.view().again, false);
  g.b.heard('ready', 0.9); // without its name: maybe to someone on the phone
  assert.deepEqual([g.session.phase, g.b.view().again], ['ready', true]);
});

test('what hurts: the body and the buttons light what was said, and an answered question is not read out to its end', async () => {
  let g;
  const hurt = new HurtAsk({ storage: memoryStorage(), workout: resolveDay('u4a', { kit }), kit, now: 1_000_000, onClose: () => g.b.hurtDone() });
  g = gym({ key: null, named: true, workout: hurt.workout, hurt });
  const q = () => questionOf({ hurt, session: g.session, kit }, { view: g.b.view(), hears: true });
  await g.wait(1);
  assert.deepEqual([q().say, q().point], ['Say “coach, no” or “coach, my shoulder”', true]);
  g.b.ownWords(hurt.tap('arms'));
  assert.equal(g.spoken[0].cut, true);
  assert.deepEqual([q().on, q().point], ['arms', false]);
  await g.wait(1);
  assert.equal(g.last(), 'When do your arms hurt?');
  g.b.words('coach only with');
  assert.equal(q().hearing, 'only with');
  assert.doesNotMatch(JSON.stringify(g.log.workouts), /only with/, 'on the screen alone, never in the report');
  g.b.ownWords(hurt.tap('no'));
  assert.deepEqual([q().sore, q().on, q().hearing], [['arms'], null, '']);
});

test('the coach is put together from three files: no two of them name a method the same, or one would silently take the other\'s place', () => {
  const own = [...readFileSync(new URL('../../src/strength/buddy.js', import.meta.url), 'utf8').matchAll(/^ {2}(?:async |get )?(\w+)\(.*\{$/gm)].map((m) => m[1]);
  assert.ok(own.length > 30);
  const all = [...own, ...Object.keys(commands), ...Object.keys(hurtMethods)];
  assert.deepEqual(all.filter((name, i) => all.indexOf(name) !== i), []);
});

test('Q: "coach, my shoulder" are the words it taught. Said back to it right after, are they mine or its echo?', async () => {
  const start = () => {
    const hurt = new HurtAsk({ storage: memoryStorage(), workout: resolveDay('u4a', { kit }), kit, now: 1_000_000 });
    return { hurt, g: gym({ named: true, key: null, hurt }) };
  };
  const { hurt, g } = start();
  for (let n = 0; n < 40 && !/hurting/.test(g.last()); n += 1) await g.wait(0.5);
  assert.match(g.last(), /Say “coach, no” or “coach, my shoulder”\.$/);
  await g.wait(8);
  g.b.heard('coach my shoulder', 0.95, false);
  assert.deepEqual([hurt.step, hurt.area], ['move', 'shoulders'], 'the speaker is quiet: theirs');
  const echo = start();
  for (let n = 0; n < 40 && !/hurting/.test(echo.g.last()); n += 1) await echo.g.wait(0.5);
  await echo.g.wait(5);
  echo.g.b.heard('coach my shoulder', 0.95, true);
  echo.g.b.heard('or coach my shoulder', 0.95, true);
  assert.equal(echo.hurt.step, 'ask', 'out of its own speakers: nothing hurts yet');
});
