/**
 * The microphone's fitness test (ADR 0133). One workout of talk, and only what a lifter would notice: is what he says heard, how soon, and does it ever go deaf
 * without saying so. Chrome is a copy with the timing measured in the real one; tools/mic/run.mjs plays the same talk to Chrome itself.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Listener } from '../src/talk-listen.js';
import { play, timed } from '../tools/mic/chrome.mjs';
import { WORKOUT, fitness, lines, unfit } from '../tools/mic/talk.mjs';

const { said, end } = timed(lines(WORKOUT));
const workout = (slow) => { const events = play({ Listener, said, end, slow }); return { events, f: fitness(said, events) }; };

test('a whole workout on good connections: heard, at once, never deaf', () => {
  const { f, events } = workout(() => false);
  assert.deepEqual(unfit(f), [], JSON.stringify(f));
  assert.ok(events.filter((e) => e.k === 'start').length < 80, 'a quiet room costs no more starts than Chrome itself asks for');
});

// Fails on the listener of Dec 30, as it should: it is the workout Eric had. The fix of the listener takes this mark off.
test('a whole workout with one connection in three slow: still heard, still soon, never deaf in silence', { todo: 'the listener waits for a slow connection instead of dropping it' }, () => {
  const { f } = workout((session) => session % 3 === 1);
  assert.deepEqual(unfit(f), [], JSON.stringify(f));
});
