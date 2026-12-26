/**
 * The coach out of the TV's speakers, back in at the microphone. A long line about the next lift ends in the very words that start the set,
 * and it used to forget the line twelve seconds after it began: the set started by itself (chaos seed 220033). Numbers are made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Echo } from '../../src/strength/buddy-echo.js';
import { speechMs } from '../../src/director.js';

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
