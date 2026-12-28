/**
 * The back of a bent knee: "is that the shape of a real leg?" (Eric, Dec 27: "the shape under the knee is a non normal shape"). Reads the bent
 * skin as numbers, with no page.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readBody } from '../../tools/lifter3d/body.mjs';
import { crease, creaseOf } from '../../src/lifter3d/knee.js';
import { add, sub, dot, turn } from '../../src/lifter3d/maths.js';
import { SIDES } from '../../src/lifter3d/rig.js';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { perform } from '../../src/lifter3d/lifts/move.js';

const body = await readBody(), { pos, who, how, rig } = body, n = body.info.points, LEGS = ['bodyweight-squat', 'goblet-squat', 'db-squat', 'split-squat', 'reverse-lunge', 'rfe-split-squat', 'leg-curl', 'leg-extension', 'reverse-crunch', 'incline-press', 'glute-bridge', 'rdl'], LIFTS = await loadLifts(LEGS);
const bent = (s, i) => { const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; let q = [0, 0, 0]; for (let k = 0; k < 4; k++) { const w = how[i * 4 + k] / 255; if (!w) continue; const b = s.bones[who[i * 4 + k]], v = add(turn(b.q, sub(p, rig.bones[who[i * 4 + k]].head)), b.p); q = q.map((x, a) => x + w * v[a]); } return { p, q }; };
/** The least depth of the skin behind the knee's joint, along the crease, in cm, for points that lay this deep at rest. held: as he is drawn; else as the bones alone leave it. */
function depth(s, side, [from, to], held = true) {
  const joint = rig.bones[rig.at[`knee.${side}`]].head, c = creaseOf(s, side); let least = 9;
  for (let i = 0; i < n; i++) { const { p, q } = bent(s, i), r = joint[2] - p[2]; if (Math.sign(p[0]) !== Math.sign(joint[0]) || Math.abs(p[1] - joint[1]) > 0.06 || r < from || r > to) continue; least = Math.min(least, dot(sub(held ? crease(p, joint, q, c) : q, c.at), c.back)); }
  return least * 100;
}
test('Q: "Is that a real knee?" the skin behind a bent knee stays a soft crease in every lift: never half as deep at the sides, where his hamstring tendons cross', () => {
  let bends = 0;
  for (const id of LEGS) for (const k of [0, 0.5, 1]) for (const side of SIDES) {
    const s = perform(LIFTS[id], body).by(k), bend = s.off[side].kneeBend; if (bend < 80) continue; bends += 1;
    assert.ok(depth(s, side, [0.035, 0.09]) > 5, `${id} at ${k}, ${side}, bent ${bend.toFixed(0)}: ${depth(s, side, [0.035, 0.09]).toFixed(1)} cm behind the joint`);
  }
  assert.ok(bends > 20, `${bends} bent knees looked at`);
  const squat = perform(LIFTS['bodyweight-squat'], body).by(1); assert.ok(depth(squat, 'L', [0.035, 0.09], false) < 4.5, 'the bones alone leave the notch he saw: if not, the crease may go');
});
test('a straight knee is as it was, and the front of a bent one too', () => {
  const s = perform(LIFTS.rdl, body).by(0), joint = rig.bones[rig.at['knee.L']].head, still = creaseOf(s, 'L'); assert.ok(s.off.L.kneeBend < 25); assert.equal(still.on, 0);
  const deep = perform(LIFTS['goblet-squat'], body).by(1), c = creaseOf(deep, 'L');
  for (let i = 0; i < n; i++) { const { p, q } = bent(deep, i); if (p[0] > 0 && p[2] > joint[2] + 0.012 && Math.abs(p[1] - joint[1]) < 0.2) assert.ok(Math.hypot(...sub(crease(p, joint, q, c), q)) < 0.0005, `point ${i}`); }
});
test('Q: "Do I see on my laptop what the checks saw?" where the graphics card bends the skin, what stands out follows the skin at rest, and turns with the bones once', () => {
  const code = readFileSync(new URL('../../src/lifter3d/lifter.js', import.meta.url), 'utf8');
  assert.match(code, /transformed \+= \$\{own \? 'objectNormal' : 'normalize\(vRestN\)'\}/); assert.doesNotMatch(code, /transformed \+= objectNormal/);
});
