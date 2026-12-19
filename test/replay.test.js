/** Tests for the replay harness: a simulated ride runs the real coach and scores it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replay, score } from '../tools/replay/replay.mjs';
import { askedWatts } from '../tools/replay/riders.mjs';

test('a quick VO2 ride replays, speaks lines and scores them', () => {
  const { lines, score: s } = replay({ persona: 'eager', plan: 'vo2', quick: true });
  assert.ok(lines.length > 5);
  assert.ok(s.spoken > 0 && s.perMin > 0);
  assert.ok(s.inBandPct >= 0 && s.inBandPct <= 100);
  assert.equal(typeof Date.now(), 'number'); // the real clock is back
  assert.ok(Date.now() > Date.UTC(2026, 0, 2));
});

test('the coach never tells a resting rider to push', () => {
  const { lines } = replay({ persona: 'lagger', plan: 'vo2', seconds: 1500 });
  const rests = [];
  let resting = false;
  for (const l of lines) {
    if (/^Rest\b|Rest\. /.test(l.text)) resting = true;
    if (/^Interval|Go\./.test(l.text)) resting = false;
    if (resting && l.spoken && /^Push/.test(l.text)) rests.push(l.text);
  }
  assert.deepEqual(rests, []);
});

test('nudge words parse into watts the rider can act on', () => {
  assert.equal(askedWatts('Push 20 watts.'), 20);
  assert.equal(askedWatts('Ease 15 watts.'), -15);
  assert.equal(askedWatts('Back in your band.'), 0);
});

test('score counts a nudge as working when the rider is back in the band within 30 s', () => {
  const zones = Array(60).fill('below');
  for (let i = 20; i < 60; i++) zones[i] = 'in';
  const s = score([{ t: 5000, text: 'Push 20 watts.', kind: 'nudge', spoken: true }], zones, 60);
  assert.equal(s.nudges, 1);
  assert.equal(s.nudgesWorkedPct, 100);
  assert.equal(s.silentOutSec, 15); // seconds 6 to 20: out of band after the nudge was said
});

test('a heart-rate nudge names the band edge; the rider sizes it from their own heart rate', () => {
  assert.equal(askedWatts('Heart rate over 160. Ease off.', 165), -12); // 5 beats over, about 2.4 W a beat
  assert.equal(askedWatts('Heart rate under 145. Pick it up.', 140), 12);
  assert.equal(askedWatts('Heart rate over 160. Ease off.').toFixed(1), '-7.2'); // no heart rate given: the smallest gap spoken for, 3 beats
});
