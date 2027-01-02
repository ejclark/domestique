/** Tests for plans, pivot choices (taps and legs), the strip colors and ride difficulty. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLANS, Plan, bandOf, stepName, targetOf } from '../src/plan.ts';
import { pivotFor, hotInRest, legsAnswer } from '../src/pivots.ts';
import { stepColor, traceColor } from '../src/strip.ts';
import { Difficulty, repVerdict, shiftText } from '../src/difficulty.ts';

const anchors = { power: 200, hr: 190 };
const vo2 = () => new Plan(PLANS.vo2.steps);

test('plan clock runs on moving time and moves through steps', () => {
  const p = vo2();
  assert.equal(p.reps(), 5);
  assert.equal(p.current().kind, 'warmup');
  assert.equal(p.tick(300000, false), false); // stopped: no time passes
  assert.equal(p.left(), 600000);
  assert.equal(p.tick(600000, true), true);
  assert.equal(stepName(p.current(), p.reps()), 'Interval 1 of 5');
  p.extend(60);
  assert.equal(p.left(), 240000);
  p.tick(30000, true);
  p.endNow();
  assert.equal(p.current().kind, 'rest');
  assert.equal(p.steps[1].ms, 30000); // trimmed to what was ridden
  assert.deepEqual(bandOf(p.steps[1], 'power', 200), [212, 240]);
});

test('level lifts work steps still to come, heart rate by half', () => {
  const p = vo2();
  p.tick(600000, true); // into interval 1
  p.setLevel(1.1);
  assert.equal(p.steps[1].lift, undefined); // the one under way keeps its range
  assert.equal(p.steps[3].lift, 1.1);
  assert.equal(p.steps[2].lift, undefined); // rests untouched
  assert.deepEqual(bandOf(p.steps[3], 'power', 200), [233, 264]);
  assert.ok(Math.abs(targetOf(p.steps[3], 'hr')[0] - 0.85 * 1.05) < 1e-9);
  p.setLevel(1.1, true);
  assert.equal(p.steps[1].lift, 1.1);
});

test('pivots: empty reserve, strong finish, hot rest, high heart rate', () => {
  const p = vo2();
  p.tick(600000 + 60000, true); // 1 min into interval 1
  const base = { plan: p, live: { watts: 230, hr: 170 }, anchors, hotMs: 0, offered: new Set<string>() };
  assert.equal(pivotFor({ ...base, reservePct: 10 }).id, 'empty');
  assert.equal(pivotFor({ ...base, reservePct: 60 }), null);
  p.tick(100000, true); // 20 s left
  assert.equal(pivotFor({ ...base, reservePct: 60 }).id, 'strong');
  assert.equal(pivotFor({ ...base, reservePct: 60, offered: new Set(['strong']) }), null);
  p.tick(20000, true); // into rest 1
  assert.equal(pivotFor({ ...base, reservePct: 60, hotMs: 30000 }).id, 'fresh');
  p.tick(165000, true); // 15 s left in rest
  assert.equal(pivotFor({ ...base, reservePct: 60, live: { watts: 90, hr: 160 } }).id, 'recover');
  assert.equal(hotInRest(p.current(), { watts: 140, hr: null }, anchors), true);
  assert.equal(hotInRest(p.current(), { watts: 100, hr: null }, anchors), false);
  assert.equal(hotInRest(p.current(), { watts: null, hr: 150 }, anchors), true);
});

test('legs answer: holding power takes the harder path, easing off the easier one', () => {
  const p = vo2();
  p.tick(600000 + 60000, true);
  const empty = pivotFor({ plan: p, live: { watts: 230, hr: 170 }, anchors, hotMs: 0, reservePct: 10, offered: new Set() });
  let held = [0, 0];
  const run = (offer, w, n, ending = false) => {
    let a = null;
    for (let i = 0; i < n && a === null; i++) a = legsAnswer(offer, held, w, ending);
    return a;
  };
  assert.equal(run(empty, 150, 3), null); // not yet
  assert.equal(run(empty, 150, 1), 0); // eased off for 4 s: rest now
  assert.equal(empty.options[0].effort, 'easier');
  held = [0, 0];
  assert.equal(run(empty, 230, 10), 1); // held it for 10 s: push on
  held = [0, 0];
  assert.equal(legsAnswer(empty, held, null, false), null); // no power, no answer
  p.tick(100000, true);
  const strong = pivotFor({ plan: p, live: { watts: 230, hr: 170 }, anchors, hotMs: 0, reservePct: 60, offered: new Set() });
  held = [0, 0];
  assert.equal(run(strong, 230, 5), null); // holding, but the step hasn't ended
  assert.equal(legsAnswer(strong, held, 230, true), 0); // still on it at the end: +1 minute
  held = [0, 0];
  assert.equal(run(strong, 150, 3), 1); // eased off: rest on time
});

test('strip colors: zone per step, red for a hot rest, amber for a short interval', () => {
  const [, work, rest] = PLANS.vo2.steps;
  assert.equal(stepColor(work), '#ff6a3d'); // Z5
  assert.equal(traceColor(rest, 0.8), '#ff4d6d');
  assert.equal(traceColor(rest, 0.5), '#ffffff');
  assert.equal(traceColor(work, 0.9), '#ffb020');
  assert.equal(traceColor(work, 1.1), '#ffffff');
});

test('difficulty nudges, clamps, and remembers per plan', () => {
  const d = new Difficulty();
  assert.equal(d.nudge('harder'), 0.02);
  assert.equal(d.nudge('strong'), 0); // already at this ride's +2% cap (H4)
  assert.equal(d.nudge(null), 0);
  assert.equal(d.label(), '102%');
  assert.equal(d.nudge('easier'), -0.03);
  for (let i = 0; i < 20; i++) d.nudge('harder');
  assert.equal(d.level, 1.02); // raises stop at +2% a ride (H4)
  for (let i = 0; i < 2; i++) d.interval('strong');
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(Difficulty.load(storage, 'vo2'), 1);
  d.save(storage, 'vo2');
  assert.equal(Difficulty.load(storage, 'vo2'), 1.02);
  assert.equal(repVerdict(236, [212, 240]), 'strong');
  assert.equal(repVerdict(220, [212, 240]), null);
  assert.equal(repVerdict(190, [212, 240]), 'weak');
  assert.equal(shiftText(0.03), 'Bumping the rest of the ride up 3 percent. ');
  assert.equal(shiftText(-0.02), 'Easing the rest of the ride down 2 percent. ');
  assert.equal(shiftText(0), '');
});
