/** W-strength: annoyed with the app is not hurt. Its way out from under a weight is for somebody under one (Dec 27). Lines made up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';

/** What a line does, said a few seconds after "ready", nobody else about. */
async function says(line, ex) {
  const g = gym({ workout: { name: 'S', items: [{ ex, sets: 3, low: 8, high: 12, reps: 10, weight: 10 }] }, room: true, key: null });
  await g.wait(24); await g.say('ready'); await g.wait(9);
  await g.say(line); await g.wait(1);
  return { act: g.log.workouts.at(-1).lines.filter((x) => x[1] === 'heard').slice(1).map((x) => x[2].act).join(' '), phase: g.session.phase };
}
const ALARM = /pain|stuck|unwell/;

test('Q: "It can’t hear me!" In my first warm-up, and it tells me to put the weight down?', async () => {
  for (const line of ["it can't hear me", "it's not listening to me", "I can't see the screen", "I can't tell which one it is", "I can't get this to work", 'I have no idea what this is', "it's not doing anything", 'I need to get my weights', "I don't know what lift this is", "I can't read that from here"]) {
    for (const ex of ['split-squat', 'db-bench']) {
      const { act, phase } = await says(line, ex);
      assert.doesNotMatch(act, ALARM, `${ex}: ${line}`);
      assert.equal(phase, 'set', `${ex}: ${line}`);
    }
  }
});

