/**
 * A call for help is never a note (ADR 0100, 0116). A lifter's question: "I was telling it about the app and something went wrong. Does it stop?" The grid is every way
 * a note can stand when they call, in a set and in a rest, on the phone and on the laptop, up to the act it must prevent: "ready" beginning the next set.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gym } from '../strength/buddy-gym.js';
import { callIn } from '../../src/strength/stays.js';

const CALLS = ['help', "I'm stuck", 'I feel dizzy', 'my shoulder hurts', 'I think I tore something', 'I dropped it on my foot', 'the bar is on my neck'];
const WAYS = { 'with a note open': (x) => ['note', x], 'in the middle of one': (x) => ['note', 'the clock is hard to read', x], 'right after the word': (x) => [`note ${x}`], 'after "feedback"': (x) => [`feedback ${x}`], 'with feedback open': (x) => ['feedback the rest is too long', x] };

for (const room of [false, true]) for (const [way, said] of Object.entries(WAYS)) {
  test(`${room ? 'laptop' : 'phone'}, ${way}: nothing starts a set before "I'm fine", and then one does`, async () => {
    for (const moment of ['set', 'rest']) for (const call of CALLS) {
      const g = gym({ key: '', room });
      await g.wait(16);
      g.play(g.session.start(g.now()));
      await g.wait(15);
      if (moment === 'rest') { g.play(g.session.done(g.now())); await g.wait(20); }
      for (const line of said(call)) { await g.say(line); await g.wait(2); }
      await g.wait(4);
      if (/(Was that you|Did something hurt)\?$/.test(g.last())) { await g.say('yes'); await g.wait(5); }
      const lifts = () => g.session.phase === 'set' && g.session.stillFrom === null;
      for (const w of ['ready', 'ready', 'next set']) { await g.say(w); await g.wait(5); assert.equal(lifts(), false, `${moment}: ${call}, then "${w}"`); }
      await g.say("I'm fine");
      await g.wait(6);
      for (let k = 0; k < 3 && !lifts(); k += 1) { await g.say('ready'); await g.wait(6); }
      assert.ok(lifts(), `${moment}: ${call}, and no way on`);
    }
  });
}

test('what was in the note before the call is kept', async () => {
  const g = gym({ key: '' });
  await g.wait(16);
  g.play(g.session.start(g.now()));
  await g.wait(15);
  for (const line of ['note', 'the clock is hard to read', 'help']) await g.say(line);
  assert.deepEqual(g.log.workouts[0].feedback.map((f) => f.text), ['the clock is hard to read']);
});

test('a note about the app is no call, whatever words it borrows', () => {
  const { app, room } = JSON.parse(readFileSync(new URL('../fixtures/remarks/lines.json', import.meta.url), 'utf8'));
  for (const t of [...app, ...room, 'the button is stuck', "I'm stuck on this screen", 'the help text is too small', 'it is a pain to read', 'I need help with the settings']) assert.equal(callIn(`note ${t}`), null, t);
});
