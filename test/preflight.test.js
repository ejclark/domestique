/** Preflight checks: a sensor counts as ready only once real numbers arrive. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkState, rowView, readiness, baseText, STALE_MS, QUIET_MS } from '../src/preflight.js';

const now = 100_000;

test('a sensor that never connected is off; no Bluetooth says so', () => {
  assert.equal(checkState({ status: 'off', now }), 'off');
  assert.equal(checkState({ now }), 'off');
  assert.equal(checkState({ status: 'connected', now, bluetooth: false }), 'nobt');
});

test('paired but silent: waiting at first, then quiet (the forgotten strap)', () => {
  assert.equal(checkState({ status: 'connected', connectedAt: now - 1000, now }), 'waiting');
  assert.equal(checkState({ status: 'connected', connectedAt: now - QUIET_MS - 1, now }), 'quiet');
});

test('live only while readings are fresh', () => {
  assert.equal(checkState({ status: 'connected', connectedAt: now - 60_000, lastAt: now - 1000, now }), 'live');
  assert.equal(checkState({ status: 'connected', connectedAt: now - 60_000, lastAt: now - STALE_MS - 1, now }), 'quiet');
});

test('drops and retries read as connecting', () => {
  for (const status of ['connecting', 'dropped', 'retrying']) assert.equal(checkState({ status, now }), 'connecting');
});

test('row text: live shows the reading; a quiet strap says what to do', () => {
  assert.deepEqual(rowView('hr', 'live', { value: '142 bpm', device: 'HRM-Pro' }), { value: '142 bpm', hint: 'HRM-Pro', tone: 'ok' });
  const quiet = rowView('hr', 'quiet');
  assert.equal(quiet.tone, 'bad');
  assert.match(quiet.hint, /Wet the pads/);
  assert.equal(rowView('speed', 'off').tone, 'idle'); // optional: never nags
  assert.equal(rowView('power', 'waiting').tone, 'warn');
});

test('Start names what is missing', () => {
  assert.deepEqual(readiness({ hr: 'live', power: 'live', speed: 'off' }), { ready: true, missing: [], start: 'Start ride', summary: 'All set. Ride.' });
  const noHr = readiness({ hr: 'off', power: 'live', speed: 'off' });
  assert.equal(noHr.start, 'Start without heart rate');
  assert.equal(noHr.summary, '1 of 2 ready');
  assert.equal(readiness({ hr: 'quiet', power: 'live' }).summary, 'Heart rate strap: no numbers');
  assert.equal(readiness({ hr: 'off', power: 'off' }).start, 'Start without sensors');
});

test('baseline line under the workout picker', () => {
  assert.equal(baseText('250', '185'), 'FTP 250 W · max HR 185. Load 100 is an hour at FTP. Change in Settings');
  assert.equal(baseText('', ''), 'Set FTP and max heart rate in Settings');
});
