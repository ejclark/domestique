/**
 * The microphone is on and hears nothing: the lifter's questions (rehearsal, Dec 25: three "coach, ready" to nobody, and a workout
 * that never got past its first set). Every number is made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.ts';
import { DEAF_LINES, Deaf } from '../../src/strength/deaf.ts';
import { handsFree } from '../../src/strength/hands-free.ts';
import { liveLine, micSwitch } from '../../src/strength/buddy-ui.ts';

const W = { name: 'S', items: [{ ex: 'db-bench', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }, { ex: 'curl', sets: 1, low: 10, high: 15, reps: 12, weight: 8 }] };
const times = (g, line) => g.spoken.filter((s) => s.text.includes(line)).length;

test('Q: "I answered. Did it hear me?" Nothing heard after its first question: it says so, once, and what to check', async () => {
  const g = gym({ workout: W, room: true });
  await g.wait(45);
  assert.equal(times(g, DEAF_LINES.quiet), 1);
  assert.ok(g.spoken.find((s) => s.text.includes(DEAF_LINES.quiet)).at - 1_000_000 < 40_000, 'before he has said it three times');
  assert.equal(g.b.view().deaf, 'quiet');
  assert.match(liveLine(g.b.view(), g.b.view().deaf).title, /hear you.*microphone/i, 'and the screen keeps saying it');
  assert.equal(micSwitch(g.b.view(), g.b.view().deaf).state, 'lost');
  await g.wait(120);
  assert.equal(times(g, DEAF_LINES.quiet), 1, 'once');
});

test('Q: "It never heard my no. When do I find out?" Before the weights are up, also when every question was answered by hand', () => {
  const d = new Deaf(), told = [];
  let t = 0;
  const go = (sec, o) => { for (let i = 0; i < sec * 4; i += 1) { t += 250; const line = d.tick(t, o); if (line) told.push([t / 1000, line]); } };
  const asks = { speaking: true, waiting: true }, waits = { speaking: false, waiting: true };
  d.mic('listening', t);
  go(4, asks); go(15, waits); // "Anything hurting?", two tries, and a tap
  go(3, asks); go(15, waits); // "Two-minute warm-up first?", the same
  go(120, { speaking: false, waiting: false }); // the warm-up asks nothing
  assert.deepEqual(told, [[27, DEAF_LINES.quiet]]);
  assert.doesNotMatch(DEAF_LINES.quiet, /laptop/, 'he lifts with the phone too');
});

test('a word at any question, and it starts from nothing', () => {
  const d = new Deaf();
  let t = 0;
  const go = (sec) => { let line = ''; for (let i = 0; i < sec * 4; i += 1) line ||= d.tick(t += 250, { speaking: false, waiting: true }); return line; };
  d.mic('listening', t);
  assert.equal(go(15), '');
  d.heard();
  assert.equal(go(600), '');
});

test('Q: "Now it works." The first word, whoever says it, and it listens as ever', async () => {
  const g = gym({ workout: W, room: true });
  await g.wait(45);
  await g.say('coach ready');
  assert.equal(g.b.view().deaf, null);
  assert.equal(g.session.phase, 'set');
});

test('someone who answers, or only a voice in the room, is never told so', async () => {
  const g = gym({ workout: W, room: true });
  await g.wait(10);
  await g.say('turn the music down please');
  await g.wait(60);
  assert.equal(times(g, DEAF_LINES.quiet), 0);
});

test('Q: "The internet went. Why does it ask me to say done?" It says why, the buttons run it, and it listens again when it is back', async () => {
  const g = gym({ workout: W, room: true });
  await g.wait(8);
  await g.say('coach ready');
  await g.wait(3);
  for (let k = 0; k < 6; k += 1) { g.b.mic('listening'); await g.wait(1); g.b.mic('offline'); await g.wait(3); } // it tries again, and fails again
  assert.equal(times(g, DEAF_LINES.offline), 1);
  const from = g.now();
  await g.wait(180);
  assert.ok(!g.since(from).some((x) => /say/i.test(x)), `nobody is asked to say a thing: ${g.since(from)}`);
  g.b.mic('listening');
  await g.wait(12);
  assert.equal(g.b.view().deaf, null);
});

test('no internet for a few seconds is not worth a line', async () => {
  const g = gym({ workout: W, room: true });
  await g.wait(8);
  await g.say('coach ready');
  g.b.mic('offline');
  await g.wait(4);
  g.b.mic('listening');
  await g.wait(30);
  assert.equal(times(g, DEAF_LINES.offline), 0);
});

/* ---------- it heard them, and then it dies ---------- */

/** A microphone by hand: a room that sounds now and then, a level that says what it is told, and how often it was listened to anew. */
const micOf = (level) => {
  const m = { n: 0, anew: 0, level, room: true, tries: 0, ears: { sounds: () => m.n, tryAgain: async (known) => { m.tries += 1; m.anew += m.level === 'dead' || known; return m.level; } } };
  return m;
};
const lift = async (m, { room = true, workout = W }: { room?: boolean; workout?: any } = {}) => {
  const g = gym({ workout, room: true, ears: m.ears });
  g.go = async (sec) => { for (let i = 0; i < sec; i += 1) { if (m.room && room && i % 5 === 0) m.n += 1; await g.wait(1); } };
  await g.go(8);
  m.n += 1;
  await g.say('coach ready');
  assert.equal(g.session.phase, 'set');
  return g;
};
const lost = (g) => times(g, "I can't hear a thing");

test('Q: "It heard me all along, and now it doesn\'t. Why?" The mic dies in a set: after the first unanswered question it says so once, shows it, and tries again', async () => {
  const m = micOf('dead'), g = await lift(m);
  m.room = false;
  await g.go(200);
  const asked = g.spoken.find((s) => /Still going|That's 10/.test(s.text)), said = g.spoken.find((s) => s.text.includes(DEAF_LINES.lost));
  assert.ok(asked && said && said.at > asked.at && said.at - asked.at < 7500, 'soon after its question, before the third time he says it: he presses it then');
  assert.equal(lost(g), 1, 'once');
  assert.match(liveLine(g.b.view(), g.b.view().deaf).title, /hear a thing/);
  assert.equal(micSwitch(g.b.view(), g.b.view().deaf).state, 'lost');
  assert.ok(m.tries >= 4, 'and it goes on trying by itself');
});

test('Q: "It works again." By itself, with no word from him, or at the first sound', async () => {
  for (const back of [(m) => { m.level = 'alive'; }, (m) => { m.room = true; }]) {
    const m = micOf('dead'), g = await lift(m);
    m.room = false;
    await g.go(200);
    assert.equal(g.b.view().deaf, 'lost');
    back(m);
    await g.go(20);
    assert.equal(g.b.view().deaf, null);
    await g.say('coach done');
    assert.equal(g.session.phase, 'rest');
    assert.equal(lost(g), 1);
  }
});

test('Q: "I was just lifting." Quiet is not dead: a live microphone, no sound in a still room, ten minutes of it, and not a word about it', async () => {
  const m = micOf('alive'), g = await lift(m, { room: false });
  await g.go(600);
  assert.equal(lost(g), 0);
  assert.equal(g.b.view().deaf, null);
  assert.equal(m.tries, 1, 'one look is enough');
});

test('a phone can\'t tell its level: quiet alone says nothing there, and does nothing: listening anew, just asked, it could miss his answer (the questions walk, Dec 31)', async () => {
  const m = micOf('unknown'), g = await lift(m, { room: false });
  await g.go(600);
  assert.equal(lost(g), 0);
  assert.deepEqual([m.tries, m.anew], [1, 0]);
});

test('Q: "I said done and had to press it." On a phone the press after its question, with not a sound before it, tells: it says so as the rest begins', async () => {
  const m = micOf('unknown'), g = await lift(m);
  m.room = false;
  await g.go(200);
  assert.equal(lost(g), 0);
  g.b.byHand();
  g.b.play(g.session.done(g.now()));
  await g.go(8);
  assert.equal(lost(g), 1);
  assert.equal(g.b.view().deaf, 'lost');
  assert.equal(m.anew, 1, 'and now it listens anew');
});

test('a press with sounds coming in is only a press', async () => {
  const m = micOf('unknown'), g = await lift(m);
  await g.go(200);
  g.b.byHand();
  g.b.play(g.session.done(g.now()));
  await g.go(8);
  assert.equal(lost(g), 0);
});

/** One bench press, and then a curl: the rest before another lift waits for his word. */
const OTHER = { ...W, items: [{ ...W.items[0], sets: 1 }, W.items[1]] };

const diesResting = async (level) => {
  const m = micOf(level), g = await lift(m, { workout: OTHER });
  await g.go(40);
  await g.say('coach done');
  m.n += 1;
  m.room = false;
  return { m, g };
};

test('Q: "It died while I rested." The clock waits for a ready that can\'t come: he is told, and the set waits for the button', async () => {
  const { g } = await diesResting('dead');
  await g.go(200);
  assert.equal(lost(g), 1);
  assert.equal(times(g, DEAF_LINES.lost), 0, 'no "Set done" in a rest');
  assert.equal(g.session.phase, 'rest', 'nothing starts to an empty room');
  assert.equal(g.b.view().gate && g.b.view().byTap, true, 'and the screen asks for a tap');
});

test('Q: "It waits for my ready and hears nothing. What do I press?" On a phone the button comes up when the coach has asked twice; the bench may only be taken, so nobody is told of a fault', async () => {
  const { g } = await diesResting('unknown');
  let up = null;
  for (let i = 0; i < 300; i += 1) { await g.go(1); if (up === null && g.b.view().readyAsk) up = i; }
  assert.ok(up !== null && up < 140, `up after ${up} s`);
  assert.equal(handsFree({ phase: 'rest', hears: true, touchedAt: null, now: 0, asks: g.b.view().readyAsk }).buttons, true);
  assert.equal(lost(g), 0);
  g.b.byHand();
  g.b.play(g.session.skipRest(g.now(), true));
  await g.go(120);
  g.b.byHand();
  g.b.play(g.session.done(g.now()));
  await g.go(8);
  assert.equal(lost(g), 1, 'the next press as well: now it is');
});

test('a computer whose microphone lives says nothing, press or no press', async () => {
  const { g } = await diesResting('alive');
  await g.go(300);
  g.b.byHand();
  g.b.play(g.session.skipRest(g.now(), true));
  await g.go(120);
  g.b.byHand();
  await g.go(8);
  assert.equal(lost(g), 0);
});

test('Q: "I said wait." He takes his time in a rest he stopped himself: no word about the microphone', async () => {
  const m = micOf('unknown'), g = await lift(m, { workout: OTHER });
  await g.go(40);
  await g.say('coach done');
  await g.go(10);
  await g.say('coach wait');
  m.n += 1;
  m.room = false;
  await g.go(300);
  assert.equal(lost(g), 0);
});

test('a press for "ready" is handy once; the second with not a sound between them tells, and only where the browser counts sounds', () => {
  const made = (sounds) => { const d = new Deaf(); d.mic('listening', 0); d.heard(); d.tick(1000, { speaking: false, waiting: false, sounds }); return d; };
  const d = made(3);
  d.byHand(15000, 9000);
  assert.equal(d.why, null, 'a sound was in just now');
  d.byHand(40000, 0);
  assert.equal(d.why, null, 'once');
  d.tick(41000, { speaking: false, waiting: false, sounds: 4 });
  d.byHand(70000, 0);
  assert.equal(d.why, null, 'a sound came between');
  d.byHand(90000, 7000);
  assert.equal(d.why, 'lost');
  const mum = made(0);
  mum.byHand(40000, 9000);
  mum.byHand(80000, 9000);
  assert.equal(mum.why, null, 'its silence says nothing');
});
