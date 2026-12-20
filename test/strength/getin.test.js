/**
 * The way in, moving (src/strength/getin.js): a lift's Set up step cards
 * loop from step 1 through each step to Start, and what the lifter holds
 * stays in the hand. Blind beginners on the presses, hip thrust, leg curl
 * and triceps all named the getting-in move as the hardest thing to
 * picture from stills (strength round 9).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { jointsOf, setupCards } from '../../src/strength/card.js';
import { joints, FLOOR } from '../../src/strength/figure.js';
import { wayIn, wayCard, wayPhase, wayLead, wayPose, wayFrame, wayScene, waySvg, loadOf, pointsOf, carry, footTurn, sheetMeta, STEP_S, END_HOLD } from '../../src/strength/getin.js';

const loops = Object.values(MOVES).filter((m) => wayIn(m));
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const samePt = (p, q, e = 1e-6) => near(p[0], q[0], e) && near(p[1], q[1], e);
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

test('the lifts riders named get a way-in loop: steps then Start (presses, hip thrust, leg curl, triceps)', () => {
  // fix list r7: sit, kick each knee up (dumbbells to the chest), press up
  assert.deepEqual(wayIn(MOVES['db-bench']), ['setup-1', 'setup-2', 'setup', 'start']);
  assert.deepEqual(wayIn(MOVES['incline-press']), ['setup-1', 'setup-2', 'setup', 'start']);
  assert.deepEqual(wayIn(MOVES['seated-ohp']), ['setup-1', 'setup-2', 'setup', 'start']);
  // the last step's pose is Start's: no still second in the loop
  // round 7: the hip thrust is five steps now (wall, shake-test, sit, towel, edge)
  assert.deepEqual(wayIn(MOVES['db-hip-thrust']).at(-1), 'start');
  // fix list r7: the triceps' way in is three steps now (on the thigh, to the chest, pressed up)
  assert.deepEqual(wayIn(MOVES.triceps), ['setup-1', 'setup-2', 'setup', 'start']);
  // one Set up card with a ghost Start: Set up -> Start (no lift uses it since r7; a stand-in move keeps it pinned)
  const one = { ...MOVES.triceps, cards: { ...MOVES.triceps.cards, setup: { pose: MOVES.triceps.cards.setup.pose, ghost: 'start' } } };
  assert.deepEqual(wayIn(one), ['setup', 'start']);
});

test('no loop where it cannot be drawn cleanly: a front-view step, loop: false, a one-card Set up with no ghost Start', () => {
  assert.equal(wayIn(MOVES['lateral-raise']), null, 'step 2 is drawn from the front');
  assert.equal(MOVES['leg-extension'].cards.setup.loop, false);
  assert.equal(wayIn(MOVES['leg-extension']), null);
  // round 7: the leg curl's first steps stand beside a bench drawn further left (like the extension)
  assert.equal(wayIn(MOVES['leg-curl']), null);
  assert.equal(wayIn(MOVES.row), null);
  assert.equal(wayCard(MOVES.row, 'setup'), null);
});

test('tapping a Set up card plays the way in, the Finish card the way out; rep and Don\'t cards are not way cards', () => {
  const m = MOVES['db-bench'];
  for (const id of setupCards(m)) assert.equal(wayCard(m, id), 'in', id);
  assert.equal(wayCard(m, 'finish'), 'out');
  for (const id of ['start', 'bottom', 'up', 'mistake']) assert.equal(wayCard(m, id), null, id);
});

test('the phase: a hold at step 1, about 1.5 s a step stopping on each key, a hold at Start, then again; back runs it the other way', () => {
  const n = 2;
  const total = n * STEP_S + 2 * END_HOLD;
  assert.ok(STEP_S >= 1.2 && STEP_S <= 1.8, 'a calm pace');
  assert.equal(wayPhase(n, 0), 0);
  assert.equal(wayPhase(n, END_HOLD - 0.01), 0, 'holds on step 1');
  assert.ok(near(wayPhase(n, END_HOLD + STEP_S), 1), 'on key 1 after one step');
  assert.ok(near(wayPhase(n, END_HOLD + STEP_S / 2), 0.5));
  assert.equal(wayPhase(n, total - 0.01), n, 'holds on Start');
  assert.equal(wayPhase(n, total), 0, 'then starts again');
  let last = -1;
  for (let s = 0; s < total; s += 0.05) {
    const at = wayPhase(n, s);
    assert.ok(at >= last - 1e-9, `never goes back on the way in (${s.toFixed(2)} s)`);
    last = at;
    assert.ok(near(wayPhase(n, s, { back: true }), n - at), 'back: the same, from Start');
  }
  assert.equal(wayLead(0), 0);
  assert.ok(near(wayPhase(n, wayLead(1)), 1), 'a tap on step 2 starts there');
});

test('phase -> pose order: the figure is each key\'s pose on its key, in order, and moves between them', () => {
  for (const m of loops) {
    const keys = wayIn(m);
    keys.forEach((k, i) => assert.deepEqual(joints(wayPose(m, i)), jointsOf(m, k), `${m.id}: ${k} at ${i}`));
    const n = keys.length - 1;
    const seen = [];
    for (let s = 0; s < n * STEP_S + 2 * END_HOLD; s += 0.1) {
      const at = wayPhase(n, s);
      if (Number.isInteger(at) && seen.at(-1) !== at) seen.push(at);
    }
    assert.deepEqual(seen, keys.map((_, i) => i), `${m.id}: passes step 1 ... Start in order`);
    for (let i = 0; i < n; i++) assert.notDeepEqual(joints(wayPose(m, i + 0.5)), jointsOf(m, keys[i]), `${m.id}: moves between ${keys[i]} and ${keys[i + 1]}`);
  }
});

test('on each key the load is the still card\'s own drawing, exactly', () => {
  for (const m of loops) wayIn(m).forEach((k, i) => {
    const f = wayFrame(m, i);
    const own = loadOf(m, k, jointsOf(m, k));
    if (own.near.length) assert.deepEqual(f.near, own.near, `${m.id} ${k}: near`);
    if (own.far.length) assert.deepEqual(f.far, own.far, `${m.id} ${k}: far`);
  });
});

test('the load stays in the hand: never farther from its wrist than on either key it moves between (no floating dumbbells)', () => {
  for (const m of loops) {
    const keys = wayIn(m);
    for (let i = 0; i < keys.length - 1; i++) {
      const reach = (side) => Math.max(...[keys[i], keys[i + 1]].map((k) => {
        const j = jointsOf(m, k);
        const pts = pointsOf(loadOf(m, k, j)[side]);
        return pts.length ? Math.max(...pts.map((p) => dist(p, j[side].wrist))) : 0;
      }));
      for (let u = 0; u <= 1; u += 0.05) {
        const f = wayFrame(m, i + u);
        for (const side of ['near', 'far']) {
          const r = reach(side) + 3;
          for (const p of pointsOf(f[side])) assert.ok(dist(p, f.j[side].wrist) <= r, `${m.id} ${keys[i]}->${keys[i + 1]} u ${u.toFixed(2)} ${side}: ${dist(p, f.j[side].wrist).toFixed(1)} > ${r.toFixed(1)}`);
        }
      }
    }
  }
});

test('feet never sink lower than the floor (or a key\'s own foot) on the way in (a half-turned foot turns toes up)', () => {
  const low = (j) => Math.max(...['near', 'far'].flatMap((s) => [j[s].toe[1], j[s].heel[1]]));
  for (const m of loops) {
    const keys = wayIn(m);
    for (let at = 0; at <= keys.length - 1; at += 0.05) {
      const i = Math.min(Math.floor(at), keys.length - 2);
      const floor = Math.max(FLOOR, low(jointsOf(m, keys[i])), low(jointsOf(m, keys[i + 1]))) + 1;
      assert.ok(low(joints(wayPose(m, at))) <= floor, `${m.id} at ${at.toFixed(2)}: foot y ${low(joints(wayPose(m, at))).toFixed(1)} > ${floor.toFixed(1)}`);
    }
  }
  assert.equal(footTurn(180, 0, 0.5) % 360, 270, 'toes up (y up is negative)');
  assert.equal(footTurn(180, 0, 1), 0, 'lands on the key exactly');
  assert.equal(footTurn(10, 350, 0.5), 0, 'the short way');
});

test('carry: a load keeps its place against the wrist and turns the short way round its long axis', () => {
  const bar = (c, deg) => { const d = [Math.cos(deg * Math.PI / 180) * 10, Math.sin(deg * Math.PI / 180) * 10]; return [{ k: 'line', pts: [[c[0] - d[0], c[1] - d[1]], [c[0] + d[0], c[1] + d[1]]], w: 3, c: 'kit' }]; };
  const A = bar([50, 50], 90), B = bar([100, 20], -28);
  assert.deepEqual(carry(A, [50, 50], B, [100, 20], [50, 50], 0), A);
  const end = carry(A, [50, 50], B, [100, 20], [100, 20], 1)[0].pts;
  B[0].pts.forEach((p, i) => assert.ok(samePt(end[i], p, 1e-9)));
  const mid = carry(A, [50, 50], B, [100, 20], [75, 35], 0.5)[0].pts;
  const ang = Math.atan2(mid[1][1] - mid[0][1], mid[1][0] - mid[0][0]) * 180 / Math.PI;
  assert.ok(Math.abs(((ang % 180) + 180) % 180 - 121) < 2, `half of the 62° turn from upright (got ${ang.toFixed(1)})`);
  assert.ok(near(dist(mid[0], mid[1]), 20, 0.5), 'keeps its length');
  assert.ok(samePt([(mid[0][0] + mid[1][0]) / 2, (mid[0][1] + mid[1][1]) / 2], [75, 35], 1e-9), 'in the hand');
  // the far hand's load a still leaves out (behind the thigh) is carried; the near hand's (set down) goes at half way
  assert.equal(carry(A, [50, 50], [], [0, 0], [60, 50], 0.7).length, 0);
  assert.deepEqual(carry(A, [50, 50], [], [0, 0], [60, 50], 0.7, { hidden: true })[0].pts[0], [60, 40]);
});

test('frames draw as 200 x 200 loop pictures with no words but the weight; the sheet line says tap 0 for the way in', () => {
  const m = MOVES['seated-ohp'];
  const svg = waySvg(m, 1.5);
  assert.match(svg, /viewBox="0 0 200 200"/);
  assert.match(svg, /aria-label="Seated dumbbell shoulder press: get in, moving"|aria-label="[^"]+: get in, moving"/);
  assert.deepEqual(wayScene(m, 0.3, { start: 'Start: 25 lb each hand' }).filter((p) => p.k === 'text').map((p) => (p.lead ?? '') + p.s), ['Start: 25 lb each hand']);
  assert.match(sheetMeta(m), /tap 0 to see the get in, 1, 2 or 3 to see the rep\.$/);
  assert.match(sheetMeta(MOVES.row), /tap 1, 2 or 3 to see it move\.$/);
});
