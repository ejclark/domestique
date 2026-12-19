/**
 * The press group's technique pictures (incline and floor presses,
 * shoulder presses, triceps lifts): positions a beginner copies from the
 * picture, so they must be right in the geometry, not only in the words.
 * The shared checks (cards, cues, captions, limbs, feet, colors) live in
 * technique.test.js; these pin each lift's own positions.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { scene } from '../../src/strength/card.js';
import { joints } from '../../src/strength/figure.js';

const J = (id, card) => joints(MOVES[id].cards[card].pose);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const has = (id) => Boolean(MOVES[id]);

test('presses: the working muscle shows in lime on the Start, Bottom and Up cards only', () => {
  for (const id of ['incline-press', 'seated-ohp', 'skull-crusher', 'triceps', 'ez-floor-press', 'floor-press', 'ohp', 'ez-ohp', 'close-press', 'kickback'].filter(has)) {
    for (const c of ['start', 'bottom', 'up']) assert.ok(scene(MOVES[id], c).some((p) => p.c === 'lime'), `${id} ${c}`);
    for (const c of ['setup', 'mistake']) assert.ok(!scene(MOVES[id], c).some((p) => p.c === 'lime'), `${id} ${c}: no lime`);
  }
});

test('incline press: dumbbells over the shoulders at the top, forearm upright at the bottom, the Don\'t card sits up', () => {
  const s = J('incline-press', 'start');
  assert.ok(Math.abs(s.near.wrist[0] - s.shoulder[0]) <= 4 && s.near.wrist[1] < s.shoulder[1] - 45, 'over the shoulders');
  const b = J('incline-press', 'bottom');
  assert.ok(Math.abs(b.near.wrist[0] - b.near.elbow[0]) <= 3, 'wrist stacked over the elbow');
  const lean = (j) => (Math.atan2(j.shoulder[0] - j.hip[0], j.hip[1] - j.shoulder[1]) * 180) / Math.PI;
  assert.ok(lean(s) > 45 && lean(s) < 62, `torso about 30-45° above flat (lean ${lean(s).toFixed(0)}° from upright)`);
  assert.ok(lean(J('incline-press', 'mistake')) < 35, 'the Don\'t card sits much more upright');
});

test('shoulder presses: arms near straight overhead at the top, forearm upright at chin height at the bottom', () => {
  for (const id of ['seated-ohp', 'ohp'].filter(has)) {
    const s = J(id, 'start');
    assert.ok(dist(s.shoulder, s.near.wrist) > 52, `${id}: arms near straight at the top`);
    assert.ok(Math.abs(s.near.wrist[0] - s.shoulder[0]) <= 6, `${id}: hands over the shoulders`);
    const b = J(id, 'bottom');
    assert.ok(Math.abs(b.near.wrist[0] - b.near.elbow[0]) <= 3 && b.near.wrist[1] < b.near.elbow[1], `${id}: forearm upright`);
    assert.ok(Math.abs(b.near.wrist[1] - (b.head[1] + 8)) <= 8, `${id}: hands at about chin height`);
  }
});

test('skull crusher: the elbow stays put from top to bottom; the Don\'t card lets it drift toward the feet', () => {
  const s = J('skull-crusher', 'start');
  const b = J('skull-crusher', 'bottom');
  const u = J('skull-crusher', 'up');
  assert.ok(dist(b.near.elbow, u.near.elbow) < 3, 'the Up card keeps the elbow where the Bottom card had it');
  assert.ok(b.near.elbow[1] < b.shoulder[1] - 20, 'elbow points up at the bottom');
  assert.ok(Math.abs(b.near.elbow[0] - b.shoulder[0]) < 8, 'upper arm near vertical');
  assert.ok(s.near.wrist[1] < s.shoulder[1] - 45, 'arms straight up at the top');
  assert.ok(b.near.wrist[0] > b.head[0], 'bar ends at the head end, past the forehead');
  assert.ok(J('skull-crusher', 'mistake').near.elbow[0] < b.near.elbow[0] - 12, 'the Don\'t card moves the elbow toward the hips');
});
