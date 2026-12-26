/**
 * The set as cold readers met it: nothing said it had not begun, the lifter on the screen was already at the bottom of a squat,
 * and the words that end a set were nowhere. Then the seconds stood where the reps are counted, and "3" was read as three reps. Now
 * that place holds reps and nothing else, the bar under it says the same, and the seconds, like any words, are under the floor.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../strength/page-dom.js';
import { RepCount, getInSec, repSec, LEAD } from '../../src/strength/count.js';
import { aboutToCount, captionFor, countCell, countInWords, moreThanLast, stripWord, countWords, gettingIn, isWaiting, lineShare, setMarks } from '../../src/strength/live-ui.js';
import { filmOf } from '../../src/strength/film.js';
import { moveFor } from '../../src/strength/technique.js';
import { EXERCISES } from '../../src/strength/library.js';

const STEP = { kind: 'work', ex: 'db-bench', name: 'Dumbbell bench press', set: 1, of: 3, reps: 10 };
const ROW = { ...STEP, ex: 'row', name: 'One-arm dumbbell row', side: true };
const at = (step, sec) => new RepCount(step, { now: 0 }).view(sec * 1000);
const say = (step, sec, o) => captionFor(at(step, sec), step, { done: 'coach, done', setsDone: 5, ...o });
const IN = getInSec('db-bench');
const REP = repSec('db-bench');

test('Q: "It says 3. Have I done three?" The place for the reps holds reps only, 0 and dim until there is one; the seconds and the word stand under the floor', () => {
  const cell = (s) => { const c = countCell(at(STEP, s), STEP); return [c.n, c.dim]; };
  assert.deepEqual([1, IN - 1, IN + 0.1, IN + REP, IN + 10 * REP].map(cell), [[0, true], [0, true], [0, true], [1, false], [10, false]]);
  assert.deepEqual([IN - 3, IN - 1, IN + 0.1, IN + REP, IN + 10 * REP].map((s) => stripWord(at(STEP, s))), ['3', '1', 'Go', '', '']);
  const rest = aboutToCount(STEP, 7);
  assert.deepEqual([countCell(rest, STEP), stripWord(rest), lineShare(rest)], [countCell(at(STEP, 1), STEP), '7', 0], 'the last seconds of a rest that runs into it look the same');
  assert.deepEqual(setMarks([STEP, STEP], 0, 'ready')[0], ['next', 'todo'], 'its mark is not filled in before it is done');
});

test('Q: "Does the bar agree with the number?" Always: empty until a rep is done, then whole reps, never a part of one', () => {
  for (let s = 0; s < IN + 11 * REP; s += 0.2) {
    const v = at(STEP, s);
    assert.equal(lineShare(v), isWaiting(v) ? 0 : v.n / v.of, `at ${s.toFixed(1)} s`);
  }
  assert.equal(lineShare({ state: 'own' }), null, 'nothing is counted, so nothing fills');
});

test('Q: "Did I beat last time?" Its mark stands until it is passed, then the same small line says by how many', () => {
  const beat = { reps: 8 };
  assert.deepEqual([7, 8, 9, 10].map((n) => moreThanLast(at(STEP, IN + n * REP), beat)), ['', '', '1 more than last time', '2 more than last time']);
  assert.equal(moreThanLast(at(STEP, IN + 9 * REP), null), '');
});

test('Q: "Why is it already lifting?" It isn’t: while they get in the figure gets in too, and stands at the start for the last seconds, on every lift', () => {
  for (const ex of Object.keys(EXERCISES).filter(moveFor)) {
    const film = filmOf(ex, { lead: true });
    const sec = getInSec(ex);
    let last = -Infinity;
    for (let s = 0; s < sec; s += 0.25) {
      const v = at({ ...STEP, ex }, s);
      assert.ok(isWaiting(v));
      const f = gettingIn(film, v, sec - s);
      assert.ok(f.t >= last && f.t <= 0, `${ex}: its time never runs back`);
      if (!f.svg) assert.equal(f.at, 0, `${ex}: the start of the rep`);
      if (sec - s <= LEAD + 1) assert.equal(f.svg, undefined, `${ex}: standing still by the 3, 2, 1`);
      last = f.t;
    }
  }
});

test('Q: "How do I end it?" The words come near the target, not before, and not again once they are known', () => {
  assert.deepEqual([2, IN + 5 * REP, IN + 7.5 * REP].map((s) => say(STEP, s, { setsDone: 0 })), ['', '', ''], 'nothing to read while nothing is needed');
  assert.equal(say(STEP, IN + 8 * REP, { setsDone: 1 }), 'At 10, say “coach, done”', 'two reps to go: the number, or it reads as "stop now"');
  assert.equal(say({ ...STEP, open: true }, IN + 8 * REP, { setsDone: 0 }), '', 'as many as they can: no number to stop at');
  assert.equal(say(STEP, IN + 8 * REP), '', 'the third set knows');
  assert.equal(say(STEP, IN + 10 * REP), 'Weights to your chest', 'a press ends with how to put the weights down');
  assert.equal(say({ ...STEP, ex: 'curl' }, getInSec('curl') + 10 * repSec('curl')), 'That’s it');
  assert.equal(say(STEP, IN + 10 * REP, { overSec: 6 }), 'Say “coach, done”', 'still there: how to go on');
  assert.equal(say({ ...STEP, open: true }, IN + 10 * REP + 1), 'More if you can, then say “coach, done”');
  assert.equal(say(STEP, IN + 8 * REP, { done: '', setsDone: 0 }), '', 'nobody hears it: the button is there');
  assert.equal(say({ ...STEP, ex: 'curl' }, getInSec('curl') + 10 * repSec('curl'), { done: '', overSec: 60 }), 'That’s it');
});

test('Q: "Which set, and is this the light one?" Quietly over the number: "Warm-up", or which set of how many', () => {
  assert.equal(countWords(at(STEP, IN + REP), STEP)[0], 'Set 1 of 3');
  assert.equal(countWords(at(STEP, 1), { ...STEP, kind: 'warmup' })[0], 'Warm-up');
  assert.match(countWords(at(STEP, 1), STEP)[1], /start in \d+$/, 'the rest is for a screen reader');
});

test('Q: "Which arm?" Named before each side, and nothing while they lift', () => {
  const g = getInSec('row');
  const r = repSec('row');
  assert.equal(say(ROW, 1), 'Right arm first');
  assert.equal(say(ROW, g + 9 * r, { setsDone: 0 }), '', 'the set is not over after this arm, so nothing about ending it');
  assert.equal(say(ROW, g + 10 * r + 2), 'Now the left arm');
  assert.equal(say(ROW, g + 11 * r + 21), '');
});

test('Q: "Nothing counts me on this one, how do I end it?" The same words, once its reps have had their time', () => {
  const own = (sec) => captionFor({ state: 'own', at: sec }, STEP, { done: 'done', setsDone: 5, plannedSec: 40 });
  assert.deepEqual([own(5), own(41)], ['', 'At 10, say “done”']);
  const more = (o) => captionFor({ state: 'own', at: 41 }, { ...STEP, ...o }, { done: 'done', plannedSec: 40 });
  assert.deepEqual([more({ side: true }), more({ open: true })], ['At 10 each side, say “done”', 'More if you can, then say “done”']);
});

test('Q: "Is that 5 my rep?" The seconds before a set always stand with "Starts in"; "Go" stands alone', () => {
  assert.equal(countInWords(at(STEP, 1)), 'Starts in');
  assert.equal(countInWords(at(ROW, 1), 'Right arm first'), 'Right arm first, starts in');
  assert.equal(countInWords(aboutToCount(STEP, 5)), 'Starts in', 'the end of a rest too');
  assert.equal(countInWords(aboutToCount(STEP, 5), 'Breathe in as you lower the weight, out as you press.'), 'Starts in', 'a sentence with a number after it reads as neither');
  const go = at(STEP, IN + 0.1);
  assert.deepEqual([stripWord(go), countInWords(go, 'anything')], ['Go', '']);
});
