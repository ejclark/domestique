/**
 * The microphone is on and hears nothing: the lifter's questions (rehearsal, Dec 25: three "coach, ready" to nobody, and a workout
 * that never got past its first set). Every number is made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';
import { DEAF_LINES } from '../../src/strength/deaf.js';
import { liveLine, micSwitch } from '../../src/strength/buddy-ui.js';

const W = { name: 'S', items: [{ ex: 'db-bench', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }, { ex: 'curl', sets: 1, low: 10, high: 15, reps: 12, weight: 8 }] };
const times = (g, line) => g.spoken.filter((s) => s.text.includes(line)).length;

test('Q: "I answered. Did it hear me?" Nothing heard after its first question: it says so, once, and what to check', async () => {
  const g = gym({ workout: W, named: true });
  await g.wait(45);
  assert.equal(times(g, DEAF_LINES.quiet), 1);
  assert.ok(g.spoken.find((s) => s.text.includes(DEAF_LINES.quiet)).at - 1_000_000 < 40_000, 'before he has said it three times');
  assert.equal(g.b.view().deaf, 'quiet');
  assert.match(liveLine(g.b.view(), g.b.view().deaf).title, /hear you.*microphone/i, 'and the screen keeps saying it');
  assert.equal(micSwitch(g.b.view(), g.b.view().deaf).state, 'lost');
  await g.wait(120);
  assert.equal(times(g, DEAF_LINES.quiet), 1, 'once');
});

test('Q: "Now it works." The first word, whoever says it, and it listens as ever', async () => {
  const g = gym({ workout: W, named: true });
  await g.wait(45);
  await g.say('coach ready');
  assert.equal(g.b.view().deaf, null);
  assert.equal(g.session.phase, 'set');
});

test('someone who answers, or only a voice in the room, is never told so', async () => {
  const g = gym({ workout: W, named: true });
  await g.wait(10);
  await g.say('turn the music down please');
  await g.wait(60);
  assert.equal(times(g, DEAF_LINES.quiet), 0);
});

test('Q: "The internet went. Why does it ask me to say done?" It says why, the buttons run it, and it listens again when it is back', async () => {
  const g = gym({ workout: W, named: true });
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
  const g = gym({ workout: W, named: true });
  await g.wait(8);
  await g.say('coach ready');
  g.b.mic('offline');
  await g.wait(4);
  g.b.mic('listening');
  await g.wait(30);
  assert.equal(times(g, DEAF_LINES.offline), 0);
});
