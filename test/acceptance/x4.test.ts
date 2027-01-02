/**
 * Stream x4 (Refs #2): two live-screen honesty fixes, each written as the
 * rider's question and its answer key before the change (LESSONS.md). They
 * read the same screen text the blind riders get (tools/ux-eval/screens.mts).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveScreen } from '../../tools/ux-eval/screens.mts';
import { stepVerdict, storyHead, VERDICT } from '../../src/story.ts';
import { meaningOf } from '../../src/zone-style.ts';
import { spokenFor } from '../../src/spotlight.ts';
import { width } from '../../tools/audit/page.mts';

// Dec 19 (F-21; P-33 since: the fader's heart runs 30 bpm hot from 16:20, heart.hrShift): heart rate near max, so the coach no longer
// asks for more power and the interval averages 184 W, under (not just under) the band; the rule pinned here
// (an average under the band is never "on target") is unchanged.
test('Q: How did my first interval go? A: 184 W, under its 190–210 W band, never "on target" (live-12)', () => {
  const { screen, heard } = liveScreen({ plan: 'threshold', at: 1100, persona: 'fader', view: 'workout', heart: { hrShift: 30, from: 980 } });
  const row = screen.split('\n').find((l) => /^Interval 1 of 3 8:00/.test(l));
  assert.match(row, /184 W/);
  assert.doesNotMatch(row, /ON TARGET/i, 'an average under the band is not on target');
  assert.match(row, /▼ UNDER/);
  assert.doesNotMatch(screen, /Interval 1 on target/);
  assert.match(screen, /Interval 1 under target; 2 to go/); // said like a person (H28)
  assert.match(screen, /^1 ! 2 3$/m, 'the strip marks a miss, not a tick (a just-under one gets the chip\'s arrow)');
  const said = heard.map((h: string | { text: string }) => (typeof h === 'string' ? h : h.text)).join(' ');
  assert.doesNotMatch(said, /averaged 184 watts, on target/);
  assert.match(said, /averaged 184 watts, under target/);
});

test('interval verdict: "ok" only inside the band; the old 3% grace is named, not hidden', () => {
  // work: inside the band, both edges
  assert.equal(stepVerdict('work', 190, [190, 210]), 'ok');
  assert.equal(stepVerdict('work', 210, [190, 210]), 'ok');
  // just outside, up to 3% (5% over a rest's ceiling): said as just under / just over
  assert.equal(stepVerdict('work', 189.9, [190, 210]), 'low');
  assert.equal(stepVerdict('work', 184.3, [190, 210]), 'low');
  assert.equal(stepVerdict('work', 184.2, [190, 210]), 'under');
  assert.equal(stepVerdict('work', 210.1, [190, 210]), 'high');
  assert.equal(stepVerdict('work', 216.3, [190, 210]), 'high');
  assert.equal(stepVerdict('work', 216.4, [190, 210]), 'over');
  assert.equal(stepVerdict('rest', 110, [80, 110]), 'ok');
  assert.equal(stepVerdict('rest', 110.1, [80, 110]), 'high');
  assert.equal(stepVerdict('rest', 115.5, [80, 110]), 'high');
  assert.equal(stepVerdict('rest', 115.6, [80, 110]), 'hot');
  assert.equal(VERDICT.low, '\u25BC JUST UNDER');
  assert.equal(VERDICT.high, '\u25B2 JUST OVER');
  // the head counts only intervals inside the band, and names the near ones
  const r = (verdict) => ({ kind: 'work', state: 'done' as const, verdict });
  assert.equal(storyHead([r('ok'), r('high'), { kind: 'work', state: 'next' }]), 'Interval 1 on target, interval 2 just over; 1 to go');
  assert.equal(storyHead([r('low'), r('high')]), 'Interval 1 just under, interval 2 just over');
  assert.equal(storyHead([r('ok'), r('under')]), 'Interval 1 on target, interval 2 under target');
});

test('Q: My heart rate is up 7%: compared with what, and what do I do? A: same power as the first half of the ride; drink (live-09)', () => {
  const { screen } = liveScreen({ plan: 'steady', mode: 'hr', at: 900, persona: 'eager', profile: 'new', heart: { driftPct: 38 } });
  // Focus words it action first since r5-b; the Data view's trace keeps meaningOf's line
  assert.match(screen, /Drink: heart rate \+7% at the same power/);
  assert.equal(meaningOf('hr', 3, 12.4), 'same power, +12% vs 1st half: drink');
  assert.equal(meaningOf('hr', 3, 4.9), 'hard, lactate likely building');
  // two-digit drift still fits the zone-bars line (x 172, frame 400; audit width)
  assert.ok(172 + width(meaningOf('hr', 3, 19.6), 14.5) <= 400);
  // the voice gives the whole sentence: what it's against, the likely cause, the action
  assert.equal(spokenFor({ key: 'drift' }, {}, { driftPct: 6.6 }), 'Heart rate up 7 percent at the same power as the first half of the ride. Likely heat or thirst: drink.');
});
