/** How hard it was: what counts as an answer out loud. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hardIn } from '../../../src/strength/finish/hard.js';
import { hardView } from '../../../src/strength/finish-line.js';

test('a number, however they say it, is the answer', () => {
  const said = { seven: 7, 'a seven': 7, 'Um, probably an eight.': 8, 'nine out of ten': 9, 'like a 9': 9, '10': 10, 'ten out of ten': 10, "I'd say six": 6, ate: 8, 'for': 4, 'it was a solid 7': 7, 'seven point five': 8 };
  for (const [text, n] of Object.entries(said)) assert.equal(hardIn(text), n, text);
});
test('anything else is not: what should change next time has numbers in it too', () => {
  for (const text of ['make the rest two minutes longer', 'nope', 'eleven', 'zero', 'seven or eight', 'thirty pounds was heavy', 'the bench to 25', 'the third set was hard', '']) assert.equal(hardIn(text), null, text);
});
test('the progress page shows how hard on its own, 1 to 10, never beside the old energy answers', () => {
  assert.match(hardView([{ at: 1, n: 9 }]).text, /10 is all you had/);
  assert.match(hardView([]).text, /Not rated yet/);
});
