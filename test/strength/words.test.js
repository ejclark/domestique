import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setLine, targetText, rirText, clock, speechFor, nextText, finishLine, weightText } from '../../src/strength/words.js';

const step = { kind: 'work', name: 'Curl', load: 'each', set: 2, of: 3, reps: 8, weight: 25, rir: [0, 1] };

test('the spoken target reads "Set 2 of 3, 8 reps at 25 pounds"', () => {
  assert.equal(setLine(step), 'Set 2 of 3, 8 reps at 25 pounds');
  assert.equal(setLine({ ...step, load: 'body', weight: 0 }), 'Set 2 of 3, 8 reps, bodyweight');
  assert.equal(setLine({ ...step, kind: 'warmup', set: 1, of: 2 }), 'Warm-up 1 of 2, 8 reps at 25 pounds');
});

test('the screen says what the weight number means', () => {
  assert.equal(weightText({ load: 'each', weight: 25 }), '25 lb each hand');
  assert.equal(weightText({ load: 'one', weight: 35 }), '35 lb dumbbell');
  assert.equal(weightText({ load: 'bar', weight: 95 }), '95 lb on the bar');
  assert.equal(targetText(step), '8 reps × 25 lb each hand');
});

test('reps-in-reserve aims: compounds stop short, isolation may go close', () => {
  assert.equal(rirText({ ...step, rir: [1, 3] }), 'Stop with 1 to 3 left in the tank');
  assert.equal(rirText(step), 'Go close: 0 to 1 left in the tank');
  assert.match(rirText({ kind: 'warmup' }), /easy/i);
});

test('rest clock', () => {
  assert.equal(clock(90), '1:30');
  assert.equal(clock(9), '0:09');
  assert.equal(clock(0), '0:00');
});

test('every session event the page plays has a line or a sound', () => {
  const next = { ...step, set: 3, name: 'Curl' };
  assert.equal(speechFor({ type: 'heads-up', sec: 10, next }).say, '10 seconds. Next: Curl, Set 3 of 3, 8 reps at 25 pounds.');
  assert.equal(speechFor({ type: 'rest-start', sec: 90, ask: true, next, move: false }).say, 'Rest 90 seconds. How many reps were left in the tank?');
  assert.match(speechFor({ type: 'rest-start', sec: 15, ask: true, next: { ...next, name: 'Row' }, move: true }).say, /^Now Row\. Set 3 of 3/);
  assert.equal(speechFor({ type: 'tick', n: 3 }).chime, 'tick');
  assert.equal(speechFor({ type: 'go' }).chime, 'go');
  assert.match(speechFor({ type: 'set-start', step }).say, /^Curl\. Set 2 of 3, 8 reps at 25 pounds\. Go close/);
  assert.equal(speechFor({ type: 'nope' }), null);
});

test('next-time words for up, hold and maxed lifts', () => {
  const ex = { load: 'one', high: 12 };
  assert.equal(nextText({ action: 'up', from: 35, weight: 40, reps: 8 }, ex), 'Up next time: 35 lb dumbbell → 40 lb dumbbell, aim for 8 reps');
  assert.equal(nextText({ action: 'hold', from: 35, weight: 35, reps: 11, why: 'short' }, ex), 'Same weight next time (35 lb dumbbell), aim for 11 reps: not every set reached 12');
  assert.match(nextText({ action: 'hold', from: 35, weight: 35, reps: 12, why: 'too-close' }, ex), /closer to failure than planned/);
  assert.match(nextText({ action: 'max', from: 50, weight: 50, reps: 12 }, ex), /heaviest dumbbell.*15-30/);
  assert.match(nextText({ action: 'max', from: 0, weight: 0, reps: 12 }, { load: 'body', high: 12 }), /^Every set hit 12: next time slow/);
});

test('wrap-up line', () => {
  assert.equal(finishLine({ setsDone: 18, minutes: 28, upCount: 1 }), 'Workout done. 18 sets in 28 minutes. 1 lift goes up next time.');
  assert.match(finishLine({ setsDone: 4, minutes: 1, upCount: 0 }), /0 lifts go up/);
});
