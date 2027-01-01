/**
 * Eric rode three times on Dec 21 with nobody listening: "the mic still doesn't seem to be hot". The screen knew each
 * time and the coach never said so. The rider's question: is anyone listening, and if not, what do I do?
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { RideMic, OFF_SAID, PRACTICE_SAID, DEAF_SAID, HEAR_AGAIN, NOTHING_SAID } from '../../src/mic-watch.ts';

/** Ride seconds, asked every 2 s; what was said and when. */
function ride(m, secs, { states = () => [], on = () => true, wordsAt = () => -Infinity, asked = (s) => s >= 16 }: { states?: (...a: any[]) => any; on?: (...a: any[]) => any; wordsAt?: (...a: any[]) => any; asked?: any } = {}) {
  const said = [];
  for (let s = 0; s < secs; s++) {
    for (const st of states(s)) m.state(st, s * 1000);
    const t = s % 2 ? null : m.next(s * 1000, { on: on(s), wordsAt: wordsAt(s), asked: asked(s) });
    if (t) { m.spoke(t); said.push([s, t]); }
  }
  return said;
}
const begin = (o = {}) => { const m = new RideMic(); m.start(0, o); m.opened(0); return m; };

test('a ride that starts with the mic off says so once, and what to tap', () => {
  assert.deepEqual(ride(begin({ off: true }), 120, { on: () => false }), [[6, OFF_SAID]]);
  assert.deepEqual(ride(begin({ practice: true }), 120, { on: () => false }), [[6, PRACTICE_SAID]]);
  assert.match(OFF_SAID, /microphone at the top/);
});

test('turned on in time, it says nothing about being off; turned off mid-ride, it does not nag', () => {
  assert.deepEqual(ride(begin({ off: true }), 40, { on: () => true, states: (s) => (s === 1 ? ['listening'] : []) }), []);
  assert.deepEqual(ride(begin(), 40, { on: (s) => s < 5, states: (s) => (s === 1 ? ['listening'] : []) }), []);
});

test('a mic another app holds is said aloud, and so is hearing again; twice a ride at most', () => {
  // Chrome says "listening" before each failure
  const busy = (s) => (s < 40 ? (s % 5 ? [] : ['listening', 'no-mic']) : s === 40 ? ['listening'] : []);
  assert.deepEqual(ride(begin(), 60, { states: busy }), [[10, `${DEAF_SAID['no-mic']} I'll keep trying.`], [44, HEAR_AGAIN]]);
  const flaky = (s) => (s % 40 === 0 ? ['offline'] : s % 40 === 20 ? ['listening'] : []);
  assert.equal(ride(begin(), 400, { states: flaky, wordsAt: () => 1 }).filter(([, t]) => t !== HEAR_AGAIN).length, 2);
});

test('on a call Android sends silence, not an error: a question asked and not one word gets one line', () => {
  const listening = (s) => (s === 1 ? ['listening'] : []);
  assert.deepEqual(ride(begin(), 300, { states: listening }), [[60, NOTHING_SAID]]);
  assert.deepEqual(ride(begin(), 300, { states: listening, wordsAt: (s) => (s >= 30 ? 30000 : -Infinity) }), [], 'any words, a class too, mean it hears');
  assert.deepEqual(ride(begin(), 300, { states: listening, asked: () => false }), [], 'nothing was asked yet');
});

test('a short drop is not worth a line', () => {
  assert.deepEqual(ride(begin(), 90, { wordsAt: () => 1, states: (s) => (s === 1 ? ['listening'] : s === 30 ? ['offline'] : s === 32 ? ['listening'] : []) }), []);
});
