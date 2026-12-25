/** The working muscle's color: one switch, one hue, deeper with the work, and gone while good and bad are on the picture. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { PALETTE } from '../../src/strength/figure.js';
import { scene } from '../../src/strength/card.js';
import { turnedView } from '../../src/strength/angled.js';
import { setLook, LOOK } from '../../src/strength/look.js';
import { MUSCLE, HUES, setMuscle } from '../../src/strength/muscle-hue.js';

const demo = (id, t) => scene(MOVES[id], t, { mode: 'demo' });
const strongest = (P, name) => Math.max(0, ...P.filter((p) => p.works === name && p.c === 'work').map((p) => p.o ?? 1));
const wearing = (hue, f) => { setLook('ink'); setMuscle(hue); try { f(); } finally { setMuscle(MUSCLE); setLook(LOOK); } };

test('the blood tone is on, he chose it by looking; the greens from before still show only the muscle the lift is for', () => {
  assert.equal(MUSCLE, 'blood');
  assert.deepEqual([PALETTE.idle[1], PALETTE.work[1]], [HUES.blood, HUES.blood]);
  wearing('green', () => assert.deepEqual([...new Set(demo('bodyweight-squat', 1).filter((p) => p.works).map((p) => p.works))].sort(), ['glutes', 'quads']));
});

test('a hue is one line: every muscle takes it, a trace at rest, deeper with the work, helpers fainter than the main one', () => {
  for (const [name, hex] of Object.entries(HUES)) wearing(name, () => {
    assert.deepEqual([PALETTE.idle[1], PALETTE.work[1]], [hex, hex]);
    const [up, down] = [demo('bodyweight-squat', 0), demo('bodyweight-squat', 1)];
    const trace = up.find((p) => p.works === 'quads' && p.c === 'idle').o;
    assert.ok(trace > 0.1 && trace < 0.3, 'there from the first frame, near the body’s own tone');
    assert.ok(strongest(down, 'quads') > strongest(up, 'quads') + 0.3, 'deeper as it works');
    assert.ok(strongest(down, 'calves') > 0 && strongest(down, 'calves') < strongest(down, 'quads') * 0.6, 'a helper is there and fainter');
  });
  assert.equal(PALETTE.work[1], HUES[MUSCLE], 'and it comes off again');
});

test('every lift can wear it', () => wearing('violet', () => {
  for (const m of Object.values(MOVES)) for (const t of [0, 0.5, 1]) for (const p of scene(m, t, { mode: 'demo' })) if (p.works) assert.ok((p.o ?? 1) <= 1 && (p.o ?? 1) >= 0, `${m.id} ${p.works}`);
}));

test('red and green mean form: the angle on a press shows both, only at the bottom, and the muscle’s color steps back', () => {
  setLook('ink');
  try {
    for (const id of ['db-bench', 'incline-press']) {
      const count = (P, c) => P.filter((p) => p.c === c && (p.o ?? 1) > 0.02).length;
      const [plain, taught, top] = [turnedView(MOVES[id], 1), turnedView(MOVES[id], 1, { guide: 0 }), turnedView(MOVES[id], 0, { guide: 0 })];
      assert.ok(count(plain, 'work') && !count(plain, 'good') && !count(plain, 'risk'), `${id}: a set shows the muscle and no form colors`);
      assert.ok(!count(taught, 'work') && !count(taught, 'idle') && count(taught, 'good') && count(taught, 'risk'), `${id}: a lesson shows form and no muscle`);
      assert.equal(count(top, 'risk'), 0, `${id}: an arm straight up is not a T`);
      assert.equal(taught.some((p) => p.s === 'Bench 30°'), id === 'incline-press');
    }
  } finally { setLook(LOOK); }
});

test('work and wrong are two different reds: one deep and see-through, one bright, and far apart in light', () => {
  const light = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).reduce((a, v, i) => a + [0.2126, 0.7152, 0.0722][i] * v ** 2.2, 0);
  assert.ok((light(PALETTE.risk[1]) + 0.05) / (light(HUES.blood) + 0.05) > 3, 'three times as light: told apart with no eye for color');
});
