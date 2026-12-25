/** The planted faults and the plain checks that came out of them (docs/planted-faults.md). No browser, no model. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dice, heldBack } from '../tools/plant/dice.mjs';
import { BENDS } from '../tools/plant/faults-body.mjs';
import { SCREEN } from '../tools/plant/faults-screen.mjs';
import { WALK } from '../tools/plant/faults-walk.mjs';
import { clipFrame } from '../tools/plant/clips.mjs';
import { checkLines, readable } from '../tools/plant/check-lines.mjs';
import * as judge from '../tools/plant/judge-questions.mjs';

const all = { SCREEN, BENDS, WALK };

test('every planted fault has a name of its own and says what is wrong', () => {
  for (const [name, list] of Object.entries(all)) {
    assert.equal(new Set(list.map((f) => f.id)).size, list.length, name);
    for (const f of list) assert.ok(f.what.length > 10 && f.kind, `${name} ${f.id}`);
  }
});

test('the same seed plants the same, and the held-back third stays the same third', () => {
  assert.deepEqual([1, 2, 3].map(dice('a')), [1, 2, 3].map(dice('a')));
  for (const list of Object.values(all)) {
    const held = heldBack(list);
    assert.deepEqual([...heldBack([...list].reverse())].sort(), [...held].sort());
    assert.ok(held.size > list.length / 5 && held.size < list.length / 2, `${held.size} of ${list.length}`);
  }
});

test('a planted movement really changes the picture', () => {
  for (const f of BENDS.filter((b) => b.kind === 'motion')) {
    const lift = ['db-bench', 'curl', 'goblet-squat'].find((id) => !f.lifts || f.lifts(id));
    const secs = Array.from({ length: 16 }, (_, k) => k * 0.3);
    assert.ok(secs.some((s) => clipFrame(lift, f, s).svg !== clipFrame(lift, null, s).svg), `${f.id} changes nothing in ${lift}`);
  }
});

const set = { s: 100, who: 'SCREEN', shows: ['Set 1 of 3 · count with me', '0 / 10 reps × 20 lb'] };
const counted = (n) => Array.from({ length: n }, (_, i) => ({ s: 104 + i * 4, who: 'IT SAYS', what: `${i + 1}.` }));
const rest = (n) => ({ s: 160, who: 'SCREEN', shows: ['Rest', `${n} reps done`] });

test('a set he stopped early is not written down whole without a question', () => {
  const [found] = checkLines([set, ...counted(5), rest(10)]);
  assert.equal(found.rule, 'written down as done');
  assert.deepEqual(checkLines([set, ...counted(5), rest(5)]), []);
  assert.deepEqual(checkLines([set, ...counted(10), rest(10)]), []);
  assert.deepEqual(checkLines([set, rest(10)]), [], 'with no count spoken there is nothing to hold it against');
});

test('an answer stays until it can be read', () => {
  const answer = 'Row next, because your chest has worked and your back has not.';
  const asked = [{ s: 10, who: 'I SAY', what: "coach, what's next and why" }, { s: 12, who: 'IT SAYS', what: answer }];
  const gone = (sec) => [...asked, { s: 12 + sec, who: 'SCREEN', shows: [], gone: [{ line: answer, sec }] }];
  assert.equal(checkLines(gone(3))[0].rule, 'an answer stays');
  assert.deepEqual(checkLines(gone(readable(answer))), []);
});

test('nobody lectures in the middle of a set', () => {
  const long = { s: 150, who: 'IT SAYS', what: "I'm still counting. Are you? Say my name, then done, when that set's finished." };
  assert.equal(checkLines([set, long])[0].rule, 'short in a set');
  assert.deepEqual(checkLines([set, { ...long, what: 'Still going? Say done.' }]), []);
});

test('each set of questions names its ways once', () => {
  for (const name of ['SCREEN', 'CLIP', 'PAGE', 'WORKOUT']) assert.equal(new Set(judge[name].map(([k]) => k)).size, judge[name].length, name);
});

test('one body, both sides alike: a longer torso, a longer arm, a raised hand and a bigger dumbbell are all found, and no lift of the app is blamed', async () => {
  const { body } = await import('../tools/plant/check-body.mjs');
  const { SCREEN } = await import('../tools/plant/faults-tonight.mjs');
  const { frame, MOVES } = await import('../tools/plant/draw.mjs');
  for (const lift of Object.keys(MOVES)) for (const t of [0, 0.5]) assert.deepEqual(body(lift, frame({ lift, t })), [], lift);
  for (const f of SCREEN.filter((x) => /^(long-body|long-arms|far-hand)-[23]$/.test(x.id))) assert.ok(body('curl', frame(f.draw({ liftId: 'curl' }))).length, f.id);
});
