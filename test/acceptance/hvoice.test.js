/**
 * hvoice (issue #4): the rider's questions about the two channels the coach
 * is built on, voice and a screen that stays awake, and about a sensor that
 * goes quiet mid-ride. Each answer key was written before the fix
 * (LESSONS.md). Findings H6 and H7 in heuristic-review.md, plus the held-out
 * writer's power meter that went silent mid-interval under "All clear".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSpeaker, PRIORITY } from '../../src/voice.js';
import { holdWakeLock, releaseWakeLock } from '../../src/wake.js';
import { platformNotes } from '../../src/platform-note.js';
import { SensorWatch, SILENT_MS } from '../../src/sensors.js';
import { watchItems, lossLine } from '../../src/spotlight.js';
import { rig } from '../fixtures/speech.mjs';

const STEP = 'Go. 212 to 240 watts for 3 minutes.';

test('Q (H7): A status line comes while the coach is giving me the next step. Do I hear the whole step?', () => {
  const { synth, speaker } = rig();
  speaker.say(STEP, PRIORITY.step);
  synth.start();
  speaker.say('Heart rate 150. 220 watts.', PRIORITY.info);
  speaker.say('Push 10 watts.', PRIORITY.nudge);
  assert.equal(synth.cancels, 0, 'nothing cuts the step');
  assert.deepEqual(synth.log, [STEP]);
});

test('Q (H7): A nudge comes during the step. Does it wait, then play once the step ends?', () => {
  const { synth, speaker, advance } = rig();
  speaker.say(STEP, PRIORITY.step);
  synth.start();
  speaker.say('Push 10 watts.', PRIORITY.nudge);
  advance(2000);
  synth.finish();
  assert.deepEqual(synth.log, [STEP, 'Push 10 watts.']);
});

test('Q (H7): A routine line that waited too long is stale. Is it dropped rather than played late?', () => {
  const { synth, speaker, advance } = rig();
  speaker.say(STEP, PRIORITY.step);
  synth.start();
  speaker.say('Heart rate 150. 220 watts.', PRIORITY.info); // routine: never waits
  speaker.say('Push 10 watts.', PRIORITY.nudge);
  advance(6001); // a nudge older than 6 s no longer fits what the rider is doing
  synth.finish();
  assert.deepEqual(synth.log, [STEP]);
});

test('Q (H7): Two step lines back to back (a lap, then the next interval). Do I hear both, whole?', () => {
  const { synth, speaker } = rig();
  speaker.say('Lap 2. 4 minutes, 205 watts.', PRIORITY.step);
  synth.start();
  speaker.say(STEP, PRIORITY.step);
  assert.equal(synth.cancels, 0);
  synth.finish();
  assert.deepEqual(synth.log, ['Lap 2. 4 minutes, 205 watts.', STEP]);
});

test('Q (H7): A step change comes while a status line plays. Does the step cut in and still play?', () => {
  const { synth, speaker, advance } = rig();
  speaker.say('Heart rate 150. 220 watts.', PRIORITY.info);
  synth.start();
  speaker.say(STEP, PRIORITY.step);
  assert.equal(synth.cancels, 1, 'the routine line gives way');
  advance(150); // Chrome on Android can drop a speak() issued straight after cancel()
  assert.deepEqual(synth.log, ['Heart rate 150. 220 watts.', STEP]);
});

test('Q (H6): The voice fails mid-ride. Does the screen tell me, and how to fix it?', () => {
  const { synth, speaker, health } = rig();
  speaker.say(STEP, PRIORITY.step);
  synth.fail('synthesis-failed');
  assert.equal(health.at(-1), 'failed');
  const notes = platformNotes({ voice: 'failed', wake: 'ok', riding: true });
  assert.deepEqual(notes.map((n) => [n.text, n.action]), [['Voice is off: tap to retry', 'voice']]);
});

test('Q (H6): A line I cut off myself (a step cut in) is not a voice failure', () => {
  const { synth, speaker, health } = rig();
  speaker.say('Heart rate 150. 220 watts.', PRIORITY.info);
  synth.start();
  speaker.say(STEP, PRIORITY.step); // the cut raises "interrupted"
  assert.ok(!health.includes('failed'));
});

test('Q (H6): A line that never starts (Chrome dropped it, or no tap yet) shows the voice note within 5 s', () => {
  const { speaker, health, advance } = rig();
  speaker.say(STEP, PRIORITY.step);
  advance(4999);
  assert.ok(!health.includes('failed'));
  advance(1);
  assert.equal(health.at(-1), 'failed');
});

test('Q (H6): Once the voice plays again, does the note go away?', () => {
  const { synth, speaker, health } = rig();
  speaker.say(STEP, PRIORITY.step);
  synth.fail('audio-busy');
  speaker.retry('Voice check.');
  synth.start();
  assert.equal(health.at(-1), 'ok');
  assert.deepEqual(platformNotes({ voice: 'ok', wake: 'ok', riding: true }), []);
});

test('Q (H6): No speech in this browser at all. Am I told to watch the screen?', () => {
  const health = [];
  createSpeaker({ synth: null, report() {}, onHealth: (h) => health.push(h) }).say(STEP, PRIORITY.step);
  assert.equal(health.at(-1), 'unsupported');
  assert.deepEqual(platformNotes({ voice: 'unsupported', wake: 'ok', riding: false }).map((n) => [n.text, n.action]), [['No voice in this browser: watch the screen', null]]);
});

test('Q (H6): The screen can\'t be kept awake. Am I told, mid-ride, and what to do?', async () => {
  const seen = [];
  const nav = { wakeLock: { request: async () => { throw new Error('NotAllowedError'); } } };
  await holdWakeLock(() => true, () => {}, { nav, onHealth: (h) => seen.push(h) });
  assert.equal(seen.at(-1), 'failed');
  assert.deepEqual(platformNotes({ voice: 'ok', wake: 'failed', riding: true }).map((n) => [n.text, n.action]), [['Screen may sleep: tap to retry', 'wake']]);
  assert.deepEqual(platformNotes({ voice: 'ok', wake: 'failed', riding: false }), [], 'only matters during a ride');
});

test('Q (H6): A phone with no screen-awake support. Am I told the setting to change?', async () => {
  const seen = [];
  await holdWakeLock(() => true, () => {}, { nav: {}, onHealth: (h) => seen.push(h) });
  assert.equal(seen.at(-1), 'unsupported');
  assert.deepEqual(platformNotes({ voice: 'ok', wake: 'unsupported', riding: true }).map((n) => n.text), ['Screen may sleep: turn off auto-lock in phone Settings']);
});

test('Q (H6): The lock is dropped while I\'m looking (battery saver). Am I told; and not when I end the ride?', async () => {
  const seen = [];
  const listeners = {};
  const lock = { addEventListener: (k, fn) => (listeners[k] = fn), release() { listeners.release?.(); } };
  const nav = { wakeLock: { request: async () => lock } };
  const doc = { visibilityState: 'visible' };
  await holdWakeLock(() => true, () => {}, { nav, doc, onHealth: (h) => seen.push(h) });
  assert.equal(seen.at(-1), 'ok');
  listeners.release();
  assert.equal(seen.at(-1), 'failed');
  await holdWakeLock(() => true, () => {}, { nav, doc, onHealth: (h) => seen.push(h) });
  releaseWakeLock(); // the rider ended the ride
  assert.equal(seen.at(-1), 'ok');
});

test('Q (held-out): My power meter goes silent mid-interval, coached by power. What does the screen say?', () => {
  const w = new SensorWatch();
  for (let t = 0; t <= 10000; t += 1000) w.seen('power', t);
  w.seen('hr', 10000 + SILENT_MS - 1); // the strap is still sending
  assert.deepEqual(w.check(10000 + SILENT_MS - 1), [], 'one missed second is a glitch');
  assert.deepEqual(w.check(10000 + SILENT_MS), [{ kind: 'power', change: 'lost' }]);
  const items = watchItems({ live: { hr: 150, watts: null, rpm: null, leftPct: null }, snap: {}, mode: 'power', zone: null, phase: 'rolling', lost: w.lostKinds(), planned: true });
  // plain words: what's gone and what to ride by now (F-2); amber, the act-now colour
  assert.equal(items[0].text, 'No power signal: keep the effort by feel, same effort as before');
  assert.equal(items[0].tone, 'warn');
  assert.equal(items[0].act, true);
  assert.equal(items[0].target, 'tile-watts');
});

test('Q (held-out): ...and what do I hear, and what does the coach fall back to?', () => {
  assert.equal(lossLine('power', 'lost', { mode: 'power', planned: true }).say, 'Keep riding, power signal lost. Keep the effort by feel now: the same effort as the last few minutes. Steps still change on time.');
  assert.equal(lossLine('power', 'lost', { mode: 'power', planned: false }).say, 'Keep riding, power signal lost. Keep the effort by feel now: the same effort as the last few minutes.');
  assert.equal(lossLine('power', 'lost', { mode: 'power', planned: true }).kind, 'step', 'never dropped behind a routine line');
  assert.equal(lossLine('power', 'lost', { mode: 'hr', planned: true }).say, 'Power signal lost. Heart rate still leads; ride on.');
  assert.equal(lossLine('hr', 'lost', { mode: 'power', planned: true }).say, 'Heart rate signal lost. Power still leads; ride on.');
  assert.equal(lossLine('hr', 'lost', { mode: 'hr', planned: true }).say, 'Keep riding, heart rate signal lost. Ride by feel now: the same effort as the last few minutes. Steps still change on time.');
  assert.equal(lossLine('power', 'back', { mode: 'power', planned: true }).say, 'Power back. Coaching resumes.');
  assert.equal(lossLine('hr', 'back', { mode: 'power', planned: true }).say, 'Heart rate back.');
});

test('Q (held-out): The power meter comes back. Does the screen clear and the coach say so once?', () => {
  const w = new SensorWatch();
  w.seen('power', 0);
  w.check(SILENT_MS);
  w.seen('power', 9000);
  assert.deepEqual(w.check(9000), [{ kind: 'power', change: 'back' }]);
  assert.deepEqual(w.check(9500), []);
  assert.deepEqual(w.lostKinds(), []);
});

test('Q (held-out): A heart rate strap that stops sending: is the last number still shown as if live?', () => {
  const w = new SensorWatch();
  w.seen('hr', 0);
  assert.equal(w.lost('hr', 4000), false);
  assert.equal(w.lost('hr', SILENT_MS), true, 'the app blanks heart rate rather than freeze it');
  assert.equal(w.lost('speed', 60000), false, 'a sensor never seen this session is not lost');
});
