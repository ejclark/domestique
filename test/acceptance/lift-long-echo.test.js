/**
 * The coach out of the TV's speakers, back in at the microphone. A long line about the next lift ends in the very words that start the set,
 * and it used to forget the line twelve seconds after it began: the set started by itself (chaos seed 220033). Numbers are made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Echo } from '../../src/strength/buddy-echo.js';
import { speechMs } from '../../src/director.js';
import { DAYS } from '../../src/strength/program.js';
import { gym } from '../strength/buddy-gym.js';

const LONG = 'Now EZ curl, 30 pounds total, a 5 on each side. Put the bar down. Load the bar on the floor: 20 pounds empty bar + 5 each side. EZ bar, hands on the outer bends. Palms face forward. Say “coach, ready”.';
function said(text) {
  let t = 1000;
  const echo = new Echo({ now: () => t });
  echo.said(text);
  return { echo, after: (ms) => { t = 1000 + ms; return echo; } };
}

test('Q: It reads out a long set-up over the TV. Does its own last word start my set?', () => {
  const end = speechMs(LONG);
  assert.ok(end > 12000, 'a line longer than it used to remember');
  const { after } = said(LONG);
  assert.equal(after(end + 500).lately('coach, ready.'), true, 'just said, by itself');
  assert.equal(after(end + 500).strip('Palms face forward. Say coach, ready.', { over: true }), '');
});

test('Q: And when I say the same words a while later? They are mine again', () => {
  const { after } = said(LONG);
  assert.equal(after(speechMs(LONG) + 5000).lately('coach, ready'), false);
  const short = said('Say “coach, ready”.');
  assert.equal(short.after(11000).lately('coach, ready'), true, 'a short line is kept as long as it was');
  assert.equal(short.after(12500).lately('coach, ready'), false);
});

/* Without a name in front (ADR 0100) the line ends in a bare "ready". Every line of a long set-up, in pieces from its end, back from the speakers. */
test('Q: Nobody has to say "coach" now. Can the end of its own long line start my set, whatever the lift?', async () => {
  for (const id of ['u4a', 'l4a', 'u4b', 'l4b', 'easy']) for (const it of DAYS[id].items) {
    for (const words of [1, 2, 4, 9]) for (const late of [0.3, 1]) {
      const g = gym({ workout: { name: 'S', items: [it] }, room: true, key: null });
      while (!g.spoken.length) await g.wait(0.25);
      while (g.voice.active()) await g.wait(0.25);
      const line = g.spoken.at(-1).text.replace(/[“”]/g, '').split(' ').slice(0, -3); // "Say ready when you're set": up to the word itself, and all of it below
      for (const piece of [line.slice(-words).join(' '), g.spoken.at(-1).text.split(' ').slice(-words - 3).join(' ')]) {
        g.b.words(piece); // it began to come in as the line ended
        await g.wait(late);
        g.b.heard(piece, 0.9, false); // and was written down a moment later
        await g.wait(2);
        assert.equal(g.session.phase, 'ready', `${it.ex}: "${piece}"`);
      }
      await g.wait(3);
      await g.say('ready');
      assert.equal(g.session.phase, 'set', `${it.ex}: mine still works`);
    }
  }
});
