/** Answer key for "what this ride trained": doses on both sides, the tie rules, the steady fallback. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trainedLine, HARD, STEADY_MIN_S } from '../src/trained.js';

const z = (o) => Array.from({ length: 7 }, (_, i) => o[i] ?? 0);
const lvl = (o) => trainedLine(z(o))?.level ?? null;

test('trained: each hard level counts from its shortest typical effort (Coggan)', () => {
  assert.deepEqual(HARD.map((h) => [h.i, h.dose]), [[5, 30], [4, 180], [3, 600]]);
  assert.equal(STEADY_MIN_S, 600);
  assert.equal(lvl({ 5: 29 }), null);
  assert.equal(lvl({ 5: 30 }), 6);
  assert.equal(lvl({ 4: 179 }), null);
  assert.equal(lvl({ 4: 180 }), 5);
  assert.equal(lvl({ 3: 599 }), null);
  assert.equal(lvl({ 3: 600 }), 4);
});

test('trained: the most time measured in each level\u2019s efforts wins; an even tie goes to the harder level', () => {
  assert.equal(lvl({ 3: 1200, 4: 300 }), 4); // 2 blocks of threshold beat 1.7 VO2 efforts
  assert.equal(lvl({ 3: 1200, 4: 400 }), 5); // 2.2 VO2 efforts beat 2 threshold blocks
  assert.equal(lvl({ 3: 1200, 4: 360 }), 5); // a tie: the harder one
  assert.equal(lvl({ 4: 180, 5: 30 }), 5); // less Z6 than Z5: the top of a VO2 effort, not anaerobic work (ho-14)
  assert.equal(lvl({ 4: 30, 5: 30 }), 6);
});

test('trained: without enough hard time, the steadier of tempo and endurance with 10 minutes or more', () => {
  assert.equal(lvl({ 1: 599, 2: 0 }), null);
  assert.equal(lvl({ 1: 600 }), 2);
  assert.equal(lvl({ 1: 900, 2: 600 }), 2);
  assert.equal(lvl({ 1: 600, 2: 900 }), 3);
  assert.equal(lvl({ 1: 700, 2: 700 }), 3); // a tie: tempo
  assert.equal(lvl({ 1: 3000, 3: 500, 6: 400 }), 2); // sprint time never makes the line
  assert.equal(trainedLine(null), null);
});

test('trained: time reads in seconds under a minute and whole minutes above', () => {
  assert.equal(trainedLine(z({ 5: 45 })).text, 'Trained: anaerobic capacity, with 45 s in Z6 (Coggan: short efforts of 30 seconds to 3 minutes).');
  assert.equal(trainedLine(z({ 5: 89 })).text.includes('with 1 min in Z6'), true);
  assert.equal(trainedLine(z({ 5: 90 })).text.includes('with 2 min in Z6'), true);
  assert.equal(trainedLine(z({ 2: 1900 })).text, 'Trained: tempo, with 32 min in Z3 (Coggan: a brisk, steady group ride pace).');
});

test('trained: a minute flat reads as a minute; seconds round', () => {
  assert.equal(trainedLine(z({ 5: 60 })).text.includes('with 1 min in Z6'), true);
  assert.equal(trainedLine(z({ 5: 45.6 })).text.includes('with 46 s in Z6'), true);
});
