/** "Why do his shoulders drop and rise when only his forearms move?" (Eric, Dec 26, on the curl.) A weight that hangs weighs the same all rep long, so a shoulder moves only where the lift itself moves it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readBody } from '../../tools/lifter3d/body.mjs';
import { LIFTS, loadLifts, FILES } from '../../src/lifter3d/lifts/index.js';
import { perform } from '../../src/lifter3d/lifts/move.js';
import { SIDES } from '../../src/lifter3d/rig.js';
import { sub, turn, qinv } from '../../src/lifter3d/maths.js';

const body = await readBody(); await loadLifts();
const NAMES = ['out', 'up', 'forward'], N = 48;
/** Lifts whose blades move by themselves: how far the shoulder may travel on the ribs, centimetres, and why. */
const MOVES = {
  'band-lateral-raise': [3, 'the blade turns up with the arm'], 'lateral-raise': [3, 'the blade turns up with the arm'], 'lean-lateral-raise': [3, 'the blade turns up with the arm'],
  ohp: [9, 'the blade turns up under a raised arm'], 'ez-ohp': [9, 'the blade turns up under a raised arm'], 'seated-ohp': [9, 'the blade turns up under a raised arm'],
  row: [8.5, 'the blade slides forward and back'], 'cs-row': [8.5, 'the blade slides forward and back'], 'band-row': [8.5, 'the blade slides forward and back'], 'ez-row': [8.5, 'the blade slides forward and back'],
  'face-pull': [7.5, 'the blades close at the end'], 'band-pull-apart': [7.5, 'the blades close at the end'], 'rear-delt-fly': [6, 'the blades close at the end'], 'push-up': [5.5, 'the blades draw together on the way down and spread at the top'],
  'dead-bug': [7.5, 'an arm goes overhead'], 'close-press': [2, 'the blades give a little at the top'], 'floor-press': [2, 'the blades give a little at the top'], 'ez-floor-press': [2, 'the blades give a little at the top'],
  'glute-bridge': [2, 'he rolls up onto his shoulders'], 'bodyweight-squat': [2, 'his arms come up in front'],
};
/** The one that still does it, and what it waits for. */
const LATER = { 'incline-curl': 'its forearms must swing a degree wider first, or the plates press into his thighs' };
/** Everywhere else, centimetres: a breath and a brace, no more. */
const STILL = 1.4;
const moments = (show) => Array.from({ length: N }, (_, i) => show.at((i / N) * show.total)), span = (list) => Math.max(...list) - Math.min(...list);
/** The shoulder joint as the ribs see it, so a lean or a squat doesn't count; centimetres. */
const onRibs = (s, side) => { const b = s.bones[body.rig.at.spine01]; return turn(qinv(b.q), sub(s.joints[side].shoulder, b.p)).map((v) => v * 100); };

test('Q: "Do his shoulders stay put?" in every lift they move on his ribs only as far as the lift itself moves them', () => {
  const wrong = [];
  for (const id of FILES) {
    if (LATER[id]) { assert.ok(LIFTS[id].brace?.shrugs, `${id} is put right, take it off LATER`); continue; }
    const all = moments(perform(LIFTS[id], body)), own = moments(perform(LIFTS[id], body, { brace: false })); let far = 0;
    for (const side of SIDES) for (const a of [0, 1, 2]) {
      const went = span(all.map((m) => onRibs(m.solved, side)[a])), his = span(own.map((m) => onRibs(m.solved, side)[a])); far = Math.max(far, went);
      if (went > his + 0.3) wrong.push(`${id}: bracing moves the ${side} shoulder ${went.toFixed(1)} cm ${NAMES[a]}, the lift asks for ${his.toFixed(1)}`);
    }
    if (far > (MOVES[id]?.[0] ?? STILL)) wrong.push(`${id}: a shoulder goes ${far.toFixed(1)} cm`); if (MOVES[id] && far <= STILL) wrong.push(`${id} stays still now, take it off MOVES`);
  }
  assert.deepEqual(wrong, []); assert.deepEqual(FILES.filter((id) => LIFTS[id].brace?.shrugs), Object.keys(LATER), 'no other lift starts it again');
});

test('in a standing curl the shoulders keep their height and the elbows their place, and nothing happens at the turn but the forearms', () => {
  for (const id of ['curl', 'hammer-curl', 'ez-curl', 'ez-reverse-curl', 'band-curl']) {
    const show = perform(LIFTS[id], body), all = moments(show), of = (joint, a) => all.map((m) => m.solved.joints.L[joint][a] * 100), up = of('shoulder', 1), ahead = of('shoulder', 0);
    assert.ok(span(up) < 1.2, `${id}: the shoulder goes ${span(up).toFixed(1)} cm up and down`);
    assert.ok(span(ahead) < 3.2, `${id}: he sways ${span(ahead).toFixed(1)} cm`);
    // seconds in which the weight stands still at the top: he does too
    const top = all.flatMap((m, i) => (m.k > 0.985 ? [up[i]] : [])); assert.ok(top.length > 2 && span(top) < 0.7, `${id}: at the top the shoulder goes ${span(top).toFixed(1)} cm while the weight waits`);
    const step = Math.max(...up.map((v, i) => Math.abs(v - up[(i + 1) % N]))); assert.ok((step * N) / show.total < 2.5, `${id}: it moves ${((step * N) / show.total).toFixed(1)} cm a second`);
  }
});
