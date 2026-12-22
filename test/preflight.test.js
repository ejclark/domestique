/** Preflight checks: a sensor counts as ready only once real numbers arrive. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkState, rowView, readiness, numbersLine, ownNumbers, STALE_MS, QUIET_MS } from '../src/preflight.js';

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

test('drops read as connecting; one that is looked for says so', () => {
  assert.equal(checkState({ status: 'retrying', now }), 'looking');
  for (const status of ['connecting', 'dropped']) assert.equal(checkState({ status, now }), 'connecting');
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
  assert.equal(noHr.start, 'Start with power only'); // F-61: no strap connected, so the button says what the ride uses
  assert.equal(readiness({ hr: 'connecting', power: 'live' }).start, 'Start without heart rate \u00b7 Strap not reading: wet the pads, then tap Heart rate strap');
  assert.equal(readiness({ hr: 'live', power: 'quiet' }).start, 'Start without power \u00b7 Pedals asleep: spin the cranks to wake them');
  assert.equal(noHr.summary, 'Ready with power only'); // F-71: the head says what the button says
  assert.equal(readiness({ hr: 'connecting', power: 'live' }).summary, '1 of 2 ready');
  assert.equal(readiness({ hr: 'quiet', power: 'live' }).summary, 'Heart rate strap: no numbers');
  assert.equal(readiness({ hr: 'off', power: 'off' }).start, 'Start without sensors \u00b7 clock and voice cues only, not saved');
});

test('numbers line under the workout picker: theirs, guesses, or one of each', () => {
  assert.equal(numbersLine({ ftp: '250', maxHr: '185', own: { power: true, hr: true } }), 'Your numbers: FTP 250 W, max heart rate 185. Load 100 is an hour at FTP.');
  const mixed = numbersLine({ ftp: '250', maxHr: '190', own: { power: true, hr: false } });
  assert.match(mixed, /^FTP 250 W, max heart rate 190 \(a starting guess\)\./);
  assert.doesNotMatch(mixed, /Don't know yours/);
  assert.match(mixed, /Heart-rate zones come from max heart rate\./);
  assert.match(numbersLine({ ftp: '200', maxHr: '185', own: { power: false, hr: true } }), /^FTP 200 W \(a starting guess\), max heart rate 185\. FTP is/);
});

test('bad saved settings read as nothing set', () => {
  assert.deepEqual(ownNumbers({ getItem: () => '{bad' }), { power: false, hr: false });
});
