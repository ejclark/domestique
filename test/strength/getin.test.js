/**
 * The way in, moving (src/strength/getin.js): a lift's Set up step cards
 * loop from step 1 through each step to Start, and what the lifter holds
 * stays in the hand (realism.test.js runs the physical rules on every frame). Blind beginners on the presses, hip thrust, leg curl
 * and triceps all named the getting-in move as the hardest thing to
 * picture from stills (strength round 9).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { cardOf, isSetup, jointsOf, setupCards } from '../../src/strength/card.js';
import { joints, FLOOR } from '../../src/strength/figure.js';
import { gearIn } from '../../src/strength/rig.js';
import { dumbbell, ezEnd } from '../../src/strength/figure.js';
import { wayIn, wayCard, wayPhase, wayLead, wayPose, wayFrame, wayScene, waySvg, pointsOf, turn, placed, tracks, sheetMeta, STEP_S, END_HOLD } from '../../src/strength/getin.js';

const loops = Object.values(MOVES).filter((m) => wayIn(m));
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const samePt = (p, q, e = 1e-6) => near(p[0], q[0], e) && near(p[1], q[1], e);
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

test('the lifts riders named get a way-in loop: steps then Start (presses, hip thrust, leg curl, triceps)', () => {
  // fix list r7: sit, kick each knee up (dumbbells to the chest), press up
  assert.deepEqual(wayIn(MOVES['db-bench']), ['setup-1', 'setup-2', 'setup', 'start']);
  assert.deepEqual(wayIn(MOVES['incline-press']), ['setup-1', 'setup-2', 'setup', 'start']);
  assert.deepEqual(wayIn(MOVES['seated-ohp']), ['setup-1', 'setup-2', 'setup', 'start']);
  // the last step's pose is Start's: no still second in the loop
  // the hip thrust's cards about the gear alone (bench to the wall, shake-test) are still: the loop starts sitting, a hand on the dumbbell
  assert.deepEqual(wayIn(MOVES['db-hip-thrust']), ['setup-3', 'setup-4', 'start']);
  assert.deepEqual(wayIn(MOVES['ez-curl']), ['setup', 'start'], 'loading the bar is a still card too');
  // fix list r7: the triceps' way in is three steps now (on the thigh, to the chest, pressed up)
  assert.deepEqual(wayIn(MOVES.triceps), ['setup-1', 'setup-2', 'setup', 'start']);
  // one Set up card with a ghost Start: Set up -> Start (no lift uses it since r7; a stand-in move keeps it pinned)
  const one = { ...MOVES.triceps, cards: { ...MOVES.triceps.cards, setup: { pose: MOVES.triceps.cards.setup.pose, ghost: 'start' } } };
  assert.deepEqual(wayIn(one), ['setup', 'start']);
});

test('no loop where it cannot be drawn cleanly: a front-view step, loop: false, a one-card Set up with no ghost Start', () => {
  assert.equal(wayIn(MOVES['lateral-raise']), null, 'step 2 is drawn from the front');
  assert.equal(MOVES['leg-extension'].cards.setup.loop, false);
  assert.equal(wayIn(MOVES['leg-extension']), null);
  // round 7: the leg curl's first steps stand beside a bench drawn further left (like the extension)
  assert.equal(wayIn(MOVES['leg-curl']), null);
  assert.equal(wayIn(MOVES.row), null);
  assert.equal(wayCard(MOVES.row, 'setup'), null);
});

test('tapping a Set up card plays the way in, the Finish card the way out; rep and Don\'t cards are not way cards', () => {
  const m = MOVES['db-bench'];
  for (const id of setupCards(m)) assert.equal(wayCard(m, id), 'in', id);
  assert.equal(wayCard(m, 'finish'), 'out');
  for (const id of ['start', 'bottom', 'up', 'mistake']) assert.equal(wayCard(m, id), null, id);
});

test('the phase: a hold at step 1, about 1.5 s a step stopping on each key, a hold at Start, then again; back runs it the other way', () => {
  const n = 2;
  const total = n * STEP_S + 2 * END_HOLD;
  assert.ok(STEP_S >= 1.2 && STEP_S <= 1.8, 'a calm pace');
  assert.equal(wayPhase(n, 0), 0);
  assert.equal(wayPhase(n, END_HOLD - 0.01), 0, 'holds on step 1');
  assert.ok(near(wayPhase(n, END_HOLD + STEP_S), 1), 'on key 1 after one step');
  assert.ok(near(wayPhase(n, END_HOLD + STEP_S / 2), 0.5));
  assert.equal(wayPhase(n, total - 0.01), n, 'holds on Start');
  assert.equal(wayPhase(n, total), 0, 'then starts again');
  let last = -1;
  for (let s = 0; s < total; s += 0.05) {
    const at = wayPhase(n, s);
    assert.ok(at >= last - 1e-9, `never goes back on the way in (${s.toFixed(2)} s)`);
    last = at;
    assert.ok(near(wayPhase(n, s, { back: true }), n - at), 'back: the same, from Start');
  }
  assert.equal(wayLead(0), 0);
  assert.ok(near(wayPhase(n, wayLead(1)), 1), 'a tap on step 2 starts there');
});

test('phase -> pose order: the figure is each key\'s pose on its key, in order, and moves between them', () => {
  for (const m of loops) {
    const keys = wayIn(m);
    keys.forEach((k, i) => assert.deepEqual(joints(wayPose(m, i)), jointsOf(m, k), `${m.id}: ${k} at ${i}`));
    const n = keys.length - 1;
    const seen = [];
    for (let s = 0; s < n * STEP_S + 2 * END_HOLD; s += 0.1) {
      const at = wayPhase(n, s);
      if (Number.isInteger(at) && seen.at(-1) !== at) seen.push(at);
    }
    assert.deepEqual(seen, keys.map((_, i) => i), `${m.id}: passes step 1 ... Start in order`);
    for (let i = 0; i < n; i++) assert.notDeepEqual(joints(wayPose(m, i + 0.5)), jointsOf(m, keys[i]), `${m.id}: moves between ${keys[i]} and ${keys[i + 1]}`);
  }
});

/** The gear a still card draws in a lift's own hands (its kit, hold and marks), as gearIn lists it. */
function gearOn(m, k) {
  const c = cardOf(m, k); const j = jointsOf(m, k);
  const h = (c.hold ?? m.hold)(j, isSetup(k) ? 'setup' : k);
  return gearIn([...(c.kit ? c.kit(j) : []), ...h.far, ...h.near, ...(c.extra ? c.extra(j) : [])]).filter((g) => !g.still);
}

test('on each key every thing sits where the still card draws it, at that size and angle', () => {
  for (const m of loops) wayIn(m).forEach((k, i) => {
    const items = wayFrame(m, i).items.map((t) => gearIn(t.prims)[0] ?? { at: null, prims: t.prims });
    for (const g of gearOn(m, k)) {
      // within a hand's width: a thing lying ready lies where the hand takes it
      const own = pointsOf(g.prims);
      const off = Math.min(...items.map((t) => { const p = pointsOf(t.prims); return Math.max(...own.map((q) => Math.min(...p.map((r) => dist(q, r))))); }));
      assert.ok(off <= 6, `${m.id} ${k}: ${g.kind} is ${off.toFixed(1)} from where the card draws it`);
    }
  });
});

test('things last: the same gear is in every frame of a loop, whatever each still card leaves out', () => {
  for (const m of loops) {
    const n = wayIn(m).length - 1;
    const ids = wayFrame(m, 0).items.map((t) => t.id);
    for (let at = 0; at <= n; at += 0.1) assert.deepEqual(wayFrame(m, at).items.map((t) => t.id), ids, `${m.id} at ${at.toFixed(1)}`);
  }
  const ids = (id) => tracks(MOVES[id]).things.map((t) => t.id);
  assert.deepEqual(ids('db-bench'), ['db far', 'db near']);
  assert.deepEqual(ids('goblet-squat'), ['db'], 'one dumbbell in two hands is one thing');
  assert.deepEqual(ids('db-hip-thrust').sort(), ['db', 'towel']);
  assert.deepEqual(ids('push-up'), []);
  assert.ok(tracks(MOVES.curl).still.length > 0, 'the cradles stay in the picture');
});

test('picked up off the floor: the dumbbells wait where they lie until the hands are there, then go with them', () => {
  const m = MOVES.curl;
  const c = (at) => { const f = wayFrame(m, at); const g = gearIn(f.items.find((t) => t.id === 'db near').prims)[0]; return { g: g.at, hand: f.j.near.wrist }; };
  const lying = c(0).g;
  for (const at of [0.2, 0.5, 0.9, 1]) assert.ok(dist(c(at).g, lying) < 1e-6, `still lying there at ${at}`);
  assert.ok(dist(c(0.5).hand, lying) > 30, 'the hand is still on its way');
  for (const at of [1, 1.1, 1.5, 2]) assert.ok(dist(c(at).g, c(at).hand) < 1, `in the hand at ${at}`);
});

test('feet never sink lower than the floor (or a key\'s own foot) on the way in', () => {
  const low = (j) => Math.max(...['near', 'far'].flatMap((s) => [j[s].toe[1], j[s].heel[1]]));
  for (const m of loops) {
    const keys = wayIn(m);
    for (let at = 0; at <= keys.length - 1; at += 0.05) {
      const i = Math.min(Math.floor(at), keys.length - 2);
      const floor = Math.max(FLOOR, low(jointsOf(m, keys[i])), low(jointsOf(m, keys[i + 1]))) + 1;
      assert.ok(low(joints(wayPose(m, at))) <= floor, `${m.id} at ${at.toFixed(2)}: foot y ${low(joints(wayPose(m, at))).toFixed(1)} > ${floor.toFixed(1)}`);
    }
  }
});

test('a thing placed elsewhere keeps its size: a dumbbell is made again there, a bar moves as one piece; a handle turns the short way', () => {
  assert.deepEqual(placed(gearIn(dumbbell([10, 10], { deg: 90, scale: 0.8 }))[0], [50, 60], { deg: 30 }).map((p) => p.pts), dumbbell([50, 60], { deg: 30, scale: 0.8 }).map((p) => p.pts));
  const bar = placed(gearIn(ezEnd([10, 10]))[0], [50, 60]);
  assert.deepEqual(bar.map((p) => [p.at, p.r]), ezEnd([50, 60]).map((p) => [p.at, p.r]));
  const line = { kind: 'x', at: [0, 0], deg: 0, prims: [{ k: 'line', pts: [[-5, 0], [5, 0]] }] };
  const [a, b] = placed(line, [10, 10], { deg: 90 })[0].pts;
  assert.ok(samePt(a, [10, 5], 1e-9) && samePt(b, [10, 15], 1e-9), 'turned a quarter about its middle');
  assert.equal(turn(90, -28), 62, 'a handle has no head or tail');
  assert.equal(turn(0, 180), 0);
  assert.equal(turn(10, -10), -20);
});

test('frames draw as 200 x 200 loop pictures with no words but the weight; the sheet line says tap 0 for the way in', () => {
  const m = MOVES['seated-ohp'];
  const svg = waySvg(m, 1.5);
  assert.match(svg, /viewBox="0 0 200 200"/);
  assert.match(svg, /aria-label="Seated dumbbell shoulder press: get in, moving"|aria-label="[^"]+: get in, moving"/);
  assert.deepEqual(wayScene(m, 0.3, { start: 'Start: 25 lb each hand' }).filter((p) => p.k === 'text').map((p) => (p.lead ?? '') + p.s), ['Start: 25 lb each hand']);
  assert.match(sheetMeta(m), /tap 0 to see the get in, 1, 2 or 3 to see the rep\.$/);
  assert.match(sheetMeta(MOVES.row), /tap 1, 2 or 3 to see it move\.$/);
});
