import { test } from 'node:test';
import assert from 'node:assert/strict';
import { danger, isJustTired, stuckLine } from '../../src/strength/buddy-safety.js';
import { Echo } from '../../src/strength/buddy-echo.js';
import { formCue } from '../../src/strength/buddy-words.js';
import { EXERCISES } from '../../src/strength/library.js';
import { readBuddy, SCHEMA } from '../../src/strength/buddy-claude.js';
import { readReply } from '../../src/talk-claude.js';

const each = (lines, want, o) => { for (const t of lines) assert.equal(danger(t, o), want, t); };

test('feeling unwell and pain are caught in the ways people say them', () => {
  each(['my chest hurts', 'I feel dizzy', "I'm getting lightheaded", "I can't breathe", 'I think I am about to faint'], 'unwell');
  each(['my knee hurts', 'ow', 'I felt a sharp pain', 'my lower back is killing me', 'I think I pulled something', 'something popped', 'that really hurts', 'pain in my elbow'], 'pain');
});

test('stuck counts while lifting; a failed rep counts any time', () => {
  each(["I'm stuck", "I can't get it up", 'dropped it', 'help'], 'stuck', { lifting: true });
  each(["I'm stuck on what to cook", 'you dropped the weight on me', "I can't get it off my mind"], null);
  each(['I failed the last rep', 'failed', 'missed the last rep'], 'stuck');
});

test('no false alarm from ruling it out, a burn, or complaining about the app', () => {
  each(['no pain at all', "it doesn't hurt", 'my legs are burning', "that's sore but no pain", 'loading the bar is a real pain when the clock is running', "it's a pain to change the plates", 'that was a pain in the ass', 'two left', 'I never failed'], null);
});

test('"just tired" and "not a joint" clear it', () => {
  for (const t of ["it's just tired", 'no', "I'm fine", 'not sharp', 'only muscle']) assert.equal(isJustTired(t), true, t);
  for (const t of ['yes', "it's sharp", 'in the joint']) assert.equal(isJustTired(t), false, t);
});

test('stuck: the way out comes from the lift\'s own card', () => {
  assert.match(stuckLine('ohp'), /^Lower to your shoulders, then your thighs\./);
  assert.match(stuckLine('curl'), /^Put it down, any way that is safe\./);
});

test('echo: only the buddy\'s own words go, and a short answer that borrows one of its words stays', () => {
  let t = 0;
  const e = new Echo({ now: () => t });
  e.said('How was that one? How many left in the tank?');
  assert.equal(e.strip('how many left in the tank about two I think', { over: true }), 'about two I think');
  assert.equal(e.strip('how many left', { over: true }), '');
  assert.equal(e.strip('two left', { over: true }), 'two left');
  t = 60000;
  assert.equal(e.strip('how many left in the tank', { over: false }), 'how many left in the tank', 'later on it is a question');
});

test('every lift has one short cue for a voice: no symbols, no leftovers', () => {
  for (const ex of Object.keys(EXERCISES)) for (const n of [1, 2]) {
    const c = formCue(ex, n);
    if (!c) continue;
    assert.ok(c.split(' ').length <= 14, `${ex}: ${c}`);
    assert.doesNotMatch(c, /[°½×(;:]|\blb\b/, `${ex}: ${c}`);
  }
});

test('Claude\'s answer survives the ride coach\'s reader, and anything out of bounds is dropped', () => {
  const raw = { say: 'Two left \u2014 fair.', sets: [{ n: 1, reps: 9, left: 2 }, { n: 0, reps: 9, left: 1 }, { n: 2, reps: 900, left: null }], weight: 'double', act: 'explode', feedback: 'yes' };
  const { text } = readReply({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(raw) }] });
  assert.deepEqual(readBuddy(text), { say: 'Two left, fair.', sets: [{ n: 1, reps: 9, left: 2 }], weight: 'same', act: 'none', feedback: false });
  assert.equal(readBuddy('{"say":"cut sho'), null);
  assert.equal(readBuddy('just words'), null);
  const keys = JSON.stringify(SCHEMA).match(/"(\w+)":\{/g).join();
  assert.doesNotMatch(keys, /_/, 'the reader strips underscores');
});
