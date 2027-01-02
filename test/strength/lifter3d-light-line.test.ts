/** The light beside the lifter (src/lifter3d/light-line.ts): does it say which way, how fast and when to hold still, without a color, and stay off his skin? */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIGHT, LIGHTS, leadAt, shine } from '../../src/lifter3d/light-line.ts';
import { makeHand } from '../../src/lifter3d/drawn.ts';
import { loadLifts } from '../../src/lifter3d/lifts/index.ts';
import { perform } from '../../src/lifter3d/lifts/move.ts';
import { readBody } from '../../tools/lifter3d/body.mts';

const DOWN = 2, UP = 0.7, HOLD = 0.5, REP = DOWN + UP + 2 * HOLD, body = await readBody(), lifts = await loadLifts();
/** How far a made-up rep that begins low is after t seconds: up, a stop, down, a stop. */
const kAt = (t) => { const s = ((t % REP) + REP) % REP, ease = (u) => u * u * (3 - 2 * u); return s < UP ? ease(s / UP) : s < UP + HOLD ? 1 : s < REP - HOLD ? 1 - ease((s - UP - HOLD) / DOWN) : 0; };
const backAt = (t) => { const s = t % REP; return s > UP + HOLD / 2 && s < REP - HOLD / 2; };
/** Where the lifter's own joints are, and the weight in his hand. */
const placeOf = (ex) => { const show = perform(lifts[ex], body); return (name, k) => { const s = show.by(k), [side, joint] = name.split('.'); return joint ? s.joints[side][joint] : s.grip.R.at; }; };
const run = (ex, from, to, front = false) => {
  const hand = makeHand(ex, { at: placeOf(ex) }), out = [];
  for (let t = 0; t < to; t += 1 / 60) { const back = backAt(t), v = hand.at({ k: kAt(t), back, by: 1000 / 60, front, always: true, soon: (dt) => kAt(t + dt), takes: back ? DOWN : UP }); if (t >= from) out.push({ t, k: kAt(t), back, ...v }); }
  return out;
};
const VIEWS = [['row', false], ['row', true], ['split-squat', false], ['split-squat', true]] as const, dot = (v) => v.strokes.find((s) => s.look === 'dot'), wayOf = (v) => v.strokes.find((s) => s.pts.length === 61), floor = (v) => v.strokes.filter((s) => s.pts.length === 11), dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
/** Where along the way (0..1) the head is. */
const headK = (ex, front) => { const { of, off } = LIGHTS[ex][front ? 'front' : 'side'][0].light, at = placeOf(ex), pts = Array.from({ length: 101 }, (_, i) => at(of, i / 100).map((v, a) => v + off[a])); return (v) => pts.reduce((best, p, i) => (dist(p, dot(v).pts[0]) < dist(pts[best], dot(v).pts[0]) ? i : best), 0) / 100; };

test('from every side: which way now? the light is ahead of him the way he goes, out and home', () => {
  for (const [ex, front] of VIEWS) {
    const v = run(ex, REP, 2 * REP, front), at = headK(ex, front), out = v.filter((x) => !x.back && x.k > 0.1 && x.k < 0.8), home = v.filter((x) => x.back && x.k > 0.2 && x.k < 0.9);
    assert.ok(out.length > 10 && home.length > 30); if ((LIGHTS[ex][front ? 'front' : 'side'][0].light as { home?: boolean }).home === false) { assert.ok(home.every((x) => !dot(x)), 'none behind his hip'); home.length = 0; } for (const x of out) assert.ok(at(x) > x.k + 0.04, `${ex} ${front} out at ${x.k}: ${at(x)}`); for (const x of home) assert.ok(at(x) < x.k - 0.04, `${ex} ${front} home at ${x.k}: ${at(x)}`);
  }
});
test('and in a picture that stands still? its tail lies behind it, thin where it came from', () => {
  const x = run('row', REP, 2 * REP).find((y) => y.back && y.k < 0.5), tail = x.strokes.find((s) => s.pts.length === 31), head = dot(x).pts[0];
  assert.ok(dist(tail.pts.at(-1), head) < 1e-6 && tail.pts[0][1] > head[1], 'it goes down, so the tail is above'); assert.ok(tail.wide(0) < tail.wide(1) / 3 && tail.ink(0) < 0.05);
});
test('how fast? it goes as he should go and never jumps', () => {
  const v = run('row', REP, 3 * REP), at = headK('row', false), steps = []; for (let i = 1; i < v.length; i++) if (dot(v[i]) && dot(v[i - 1])) steps.push(Math.abs(at(v[i]) - at(v[i - 1])));
  assert.ok(Math.max(...steps) < 0.07, `${Math.max(...steps)}`); assert.equal(leadAt(0, DOWN), leadAt(0, UP), 'where he turns round both are the same');
});
test('when do I hold? while he holds, no light runs', () => { for (const [ex, front] of VIEWS) { const v = run(ex, REP, 2 * REP, front).filter((x) => x.k === 1 && kAt(x.t + 0.35) === 1 && x.t % REP > UP + 0.02); assert.ok(v.length > 3); for (const x of v) assert.ok(!dot(x) || dot(x).ink(1) < 0.05, ex); } });
test('on the way home there is no line, only the light: what was left of it stuck out behind his hip like a tail', () => {
  for (const [ex, front] of VIEWS) { const v = run(ex, REP, 2 * REP, front); for (const x of v.filter((y) => y.back && y.t % REP > UP + HOLD / 2 + 0.45 && y.t % REP < REP - HOLD / 2)) assert.ok(!wayOf(x), `${ex} ${x.t}`); assert.ok(wayOf(v.at(-1)), 'and it is there again before the next rep'); }
});
test('no arrow, no frame, no line back: at most the way, the tail, the head, and what lies on the floor', () => { for (const [ex, front] of VIEWS) for (const x of run(ex, REP, 2 * REP, front)) { assert.ok(x.strokes.length - floor(x).length <= 3); for (const s of floor(x)) for (const p of s.pts) assert.ok(p[1] < 0.02, 'a still light lies on the floor'); } });
test('never light on his skin: it lies farther from the camera than what it goes with (his side +z; or, from the front, beside the arm or the leg, and nothing is drawn over him', () => {
  for (const ex of Object.keys(LIGHTS)) assert.ok(LIGHTS[ex].side[0].light.off[2] <= -0.1, ex); assert.ok(LIGHTS['split-squat'].front[0].light.off[2] <= -0.1, 'beside the back leg: right behind the knee is his own shoe');
  const { off } = LIGHTS.row.front[0].light, at = placeOf('row'); for (const k of [0, 0.5, 1]) { const [x, , z] = at('R.elbow', k).map((v, a) => v + off[a]); assert.ok(x < at('R.elbow', k)[0] - 0.05 && z > at('R.elbow', k)[2] + 0.05, `behind the edge of his arm at ${k}`); }
  for (const [ex, front] of VIEWS) for (const x of run(ex, 0, REP, front)) for (const s of x.strokes) assert.ok(!s.over); assert.ok(shine(0.5, LIGHT.glow)[0] < 0.25 && shine(0, LIGHT.glow)[1] === 1);
});
test('what lies on the floor is true: his back knee comes down on the line under his hip, and each foot stands on its own hip’s line', () => {
  const at = placeOf('split-squat'), [[a, b]] = LIGHTS['split-squat'].side[0].light.lands, knee = at('R.knee', 1), hip = at('R.hip', 1), lanes = LIGHTS['split-squat'].front[0].light.lands;
  assert.ok(Math.abs((a[0] + b[0]) / 2 - hip[0]) < 0.02 && knee[0] > a[0] && knee[0] < b[0] && Math.abs(knee[2] - a[2]) < 0.03); for (const [i, side] of ['R', 'L'].entries()) for (const joint of ['hip', 'ankle']) assert.ok(Math.abs(at(`${side}.${joint}`, 0)[2] - lanes[i][0][2]) < 0.02, `${side} ${joint}`);
});
test('the words stand there long enough to read, from both sides', () => { for (const [ex, front] of VIEWS) { const v = run(ex, REP, 2 * REP, front).filter((x) => x.say?.show > 0.5); assert.ok(v.length >= 40, `${ex} ${front}: ${v.length} pictures`); assert.equal(new Set(v.map((x) => x.say.text)).size, 1); } });
test('and where nobody knows how the next second goes (the lesson, the small replay)? the light still goes before him, and none runs while he waits or holds', () => {
  for (const [ex, front] of VIEWS) { const hand = makeHand(ex, { at: placeOf(ex) }), at = headK(ex, front), one = (k, back) => { let v; for (let i = 0; i < 30; i++) v = hand.at({ k, back, by: 30, front }); return v; }; assert.ok(!dot(one(0, false)), `${ex}: he stands`); assert.ok(at(one(0.4, false)) > 0.55); assert.ok(!dot(one(1, false)), `${ex}: he holds`); }
});
test('turned to the side in the middle of a rep, the words of the front go: they stand where only the front is read from, and were cut off at the edge of the picture', () => {
  const hand = makeHand('row', { at: placeOf('row') }), go = (k, front, n) => { let v; for (let i = 0; i < n; i++) v = hand.at({ k, back: false, by: 33, front }); return v; }; assert.equal(go(0.9, true, 20).say.text, 'elbow close to your ribs'); assert.ok(go(0.95, false, 3).say.show < 0.6, 'they fade'); assert.ok(!(go(0.95, false, 10).say?.show > 0)); assert.ok(go(0.95, true, 20).say.show > 0.9, 'and are there again');
});
test('resting before the row he is shown the whole rep slowly: the light is there, from the view the set has too', async () => {
  const { mayDraw } = await import('../../src/lifter3d/live.ts'), { roundsOf } = await import('../../src/lifter3d/rounds.ts'), rounds = roundsOf('row'), whole = rounds.at(rounds.sec + 1);
  assert.ok(mayDraw({ draws: true, round: whole, read: false })); assert.ok(!mayDraw({ draws: true, round: { step: 0 }, read: true }), 'a step has a line of its own'); assert.ok(!mayDraw({ draws: true, round: rounds.at(-9), read: false }), 'he waits'); assert.ok(!mayDraw({ draws: true, round: { step: -1, go: 0.5 }, read: true }), 'the camera swings past his front');
  assert.ok(!mayDraw({ draws: true, round: whole, turned: true, read: false }), 'turned by hand to where it is not read'); assert.ok(!mayDraw({ draws: true, read: false })); assert.ok(mayDraw({ draws: true })); assert.ok(!mayDraw({ draws: false, round: whole }));
});
test('one hand everywhere: he is drawn beside in light in a set, a rest, the small replay and a lesson, and there is no chalk left to come back', async () => {
  const { readFileSync, existsSync } = await import('node:fs'), src = (f) => new URL(`../../src/${f}`, import.meta.url); for (const f of ['lifter3d/live.ts', 'lifter3d/way-in/scene.ts']) assert.match(readFileSync(src(f), 'utf8'), /beam = makeLight\(stage\.scene\)/, f); for (const f of ['lifter3d/chalk.ts', 'chalk-line.ts']) assert.ok(!existsSync(src(f)), f);
});
