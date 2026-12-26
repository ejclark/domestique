// The check that watches every moving figure (tools/e2e/lift-motion.mjs): what it calls a jump, and how slow it holds the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { jumps, slowing } from '../../tools/e2e/lift-motion.mjs';

/** Pictures: each [ms waited, ms the figure moved on]. */
const film = (...steps) => { let at = 0, t = 0; return [[0, 'row', 0], ...steps.map(([gap, by]) => [at += gap, 'row', (t += by) / 1000])]; };
const steady = Array.from({ length: 10 }, () => [40, 40]);
const slow = Array.from({ length: 5 }, () => [240, 40]);

test('a stall that is made up afterwards is a jump, and so is going back', () => {
  assert.deepEqual(jumps(film(...steady, [700, 40], ...steady)).bad, []);
  assert.match(jumps(film(...steady, [700, 700], ...steady)).bad[0], /jumps 700 ms/);
  assert.match(jumps(film(...steady, [40, 300])).bad[0], /jumps 300 ms/, 'racing to catch up');
  assert.match(jumps(film(...steady, [40, -20])).bad[0], /goes back 20 ms/);
});
test('a machine that draws every picture slowly keeps the pace, and only that', () => {
  assert.deepEqual(jumps(film(...slow, [246, 246], [240, 240])).bad, []);
  assert.match(jumps(film(...slow, [246, 500])).bad[0], /jumps 500 ms/, 'further than it waited');
  assert.match(jumps(film(...slow, [700, 700])).bad[0], /jumps 700 ms/, 'a stall of its own among slow pictures');
  assert.match(jumps(film(...steady, ...slow.slice(2), [246, 246])).bad[0], /jumps 246 ms/, 'too soon to know');
  assert.deepEqual(jumps(film(...slow.slice(2), [246, 246])).bad, [], 'slow before anybody watched: the figure had counted them');
  assert.match(jumps(film(...slow.slice(2), [246, 400])).bad[0], /jumps 400 ms/, 'and still never further than it waited');
});
test('a page that hardly draws is slowed less, and one that draws freely is slowed again, never past four times', () => {
  assert.equal(slowing(4, 8), 2); // GitHub's slow machine, Dec 25: four a second
  assert.equal(slowing(1, 3), 1);
  assert.equal(slowing(4, 36), 4);
  assert.equal(slowing(2, 36), 3);
  assert.equal(slowing(3, 20), 3);
});
