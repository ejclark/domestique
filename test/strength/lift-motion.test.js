/** What the check that watches the figure calls a jump (tools/e2e/lift-motion.mjs): made-up runs of pictures. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jumps } from '../../tools/e2e/lift-motion.mjs';

/** Pictures this many ms apart, the figure moving on by `step` each time. */
const run = (gaps, step = (g) => g) => { let at = 0; let s = 0; return [[0, 'x', 0], ...gaps.map((g, i) => [at += g, 'x', s += step(g, i) / 1000])]; };

test('a stall that the figure catches up on is a jump; one it leaves out is not', () => {
  assert.equal(jumps(run([16, 16, 700, 16])).bad.length, 1);
  assert.match(jumps(run([16, 16, 700, 16])).bad[0], /jumps 700 ms at 0\.7 s, 700 ms after the picture before it/);
  assert.equal(jumps(run([16, 16, 700, 16], (g) => Math.min(g, 40))).bad.length, 0);
});

test('a machine that is slow picture after picture keeps the pace, and may not make up for anything', () => {
  const slow = Array(9).fill(180);
  assert.equal(jumps(run(slow, (g, i) => (i < 4 ? 40 : g))).bad.length, 0, 'from the fifth on it goes on with the clock');
  assert.equal(jumps(run(slow)).bad.length, 4, 'before that it is a jump');
  assert.ok(jumps(run(slow, (g, i) => (i < 4 ? 40 : g * 2))).bad.length >= 5, 'further than the wait was: catching up');
  assert.equal(jumps(run([16, 16], (g, i) => (i ? -20 : g))).bad.length, 1, 'never back');
});
