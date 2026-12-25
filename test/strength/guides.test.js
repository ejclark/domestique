/** Lines to hold: only when a lesson asks, one at a time, off the face, and on target exactly when the body is. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { scene, jointsOf, repPhase, cardSvg } from '../../src/strength/card.js';
import { setLook, LOOK } from '../../src/strength/look.js';
import { stillsOf } from '../../src/strength/teach.js';
import { angledView, turnedView, TURNED } from '../../src/strength/angled.js';
import { guidesOf, guideFor, guideLines } from '../../src/strength/guides.js';

const colors = (id, t, i) => new Set(guideLines(MOVES[id], jointsOf(MOVES[id], t), i).filter((p) => p.k === 'circle' && p.c !== 'none').map((p) => p.c));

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

test('the five easy-day lifts each have a line, tied to one of the lesson’s own pictures', () => {
  for (const id of ['bodyweight-squat', 'db-bench', 'row', 'incline-press', 'curl']) {
    const stills = stillsOf(id).map((s) => s.at);
    assert.ok(guidesOf(id).length, id);
    for (const g of guidesOf(id)) assert.ok(stills.includes(g.still), `${id}: no picture called ${g.still}`);
  }
  assert.equal(guideFor('row', 'top'), 1);
  assert.equal(guideFor('row', 'setup'), null);
});

test('a turned press comes round from the side without a jump, and stays light', () => {
  setLook('ink');
  try {
    const m = MOVES['db-bench'];
    const middle = (turn) => { const c = turnedView(m, 0, { turn }).filter((p) => p.k === 'poly' && p.c === 'kit').flatMap((p) => p.pts); return [0, 1].map((k) => c.reduce((s, p) => s + p[k], 0) / c.length); };
    let was = middle(0.01);
    for (let u = 0.04; u <= 1; u += 0.04) { const now = middle(u); assert.ok(Math.hypot(now[0] - was[0], now[1] - was[1]) < 6, `a jump at ${u.toFixed(2)}`); was = now; }
    assert.ok(cardSvg(m, 1, { mode: 'demo' }).length < 42000);
    assert.notEqual(cardSvg(m, 0, { mode: 'demo', turn: 0 }), cardSvg(m, 0, { mode: 'demo' }), 'turn 0 is still the side view');
  } finally { setLook(LOOK); }
});

test('the other lifts: a line each where the lift has one to hold, drawn, tied to a lesson picture, and lime at the moment it is taught', () => {
  const none = ['band-pull-apart', 'face-pull', 'lean-lateral-raise', 'reverse-crunch']; // what matters points at you in the only view, or has no line
  const known = new Set(Object.keys(MOVES).flatMap((id) => stillsOf(id).map((s) => s.at)));
  assert.ok(known.size);
  for (const id of Object.keys(MOVES)) {
    if (none.includes(id)) { assert.equal(guidesOf(id).length, 0, id); continue; }
    assert.ok(guidesOf(id).length, `${id} has no line`);
    guidesOf(id).forEach((g, i) => {
      assert.ok(stillsOf(id).some((s) => s.at === g.still), `${id}: no picture called ${g.still}`);
      if (g.kind === 'flare') return; // only in the turned view, tested above
      assert.deepEqual([...colors(id, g.at, i)], ['lime'], `${id}: at ${g.at} the body is on its own line`);
    });
  }
});

test('a line that is broken says so: a bent back knee, a dropped hip, an elbow that drifts', () => {
  const off = (id, t, bend) => { const j = structuredClone(jointsOf(MOVES[id], t)); bend(j); return guideLines(MOVES[id], j, 0).some((p) => p.c === 'cyan'); };
  assert.ok(off('push-up', 0.5, (j) => { j.hip[1] += 14; }), 'hips sag');
  assert.ok(off('triceps', 1, (j) => { j.near.elbow[0] += 9; }), 'the elbow drifts');
  assert.ok(off('ohp', 0, (j) => { j.near.wrist[0] += 9; }), 'the hand leaves the elbow');
  assert.ok(off('split-squat', 1, (j) => { j.hip[1] -= 12; }), 'stops high');
});
