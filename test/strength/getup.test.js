/** Getting up after a set: from where the lift left him to standing, two to four seconds, nothing jumps and no planted foot slides. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { jointsOf } from '../../src/strength/card.js';
import { SEG, FLOOR } from '../../src/strength/figure.js';
import { getUp, kindOf } from '../../src/strength/getup.js';
import { setLook, LOOK } from '../../src/strength/look.js';

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const points = (j) => ({ hip: j.hip, shoulder: j.shoulder, head: j.head, ...Object.fromEntries(['near', 'far'].flatMap((s) => ['knee', 'ankle', 'elbow', 'wrist'].map((k) => [`${s} ${k}`, j[s][k]]))) });

test('the three to call by name, and every lift that ends lying, seated or on the floor', () => {
  for (const k of ['up', 'down', 'seated']) assert.equal(getUp(k).kind, k);
  assert.equal(getUp('curl'), null, 'a lift done standing needs none');
  for (const id of ['db-bench', 'incline-press', 'leg-curl', 'seated-ohp', 'floor-press', 'push-up', 'cs-row']) assert.ok(getUp(id), id);
});

for (const id of ['up', 'down', 'seated', ...Object.keys(MOVES).filter((k) => kindOf(MOVES[k]))]) test(`${id}: starts where the set ended, ends standing, two to four seconds, no jump`, () => {
  const g = getUp(id);
  assert.ok(g.sec >= 2 && g.sec <= 4, `${g.sec} s`);
  if (MOVES[id]) assert.ok(far(g.joints(0).hip, jointsOf(MOVES[id], 0).hip) < 0.01 && far(g.joints(0).near.wrist, jointsOf(MOVES[id], 0).near.wrist) < 0.01, 'the same body as the set');
  const end = g.joints(g.sec);
  assert.ok(Math.abs(end.hip[1] - 98) < 1 && Math.abs(end.shoulder[0] - end.hip[0]) < 3 && end.near.ankle[1] === 177, 'standing tall');
  let was = points(g.joints(0));
  for (let t = 1 / 30; t <= g.sec; t += 1 / 30) {
    const j = g.joints(t);
    const now = points(j);
    for (const [k, p] of Object.entries(now)) {
      assert.ok(far(p, was[k]) < 11, `${k} jumps ${far(p, was[k]).toFixed(1)} at ${t.toFixed(2)}`);
      assert.ok(p[1] < FLOOR + 1.5, `${k} under the floor at ${t.toFixed(2)}`);
    }
    for (const s of ['near', 'far']) assert.ok(far(j[s].knee, j[s].ankle) < SEG.shin + 0.5 && far(j[s].elbow, j[s].wrist) < SEG.fore + 0.5, `${s} limb stretched at ${t.toFixed(2)}`);
    was = now;
  }
});

test('it draws in the look the lifts wear', () => {
  setLook('ink');
  try { assert.match(getUp('up').svg(1), /^<svg/); assert.equal(getUp('up').box.length, 4); } finally { setLook(LOOK); }
});
