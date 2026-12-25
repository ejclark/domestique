/**
 * Every lift of the 3D lifter against the ruler (tools/lifter3d/lifts/measure.mjs), the joint limits, and the rule for the green.
 * A miss we know of is named below with its reason. When one is gone the test says so: then take it off the list.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { report, body } from '../../tools/lifter3d/lifts/measure.mjs';
import { PLANTS, plant } from '../../tools/lifter3d/lifts/plants.js';
import { draw, trouble } from '../../tools/lifter3d/lifts/chaos.mjs';
import { LIFTS, FILES, loadLifts } from '../../src/lifter3d/lifts/index.js';
import { perform } from '../../src/lifter3d/lifts/move.js';
import { RULE, shown, lab, linear, apart } from '../../src/lifter3d/lifts/green.js';
import { LOOKS, LOOK } from '../../src/lifter3d/looks.js';
import { JOINTS, readJoints, overLimit, beside } from '../../src/lifter3d/limits.js';

/** Lifts that do not load yet: { id: why }. */
const BROKEN = { 'ez-curl': 'family-arms.js does not have barCurl yet; its builder is on it' };
/** Misses we know of: { id: { 'the check, without its side': why it stands } }. */
const KNOWN = {
  'band-row': { 'trunk through the floor': 'he sits 1.4 cm into the floor at the end of the pull; 1.2 is let go' },
  'db-hip-thrust': { 'handDownTorso at 0,1': 'the sheet wrote it for the flat drawing; the lift\'s own file says why' },
  'ez-rdl': { 'wrist tips to the thumb too far': 'the hands hold a straight stretch of bar while the arms hang wider: 37 degrees' },
  'ez-row': { 'the bar through him': '1.4 cm into him at the end of the pull; 1.2 is let go' },
  'goblet-squat': { 'wrist tips to the thumb too far': 'the cupped hands tip 34 degrees; both palms under one plate' },
  kickback: { 'hand into the back pad': 'the hand that leans sinks 2 cm in the pad' },
  'leg-curl': { 'forearm turns palm up too far': 'the hands under the edges of the pad are turned 115 degrees' },
  'leg-extension': { 'wrist tips to the little finger too far': 'the hands beside the seat tip 39 degrees' },
  'reverse-crunch': { 'shoulder turns in too far': 'the upper arms are turned in 93 degrees at the top' },
  'rfe-1half': { 'kneeBend at 0 (near)': 'starts 2 degrees more bent than the sheet has it' },
  'rfe-split-squat': { 'kneeBend at 0 (near)': 'starts 2 degrees more bent than the sheet has it' },
  row: { 'hand into the back pad': 'the hand that leans sinks 2 cm in the pad' },
  'sl-rdl': { 'handAhead at 0.4,1 (far)': 'the free hand is a finger\'s width ahead of what the sheet lets go' },
  'split-squat': { 'kneeBend at 0 (near)': 'starts 2 degrees more bent than the sheet has it' },
  triceps: { 'forearm turns palm down too far': 'the palms under the plate are turned 102 degrees' },
};
/** Lifts whose green follows their work a little under the rule: the work moves over half its range or less, so the extra glow while he lifts weighs more. */
const LOOSE = { 'cs-row': 0.948, 'db-hip-thrust': 0.934, 'ez-row': 0.947, 'leg-curl': 0.945 };
const cant = {}; for (const id of FILES) { try { await loadLifts([id]); } catch (e) { cant[id] = e.message; } }
const ids = FILES.filter((id) => LIFTS[id]), sideless = (c) => c.replace(/^[LR] /, ''), seen = {};
const told = (id) => (seen[id] ??= report(LIFTS[id])), misses = (r) => [...new Set([...r.body, ...r.sheet].map((m) => sideless(m.check)))];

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
  assert.ok(trouble(lift, { up: -3 }, base).out.has('the weight moves quicker than it falls'), 'a tenth of the time to lift it is too quick');
});

// ---- the green. lifter.js draws with three.js, which a test can't load, so its colors are read from its text
const hex = (name) => { const text = readFileSync(new URL('../../src/lifter3d/lifter.js', import.meta.url), 'utf8').match(/export const BASE = \{([^}]*)\}/)[1]; return linear(+text.match(new RegExp(`\\b${name}: (0x[0-9a-f]+)`))[1]); };
const look = LOOKS[LOOK], under = { skin: look.body?.skin ? linear(look.body.skin) : hex('skin'), cloth: look.body?.cloth ? linear(look.body.cloth) : hex('cloth') }, behind = { 'the picture behind him': linear(look.back.mid), 'the edge of the picture': linear(look.back.edge) };
const LOADS = Array.from({ length: 41 }, (_, i) => i / 40);

test('the green at rest already stands out from skin, cloth and what is behind him', () => {
  for (const [on, c] of Object.entries(under)) { const rest = shown(0, c); for (const [what, b] of Object.entries({ ...under, ...behind })) assert.ok(apart(rest, b) >= RULE.restStand, `on ${on}, ${apart(rest, b).toFixed(1)} from ${what}, wants ${RULE.restStand}`); }
});
test('the green at full work is at least twice as full, stays green, and never gets darker as the load rises', () => {
  for (const [on, c] of Object.entries(under)) {
    // a tenth of a Lab unit is let go: at the very top the screen's green is full and only red and blue still fall, which no eye sees
    const at = LOADS.map((u) => lab(shown(u, c))); assert.ok(at.at(-1).chroma >= RULE.twice * at[0].chroma, `on ${on}: ${at[0].chroma.toFixed(1)} to ${at.at(-1).chroma.toFixed(1)}`);
    at.forEach((x, i) => { assert.ok(x.hue >= RULE.hue[0] && x.hue <= RULE.hue[1], `on ${on} at ${LOADS[i]} the hue is ${x.hue.toFixed(0)}`); if (i) assert.ok(x.L >= at[i - 1].L - 0.1, `on ${on} it darkens at ${LOADS[i]}`); });
  }
});
test('in every lift the green follows how hard the muscle works, and is there from the first frame', () => {
  const like = (a, b) => { const m = (x) => x.reduce((p, q) => p + q, 0) / x.length, [p, q] = [m(a), m(b)], s = (f) => a.reduce((sum, _, i) => sum + f(a[i] - p, b[i] - q), 0); return s((x, y) => x * y) / Math.sqrt(s((x) => x * x) * s((_, y) => y * y)); }, wrong = [];
  for (const id of ids) {
    const lift = LIFTS[id], show = perform(lift, body), w = Array.from({ length: 24 }, (_, i) => { const m = show.at((i / 24) * show.total); return { load: m.load, work: lift.work ? lift.work(m.solved, m.k) : m.k }; });
    if (!(show.at(0).load > 0)) wrong.push(`${id} starts dark`); const r = like(w.map((x) => x.load), w.map((x) => x.work)); if (!(r >= RULE.follows) && !(r >= LOOSE[id] - 0.005)) wrong.push(`${id} follows only ${r.toFixed(3)}`); if (r >= RULE.follows && LOOSE[id]) wrong.push(`${id} follows now, take it off LOOSE`);
  }
  assert.deepEqual(wrong, []);
});
