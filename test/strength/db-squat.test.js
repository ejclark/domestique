/** The two-dumbbell squat's own promises (the rest of the suite holds it to every lift's rules). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { FLOOR } from '../../src/strength/figure.js';
import { jointsOf } from '../../src/strength/card.js';
import { fromStart } from '../../src/strength/leadin.js';
import { wayFrame, wayIn } from '../../src/strength/getin.js';
import { gearIn } from '../../src/strength/rig.js';
import { guideFor, guideLines } from '../../src/strength/guides.js';

const move = MOVES['db-squat'];
const HEAD = 10.5; // half the height of a wide adjustable head, in figure units

test('the weights hang straight down beside the legs and stay clear of the floor', () => {
  for (let t = 0; t <= 1; t += 0.05) for (const s of ['near', 'far']) {
    const j = jointsOf(move, t);
    assert.ok(Math.abs(j[s].wrist[0] - j.shoulder[0]) < 4, `${s} hand not under the shoulder at ${t.toFixed(2)}`);
    assert.ok(j[s].wrist[1] + 3 + HEAD < FLOOR - 5, `${s} dumbbell on the floor at ${t.toFixed(2)}`);
  }
});

test('the way in picks the pair up from the floor, one in each hand, and the way out is the same picture', () => {
  const m = fromStart(move);
  const dbs = (t) => wayFrame(m, t).items.flatMap((i) => gearIn(i.prims)).filter((g) => g.kind === 'db');
  assert.equal(dbs(0).length, 2);
  for (const g of dbs(0)) assert.ok(g.at[1] > FLOOR - 10, 'waits on the floor');
  const top = dbs(wayIn(m).length - 1);
  for (const g of top) assert.ok(g.at[1] < 120, 'ends at the thighs');
  assert.deepEqual(move.cards.finish.pose, move.cards.setup.frames[0].pose);
});

test('the thigh line turns lime only when the thighs are level', () => {
  const lime = (t) => guideLines(move, jointsOf(move, t), guideFor('db-squat', 'bottom')).some((p) => p.c === 'lime' || p.stroke === 'lime');
  assert.ok(!lime(0) && !lime(0.7));
  assert.ok(lime(1));
});
