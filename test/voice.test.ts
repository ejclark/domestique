/** The voice queue's edges (voice.ts createSpeaker): priorities, waits, the lost end event, retry. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSpeaker, PRIORITY, WAIT_MS, AFTER_CANCEL_MS, STALL_MS } from '../src/voice.ts';
import { KINDS, speechMs } from '../src/director.ts';
import { rig } from './fixtures/speech.mts';
import { impossible, isReading, SILENT_MS } from '../src/sensors.ts';

test('priorities match the director\'s kinds, and the waits are pinned', () => {
  for (const k of Object.keys(KINDS)) assert.equal(PRIORITY[k], KINDS[k].p, k);
  assert.deepEqual(WAIT_MS, { 3: 30000, 2: 6000, 1: 0 });
  assert.equal(AFTER_CANCEL_MS, 120);
  assert.equal(STALL_MS, 5000);
  assert.equal(SILENT_MS, 5000);
});

test('a nudge waits exactly 6 s and no longer', () => {
  for (const [wait, heard] of [[6000, true], [6001, false]]) {
    const { synth, speaker, advance } = rig();
    speaker.say('Go.', PRIORITY.step);
    synth.start();
    speaker.say('Push 10 watts.', PRIORITY.nudge);
    advance(wait);
    synth.finish();
    assert.equal(synth.log.includes('Push 10 watts.'), heard, `${wait} ms`);
  }
});

test('a routine line never waits behind another, even an equal one', () => {
  const { synth, speaker, events } = rig();
  speaker.say('Heart rate 150.', PRIORITY.info);
  synth.start();
  speaker.say('Cadence 90.', PRIORITY.info);
  synth.finish();
  assert.deepEqual(synth.log, ['Heart rate 150.']);
  assert.ok(events.some((e) => e.type === 'speech-skipped'));
});

test('waiting lines play highest first, then oldest first', () => {
  const { synth, speaker, advance } = rig();
  speaker.say('Go.', PRIORITY.step);
  synth.start();
  speaker.say('Push 10 watts.', PRIORITY.nudge);
  advance(100);
  speaker.say('Ease 5 watts.', PRIORITY.nudge);
  speaker.say('Lap 2.', PRIORITY.step);
  synth.finish();
  synth.finish();
  synth.finish();
  assert.deepEqual(synth.log, ['Go.', 'Lap 2.', 'Push 10 watts.', 'Ease 5 watts.']);
});

test('a step cutting in drops the lower lines still waiting', () => {
  const { synth, speaker, advance } = rig();
  speaker.say('Push 10 watts.', PRIORITY.nudge);
  synth.start();
  speaker.say('Ease 5 watts.', PRIORITY.nudge); // waits behind the nudge
  speaker.say('Go.', PRIORITY.step);
  advance(AFTER_CANCEL_MS);
  synth.start();
  synth.finish();
  assert.deepEqual(synth.log, ['Push 10 watts.', 'Go.']);
});

test('the step that cut in waits the full gap after cancel() before it speaks', () => {
  const { synth, speaker, advance } = rig();
  speaker.say('Heart rate 150.', PRIORITY.info);
  synth.start();
  speaker.say('Go.', PRIORITY.step);
  advance(AFTER_CANCEL_MS - 1);
  assert.deepEqual(synth.log, ['Heart rate 150.']);
  advance(1);
  assert.deepEqual(synth.log, ['Heart rate 150.', 'Go.']);
});

test('a line whose end event never came frees the voice once well overdue', () => {
  const text = 'Go. 212 to 240 watts.';
  const limit = 2 * speechMs(text) + 3000;
  for (const [after, freed] of [[limit, false], [limit + 1, true]]) {
    const { synth, speaker, advance } = rig();
    speaker.say(text, PRIORITY.step);
    synth.start();
    advance(after);
    speaker.say('Lap 2.', PRIORITY.step);
    assert.equal(synth.log.includes('Lap 2.'), freed, `${after} ms`);
  }
});

test('a stall only counts for a line that never started', () => {
  const { synth, speaker, health, advance } = rig();
  speaker.say('Go.', PRIORITY.step);
  synth.start();
  advance(STALL_MS + 1);
  assert.deepEqual(health, ['ok']);
});

test('each line that never starts is named, also once the voice is known to be failing', () => {
  const { speaker, events, advance } = rig();
  for (const text of ['Go.', 'You are at 212 watts.']) { speaker.say(text, PRIORITY.step); advance(STALL_MS + 400); }
  assert.deepEqual(events.filter((e) => e.type === 'speech-never').map((e) => e.text), ['Go.', 'You are at 212 watts.']);
});

test('a line waiting behind one that never starts is named with it', () => {
  const { speaker, events, advance } = rig();
  speaker.say('Rest.', PRIORITY.step); advance(4000); speaker.say('You are at 212 watts.', PRIORITY.step); advance(1100);
  assert.deepEqual(events.filter((e) => e.type === 'speech-never').map((e) => e.text), ['Rest.', 'You are at 212 watts.']);
});

test('a line cut off before it started is named too when the voice had a second to start it', () => {
  for (const [ms, named] of [[900, []], [1100, ['You are at 212 watts.']]]) {
    const { speaker, events, advance } = rig();
    speaker.say('You are at 212 watts.', PRIORITY.info); advance(ms); speaker.say('Go.', PRIORITY.step);
    assert.deepEqual(events.filter((e) => e.type === 'speech-never').map((e) => e.text), named, `${ms} ms`);
  }
});

test('voice failures are logged; a working voice is not', () => {
  const { synth, speaker, events } = rig();
  speaker.say('Go.', PRIORITY.step);
  synth.start();
  assert.ok(!events.some((e) => e.type.startsWith('voice-')));
  synth.fail('audio-busy');
  speaker.say('Lap 2.', PRIORITY.step);
  synth.fail('audio-busy');
  assert.deepEqual(events.filter((e) => e.type.startsWith('voice-')).map((e) => [e.type, e.error]), [['voice-failed', 'audio-busy']]);
});

test('retry clears a stuck engine only when something is queued in it', () => {
  const { synth, speaker } = rig();
  speaker.retry('Voice check.');
  assert.equal(synth.cancels, 0);
  speaker.retry('Voice check.');
  assert.equal(synth.cancels, 1);
});

test('no Utterance (or no engine) is unsupported, for say and retry', () => {
  for (const o of [{ Utterance: undefined }, { synth: null }]) {
    const health = [];
    const s = createSpeaker({ synth: { speak() {}, cancel() {} }, Utterance: function U() {}, report() {}, onHealth: (h) => health.push(h), ...o });
    s.say('Go.', PRIORITY.step);
    assert.deepEqual(health, ['unsupported']);
    const h2 = [];
    createSpeaker({ synth: { speak() {}, cancel() {} }, Utterance: function U() {}, onHealth: (h) => h2.push(h), ...o }).retry('Voice check.');
    assert.deepEqual(h2, ['unsupported']);
  }
});

test('a reading is a real number: a strap off the skin (0 bpm) is not one', () => {
  assert.equal(isReading('hr', { bpm: 1 }), true);
  assert.equal(isReading('hr', { bpm: 0 }), false);
  assert.equal(isReading('power', { watts: 0 }), true);
  assert.equal(isReading('power', { watts: null }), false);
  assert.equal(isReading('speed', { wheel: { revs: 1 } }), true);
  assert.equal(isReading('speed', { wheel: null }), false);
  for (const [kind, d, no] of [['hr', { bpm: 215 }, false], ['hr', { bpm: 255 }, true], ['power', { watts: 1900 }, false], ['power', { watts: 4000 }, true], ['speed', { wheel: null }, false]] as const) assert.equal(impossible(kind, d), no, JSON.stringify(d));
});
