/** How hard it was: what counts as an answer out loud, and what two hard ones in a row do. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hardIn, twoHard, wantsFull } from '../../../src/strength/finish/hard.js';
import { lessDay } from '../../../src/strength/build-up.js';
import { hardView } from '../../../src/strength/finish-line.js';

test('a number, however they say it, is the answer', () => {
  const said = { seven: 7, 'a seven': 7, 'Um, probably an eight.': 8, 'nine out of ten': 9, 'like a 9': 9, '10': 10, 'ten out of ten': 10, "I'd say six": 6, ate: 8, 'for': 4, 'it was a solid 7': 7, 'seven point five': 8 };
  for (const [text, n] of Object.entries(said)) assert.equal(hardIn(text), n, text);
});
test('anything else is not: what should change next time has numbers in it too', () => {
  for (const text of ['make the rest two minutes longer', 'nope', 'eleven', 'zero', 'seven or eight', 'thirty pounds was heavy', 'the bench to 25', 'the third set was hard', '']) assert.equal(hardIn(text), null, text);
});
test('"keep it full" by voice, and not its opposite', () => {
  for (const text of ['keep it full', 'Keep all my sets', 'all the sets please', 'full workout']) assert.equal(wantsFull(text), true, text);
  for (const text of ["don't keep it full", 'my schedule is too full', 'ready']) assert.equal(wantsFull(text), false, text);
});

const DAY = 86400000, NOW = 100 * DAY, done = (d, dayId = 'u4a') => ({ at: NOW - d * DAY, dayId, setsDone: 10, setsPlanned: 10 }), hard = (...list) => ({ hard: list.map(([d, n]) => ({ at: NOW - d * DAY, n })) });
test('two 9s or 10s in a row, and only then; a pair counts once', () => {
  const days = [done(1), done(3), done(4), done(6)];
  assert.deepEqual(twoHard(hard([1, 9], [3, 10]), days, NOW), { at: NOW - DAY, full: false });
  assert.equal(twoHard(hard([1, 9]), days, NOW), null);
  assert.equal(twoHard(hard([1, 9], [3, 8]), days, NOW), null);
  assert.equal(twoHard(hard([1, 9], [4, 9]), days, NOW), null, 'one between them with no answer');
  assert.equal(twoHard(hard([1, 9], [3, 9], [4, 9]), days, NOW), null, 'the third alone changes nothing');
  assert.ok(twoHard(hard([1, 9], [3, 9], [4, 9], [6, 9]), days, NOW), 'the fourth does');
  assert.equal(twoHard({ ...hard([1, 9], [3, 9]), full: NOW - DAY }, days, NOW).full, true);
});
test('an easy day or a bonus is in nobody’s way, and two weeks off is rest enough', () => {
  assert.ok(twoHard(hard([2, 9], [3, 9]), [done(1, 'bonus'), done(2), done(3)], NOW));
  assert.equal(twoHard(hard([20, 9], [21, 9]), [done(20), done(21)], NOW), null);
});
test('a set less of each lift, never under two, the weights as they were; an easy day stays as it is', () => {
  const day = { id: 'u4a', items: [{ ex: 'db-bench', sets: 4, weight: 30 }, { ex: 'curl', sets: 2, weight: 15 }, { ex: 'dead-bug', sets: 1 }] };
  assert.deepEqual(lessDay(day).items.map((it) => [it.sets, it.weight]), [[3, 30], [2, 15], [1, undefined]]);
  assert.equal(lessDay({ id: 'easy', items: [] }).less, undefined);
});
test('the progress page shows how hard on its own, 1 to 10, never beside the old energy answers', () => {
  assert.match(hardView([{ at: 1, n: 9 }]).text, /10 is all you had/);
  assert.match(hardView([]).text, /Not rated yet/);
});
