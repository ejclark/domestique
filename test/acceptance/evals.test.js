/**
 * Evals layer, regression cases (docs/evals.md). Each is a behavior written
 * Given / When / Then, found by an eval sweep (tools/evals) and pinned here so
 * the deterministic suite holds it on every push.
 *
 * E-1, ledger F-57 (Dec 19, found by the voice sweep over plan x mode x persona): a rider
 * with no threshold heart rate set rides the 3 x 8 threshold plan by heart
 * rate. The plan's heart-rate band tops out at 90% of max, the same line
 * where the near-max guard starts, so at the band's own top the voice said
 * "near your max, ease to about 150 watts" while the screen said "in your band".
 * Introduced by 13f6b54 (F-35); no test rode threshold by heart rate.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hotHeart, nearMaxBpm } from '../../src/heart-guard.js';
import { PLANS, bandOf } from '../../src/plan.js';
import { replay, contradiction } from '../../tools/replay/replay.mjs';

const anchors = { hr: 190, power: 200 }; // no threshold heart rate set
const block = PLANS.threshold.steps.find((s) => s.kind === 'work');

test('E-1 Given no threshold HR and a threshold block by heart rate, When HR sits at the top of the planned band, Then the near-max guard stays quiet', () => {
  const [, top] = bandOf(block, 'hr', anchors.hr);
  assert.equal(top, 171); // the plan's own top: 90% of max
  assert.equal(hotHeart({ hr: top, anchors, effort: 'steady', step: block, watts: 180 }), null);
});

test('E-1 Then past the band, the guard starts where it would with a threshold set: Friel 5a, 102% of the band top', () => {
  const [, top] = bandOf(block, 'hr', anchors.hr);
  assert.equal(nearMaxBpm(anchors, top), 1.02 * top);
  assert.equal(hotHeart({ hr: 174, anchors, effort: 'steady', step: block, watts: 180 }), null);
  assert.equal(hotHeart({ hr: 175, anchors, effort: 'steady', step: block, watts: 180 })?.kind, 'ease');
  // no step (a free ride): unchanged, 90% of max
  assert.equal(hotHeart({ hr: 171, anchors, effort: 'steady', watts: 180 })?.kind, 'ease');
});

test('E-1 And with a threshold HR set, the band never lowers the guard below its sourced line', () => {
  const withLthr = { ...anchors, lthr: 173 };
  assert.equal(nearMaxBpm(withLthr, 150), 1.02 * 173);
});

test('E-1 When every replay rider rides threshold by heart rate, Then no near-max line is heard over an in-band screen', () => {
  for (const persona of ['steady', 'stopper', 'fader', 'ignorer', 'eager']) { // eager is the rider who reaches the band top
    const r = replay({ persona, plan: 'threshold', mode: 'hr', lthr: null }); // the coach has no threshold, as in E-1
    const inBand = r.lines.filter((l) => /near your max/i.test(l.text) && l.screen?.zone === 'in');
    assert.deepEqual(inBand.map((l) => `${persona} ${Math.round(l.t / 1000)}s: ${l.text}`), []);
  }
});

test('E-1 The line-vs-screen check accepts the near-max watts number the screen itself shows (F-35)', () => {
  const screen = { mode: 'hr', low: 156, high: 171, zone: 'above', hot: true, easeTo: 150 };
  assert.equal(contradiction({ text: 'Heart rate 176, still near your max. Ease to about 150 watts.', screen }), null);
  assert.match(contradiction({ text: 'Ease to about 120 watts.', screen }), /watts/); // a number the screen doesn't show
});
