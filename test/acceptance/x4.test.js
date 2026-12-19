/**
 * Stream x4 (Refs #2): live-screen honesty fixes, each written as the
 * rider's question and its answer key before the change (LESSONS.md). They
 * read the same screen text the blind riders get (tools/ux-eval/screens.mjs).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveScreen } from '../../tools/ux-eval/screens.mjs';
import { stepVerdict, storyHead, VERDICT } from '../../src/story.js';

test('Q: How did my first interval go? A: 188 W, just under its 190–210 W band, never "on target" (live-12)', () => {
  const { screen, heard } = liveScreen({ plan: 'threshold', at: 1100, persona: 'fader', view: 'workout' });
  const row = screen.split('\n').find((l) => /^Interval 1 of 3 8:00/.test(l));
  assert.match(row, /188 W/);
  assert.doesNotMatch(row, /ON TARGET/i, 'an average under the band is not on target');
  assert.match(row, /JUST UNDER/);
  assert.doesNotMatch(screen, /1 of 1 finished on target/);
  assert.match(screen, /0 of 1 finished on target · 1 just under · 2 to go/);
  assert.match(screen, /^1 \u25BC 2 3$/m, 'the strip marks it with the chip\'s arrow, not a tick');
  const said = heard.map((h) => (typeof h === 'string' ? h : h.text)).join(' ');
  assert.doesNotMatch(said, /averaged 188 watts, on target/);
  assert.match(said, /averaged 188 watts, just under target/);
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
  const r = (verdict) => ({ kind: 'work', state: 'done', verdict });
  assert.equal(storyHead([r('ok'), r('high'), { kind: 'work', state: 'next' }]), '1 of 2 finished on target · 1 just over · 1 to go');
  assert.equal(storyHead([r('low'), r('high')]), '0 of 2 finished on target · 2 just off');
  assert.equal(storyHead([r('ok'), r('under')]), '1 of 2 finished on target');
});
