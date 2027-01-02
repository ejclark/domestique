/**
 * Every lift of the 3D lifter against the ruler (tools/lifter3d/lifts/measure.mts), the joint limits, and the light in the working muscle.
 * A miss we know of is named below with its reason. When one is gone the test says so: then take it off the list.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { report, body } from '../../tools/lifter3d/lifts/measure.mts';
import { PLANTS, plant } from '../../tools/lifter3d/lifts/plants.ts';
import { draw, trouble } from '../../tools/lifter3d/lifts/chaos.mts';
import { LIFTS, FILES, loadLifts } from '../../src/lifter3d/lifts/index.ts';
import { perform } from '../../src/lifter3d/lifts/move.ts';
import { turn } from '../../src/lifter3d/maths.ts';
import { onLegPiece } from '../../src/lifter3d/leg-lifts.ts'; // the lift as it is shown: held to the ruler as its first draft, a fault on the attachment passed
import { waysOf, headUp } from '../../src/lifter3d/lifts/family-ways.ts';
import { skinOf } from '../../src/lifter3d/lifts/skin.ts';
import { meets } from '../../tools/lifter3d/lifts/clear.mts';
import { JOINTS, readJoints, overLimit, beside } from '../../tools/lifter3d/limits.ts';

/** Lifts that do not load yet: { id: why }. */
const BROKEN: Loose = {};
/** Misses we know of: { id: { 'the check, without its side': why it stands } }. */
const FULLER = 'his thighs are fuller than the flat drawing\'s, so what slides down them hangs half a centimetre further out';
const KNOWN = {
  'db-hip-thrust': { 'handDownTorso at 0,1': 'the sheet wrote it for the flat drawing; the lift\'s own file says why' },
  'ez-rdl': { 'wrist tips to the thumb too far': 'the hands hold a straight stretch of bar while the arms hang wider: 39 degrees', 'handAhead at 0.4,1': FULLER },
  rdl: { 'handAhead at 0.4,1': FULLER },
  'sl-rdl': { 'handAhead at 0.4,1 (far)': FULLER },
  'glute-bridge': { 'shoulder turns in too far': 'the upper arms lie turned in 98 degrees, palms on the floor' },
  'goblet-squat': { 'wrist tips to the thumb too far': 'the cupped hands tip 34 degrees; both palms under one plate' },
  'leg-curl': { 'forearm turns palm up too far': 'his hands hold the end of the seat from under it: 103 degrees', 'hand into the seat pad': 'the fingers go round its end' },
  'reverse-crunch': { 'shoulder turns in too far': 'the upper arms are turned in 93 degrees at the top' },
  triceps: { 'forearm turns palm down too far': 'the palms under the plate are turned 102 degrees' },
};
/** Lifts whose light follows their work a little under FOLLOWS: the work moves over half its range or less, so the extra glow while he lifts weighs more. */
const LOOSE: Loose = {};
const cant: Loose = {}; for (const id of FILES) { try { await loadLifts([id]); } catch (e) { cant[id] = e.message; } }
const ids = FILES.filter((id) => LIFTS[id]), sideless = (c) => c.replace(/^[LR] /, ''), seen: Loose = {};
const told = (id) => (seen[id] ??= report(onLegPiece(LIFTS[id]))), misses = (r) => [...new Set([...r.body, ...r.sheet].map((m) => sideless(m.check)))];

test('every lift loads, but for those known to be broken', () => { assert.deepEqual(Object.keys(cant).sort(), Object.keys(BROKEN).sort(), JSON.stringify(cant)); });

test('every lift holds to the ruler, but for the misses we know of; a known miss that is gone comes off the list', () => {
  const wrong = []; for (const id of ids) { const had = misses(told(id)), known = Object.keys(KNOWN[id] ?? {}); for (const m of had) if (!known.includes(m)) wrong.push(`${id} misses: ${m}`); for (const m of known) if (!had.includes(m)) wrong.push(`${id}: "${m}" is gone, take it off KNOWN`); }
  assert.deepEqual(wrong, []);
});

test('every lift lowers slower than it lifts', () => { for (const id of ids) { const { down, up } = perform(LIFTS[id], body).clock.beat; assert.ok(down >= up * 1.2, `${id}: ${down} s down, ${up} s up`); } });

test('every joint limit names its source, and what we added to it is kept apart with a reason', () => {
  for (const [id, l] of Object.entries(JOINTS)) { assert.ok(l.source > 0 && ['cdc', 'dva'].includes(l.from), id); assert.equal(l.most, l.source + l.ours); if (l.ours) assert.ok(l.why.length > 5, `${id} has ${l.ours} of ours and no reason`); }
});

test('the joints are read the right way round: a known pose gives the angles it was built with', () => {
  const s = perform(LIFTS.curl, body).by(1), r = readJoints(body.rig, s); // palms up, elbow shut
  assert.ok(Math.abs(r.L.elbow.bend - s.off.L.elbowBend) < 0.01); assert.ok(r.L.forearm.palmUp > 60 && r.R.forearm.palmUp > 60, 'a curl ends palm up'); assert.ok(r.L.shoulder.up < 20);
  const h = readJoints(body.rig, perform(LIFTS['hammer-curl'], body).by(0.6)); assert.ok(Math.abs(h.L.forearm.palmUp) < 25, `a hammer curl keeps the thumb up: ${h.L.forearm.palmUp}`);
  const q = readJoints(body.rig, perform(LIFTS['bodyweight-squat'], body).by(1)); assert.ok(q.L.hip.fold > 90 && q.L.hip.out > 5 && q.L.hip.turnedOut > 0 && q.L.ankle.up > 15, 'a squat folds the hips, knees out over the toes'); assert.ok(Math.abs(q.L.hip.fold - q.R.hip.fold) < 1 && Math.abs(q.L.hip.turnedOut - q.R.hip.turnedOut) < 1, 'both sides alike');
  assert.ok(readJoints(body.rig, perform(LIFTS['calf-raise-bw'], body).by(1)).L.ankle.up < -15, 'on his toes the ankle points');
  const o = readJoints(body.rig, perform(LIFTS.ohp, body).by(1)); assert.ok(o.L.shoulder.up > 150, 'overhead');
  assert.ok(beside(q).length > 40); assert.deepEqual(overLimit(q), []);
});

test('each fault put in on purpose is caught by the ruler', () => {
  const on = { drift: 'curl', wrists: 'curl', ankles: 'curl', knees: 'bodyweight-squat', slide: 'bodyweight-squat', sink: 'incline-press' };
  assert.deepEqual(Object.keys(PLANTS).sort(), Object.keys(on).sort(), 'a new fault needs a lift to be tried on');
  for (const [name, id] of Object.entries(on)) { const clean = misses(told(id)), found = misses(report(plant(LIFTS[id], name))).filter((m) => !clean.includes(m)); assert.ok(found.length, `${name} (${PLANTS[name].says}) goes unseen on ${id}`); }
});

test('a seed of the chaos check repeats, and nothing changed means nothing new', () => {
  assert.deepEqual(draw(7), draw(7)); assert.notDeepEqual(draw(7), draw(8));
  const lift = LIFTS.curl, base = trouble(lift, {}), told2 = () => [...trouble(lift, { arms: 1, hips: -1, stance: 1 }, base).out.keys()]; assert.equal(trouble(lift, {}, base).out.size, 0); assert.deepEqual(told2(), told2());
  const pressed = LIFTS['incline-press']; assert.ok(trouble(plant(pressed, 'sink'), {}, trouble(pressed, {})).out.size, 'a body sunk in its pad is seen');
  assert.ok(trouble(lift, { up: -3 }, base).out.has('the weight moves quicker than it falls'), 'a tenth of the time to lift it is too quick'); assert.ok(trouble(lift, {}, { out: new Map() }).out, 'a lift that falls apart as written leaves nothing to hold this one against');
});

// ---- the light in the working muscle: its color is the body's own (test/strength/lifter3d-effort.test.ts), when and how much is each lift's
/** How closely the light keeps to the work through a rep: not 1, because the same place glows a little more while he lifts than while he lowers. */
const FOLLOWS = 0.91;
test('in every lift the light follows how hard the muscle works, and is there from the first frame', () => {
  const like = (a, b) => { const m = (x) => x.reduce((p, q) => p + q, 0) / x.length, [p, q] = [m(a), m(b)], s = (f) => a.reduce((sum, _, i) => sum + f(a[i] - p, b[i] - q), 0); return s((x, y) => x * y) / Math.sqrt(s((x) => x * x) * s((_, y) => y * y)); }, wrong = [];
  for (const id of ids) {
    const lift = LIFTS[id], show = perform(lift, body), w = Array.from({ length: 24 }, (_, i) => { const m = show.at((i / 24) * show.total); return { load: m.load, work: lift.work ? lift.work(m.solved, m.k) : m.k }; });
    if (!(show.at(0).load > 0)) wrong.push(`${id} starts dark`); const r = like(w.map((x) => x.load), w.map((x) => x.work)); if (!(r >= FOLLOWS) && !(r >= LOOSE[id] - 0.005)) wrong.push(`${id} follows only ${r.toFixed(3)}`); if (r >= FOLLOWS && LOOSE[id]) wrong.push(`${id} follows now, take it off LOOSE`);
  }
  assert.deepEqual(wrong, []);
});

test('a lifter who lies down is never shown upside down: from every camera his head stands no lower than his hips', () => {
  const bad = []; for (const id of ids) for (const wrong of [false, true]) { const show = perform(LIFTS[id], body, { wrong }), ends = [0, 1].map((k) => show.by(k)); for (const [name, way] of Object.entries(waysOf(LIFTS[id], { wrong }))) for (const s of ends) { // he is put in place once and looked at by every camera
    const lies = turn(s.bones[body.rig.at.spine01].q, [0, 0, 1])[1] > 0.6 && s.joints.head[1] > s.joints.hips[1] - 0.05; // face up, and his hips not lifted over his head by the lift itself
    if (lies && !(headUp(way, s) > -0.12)) bad.push(`${id} from ${name}${wrong ? ', the mistake' : ''}: ${headUp(way, s).toFixed(2)}`);
  } }
  assert.deepEqual([...new Set(bad)], []); assert.ok(headUp([0.5, 0.866, 0.0001], perform(LIFTS['db-bench'], body).by(0)) < -0.5, 'from behind his head he is upside down');
});

test('flat on his back, his seat rests as well as his upper back: neither hangs a centimetre in the air', () => {
  const low = (bones, s, wide) => Math.min(...skinOf(body, bones).at(s).filter((p) => Math.abs(p[2]) < wide).map((p) => p[1]));
  for (const id of ['db-bench', 'close-press', 'skull-crusher', 'floor-press', 'ez-floor-press']) for (const k of [0, 1]) {
    const lift = LIFTS[id], s = perform(lift, body).by(k), on = lift.rest[0].from[1];
    for (const [part, bones] of [['seat', /root|pelvis|upperleg01/], ['upper back', /spine0[12]/]]) assert.ok(low(bones, s, 0.13) - on < 0.01, `${id} at ${k}: his ${part} is ${((low(bones, s, 0.13) - on) * 100).toFixed(1)} cm up`);
  }
});

test('no dumbbell goes through the other one, the lifter or the bench at any moment, at the smallest and the largest it gets, right and wrong alike', () => {
  const bad = []; let seen = 0; // the goblet squat is held another way on the dialed dumbbell, with a check of its own (the gym's dial-cup.ts)
  for (const id of ids) { const lift = LIFTS[id]; if (id === 'goblet-squat' || !lift.gear?.some((g) => g.kind === 'bell')) continue; seen++; for (const wrong of lift.wrong ? [false, true] : [false]) for (const m of meets(lift, { wrong, steps: 24 })) bad.push(`${id}${wrong ? ', the mistake' : ''}: ${m}`); }
  assert.deepEqual(bad, []); assert.ok(seen > 20, `${seen} lifts`);
  const bench = LIFTS['db-bench'], together = { ...bench, pose: (k, o) => { const p = bench.pose(k, o); return { ...p, arms: Object.fromEntries(Object.entries<{ wrist: (S: object, arm: object) => number[] }>(p.arms).map(([s, a]) => [s, { ...a, wrist: (S, arm) => { const w = a.wrist(S, arm); return [w[0], w[1], w[2] * 0.86]; } }])) }; } };
  assert.match(meets(together, { steps: 24 }).join(), /the two dumbbells/, 'hands 4 cm nearer are caught: he holds them 6 cm outside his shoulders');
});
