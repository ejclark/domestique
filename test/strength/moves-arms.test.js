/**
 * Arm lifts (curls and lateral raises): checks the shared technique test
 * can't make, because these moves draw their working muscle themselves
 * (figure-arms.js) and some are drawn from the front.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { scene } from '../../src/strength/card.js';
import { joints } from '../../src/strength/figure.js';

const ARMS = ['lateral-raise', 'ez-curl', 'hammer-curl', 'curl', 'incline-curl', 'lean-lateral-raise', 'ez-reverse-curl', 'preacher-curl', 'band-lateral-raise', 'band-curl'];
const drawn = ARMS.filter((id) => MOVES[id]);
const CURLS = drawn.filter((id) => /curl/.test(id) && id !== 'incline-curl' && id !== 'preacher-curl');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('arm moves light the working muscle on the rep cards, never on the set-up or the Don\'t', () => {
  assert.ok(drawn.length >= 3);
  for (const id of drawn) {
    for (const c of ['start', 'bottom', 'up']) assert.ok(scene(MOVES[id], c).some((p) => p.c === 'lime'), `${id} ${c}`);
    for (const c of ['setup', 'mistake']) assert.ok(!scene(MOVES[id], c).some((p) => p.c === 'lime'), `${id} ${c}`);
  }
});

test('standing curls: the elbow stays put from top to bottom, the hand travels', () => {
  for (const id of CURLS) {
    const m = MOVES[id];
    const [s, b, u] = ['start', 'bottom', 'up'].map((c) => joints(m.cards[c].pose));
    assert.ok(dist(s.near.elbow, b.near.elbow) < 6 && dist(u.near.elbow, b.near.elbow) < 6, `${id}: elbow moves ${dist(s.near.elbow, b.near.elbow).toFixed(1)}`);
    assert.ok(s.near.wrist[1] < b.near.wrist[1] - 35, `${id}: the hand curls up`);
    assert.ok(b.near.elbow[0] - b.shoulder[0] < 6, `${id}: the elbow hangs by the ribs at the bottom`);
  }
});

test('lateral raises: drawn from the front, arms level with the shoulders at the top, never above', () => {
  for (const id of drawn.filter((x) => /lateral/.test(x))) {
    const m = MOVES[id];
    const t = joints(m.cards.start.pose);
    assert.ok(Math.abs(t.near.wrist[1] - t.shoulder[1]) < 16, `${id}: hand at shoulder height (${(t.near.wrist[1] - t.shoulder[1]).toFixed(0)})`);
    assert.ok(scene(m, 'setup').some((p) => p.k === 'text' && /front view/.test(p.s)), `${id} says it is a front view`);
    const w = joints(m.cards.mistake.pose);
    assert.ok(w.near.wrist[1] < w.shoulder[1] - 4, `${id}: the Don't card goes above the shoulder`);
  }
});
