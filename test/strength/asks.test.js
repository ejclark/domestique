/** The questions before the first set, on the screen as they are asked out loud: what can be said, what was heard, and the same by tap. Made-up lifter. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from './buddy-gym.js';
import { questionOf, usualLine } from '../../src/strength/ask-ui.js';
import { HurtAsk } from '../../src/strength/hurt-ask.js';
import { DEFAULT_KIT as kit } from '../../src/strength/library.js';
import { ASKED, resolveDay } from '../../src/strength/program.js';
import { usualIn } from '../../src/strength/heard.js';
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
  assert.deepEqual([g.q().line, g.q().say], ['What do you usually lift for 10 reps?', 'Say “coach, bench press 40” or “coach, start light”']);
  assert.equal(first({ named: false }).q().say, 'Say “bench press 40” or “start light”');
  assert.deepEqual(g.q().lifts.map((l) => l.ex), ASKED);
  assert.equal(questionOf({ session: g.session, kit }, { view: g.b.view(), hears: false }).say, 'Tap your answer');
});

test('Q: "Did it hear me?" The words show as they come in, then the weight as it was taken, then the first lift', async () => {
  const g = first();
  await g.wait(12);
  g.b.words('coach bench press 40');
  assert.equal(g.q().hearing, 'bench press 40');
  g.b.heard('coach bench press 40', 0.9);
  await g.wait(0.25);
  assert.deepEqual([g.q().told, g.q().hearing, g.q().buttons], [{ 'db-bench': 40 }, '', []]);
  await g.wait(3);
  assert.equal(g.q(), null, 'and it makes way for the first lift');
  await g.say('coach ready');
  assert.equal(g.session.phase, 'set');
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
  assert.equal(usualLine({}), 'start light');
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
  assert.equal(g.last(), 'Does it hurt to move your arms?');
  g.b.words('coach only with');
  assert.equal(q().hearing, 'only with');
  assert.doesNotMatch(JSON.stringify(g.log.workouts), /only with/, 'on the screen alone, never in the report');
  g.b.ownWords(hurt.tap('no'));
  assert.deepEqual([q().sore, q().on, q().hearing], [['arms'], null, '']);
});
