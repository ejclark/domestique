/**
 * Z4 start-screen clarity: a new rider's questions about the practice paths
 * and the start buttons, each with its answer key, written before the build.
 *
 * Rider: holding the phone for the first time at a demo, no sensors.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startScreen, settingsScreen } from '../../tools/ux-eval/screens.mjs';
import { readiness, rowView } from '../../src/preflight.js';
import { goLine } from '../../src/start-steps.js';
import { PLANS } from '../../src/plan.js';
import { RideStats } from '../../src/metrics.js';
import { shouldKeep } from '../../src/history.js';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const newRider = () => startScreen({ profile: 'new' }).screen;

test('Q1 "Which do I tap first to see it?" Show me a ride comes before Simulate, which is not in the brand bar', () => {
  assert.ok(html.indexOf('id="show-ride"') < html.indexOf('id="sim"'), 'Show me first');
  const bar = html.slice(html.indexOf('<header class="brandbar'), html.indexOf('</header>', html.indexOf('<header class="brandbar')));
  assert.doesNotMatch(bar, /id="sim"/);
  const screen = newRider();
  assert.ok(screen.indexOf('Show me a ride') < screen.indexOf('Simulate'));
});

test('Q2 "How is Simulate different from Show me a ride?" Each is named by what it does', () => {
  const screen = newRider();
  // Show me: a guided ride that plays itself; Simulate: pick any workout and watch it
  assert.match(screen, /Show me a ride[^\n]*guided/i);
  assert.match(screen, /\[button: Simulate any workout\]/);
  assert.match(screen, /pick (any|a) workout/i);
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

test('Q4 "No sensors and an iPhone: how do I see a ride?" Step 1 and the Unavailable hint point to Show me a ride', () => {
  assert.match(readiness({ hr: 'off', power: 'off', speed: 'off' }).summary, /Show me a ride/);
  assert.match(rowView('hr', 'nobt').hint, /Show me a ride/);
});

test('Q5 "How do I set Steady\'s effort before I start?" (start-03) Step 3 names Settings, Band', () => {
  const line = goLine({ plan: PLANS.steady, mode: 'power', ftp: 200, maxHr: 190, own: { power: true, hr: true }, band: { low: 140, high: 170 } });
  assert.match(line, /Settings/);
  assert.match(line, /Band/);
  assert.match(line, /before you start/);
});

test('Q6 "Does my new FTP save by itself?" (set-01) Settings says it saves when you leave the box', () => {
  const screen = settingsScreen({ profile: 'new' }).screen;
  assert.match(screen, /FTP \[[^\n]*\n[^\n]*[Ss]aved on this phone/);
});
