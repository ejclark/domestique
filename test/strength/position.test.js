/**
 * Practice the position (src/strength/position.js, position-ui.js): he learns to get in and out of the split squat before any reps.
 * His questions: what do I do first? how do I go on with my hands on the floor? does any of it count?
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readBody } from '../../tools/lifter3d/body.mjs';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { readJoints, overLimit } from '../../tools/lifter3d/limits.js';
import { kneelIn } from '../../src/lifter3d/way-in/split-squat.js';
import { lessonOf, partsOf } from '../../src/lifter3d/way-in/lesson.js';
import { LESSONS, after, asksFor, begin, flows, mirrored, nextWords, partOf, roundWords, stepsOf } from '../../src/strength/position.js';

const ID = 'split-squat', ROUNDS = LESSONS[ID].rounds, walk = () => { const all = []; for (let at = begin(ID); at; at = after(at, 'next')) all.push(at); return all; };

const body = await readBody(), way = kneelIn(body, (await loadLifts([ID]))[ID]), off = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('Q: what do I do first? Kneel, with empty hands: that is how the step is found', () => {
  const [first] = stepsOf(begin(ID));
  assert.match(first.say, /^Kneel, hands empty$/); assert.match(first.more, /^Left foot flat in front, right knee under your hip/);
  assert.equal(stepsOf(begin(ID)).some((s) => /dumbbell/i.test(s.say + s.more)), false, 'the first round has nothing to pick up');
});
test('Next goes through one foot with empty hands, then with the dumbbells, then the other foot the same way, and ends', () => {
  const said = walk().map((at) => `${at.round}${stepsOf(at)[at.step].part}`);
  assert.deepEqual(said, [0, 1, 2, 3].flatMap((r) => (r % 2 === 0 ? ['kneel', 'stand', 'freeze', 'knee', 'out'] : ['kneel', 'take', 'stand', 'freeze', 'put', 'out']).map((p) => r + p)));
  const turns = walk().filter((at) => at.step === stepsOf(at).length - 1).map(nextWords);
  assert.deepEqual(turns, ['Add dumbbells', 'Switch feet', 'Add dumbbells', 'Done']);
});
test('the foot in the words is the one the lifter has in front, on both sides', () => {
  for (const [round, r] of ROUNDS.entries()) {
    const at = { lift: ID, round, step: 0 };
    assert.equal(mirrored(at), r.front === 'right'); // the 3D lifter has his left one there (which-side.test.js)
    assert.match(roundWords(at).toLowerCase(), new RegExp(`^${r.front} foot in front`)); assert.match(stepsOf(at)[0].more.toLowerCase(), new RegExp(`^${r.front} foot flat in front, ${r.back} knee`));
  }
});
test('again starts the move over, back is the step before, a step can be picked', () => {
  const at = { lift: ID, round: 1, step: 0 };
  assert.deepEqual(after(at, 'again'), { ...at, play: true }); assert.deepEqual(after(at, 'back'), { lift: ID, round: 0, step: 4, play: true });
  assert.deepEqual(after(at, 2), { ...at, step: 2, play: true }); assert.deepEqual(after(begin(ID), 'back'), { ...begin(ID), play: true }); assert.equal(after(at, 'done'), null);
});
test('Q: I have the weights up already. Can I see only the rep? It starts with them in hand, and again stays there', () => {
  for (const round of [0, 1, 2, 3]) {
    const rep = after({ lift: ID, round, step: 0 }, 'rep'), s = stepsOf(rep)[rep.step];
    assert.deepEqual([s.part, ROUNDS[rep.round].bells, ROUNDS[rep.round].front, partOf(rep)], ['freeze', true, ROUNDS[round].front, 'rep']);
    const r2 = after(rep, 'again'); assert.deepEqual([r2.round, r2.step], [rep.round, rep.step], 'again never goes back to the pickup');
    const start = after(rep, 'in'); assert.deepEqual([stepsOf(start)[start.step].part, ROUNDS[start.round].bells, partOf(start)], ['kneel', false, 'in']);
  }
  const m = lessonOf(way, 'freeze').at(0); assert.equal(m.k, 0); assert.ok(off(m.bells.L.at, m.solved.grip.L.at) < 0.02, 'in hand from the first picture');
});
test('Q: how do I go on with my hands on the floor? Say it. A television saying it in a sentence does nothing', () => {
  for (const [said, what] of [['next', 'next'], ['Okay, next.', 'next'], ['next one please', 'next'], ["I'm ready", 'next'], ['ready', 'next'], ['again', 'again'], ['go back', 'back'], ['the rep', 'rep'], ['start over', 'in'], ['Stop.', 'done'], ['I’m done', 'done']]) assert.equal(asksFor(said), what, said);
  for (const said of ['', 'the next train leaves at nine', "we'll be right back", 'next week', 'are you done with that', 'stop the car', 'I need to get ready for work', 'constructor']) assert.equal(asksFor(said), null, said);
});
test('words he can read from the floor: short, and no dash or exclamation mark', () => {
  for (const r of ROUNDS) for (const s of LESSONS[ID].steps(r)) { assert.ok(s.say.split(' ').length <= 6, s.say); assert.ok([s.more, s.live].filter(Boolean).join(" ").length <= 74, `two lines beside him on a laptop: ${s.more}`); assert.doesNotMatch(s.say + s.more, /[—–!]/); assert.ok(partsOf(ID).includes(s.part)); }
});

test('each move begins where the one before ended, with and without the dumbbells, and holds there breathing, inside what joints can do', () => {
  for (const round of [0, 1]) {
    const empty = !ROUNDS[round].bells; let was = null;
    for (const s of LESSONS[ID].steps(ROUNDS[round])) {
      const l = lessonOf(way, s.part), first = l.at(0, { empty }).solved, last = l.at(l.sec, { empty }).solved;
      if (was) for (const d of ['L', 'R']) for (const j of ['ankle', 'knee', 'hip', 'wrist']) assert.ok(off(first.joints[d][j], was.joints[d][j]) < 0.012, `${s.part} ${j}${d} ${off(first.joints[d][j], was.joints[d][j])}`);
      was = last;
      for (let t = 0; t < l.sec + 4; t += 0.1) {
        const m = l.at(t, { empty }), wrong = overLimit(readJoints(body.rig, m.solved)); assert.deepEqual(wrong.map((r) => `${r.id}${r.side} ${r.reads.toFixed(0)}`), [], `${s.part} at ${t.toFixed(1)}`);
        if (t > l.sec) for (const d of ['L', 'R']) assert.ok(off(m.solved.joints[d].ankle, last.joints[d].ankle) < 0.002 && off(m.solved.joints[d].hip, last.joints[d].hip) < 0.005, `${s.part} stays put`);
      }
    }
  }
});
void mock;
test('he never jumps: only a step that grows out of the one before is played straight on', () => {
  const at = begin('split-squat'), next = after(at, 'next'); assert.equal(flows(at, next, true), true); assert.equal(flows(at, next, false), false, 'half way down'); assert.equal(flows(at, after(at, 'again'), true), false);
  assert.equal(flows(at, after(at, 'rep'), true), false); assert.equal(flows({ ...at, round: 0, step: 4 }, { ...at, round: 1, step: 0 }, true), true, 'he stands as he stood'); assert.equal(flows({ ...at, round: 1, step: 5 }, { ...at, round: 2, step: 0 }, true), false, 'the other foot');
});
