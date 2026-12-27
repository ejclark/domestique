/**
 * Polish round (issue #4): small things blind riders flagged. Rider
 * questions and answer keys first; they read the screen text the blind
 * riders get (tools/ux-eval/screens.mjs) or the page's own pure functions.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { liveScreen, summaryScreen } from '../../tools/ux-eval/screens.mjs';
import { PLANS } from '../../src/plan.js';
import { cardLen } from '../../src/start-steps.js';
import { nextLine } from '../../src/instructions.js';

const bank = JSON.parse(readFileSync(new URL('../ux/tasks.json', import.meta.url), 'utf8'));
const task = (id) => bank.tasks.find((t) => t.id === id);

test('Q (start-05): is 5 × 3 VO2 harder overall than 3 × 8 threshold? A: each card shows its planned load, so they compare', () => {
  for (const [key, plan] of Object.entries(PLANS)) {
    if (!plan.steps.length) assert.equal(cardLen(plan.steps), 'Any length', key);
    else assert.match(cardLen(plan.steps), /^\d+ min · load \d+$/, key);
  }
  const load = (k) => Number(cardLen(PLANS[k].steps).match(/load (\d+)/)[1]);
  // worked from plan.js: the mean of each step's band, squared, times its hours, x100 (an hour at FTP is 100)
  assert.equal(load('vo2'), 48);
  assert.equal(load('threshold'), 55);
  assert.ok(load('tempo') < load('sweetspot'), 'easier workouts plan less load');
});

test('Q (live-04): what happens next? The next line names the step once, not "Next · Next"', () => {
  const { screen } = liveScreen(task('live-04').state);
  assert.doesNotMatch(screen, /Next: Next\b/);
  assert.match(screen, /Next: Rest · 3 min under 110 W/);
  assert.equal(nextLine(null, 5, 'power', 200), 'Finish');
});

test('Q (live-07): a rest says one target everywhere in the workout panel and voice: under 110 W', () => {
  const four = liveScreen(task('live-04').state);
  assert.match(four.heard.join(' '), /Rest in 10 seconds\./, 'the heads-up says a rest is near, and leaves its ceiling to the rest');
  const seven = liveScreen(task('live-07').state).screen;
  assert.match(seven, /Rest {3}Under 110 W/);
  const panel = seven.slice(seven.indexOf('[Workout panel]'), seven.indexOf('[Main panel]'));
  assert.doesNotMatch(panel, /80–110/, 'no second way of saying the rest target in the panel');
  // an interval still has a band (too easy is a miss there)
  assert.match(nextLine({ kind: 'work', rep: 2, ms: 180000 }, 5, 'power', 200), /^Interval 2 of 5 · 3 min at \d+–\d+ W$/);
  assert.match(nextLine({ kind: 'rest', rep: 1, ms: 180000 }, 5, 'hr', 190, 34000), /^Rest in 0:34 · under \d+ bpm$/);
});

test('Q (sum-02): what did it train? The headline and the trained line agree on a tempo ride at 73% of FTP', () => {
  const { screen } = summaryScreen({ ride: 'steady', profile: 'owner' });
  const lines = screen.split('\n');
  const head = lines[lines.indexOf('How hard was it?') + 1];
  assert.match(screen, /Trained, by power zones: tempo, 33 min in Z3/);
  assert.doesNotMatch(head, /\b(Easy|Endurance)\b/, head);
  // F-39: the plain effort word on its basis, then what tempo trains in plain words; the minutes stay on the trained line
  assert.match(head, /^Moderate ride \(feels 3–4 of 10\) · brisk group-ride pace · 73% of FTP overall\b/, head);
});
