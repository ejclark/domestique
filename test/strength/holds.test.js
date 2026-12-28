/** What the lifter's hands do, lift by lift, on the easy day: the first dry run's questions (Dec 24, 2026). */
import { benchChange, benchFor } from '../../src/strength/bench-set.js';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { onLegPiece } from '../../src/lifter3d/leg-lifts.js';
import { BENCHES } from '../../src/strength/technique-sheets/benches.js';
import { BACK_NOTCHES, SEAT_NOTCHES } from '../../src/strength/gear-draw.js';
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
  assert.deepEqual(says(day('db-bench', 'db-bench', 'row', 'curl', 'incline-press', 'incline-press', 'goblet-squat', 'triceps', 'cs-row', 'leg-curl')), ['Bench flat.', '', '', '', 'Back to 30. Seat to 10.', '', '', 'Back to 75.', 'Back to 45. Seat to 0.', 'Back to 15. Seat down 15.']);
  assert.deepEqual(says(day('goblet-squat', 'cs-row')), ['', 'Back to 45. Seat to 0.'], 'the first of the day in full: nobody knows how it was left');
  assert.deepEqual(says(day('incline-press', 'leg-curl', 'incline-press')), ['Back to 30. Seat to 10.', 'Back to 15. Seat down 15.', 'Back to 30. Seat to 10.'], 'back and forth: every time');
});

test('Q: "It says one thing and shows another." The words, the how-to, the drawing and the 3D man set the same bench, by number', async () => {
  const solid = await loadLifts();
  const known = ['incline-curl']; // the 3D man still sits on a flat seat: a lift of week 6 on, and lifting the seat puts his thigh in the pad
  for (const [id, move] of Object.entries(MOVES)) {
    const set = benchFor(id);
    if (move.bench || BENCHES[id]) assert.ok(set, id);
    if (!set) continue;
    assert.ok(BACK_NOTCHES.includes(set.back) && SEAT_NOTCHES.includes(set.seat), `${id}: a number the bench has`);
    if (BENCHES[id]) assert.deepEqual(set, { back: BENCHES[id].back, seat: BENCHES[id].seat }, `${id}: said as its sheet has it, and the drawing is held to the sheet (technique-truth.js)`);
    const man = solid[id] && onLegPiece(solid[id]);
    if (man?.bench && !known.includes(id)) assert.deepEqual(set, { back: man.bench.incline, seat: man.bench.seat }, `${id}: the 3D bench`);
  }
  assert.deepEqual(benchFor('leg-extension'), { back: 15, seat: -15 });
  assert.equal(benchChange([{ ex: 'leg-extension' }], 0).say, 'Back to 15. Seat down 15.');
  assert.equal(benchChange([{ ex: 'leg-curl' }, { ex: 'leg-extension' }], 1), null, 'both leg lifts use one setting');
});

test('Q: I hold the fixed 8s. Why does How to do it talk about dials and cradles?', () => {
  for (const ex of ['db-bench', 'curl', 'incline-press']) {
    const m = withFixed(moveFor(ex), 'Get the fixed pair of 8s.');
    const words = steps(m).map((s) => s.text).join(' ') + cardsOf(m).map((c) => cardSvg(m, c, {}).replace(/<[^>]+>/g, ' ')).join(' ');
    assert.match(words, /fixed pair of 8s/, ex);
    assert.doesNotMatch(words, /dial|cradle/i, ex);
  }
});
