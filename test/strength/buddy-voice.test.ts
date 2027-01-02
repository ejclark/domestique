import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBuddyVoice } from '../../src/strength/buddy-voice.ts';

/** A speech engine wound by hand, which ends a cancelled line with "interrupted", as Chrome does. */
function engine() {
  let t = 1000; let q = [];
  const spoke = [];
  let cur = null;
  const synth = { speaking: false, pending: false, getVoices: () => [], resume() {}, speak(u: Spoken) { spoke.push(u.text); cur = u; u.onstart?.(); }, cancel() { const u = cur; cur = null; u?.onerror?.({ error: 'interrupted' }); } };
  const setTimer = (fn, ms) => { q.push({ at: t + ms, fn }); return q.length; };
  const wind = (ms) => { t += ms; const due = q.filter((x) => x.at <= t); q = q.filter((x) => x.at > t); due.forEach((x) => x.fn()); };
  const v = createBuddyVoice({ synth, Utterance: class {
  declare text: any; constructor(x) { this.text = x; } }, now: () => t, setTimer });
  return { v, spoke, wind, end: () => { const u = cur; cur = null; u?.onend?.(); }, fail: () => { const u = cur; cur = null; u?.onerror?.({ error: 'synthesis-failed' }); } };
}

test('a line can be cut mid-word, and the next one still plays', () => {
  const { v, spoke, wind, end } = engine();
  v.say('How was that one?');
  assert.equal(v.active(), true);
  v.cut();
  assert.equal(v.active(), false);
  v.say('Got it.');
  assert.deepEqual(spoke, ['How was that one?'], 'not straight after a cancel: Chrome drops it');
  wind(150);
  assert.deepEqual(spoke, ['How was that one?', 'Got it.']);
  end();
  assert.equal(v.active(), false);
});

test('a line cut while it waited to be tried again never comes back', () => {
  const { v, spoke, wind, fail } = engine();
  v.say('Rest 75.');
  fail(); // the engine failed; voice.ts will try again in 0.4 s
  v.cut();
  wind(2000);
  v.say('Got it.');
  wind(200);
  assert.equal(spoke.at(-1), 'Got it.');
  assert.equal(spoke.filter((s) => s === 'Rest 75.').length, 1);
});

test('a line whose end never arrives does not leave the buddy mute', () => {
  const { v, wind } = engine();
  v.say('Go.');
  wind(60000);
  assert.equal(v.active(), false);
});
