/** What the lifter's hands do, lift by lift, on the easy day: the first dry run's questions (Dec 24, 2026). */
import { benchChange, benchFor } from '../../src/strength/bench-set.js';
import { BACK_NOTCHES } from '../../src/strength/gear-draw.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAYS } from '../../src/strength/program.js';
import { EXERCISES } from '../../src/strength/library.js';
import { MOVES, moveFor, sidesLine, withFixed } from '../../src/strength/technique.js';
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

test('Q: "Tell me which number to put it on." The bench is said by its number, before the lift, and only when it has to move', () => {
  const day = (...ids) => ids.map((ex) => ({ ex }));
  const says = (steps) => steps.map((_, i) => benchChange(steps, i)?.say ?? '');
  assert.deepEqual(says(day('db-bench', 'db-bench', 'row', 'curl', 'incline-press', 'incline-press', 'goblet-squat', 'triceps', 'cs-row', 'leg-curl')), ['Bench flat.', '', '', '', 'Back to 30, seat up one.', '', '', 'Back to 75.', 'Back to 45, seat flat.', 'Bench flat.']);
  assert.deepEqual(says(day('goblet-squat', 'cs-row')), ['', 'Back to 45, seat flat.'], 'the first of the day in full: nobody knows how it was left');
  assert.deepEqual(says(day('incline-press', 'leg-curl', 'incline-press')), ['Back to 30, seat up one.', 'Bench flat.', 'Back to 30, seat up one.'], 'back and forth: every time');
});

test('a lift drawn on a bench has a number for it, a number the bench has', () => {
  for (const [id, move] of Object.entries(MOVES)) {
    const set = benchFor(id);
    if (move.bench) assert.ok(set, id);
    if (set) assert.ok(BACK_NOTCHES.includes(set.back) && [0, 1, 2].includes(set.seat), id);
  }
});

test('Q: I hold the fixed 8s. Why does How to do it talk about dials and cradles?', () => {
  for (const ex of ['db-bench', 'curl', 'incline-press']) {
    const m = withFixed(moveFor(ex), 'Get the fixed pair of 8s.');
    const words = steps(m).map((s) => s.text).join(' ') + cardsOf(m).map((c) => cardSvg(m, c, {}).replace(/<[^>]+>/g, ' ')).join(' ');
    assert.match(words, /fixed pair of 8s/, ex);
    assert.doesNotMatch(words, /dial|cradle/i, ex);
  }
});
