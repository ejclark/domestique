/**
 * Leg lifts: what their technique sheets don't measure. The back turns on the
 * bench edge in a hip thrust instead of sliding, a goblet squat's dumbbell goes
 * between the knees, and the front views stand on two tracks with the front
 * knee over its toes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../../src/strength/look.js';
import { joints } from '../../src/strength/figure.js';
import { MOVES } from '../../src/strength/technique.js';
import { jointsOf, scene } from '../../src/strength/card.js';
import { FRONT_VIEWS } from '../../src/strength/split-front.js';
import { BENCH } from '../../src/strength/moves/ez-hip-thrust.js';

test('hip thrusts: the pad edge stays on one spot of the back, just under the shoulder blades, all the way', () => {
  for (const id of ['db-hip-thrust', 'ez-hip-thrust']) {
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const j = jointsOf(MOVES[id], Math.min(t, 1));
      const d = [j.hip[0] - j.shoulder[0], j.hip[1] - j.shoulder[1]].map((x) => x / 48);
      const e = [BENCH.x1 - j.shoulder[0], BENCH.y - j.shoulder[1]];
      const down = e[0] * d[0] + e[1] * d[1];
      assert.ok(Math.abs(down - 12) < 0.5, `${id} ${t.toFixed(2)}: ${down.toFixed(1)} below the shoulder joint`);
      assert.ok(Math.abs(Math.abs(e[0] * d[1] - e[1] * d[0]) - 7) < 0.5, `${id} ${t.toFixed(2)}: the back rests on it`);
    }
  }
});

test('goblet squat: at the bottom the dumbbell is between the knees, so the near leg is drawn over it', () => {
  const P = scene(MOVES['goblet-squat'], 1, { mode: 'demo' });
  const last = (c) => P.findLastIndex((p) => p.c === c);
  assert.ok(P.some((p) => p.c === 'kit'), 'the dumbbell is drawn');
  assert.ok(last('kit') < last('far'), 'the shorts, on the near thigh, come after it');
});

test('front views of the one-leg lifts: two tracks apart, the front knee over its toes; a one-leg deadlift is level', () => {
  for (const id of ['split-squat', 'reverse-lunge', 'rfe-split-squat', 'rfe-1half']) {
    const P = FRONT_VIEWS[id].draw();
    const tracks = P.filter((p) => p.c === 'cyan' && p.dash);
    assert.equal(tracks.length, 2, id);
    assert.ok(Math.abs(tracks[0].pts[1][0] - tracks[1].pts[1][0]) > 18, `${id}: hip width apart, not one line`);
    const [knee, toe] = P.find((p) => p.c === 'cyan' && !p.dash).pts;
    assert.ok(Math.abs(knee[0] - toe[0]) < 3 && toe[1] > knee[1] + 30, `${id}: knee over toes`);
  }
  const [a, b] = FRONT_VIEWS['sl-rdl'].draw().find((p) => p.c === 'cyan').pts;
  assert.ok(Math.abs(a[1] - b[1]) < 0.01, 'shoulders level');
});

test('a Don\'t card bends the back the way its words say: arched is belly out, rounded is belly in', () => {
  // which side of the hip-to-shoulder line the middle of the back is on: + toward the belly
  const belly = (id) => { const j = joints(MOVES[id].cards.mistake.pose); const [L, M] = [j.shoulder, j.mid].map((q) => [q[0] - j.hip[0], q[1] - j.hip[1]]); return (j.face * (M[1] * L[0] - M[0] * L[1])) / Math.hypot(...L); };
  let seen = 0;
  for (const [id, m] of Object.entries(MOVES)) {
    if (!m.mistake || m.cards.mistake.pose.upper === undefined) continue;
    if (/arch/i.test(m.mistake.fault)) { seen += 1; assert.ok(belly(id) > 3, `${id}: ${m.mistake.fault}, drawn ${belly(id).toFixed(1)}`); }
    if (/round/i.test(m.mistake.fault)) { seen += 1; assert.ok(belly(id) < -3, `${id}: ${m.mistake.fault}, drawn ${belly(id).toFixed(1)}`); }
  }
  assert.ok(seen >= 5, `${seen} lifts`);
});
