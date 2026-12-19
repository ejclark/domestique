/**
 * Legs group technique pictures (moves/<id>.js, figure-legs.js): checks
 * the shared technique test can't make for these lifts. Feet that hang on
 * purpose (under the leg attachment's pad, a tucked foot) are listed in a
 * move's supports with hang: true; only the lifts below may do that, and
 * every other foot still stands on the floor or a drawn surface. Plus each
 * lift's own positions (depth, shin angle, knee at the seat edge).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { CARDS, scene } from '../../src/strength/card.js';
import { FLOOR, THICK, joints } from '../../src/strength/figure.js';

const HANGING = { 'leg-extension': ['near', 'far'], 'leg-curl': ['near', 'far'], 'calf-raise': ['far'] };
const angleAt = (a, o, b) => {
  const u = [a[0] - o[0], a[1] - o[1]];
  const v = [b[0] - o[0], b[1] - o[1]];
  return (Math.acos((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))) * 180) / Math.PI;
};
const has = (id) => Boolean(MOVES[id]);

test('only lifts whose feet really leave the floor list hanging feet', () => {
  for (const m of Object.values(MOVES)) {
    const hang = (m.supports ?? []).filter((s) => s.hang);
    if (!HANGING[m.id]) { assert.equal(hang.length, 0, `${m.id} has no hanging feet`); continue; }
    // the sides that don't hang stand on a drawn surface in every card
    const real = (m.supports ?? []).filter((s) => !s.hang);
    for (const c of CARDS) {
      const j = joints(m.cards[c].pose);
      for (const side of ['near', 'far'].filter((s) => !HANGING[m.id].includes(s))) {
        const s = j[side];
        const low = Math.max(s.heel[1], s.toe[1]) + THICK.foot / 2;
        const x = (s.heel[0] + s.toe[0]) / 2;
        const ok = (low <= FLOOR + 0.5 && low >= FLOOR - 4) || real.some((b) => x >= b.x0 && x <= b.x1 && low <= b.y + 1 && low >= b.y - 4);
        assert.ok(ok, `${m.id} ${c} ${side}: stands on something`);
      }
    }
  }
});

test('leg attachment: the knees sit at the seat edge, the pad rides on the lower shin, about 90° at the bottom', () => {
  for (const id of ['leg-extension', 'leg-curl'].filter(has)) {
    const m = MOVES[id];
    const bench = m.supports.find((s) => !s.hang);
    for (const c of CARDS) {
      const j = joints(m.cards[c].pose);
      assert.ok(Math.abs(j.near.knee[0] - bench.x1) < 10, `${id} ${c}: knee ${j.near.knee[0].toFixed(0)} at the bench end ${bench.x1}`);
      const pad = scene(m, c).find((p) => p.k === 'circle' && p.r === 6);
      assert.ok(pad && Math.hypot(pad.at[0] - j.near.ankle[0], pad.at[1] - j.near.ankle[1]) < 14, `${id} ${c}: pad on the lower shin`);
    }
  }
  if (has('leg-extension')) {
    const b = joints(MOVES['leg-extension'].cards.bottom.pose);
    const k = angleAt(b.hip, b.near.knee, b.near.ankle);
    assert.ok(k > 80 && k < 100, `extension bottom knee ${k.toFixed(0)}°`);
    const t = joints(MOVES['leg-extension'].cards.start.pose);
    assert.ok(angleAt(t.hip, t.near.knee, t.near.ankle) > 165, 'extension starts with straight legs');
  }
  if (has('leg-curl')) {
    const t = joints(MOVES['leg-curl'].cards.start.pose);
    assert.ok(angleAt(t.hip, t.near.knee, t.near.ankle) < 100, 'curl starts with the heels curled in');
    const b = joints(MOVES['leg-curl'].cards.bottom.pose);
    assert.ok(angleAt(b.hip, b.near.knee, b.near.ankle) > 160, 'curl bottom: legs almost straight');
  }
});

test('reverse lunge: a long step back, back knee just above the floor, front shin about upright', () => {
  if (!has('reverse-lunge')) return;
  const m = MOVES['reverse-lunge'];
  const b = joints(m.cards.bottom.pose);
  assert.ok(b.far.knee[1] + THICK.shin / 2 < FLOOR && b.far.knee[1] > FLOOR - 18, `back knee at ${b.far.knee[1].toFixed(1)}`);
  const shin = (Math.atan2(b.near.knee[0] - b.near.ankle[0], b.near.ankle[1] - b.near.knee[1]) * 180) / Math.PI;
  assert.ok(Math.abs(shin) < 15, `front shin ${shin.toFixed(0)}° from upright`);
  assert.equal(m.cards.bottom.pose.legs.near.foot, 0, 'front foot flat');
  assert.ok(m.cards.mistake.pose.legs.near.foot > 20, 'the Don\'t card lifts the front heel');
});

test('hip thrusts: flat from knees to shoulders at the top, shins upright, upper back on the bench edge throughout', () => {
  for (const id of ['ez-hip-thrust', 'db-hip-thrust'].filter(has)) {
    const m = MOVES[id];
    const t = joints(m.cards.start.pose);
    assert.ok(Math.abs(t.shoulder[1] - t.hip[1]) < 4, `${id}: torso level on top`);
    const shin = (Math.atan2(t.near.knee[0] - t.near.ankle[0], t.near.ankle[1] - t.near.knee[1]) * 180) / Math.PI;
    assert.ok(Math.abs(shin) < 10, `${id}: shin ${shin.toFixed(0)}° on top`);
    for (const c of ['start', 'bottom', 'up']) {
      const j = joints(m.cards[c].pose);
      assert.ok(Math.abs(j.shoulder[0] - 40) < 6 && Math.abs(j.shoulder[1] - 137) < 6, `${id} ${c}: shoulders on the bench edge`);
    }
    const b = joints(m.cards.bottom.pose);
    assert.ok(b.hip[1] + 12 < FLOOR && b.hip[1] > FLOOR - 24, `${id}: hips just above the floor at the bottom`);
  }
});

test('split squat 1½ keeps the plain version\'s stance and shows the path: half up, down, all the way up', () => {
  if (!has('rfe-1half')) return;
  const m = MOVES['rfe-1half'];
  const base = MOVES['rfe-split-squat'];
  for (const c of ['setup', 'start', 'bottom']) assert.deepEqual(m.cards[c].pose, base.cards[c].pose, `${c} matches the plain split squat`);
  const ups = m.cards.up.arrows;
  assert.equal(ups.length, 3);
  assert.ok(ups[0].b[1] < ups[0].a[1] && ups[1].b[1] > ups[1].a[1] && ups[2].b[1] < ups[2].a[1], 'up, down, up');
  assert.ok(Math.abs(ups[2].a[1] - ups[2].b[1]) > 1.5 * Math.abs(ups[0].a[1] - ups[0].b[1]), 'the last one goes all the way');
  assert.match(m.up, /halfway.*bottom.*all the way.*one rep/);
});

test('split squat: back heel up and back foot fixed, back knee just above the floor, front heel down', () => {
  if (!has('split-squat')) return;
  const m = MOVES['split-squat'];
  for (const c of ['setup', 'start', 'bottom', 'up']) {
    assert.deepEqual(m.cards[c].pose.legs.far.ankle, m.cards.start.pose.legs.far.ankle, `${c}: feet stay put`);
    assert.equal(m.cards[c].pose.legs.near.foot, 0, `${c}: front foot flat`);
    assert.ok(m.cards[c].pose.legs.far.foot > 20, `${c}: back heel up`);
  }
  const b = joints(m.cards.bottom.pose);
  assert.ok(b.far.knee[1] + THICK.shin / 2 < FLOOR && b.far.knee[1] > FLOOR - 18, `back knee at ${b.far.knee[1].toFixed(1)}`);
});

test('calf raises: up on the balls of the feet, heels down at the bottom, knees straight, calves in lime on the rep cards', () => {
  for (const id of ['calf-raise', 'calf-raise-bw'].filter(has)) {
    const m = MOVES[id];
    assert.ok(m.cards.start.pose.legs.near.foot > 30, `${id}: starts up on the toes`);
    assert.equal(m.cards.bottom.pose.legs.near.foot, 0, `${id}: heel down at the bottom`);
    for (const c of ['start', 'bottom', 'up']) {
      const j = joints(m.cards[c].pose);
      assert.ok(angleAt(j.hip, j.near.knee, j.near.ankle) > 170, `${id} ${c}: knee straight`);
      assert.ok(scene(m, c).some((p) => p.c === 'lime'), `${id} ${c}: calf marked`);
    }
    const w = joints(m.cards.mistake.pose);
    assert.ok(angleAt(w.hip, w.near.knee, w.near.ankle) < 160, `${id}: the Don't card bends the knee`);
  }
});

test('glute bridge and bodyweight squat: shoulders stay down / heels stay down, the depth each names', () => {
  if (has('glute-bridge')) {
    const m = MOVES['glute-bridge'];
    for (const c of CARDS) assert.ok(joints(m.cards[c].pose).shoulder[1] > FLOOR - 16, `bridge ${c}: shoulders on the floor`);
    const t = joints(m.cards.start.pose);
    const k = angleAt(t.hip, t.near.knee, t.near.ankle);
    assert.ok(k > 60 && k < 100, `bridge top knee ${k.toFixed(0)}°`);
    assert.ok(joints(m.cards.bottom.pose).hip[1] > FLOOR - 16, 'bridge bottom: hips just off the floor');
  }
  if (has('bodyweight-squat')) {
    const b = joints(MOVES['bodyweight-squat'].cards.bottom.pose);
    assert.ok(b.hip[1] >= b.near.knee[1] - 2, 'squat bottom: thighs level or lower');
    assert.ok(MOVES['bodyweight-squat'].cards.mistake.pose.legs.near.foot > 20, 'the Don\'t card lifts the heels');
  }
});
