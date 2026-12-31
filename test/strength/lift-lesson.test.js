/** A lift that teaches itself (src/lift-lesson.js): what shows when, from the films' own lines. What is seen of it: tools/e2e/lift-lesson.mjs. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOW } from '../../src/lifter3d/how/index.js';
import { TIMES, TURN, alikeAt, closeBox, hasLesson, partAt } from '../../src/lift-lesson.js';
import { lineAt, sourceOf } from '../../src/lift-pair.js';
import { lessonOf } from '../../src/strength/how-show.js';
import { RIGHT } from '../../src/strength/right-words.js';

const ids = Object.keys(HOW), lines = (id) => JSON.parse(readFileSync(new URL(`../../src/lifter3d/how/${id}-pair.json`, import.meta.url), 'utf8'));

test('Q: "What comes first?" Good form, then the mistake, then good form again; after two rounds only good form', () => {
  assert.deepEqual([0, 3.9, 4, 7.9].map((c) => partAt(c, 4).part), ['rep', 'rep', 'wrong', 'wrong']); assert.equal(TIMES, 2);
  assert.deepEqual([partAt(1, 4, { left: 0 }), partAt(5, 4, { left: 0 })], [{ part: 'calm', much: 0 }, { part: 'calm', much: 0 }]);
  assert.equal(partAt(4, 4).much, 0); assert.equal(partAt(4 + TURN, 4).much, 1); assert.ok(partAt(4 + TURN / 2, 4).much > 0.4);
  assert.deepEqual([partAt(0, 4, { clean: false }).much, partAt(TURN, 4, { clean: false }).much, partAt(0, 4).much], [1, 0, 0], 'the last round\'s mistake goes, and none is there to begin with');
});

test('Q: "Did the picture jump?" On every lift the two are alike while the one turns into the other', () => {
  for (const id of ids) {
    assert.ok(hasLesson(id), id); const { fold, sec } = lines(id), at = alikeAt(fold, sec);
    for (let s = 0; s <= TURN * 0.35; s += 0.05) assert.ok(lineAt(fold.map((v) => [[v]]), (at + s) / sec)[0][0] < 1, `${id} is ${s} s into the turn already wrong`);
  }
  assert.equal(alikeAt([5, 0, 0, 0, 5, 5], 6), 2.5); assert.equal(alikeAt([0, 0, 5, 5, 0, 0], 6), 0, 'over the end of the film'); assert.equal(alikeAt([5, 5], 4), 0);
});

test('Q: "Can I see what is wrong?" The place it happens is in the frame, on a wide one and a low one, both arms where it is in both', () => {
  for (const id of ids) for (const [w, h] of [[388, 345], [340, 150], [330, 420]]) {
    const own = HOW[id].pair.box, both = lines(id).right[0].length > 1, [l, t, r, b] = closeBox(own, both, w / h), [x, y, wide, high] = sourceOf([l, t, r, b], w, h), near = 0.012;
    assert.ok(x <= own[0] + near && y <= own[1] + near && x + wide >= own[2] - near && y + high >= own[3] - near, `${id} ${w}x${h}`);
    if (both) assert.ok(x <= 1 - own[2] + near && x + wide >= 1 - own[0] - near, `${id}: the other arm`);
  }
});

test('Q: "What do I read?" Every lift says what is right and what is wrong, short, and never the same words twice', () => {
  assert.deepEqual(Object.keys(RIGHT).filter((id) => !/^(pull|chin)-up/.test(id)).sort(), [...ids].sort());
  for (const id of ids) { const { words, ways } = lessonOf(id), said = [words.right, words.wrong, words.cue, words.way].filter(Boolean); assert.equal(new Set(said).size, said.length, id); for (const s of said) assert.ok(s.length <= 33 && !/[.—]/.test(s), `${id}: ${s}`); assert.equal(ways.length > 0, Boolean(words.way), id); assert.ok(!ways.includes(null), id); }
});
