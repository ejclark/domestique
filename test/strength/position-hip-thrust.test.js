/** The hip thrust's position, practiced with empty hands (src/strength/position.js, src/lifter3d/way-in/hip-thrust.js): from the bench's edge down until it is under his shoulder blades, hips up, and out again. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readBody } from '../../tools/lifter3d/body.mjs';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { skinOf } from '../../src/lifter3d/lifts/skin.js';
import { EDGE } from '../../src/lifter3d/lifts/family-hinges.js';
import { readJoints, overLimit } from '../../tools/lifter3d/limits.js';
import { slideIn } from '../../src/lifter3d/way-in/hip-thrust.js';
import { lessonOf, partsOf } from '../../src/lifter3d/way-in/lesson.js';
import { after, begin, LESSONS, mirrored, nextWords, partOf, roundWords, stepsOf } from '../../src/strength/position.js';

const ID = 'db-hip-thrust', body = await readBody(), lift = (await loadLifts([ID]))[ID], way = slideIn(body, lift), steps = stepsOf(begin(ID)), off = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
/** Every tenth of a second of the whole lesson, in its order, as he is written: facing -x, the bench behind him. */
const all = steps.flatMap(({ part }) => { const l = lessonOf({ ...way, moment: (id, u, o) => way.moment(id, u, { ...o, local: true }) }, part); return Array.from({ length: Math.round(l.sec * 10) + 6 }, (_, i) => ({ part, t: i / 10, held: i / 10 > l.sec, ...l.at(i / 10) })); });

test('Q: how do I get into it? Sit, slide down, hips up, hips down, get up: one round, empty hands', () => {
  assert.deepEqual(steps.map((s) => s.part), ['sit', 'slide', 'lift', 'lower', 'out']); assert.deepEqual(steps.map((s) => s.part), partsOf(ID));
  assert.deepEqual([LESSONS[ID].rounds.length, roundWords(begin(ID)), mirrored(begin(ID))], [1, 'Empty hands', false]);
  assert.equal(nextWords({ lift: ID, round: 0, step: 4 }), 'Done'); assert.equal(after({ lift: ID, round: 0, step: 4 }, 'next'), null);
  const rep = after(begin(ID), 'rep'); assert.deepEqual([rep.step, partOf(rep), after(rep, 'again').step, after(rep, 'in').step], [2, 'rep', 2, 0]);
  for (const s of steps) { assert.ok(s.say.split(' ').length <= 6, s.say); assert.ok(s.more.length <= 74, `two lines beside him on a laptop: ${s.more}`); assert.doesNotMatch(s.say + s.more, /[—–!]/); }
});
test('no joint goes further than a person\'s, no hand or foot misses, and nothing jumps, within a move or from one to the next', () => {
  let was = null;
  for (const m of all) {
    assert.deepEqual(overLimit(readJoints(body.rig, m.solved)).map((r) => `${r.id}${r.side} ${r.reads.toFixed(1)}`), [], `${m.part} at ${m.t}`);
    for (const d of ['L', 'R']) { assert.ok(m.solved.off[d].ankle < 0.004 && m.solved.off[d].wrist < 0.006, `${m.part} ${d} at ${m.t}`); if (was) for (const j of ['ankle', 'knee', 'hip', 'shoulder', 'wrist']) assert.ok(off(m.solved.joints[d][j], was.joints[d][j]) < 0.16, `${j}${d} jumps ${off(m.solved.joints[d][j], was.joints[d][j]).toFixed(2)}, ${m.part} at ${m.t}`); }
    was = m.solved;
  }
});
test('he goes down in front of the bench, never through it, and ends where the lift begins', () => {
  const back = skinOf(body, /spine|root|shoulder01|clavicle|upperleg01/, { every: 3 });
  for (const m of all) { const deep = Math.max(0, ...back.at(m.solved).filter((p) => p[0] > EDGE[0] && p[1] < EDGE[1]).map((p) => Math.min(p[0] - EDGE[0], EDGE[1] - p[1]))); assert.ok(deep < 0.035, `${(deep * 100).toFixed(1)} cm into the pad, ${m.part} at ${m.t}`); }
  const own = lift.pose(0, { push: 0, breath: 1, body }), low = way.moment('slide', 1, { local: true }).solved; assert.ok(off(low.joints.hips, own.hips) < 1e-6); for (const d of ['L', 'R']) assert.ok(off(low.joints[d].ankle, own.legs[d].ankle) < 1e-3);
});
