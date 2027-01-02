/** Eric, Dec 31, asked whether the screen should say when the microphone is catching up: "Yes, show it". It says so where that is known, and never on a guess. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEHIND_MS, Listener } from '../../src/talk-listen.ts';
import { BEHIND_LINE, micLook } from '../../src/strength/mic-look.ts';
import { liveLine, micSwitch } from '../../src/strength/buddy-ui.ts';
import { lines, WORKOUT } from '../../tools/mic/talk.mts';
import { play, timed } from '../../tools/mic/chrome.mts';
import { madeUp } from '../../tools/types/made-up.mts';

/** A whole workout; how many seconds of it the listener says that it is behind, looked at five times a second. */
function workout(chrome) {
  const { said, end } = timed(lines(madeUp(WORKOUT), 1)), seen = [];
  play({ Listener: class extends Listener { constructor(o) { super(o); const look = () => { seen.push(this.behind); o.setTimer(look, 200); }; o.setTimer(look, 200); } }, said, end, ...chrome });
  return seen.filter(Boolean).length / 5;
}

test('Q: Does it say "catching up" when nothing is wrong? Never in a whole workout, in a quiet room, with noise, or with a connection that writes nothing', () => {
  const noise = [[1, 2400]];
  for (const chrome of [{}, { noise }, { mute: (s) => s % 25 === 4 }]) assert.equal(workout(chrome), 0, JSON.stringify(Object.keys(chrome)));
});

test('Q: Google is slow. Does the screen tell me? Yes, as long as words of mine are still on their way', () => {
  assert.ok(workout({ slow: (s) => s % 3 === 1 }) > 20);
});

test('Q: What do I do then? It says so beside the microphone; a line that did something still gets its tick first', () => {
  const v = { state: 'listening', heard: 'done', heardAt: 1000, took: true, behind: true };
  assert.deepEqual(micLook(madeUp(v), 9000), { sign: 'behind', title: BEHIND_LINE, moving: false });
  assert.equal(micLook(madeUp(v), 2000).sign, 'noted');
  assert.equal(micLook(madeUp({ ...v, took: false }), 2000).sign, 'behind');
  assert.equal(micLook(madeUp({ ...v, passed: 'theirs' }), 9000).sign, 'missed');
  assert.equal(liveLine(v, 'listening', 9000).title, BEHIND_LINE);
  assert.match(micSwitch(v, 'listening', 9000).label, /^Microphone catching up\. Tap to turn it off/);
  assert.equal(micSwitch(v, 'off', 9000).state, 'off');
  assert.notEqual(liveLine(v, 'offline', 9000).title, BEHIND_LINE, 'no internet is the bigger trouble');
  assert.ok(BEHIND_MS > 160 && BEHIND_MS <= 1000);
});
