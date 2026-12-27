/**
 * The moments between lifting and resting, found by living the whole first workout (ADR 0093, hunt.md R10 to R12): the weights come
 * down after a press, the row changes arms, and a repeat set begins. Each is the lifter's question. Numbers are made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';
import { Session } from '../../src/strength/session.js';
import { RepCount, getInSec, switchSec } from '../../src/strength/count.js';
import { Pace, planSec } from '../../src/strength/pace.js';
import { liveView } from '../../src/strength/render.js';
import { captionFor, countCell, countWords } from '../../src/strength/live-ui.js';
import { restLine } from '../../src/strength/buddy-words.js';
import { DEFAULT_KIT } from '../../src/strength/library.js';
import { sayAfter } from '../../src/strength/out-of-sight.js';
import { putDown, outBox } from '../../src/strength/put-down.js';
import { moveFor } from '../../src/strength/technique.js';
import { wayIn } from '../../src/strength/getin.js';
import { repBox } from '../../src/strength/card.js';
import { filmFor } from '../../src/strength/film.js';

const PRESSES = ['db-bench', 'incline-press', 'close-press', 'floor-press'];
const step = (o = {}) => ({ kind: 'work', ex: 'db-bench', name: 'Dumbbell bench press', load: 'each', set: 1, of: 3, reps: 10, weight: 20, low: 8, high: 12, rir: [1, 2], restSec: 90, ...o });

/* ---------- the weights come down ---------- */

test('Q: My last rep is up and I’m on my back with a weight in each hand. How do I get up?', () => {
  for (const ex of PRESSES) {
    const v = new RepCount({ ex, reps: 2 }, { now: 0 }).view(400e3);
    const say = sayAfter(v, { state: 'follow', n: 2 }, step({ ex }));
    assert.deepEqual(say, ['Weights to your chest.', 'Knees up, sit up.'], `${ex}: one plain step at a time`);
    assert.deepEqual([0, 1, 2, 9].map((s) => /that's 2 · (.*)/.exec(countWords(v, step({ ex, reps: 2 }), s).join(''))[1]), ['Weights to your chest', 'Weights to your chest', 'Knees up, sit up', 'Knees up, sit up'], 'and for a screen reader, the one the figure is doing');
    assert.deepEqual([0, 1, 2, 4.9].map((overSec) => captionFor(v, step({ ex, reps: 2 }), { overSec })), ['Weights to your chest', 'Weights to your chest', 'Knees up, sit up', 'Knees up, sit up'], 'and under the floor');
  }
  assert.deepEqual(sayAfter({ state: 'finished', n: 10 }, { state: 'follow', n: 10 }, step({ ex: 'curl' })), [], 'standing up there is nothing to say');
  assert.deepEqual(sayAfter({ state: 'finished', n: 10 }, { state: 'finished', n: 10 }, step()), [], 'said once a set');
});

test('Q: An open set stops when I stop, and nobody can see that. Do I know the way out before it begins?', async () => {
  const g = gym({ workout: { name: 'S', items: [{ ex: 'db-bench', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }] }, room: true, key: null });
  g.b.counting = () => true;
  g.session.steps = g.session.steps.map((s) => ({ ...s, open: true }));
  await g.wait(16);
  await g.say('coach ready');
  await g.wait(14);
  assert.match(g.all(), /when you stop.*chest.*knees.*sit/i);
});

test('Q: Is it said after the last number, and not lost under it?', async () => {
  const g = gym({ workout: { name: 'S', items: [{ ex: 'db-bench', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }] }, room: true, key: null });
  g.b.counting = () => true;
  await g.wait(16);
  await g.say('coach ready');
  await g.wait(60);
  g.b.beat('10.');
  g.b.after(sayAfter({ state: 'finished', n: 10 }, { state: 'follow', n: 10 }, step()));
  await g.wait(6);
  assert.match(g.all(), /10\.[^]*Weights to your chest\.[^]*Knees up, sit up\./);
  await g.say('coach done');
  await g.wait(2);
  assert.equal(g.session.phase, 'rest', '“coach, done” over that line is mine, not its echo');
});

test('Q: Does the figure show it, in the same place and without a jump?', () => {
  for (const ex of PRESSES) {
    const move = moveFor(ex);
    const n = wayIn(move).length - 1;
    assert.equal(putDown(ex, 0).way, n, 'from where the rep ends');
    assert.equal(putDown(ex, 60).way, 0, 'to sitting, weights on the thighs, and there it stays');
    const path = Array.from({ length: 100 }, (_, i) => putDown(ex, i / 10).way);
    assert.ok(path.every((w, i) => !i || (w <= path[i - 1] && path[i - 1] - w < 0.2)), 'one way, in small steps');
    assert.equal(outBox(move, 0), repBox(move), 'the picture starts as big as it was');
    assert.match(putDown(ex, 0).svg, new RegExp(`viewBox="${repBox(move)}"`));
  }
  assert.equal(putDown('curl', 1), null);
});

test('Q: I said done and the figure sits there with the weights on its thighs. Does the rest go on from that, or cut to someone lying down?', () => {
  const jump = (a, b) => Math.max(...['hip', 'shoulder'].map((k) => Math.hypot(a[k][0] - b[k][0], a[k][1] - b[k][1])));
  for (const ex of PRESSES) {
    const { down } = putDown(ex, 60);
    for (const [name, film] of [['the same lift again', filmFor(ex, { level: 3, room: 75, down })], ['over to the row', filmFor('row', { level: 1, room: 90, from: ex, down })]]) {
      const still = filmFor(ex, { level: 3, room: 75 });
      assert.ok(film.joints(0).near.wrist[1] - still.joints(0).near.wrist[1] > 15, `${ex}, ${name}: it begins with the weights down, not held up`);
      for (let t = 0; t < 20; t += 0.05) assert.ok(jump(film.joints(t), film.joints(t + 0.05)) < 12, `${ex}, ${name}: no jump at ${t.toFixed(2)} s`);
    }
  }
});

/* ---------- the other arm ---------- */

test('Q: I face the floor and row. Right arm done: what now, and how long do I wait?', () => {
  assert.equal(switchSec('row'), 5, 'time to change hands, not to rest');
  assert.ok(switchSec('rfe-split-squat') > 5 && switchSec('rfe-split-squat') < 10, 'a foot to put up behind');
  const c = new RepCount({ ex: 'row', reps: 3, side: true }, { now: 0 });
  const said = [];
  let was = null;
  for (let t = 0; t < 200e3; t += 100) { const v = c.view(t); const s = sayAfter(v, was, step({ ex: 'row', side: true })); said.push(...s); was = v; }
  assert.deepEqual(said, ['Left arm.']);
});

test('Q: Which arm does the picture row with?', async () => {
  const { figureSide } = await import('../../src/strength/count.js');
  const c = new RepCount({ ex: 'row', reps: 3, side: true }, { now: 0 });
  assert.equal(figureSide(c.view(12e3)), 1);
  assert.equal(figureSide(c.view((getInSec('row') + 3 * 4 + 2) * 1000)), 2, 'from the moment the first arm is done');
});

/* ---------- one countdown ---------- */

const same = [step(), step({ set: 2 }), step({ set: 3, weight: 25 }), step({ ex: 'curl', name: 'Curl', of: 1 })];
/** Rest after set 1 (to the same set again), to the moment the next set is on. */
function restOf(i) {
  const s = new Session(same);
  s.getIn = (x) => getInSec(x.ex);
  s.start(0);
  for (let k = 0; k < i; k += 1) { s.done(1e6 * (k + 1)); s.go(1e6 * (k + 1) + 1); }
  const from = 1e6 * (i + 1);
  s.done(from);
  const shown = [];
  let t = from;
  for (; s.phase === 'rest' && t < from + 200e3; t += 250) { shown.push(s.view(t)); s.tick(t); }
  return { sec: Math.round((t - from) / 1000), shown, s };
}

test('Q: It says rest 90. Is my first rep 90 seconds away, or 90 and then another countdown?', () => {
  const lead = getInSec('db-bench');
  const { sec, shown, s } = restOf(0);
  assert.equal(sec, 90 - lead, 'the set comes on with the time to get in still to run');
  const left = [...new Set(shown.map((v) => v.restLeftSec))];
  assert.equal(left[0], 90, 'the clock says the rest it told me');
  assert.equal(left.at(-1), lead, 'and the screen of the set goes on from the same number');
  assert.equal(s.step.set, 2);
  assert.equal(liveView(shown.at(-1)).label, 'Get set');
  assert.equal(liveView(shown[Math.round(40 / 0.25)]).label, 'Rest');
});

test('Q: The weight changes, or it is a new lift. Do I still have the whole rest to set up?', () => {
  assert.equal(restOf(1).sec, 90, 'dials to turn');
  assert.equal(restOf(2).sec, 90, 'another lift');
});

test('Q: I asked for more rest, or picked another weight in it. Does it still fit?', () => {
  const s = new Session(same);
  s.getIn = (x) => getInSec(x.ex);
  s.start(0);
  s.done(1000);
  s.addRest(30, 2000);
  assert.equal(s.view(1000).restLeftSec, 120);
  s.steps = s.steps.map((x, k) => (k === 1 ? { ...x, weight: 15 } : x)); // a weight picked in the rest: the whole rest for the dials
  s.tick((1 + 120 - 5) * 1000);
  assert.equal(s.phase, 'rest');
  s.tick((1 + 120) * 1000);
  assert.equal(s.phase, 'set');
});

test('Q: Does the finish time know it is shorter?', () => {
  const four = [1, 2, 3, 4].map((set) => step({ set, of: 4 }));
  const dialed = four.map((x, k) => ({ ...x, weight: 20 + k }));
  assert.equal(planSec(dialed) - planSec(four), 3 * getInSec('db-bench'));
  const s = new Session(four);
  s.getIn = (x) => getInSec(x.ex);
  const p = new Pace(four, 0);
  s.start(0);
  p.tick(s, 0);
  const t = 60e3;
  s.done(t);
  p.tick(s, t);
  const at = p.finish(s, t);
  assert.ok(Math.abs(p.finish(s, t + 70e3) - at) < 3000, 'sitting out the rest moves nothing');
});

test('Q: "Go until 1 or 2 are left." Then why does it stop me at 10? On a set that finds the weight the count goes on, and it says beforehand how to put them down', () => {
  const guess = step({ ex: 'incline-press', reps: 10, kind: 'work', set: 1, load: 'each', guess: true, assume: true });
  const c = new RepCount(guess, { now: 0, lead: 0 });
  const at = (n) => c.view(n * c.rep * 1000);
  assert.deepEqual([at(10).state, at(12).n], ['follow', 12]);
  assert.equal(countCell(at(12), guess).of, '10+');
  assert.equal(new RepCount({ ...guess, set: 2 }, { now: 0, lead: 0 }).view(60000).state, 'finished', 'the next set stops at its number');
});

/* ---------- the next lift's weight ---------- */

test('Q: "I said 35 and 40. Why 17.5, and why 30?" The next lift says that it is a warm-up first, or light on purpose', () => {
  const line = (next) => restLine({ sec: 90, from: null, next: step({ warm: true, ...next }), kit: DEFAULT_KIT, move: true, gate: true, changed: true });
  assert.match(line({ kind: 'warmup', set: 1, of: 2, weight: 17.5 }), /Warm-up first\. Dial both to 17\.5\./);
  assert.match(line({ ex: 'row', load: 'one', side: true, weight: 30, light: true, told: true }), /Dial one to 30\. Light on purpose today\./);
  assert.doesNotMatch(line({ weight: 35, told: true }), /warm-up|purpose/i, 'their own number needs no reason');
});
