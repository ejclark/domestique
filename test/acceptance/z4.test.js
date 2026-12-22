/**
 * Z4 start-screen clarity: a new rider's questions about the practice paths
 * and the start buttons, each with its answer key, written before the build.
 *
 * Rider: holding the phone for the first time at a demo, no sensors.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startScreen, settingsScreen } from '../../tools/ux-eval/screens.mjs';
import { readiness, rowView } from '../../src/preflight.js';
import { RideStats } from '../../src/metrics.js';
import { shouldKeep } from '../../src/history.js';

const newRider = () => startScreen({ profile: 'new' }).screen;

test('Q1 "Which do I tap first to see it?" Show me a ride is the first answer, says it is guided, and that nothing is saved', () => {
  const screen = newRider();
  assert.ok(screen.indexOf('Show me a ride') < screen.indexOf('Set up my bike'));
  assert.match(screen, /Show me a ride[^\n]*guided/i);
  assert.match(screen, /not saved to your history/i);
});

test('Q3 "What do I get if I start without sensors?" (start-01) A clock and voice cues, not saved', () => {
  const r = readiness({ hr: 'off', power: 'off', speed: 'off' });
  assert.match(r.start, /^Start without sensors/);
  assert.match(r.start, /clock/);
  assert.match(r.start, /voice cues/);
  assert.match(r.start, /not saved/);
  // the truth behind "not saved": a ride with no readings never counts as moving
  const stats = new RideStats();
  for (let i = 0; i < 180; i++) stats.add({ t: i * 1000, hr: null, watts: null, rpm: null });
  assert.equal(shouldKeep({ demo: false, movingMs: stats.snapshot ? stats.snapshot().movingMs : stats.movingMs }), false);
  // one sensor missing still rides on the other: no promise of "not saved" there
  assert.doesNotMatch(readiness({ hr: 'live', power: 'off' }).start, /not saved/);
  // once setting up (ADR 0012: a first visit asks first), with nothing connected
  assert.match(startScreen({ profile: 'new', entry: 'setup' }).screen, /\[button: Start without sensors · clock and voice cues/);
});

test('Q4 "No sensors and an iPhone: how do I see a ride?" The preflight and the Unavailable hint point to the demo', () => {
  assert.match(readiness({ hr: 'off', power: 'off', speed: 'off' }).summary, /See a demo/);
  assert.match(rowView('hr', 'nobt').hint, /demo/);
});

test('Q6 "Does my new FTP save by itself?" (set-01) Settings says it saves when you leave the box', () => {
  const screen = settingsScreen({ profile: 'new' }).screen;
  assert.match(screen, /FTP \[[^\n]*\n[^\n]*[Ss]aved on this phone/);
});
