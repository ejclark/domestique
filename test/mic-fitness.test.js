/**
 * The microphone's fitness test (ADR 0133). One workout of talk, and only what a lifter would notice: is what he says heard, how soon, and does it ever go deaf
 * without saying so. Chrome is a copy with the timing measured in the real one; tools/mic/run.mjs plays the same talk to Chrome itself.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Listener } from '../src/talk-listen.js';
import { play, timed } from '../tools/mic/chrome.mjs';
import { WORKOUT, fitness, lines, unfit } from '../tools/mic/talk.mjs';

/** Eight made-up workouts: one alone let a listener through that waits on a slow connection (the eighth is the one that catches it). */
const DAYS = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => timed(lines(WORKOUT, seed)));
const bad = (slow, more = () => null) => DAYS.flatMap(({ said, end }, i) => {
  const events = play({ Listener, said, end, slow });
  return [...unfit(fitness(said, events)), more(events)].filter(Boolean).map((x) => `workout ${i + 1}: ${x}`);
});

test('whole workouts on good connections: heard, at once, never deaf', () => {
  const starts = (events) => { const n = events.filter((e) => e.k === 'start').length; return n > 130 && `it started again ${n} times`; }; // about 90 today, 54 of them by Chrome itself
  assert.deepEqual(bad(() => false, starts), []);
});

// The workout of Dec 30. The listener of that night fails every one of these: words 9 s late, and deaf for a minute and more while the page said it was listening.
test('whole workouts with one connection in three slow: still heard, still soon, never deaf in silence', () => {
  assert.deepEqual(bad((session) => session % 3 === 1), []);
});
