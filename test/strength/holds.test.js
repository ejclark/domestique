/** What the lifter's hands do, lift by lift, on the easy day: the first dry run's questions (Dec 24, 2026). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAYS } from '../../src/strength/program.js';
import { EXERCISES } from '../../src/strength/library.js';
import { benchLine, moveFor, sidesLine, withFixed } from '../../src/strength/technique.js';
import { holdLine } from '../../src/strength/hold-line.js';
import { steps, cardSvg, cardsOf } from '../../src/strength/card.js';

test('Q: "How am I supposed to hold it?" Every easy-day lift says what is in the hands and which way the palms face', () => {
  for (const { ex } of DAYS.easy.items) {
    const grip = holdLine(ex);
    const { load } = EXERCISES[ex];
    assert.ok(grip && grip.length <= 80, ex);
    if (load === 'body') assert.doesNotMatch(grip, /dumbbell/, ex);
    else {
      assert.match(grip, load === 'one' ? /^One dumbbell[.,]/ : /^One dumbbell in each hand\./, ex);
      assert.match(grip, /palms? fac/i, ex);
    }
  }
});

test('Q: "10 each side" and one Done button. When do I press it?', () => {
  assert.equal(sidesLine({ ex: 'row', reps: 10, side: true }), '10 right arm, then 10 left arm, then Done.');
  assert.equal(sidesLine({ ex: 'curl', reps: 10 }), '');
});

test('Q: How high does the bench go? Whole, and only when it has to change', () => {
  assert.match(benchLine({ ex: 'row' }, { ex: 'incline-press' }), /2nd notch up from flat, seat up one notch/);
  assert.equal(benchLine({ ex: 'db-bench' }, { ex: 'row' }), '');
  assert.equal(benchLine({ ex: 'bodyweight-squat' }, { ex: 'db-bench' }), 'Bench flat.');
});

test('Q: I hold the fixed 8s. Why does How to do it talk about dials and cradles?', () => {
  for (const ex of ['db-bench', 'curl', 'incline-press']) {
    const m = withFixed(moveFor(ex), 'Get the fixed pair of 8s.');
    const words = steps(m).map((s) => s.text).join(' ') + cardsOf(m).map((c) => cardSvg(m, c, {}).replace(/<[^>]+>/g, ' ')).join(' ');
    assert.match(words, /fixed pair of 8s/, ex);
    assert.doesNotMatch(words, /dial|cradle/i, ex);
  }
});
