/**
 * The pulling lifts' pictures (moves: row, cs-row, ...; helpers in
 * figure-pulls.js). The shared checks live in technique.test.js; these pin
 * what a pull needs on top: the lime it paints itself is a muscle the
 * library says the lift works and shows only on the rep cards, and each
 * lift's key positions (the elbow ends by the ribs, the arm hangs long at
 * the bottom, the support stays put).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { scene } from '../../src/strength/card.js';
import { joints, FLOOR } from '../../src/strength/figure.js';
import { EXERCISES } from '../../src/strength/library.js';
import { PULL_MUSCLES, paint, topView } from '../../src/strength/figure-pulls.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const painted = Object.values(MOVES).filter((m) => m.paint);

test('a pull paints only muscles the library says it works, only on the rep cards', () => {
  assert.ok(painted.length >= 2);
  for (const m of painted) {
    const ex = EXERCISES[m.id];
    for (const name of m.paint) {
      assert.ok(PULL_MUSCLES.includes(name), `${m.id}: ${name} is drawable`);
      assert.ok([...ex.muscles, ...ex.also].includes(name), `${m.id}: ${name} is in the library`);
    }
    for (const c of ['start', 'bottom', 'up']) assert.ok(scene(m, c).some((p) => p.c === 'lime'), `${m.id} ${c} shows the working muscle`);
    for (const c of ['setup', 'mistake']) assert.ok(!scene(m, c).some((p) => p.c === 'lime'), `${m.id} ${c} has no lime`);
  }
  assert.deepEqual(paint(joints(MOVES.row.cards.setup.pose), 'setup', ['back']), []);
  assert.throws(() => paint(joints(MOVES.row.cards.start.pose), 'start', ['quads']), /unknown pulling muscle/);
});

test('rows: the arm hangs long at the bottom, and at the top the elbow is back by the torso', () => {
  for (const id of ['row', 'cs-row']) {
    const m = MOVES[id];
    const b = joints(m.cards.bottom.pose);
    assert.ok(dist(b.shoulder, b.near.wrist) > 50, `${id}: arm long at the bottom (${dist(b.shoulder, b.near.wrist).toFixed(1)})`);
    assert.ok(Math.abs(b.near.wrist[0] - b.shoulder[0]) < 6, `${id}: the dumbbell hangs under the shoulder`);
    const t = joints(m.cards.start.pose);
    assert.ok(t.near.elbow[0] < t.shoulder[0] - 15, `${id}: the elbow ends behind the shoulder`);
    assert.ok(Math.abs(t.near.wrist[0] - t.near.elbow[0]) < 8, `${id}: forearm hangs under the elbow at the top`);
    assert.equal(m.tempo.down, 2);
    assert.equal(m.tempo.up, 1);
  }
});

test('one-arm row: knee and hand on the bench, other foot flat on the floor, in every card', () => {
  const m = MOVES.row;
  const y = m.supports[0].y;
  for (const c of ['setup', 'start', 'bottom', 'up', 'mistake']) {
    const j = joints(m.cards[c].pose);
    assert.ok(j.far.knee[1] > y - 9 && j.far.knee[1] < y, `${c}: far knee on the pad (${j.far.knee[1].toFixed(1)})`);
    assert.ok(j.far.wrist[1] > y - 9 && j.far.wrist[1] < y, `${c}: far hand on the pad`);
    assert.equal(m.cards[c].pose.legs.near.foot, 0, `${c}: near foot flat`);
    assert.ok(j.near.ankle[1] > FLOOR - 7, `${c}: near foot on the floor`);
  }
  const mist = joints(m.cards.mistake.pose);
  const top = joints(m.cards.start.pose);
  assert.ok(mist.shoulder[1] < top.shoulder[1] - 8, 'the Don\'t card swings the chest up');
});

test('chest-supported row: the chest stays on the pad through the rep, and leaves it only on the Don\'t card', () => {
  const m = MOVES['cs-row'];
  const lean = (c) => m.cards[c].pose.lean;
  for (const c of ['setup', 'start', 'bottom', 'up']) assert.equal(lean(c), 50, `${c}: torso along the incline`);
  assert.ok(lean('mistake') < 40);
});

test('the top-down view draws a T at 90 degrees and arms forward at 0', () => {
  const hands = (s) => topView(0, 0, 80, 80, s).filter((p) => p.k === 'circle' && p.r === 4.5).map((p) => p.at);
  const [l, r] = hands(90);
  assert.ok(Math.abs(l[1] - r[1]) < 1e-9 && r[0] - l[0] > 50, 'a T');
  const [l0, r0] = hands(0);
  assert.ok(Math.abs(r0[0] - l0[0] - 24) < 1e-9, 'forward, shoulder-width');
});
