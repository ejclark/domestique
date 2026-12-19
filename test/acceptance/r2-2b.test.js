/**
 * Round 2, direction 2b: the voice speaks targets, not deltas. A gap in
 * watts ("Ease 15 watts") goes stale the moment the rider acts, while the
 * screen keeps counting ("▼ 5 W less"); a target ("Ease under 110 watts")
 * stays true until the step changes. And a plan change says what caused it,
 * by voice and on screen, with the interval's own numbers.
 *
 * Rider questions and answer keys first (LESSONS.md); they ride the real
 * coach, workout and voice through the replay harness and the blind-rider
 * screen builder.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { replay } from '../../tools/replay/replay.mjs';
import { liveScreen } from '../../tools/ux-eval/screens.mjs';
import { askedWatts } from '../../tools/replay/riders.mjs';
import { reasonText } from '../../src/difficulty.js';
import { planNote } from '../../src/workout.js';

const bank = JSON.parse(readFileSync(new URL('../ux/tasks.json', import.meta.url), 'utf8'));
const task = (id) => bank.tasks.find((t) => t.id === id);
let ridden = null;
/** The eager rider through the second interval of the VO2 plan, ridden once for every test that reads it. */
const eager = () => (ridden ??= replay({ persona: 'eager', plan: 'vo2', mode: 'power', seconds: 1200 }));
const DELTA = /\b(Push|Ease) \d+ watts\b|\b\d+ rpm (faster|slower)\b/;

test('Q (live-07): "I\'m in a rest. Am I resting right?" Voice and screen name the same number', () => {
  const { screen, heard } = liveScreen(task('live-07').state);
  const said = heard.join(' ');
  assert.doesNotMatch(said, DELTA, 'no gap that goes stale against the live number');
  // the key: over the rest band, get under 110 W. Any watts the voice names is that band top
  for (const n of said.match(/\d+(?= watts)/g) ?? []) assert.equal(n, '110', said);
  assert.match(screen, /Rest {3}Under 110 W/, 'the workout panel says the same target as the voice');
  assert.match(screen, /target 80–110 W/);
  assert.match(screen, /1\d\d W ▼ \d+ W less/, 'and the live number still shows how far over');
});

test('Q: by power, does any spoken correction say a gap instead of a target? (rests ridden hot, and over and under an interval)', () => {
  // the eager rider runs over intervals and rests, the ignorer rides rests hot; every persona and the threshold
  // plan are checked by tools/replay/run.mjs --all (kept out of npm test for speed)
  for (const r of [eager(), replay({ persona: 'ignorer', plan: 'vo2', mode: 'power', seconds: 1000 })]) {
    const spoken = r.lines.filter((l) => l.spoken);
    assert.deepEqual(spoken.filter((l) => DELTA.test(l.text)).map((l) => l.text), []);
    assert.deepEqual(r.score.contradicting, []);
    const asks = spoken.filter((x) => (x.kind === 'nudge' || x.kind === 'warn') && /(Ease under|Push above) \d+ watts/.test(x.text));
    assert.ok(asks.length > 0);
    // a target ask names the band edge on screen at that moment
    for (const l of asks) assert.equal(Number(/(\d+) watts/.exec(l.text)[1]), /Ease under/.test(l.text) ? l.screen.high : l.screen.low, l.text);
  }
});

test('the simulated rider still hears a target ask as a nudge, sized from its own power to 5 W past the edge', () => {
  assert.equal(askedWatts('Ease under 110 watts.', null, 125), -20);
  assert.equal(askedWatts('Push above 214 watts. Spin about 95 rpm, or add resistance.', null, 200), 20);
  assert.equal(askedWatts("It's a rest. Ease under 110 watts so the next one counts.", null, 150), -45);
  assert.equal(askedWatts('Ease under 110 watts.'), -5, 'with no reading it counts as the smallest nudge');
  assert.equal(askedWatts('Rest. Ease under 110 watts.', null, 240), 0, 'the step\'s own line is the new step, not a nudge');
});

test('Q (live-14): "What\'s the note about the plan being raised, and what did I do to cause it?" It names the interval\'s numbers', () => {
  const { screen } = liveScreen(task('live-14').state);
  const note = /Plan note: (.*)/.exec(screen)?.[1] ?? '';
  for (const group of task('live-14').evidence) assert.ok(group.some((re) => new RegExp(re, 'i').test(note)), `note shows ${group.join(' / ')}: ${note}`);
  assert.match(note, /averaged \d+ W/, 'what the interval averaged');
  assert.match(note, /\d+–\d+ W band/, 'against which band');
});

test('the plan change is said with its reason when it happens, and the voice and the note agree', () => {
  const said = eager().lines.filter((l) => l.spoken).map((l) => l.text);
  const line = said.find((t) => /so targets go up 1 percent/.test(t));
  assert.ok(line, said.join('\n'));
  assert.match(line, /^Rest\. Ease under 110 watts\. Strong one: it averaged \d+ watts, (\d+ over|at the top of) the band, so targets go up 1 percent\./);
  assert.ok(!said.some((t) => /Bumping the rest of the ride/.test(t)), 'not said a second time, without its reason, three minutes later');
});

test('reason words for each verdict, worked out from repVerdict\'s edges', () => {
  // strong: average at or over 98% of the top; weak: under 93% of the bottom
  assert.equal(reasonText('strong', 249, [212, 240]), 'averaged 249 W, 9 W over its 212–240 W band');
  assert.equal(reasonText('strong', 236, [212, 240]), 'averaged 236 W, at the top of its 212–240 W band');
  assert.equal(reasonText('strong', 240, [212, 240]), 'averaged 240 W, at the top of its 212–240 W band'); // on the edge, not "0 W over"
  assert.equal(reasonText('strong', 240.6, [212, 240]), 'averaged 241 W, 1 W over its 212–240 W band'); // rounds, not floors
  assert.equal(reasonText('weak', 190, [212, 240]), 'averaged 190 W, 22 W under its 212–240 W band');
  assert.equal(reasonText('strong', 249, [212, 240], 'voice'), 'it averaged 249 watts, 9 over the band');
  assert.equal(reasonText('strong', 236, [212, 240], 'voice'), 'it averaged 236 watts, at the top of the band');
  assert.equal(reasonText('weak', 190, [212, 240], 'voice'), 'it averaged 190 watts, 22 under the band');
  assert.equal(reasonText(null, 220, [212, 240]), '');
  assert.equal(planNote('up', 1, 'strong', null, 0.01, 'averaged 249 W, 9 W over its 212–240 W band'), 'Strong interval: averaged 249 W, 9 W over its 212–240 W band, so targets go up 1%');
  assert.equal(planNote('down', 2, 'weak', null, -0.02, 'averaged 190 W, 22 W under its 212–240 W band'), 'Missed interval: averaged 190 W, 22 W under its 212–240 W band, so targets ease 2%');
  assert.equal(planNote('up', 3, 'strong', null, 0.01, 'averaged 249 W, 9 W over its 212–240 W band'), 'Strong interval: averaged 249 W, 9 W over its 212–240 W band, so targets go up 1% · now +3% overall');
});
