/** Lines to hold: only when a lesson asks, one at a time, off the face, and on target exactly when the body is. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { scene, jointsOf, repPhase } from '../../src/strength/card.js';
import { setLook, LOOK } from '../../src/strength/look.js';
import { angledView, TURNED } from '../../src/strength/angled.js';
import { guidesOf, guideLines } from '../../src/strength/guides.js';

const colors = (id, t, i) => new Set(guideLines(MOVES[id], jointsOf(MOVES[id], t), i).filter((p) => p.k === 'circle').map((p) => p.c));

test('the goblet squat: the weight stays on its upright line all the way, and the thighs reach level only at the bottom', () => {
  for (const t of [0, 0.25, 0.5, 0.75, 1]) assert.deepEqual([...colors('goblet-squat', t, 0)], ['lime'], `weight on the line at ${t}`);
  assert.deepEqual([...colors('goblet-squat', 0, 1)], ['cyan']);
  assert.deepEqual([...colors('goblet-squat', 0.7, 1)], ['cyan']);
  assert.deepEqual([...colors('goblet-squat', 1, 1)], ['lime']);
  // a weight that drifts forward leaves the line
  const j = jointsOf(MOVES['goblet-squat'], 0.5);
  const drifted = { ...j, near: { ...j.near, wrist: [j.near.wrist[0] + 8, j.near.wrist[1]] } };
  assert.ok(guideLines(MOVES['goblet-squat'], drifted, 0).every((p) => p.c === 'cyan'));
});

test('no line crosses a face, and a set shows none, nor any stroke behind the weight', () => {
  setLook('ink');
  try {
    for (const m of Object.values(MOVES)) {
      guidesOf(m.id).forEach((g, i) => { for (let t = 0; t <= 1; t += 0.1) { const j = jointsOf(m, t); for (const p of guideLines(m, j, i)) if (p.k === 'circle') assert.ok(Math.hypot(p.at[0] - j.head[0], p.at[1] - j.head[1]) > 15, `${m.id} at ${t}`); } });
      const at = repPhase(m.tempo, 0.7, m.starts);
      assert.equal(scene(m, at, { sec: 0.7 }).length - scene(m, at).length < 4, true, `${m.id}: only the headband may move behind`);
    }
  } finally { setLook(LOOK); }
});

test('the bench turned toward the feet: both halves of the chest in sight at the bottom, where they work hardest', () => {
  const inside = ([x, y], P) => { let hit = false; P.forEach(([x1, y1], i) => { const [x2, y2] = P.at(i - 1); if ((y1 > y) !== (y2 > y) && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) hit = !hit; }); return hit; };
  for (const t of [0, 0.5, 1]) {
    const prims = angledView(MOVES['db-bench'], t, { stand: TURNED });
    const chest = prims.filter((p) => p.k === 'poly' && p.c === 'work');
    assert.equal(chest.length, 2, 'both halves');
    for (const c of chest) { const mid = [0, 1].map((k) => c.pts.reduce((a, p) => a + p[k], 0) / c.pts.length); assert.ok(!prims.slice(prims.indexOf(c) + 1).some((p) => p.k === 'poly' && !['work', 'idle'].includes(p.c) && inside(mid, p.pts)), `covered at ${t}`); }
  }
});
