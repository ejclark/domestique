/** The light beside the lifter (src/lifter3d/light-line.js): does it say which way, how fast and when to hold still, without a color, and stay off his skin? */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIGHT, LIT, leadAt, shine } from '../../src/lifter3d/light-line.js';
import { makeHand, MARKS } from '../../src/lifter3d/drawn.js';

const DOWN = 2, UP = 0.7, HOLD = 0.5, REP = DOWN + UP + 2 * HOLD;
/** How far a made-up rep that begins low is after t seconds: up, a stop, down, a stop. */
const kAt = (t) => { const s = ((t % REP) + REP) % REP, ease = (u) => u * u * (3 - 2 * u); return s < UP ? ease(s / UP) : s < UP + HOLD ? 1 : s < REP - HOLD ? 1 - ease((s - UP - HOLD) / DOWN) : 0; };
const backAt = (t) => { const s = t % REP; return s > UP + HOLD / 2 && s < REP - HOLD / 2; };
const place = (name, k) => (name === 'R.elbow' ? [0, 0.6 + 0.4 * k, -0.2] : name === 'R.knee' ? [0.5 - 0.2 * k, 0.5 - 0.4 * k, -0.1] : [0.3 - 0.2 * k, 0.5 + 0.4 * k, -0.1]);
const run = (ex, from, to, front = false) => {
  const hand = makeHand(ex, { at: place, good: () => null, speed: () => 1 }, MARKS[ex], LIT), out = [];
  for (let t = 0; t < to; t += 1 / 60) { const back = backAt(t), v = hand.at({ k: kAt(t), back, by: 1000 / 60, front, always: true, soon: (dt) => kAt(t + dt), takes: back ? DOWN : UP }); if (t >= from) out.push({ t, k: kAt(t), back, ...v }); }
  return out;
};
const dot = (v) => v.strokes.find((s) => s.look === 'dot'), dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
/** Where along the way (0..1) the head is: the made-up weight goes straight. */
const headK = (v) => (dot(v).pts[0][1] - 0.5) / 0.4;

test('which way now? the light is ahead of the weight the way it goes, up and down', () => {
  const v = run('row', REP, 2 * REP), up = v.filter((x) => !x.back && x.k > 0.1 && x.k < 0.8), down = v.filter((x) => x.back && x.k > 0.2 && x.k < 0.9);
  assert.ok(up.length > 10 && down.length > 30); for (const x of up) assert.ok(headK(x) > x.k + 0.05, `up at ${x.k}`); for (const x of down) assert.ok(headK(x) < x.k - 0.05, `down at ${x.k}`);
});
test('and in a picture that stands still? its tail lies behind it, thin where it came from', () => {
  const x = run('row', REP, 2 * REP).find((y) => y.back && y.k < 0.5), tail = x.strokes.find((s) => s.pts.length === 31), head = dot(x).pts[0];
  assert.ok(dist(tail.pts.at(-1), head) < 1e-6 && tail.pts[0][1] > head[1], 'it goes down, so the tail is above'); assert.ok(tail.wide(0) < tail.wide(1) / 3 && tail.ink(0) < 0.05);
});
test('how fast? it goes as he should go: quick on the pull, slow on the way down, and never jumps', () => {
  const v = run('row', REP, 3 * REP), steps = []; for (let i = 1; i < v.length; i++) if (dot(v[i]) && dot(v[i - 1])) steps.push(Math.abs(headK(v[i]) - headK(v[i - 1])));
  assert.ok(Math.max(...steps) < 0.06, `${Math.max(...steps)}`); assert.equal(leadAt(0, DOWN), leadAt(0, UP), 'where he turns round both are the same');
});
test('where do I hold? at the end the running light is out and a level line stands at the elbow; on the way there is none', () => {
  const v = run('row', REP, 2 * REP), end = v.find((x) => x.k === 1), low = v.find((x) => x.back && x.k < 0.5), level = (x) => x.strokes.filter((s) => s.pts.length === 11);
  assert.equal(level(v.filter((x) => x.k === 1)[10]).length, 1); assert.equal(level(low).length, 0); assert.ok(!dot(end) || dot(end).ink(1) < 0.05);
});
test('no arrow, no second line back, no stroke for where it stops: at most the way, the tail, the head and one still line', () => { for (const x of run('row', REP, 2 * REP)) assert.ok(x.strokes.length <= 4, `${x.strokes.length}`); });
test('never light on his skin: what lies over him has a dark edge and no glow, and what glows can be hidden by him', () => {
  for (const [ex, front] of [['row', false], ['row', true], ['split-squat', false], ['split-squat', true]]) for (const x of run(ex, 0, 2 * REP, front)) for (const s of x.strokes) assert.equal(s.look === 'bare', Boolean(s.over), `${ex} ${front}`);
  for (const x of run('split-squat', REP, 2 * REP)) if (dot(x)) { const [a, b] = dot(x).pts[0]; assert.ok(Math.abs((a - 0.3) / 0.2 - (b - 0.1) / 0.4) < 1e-6, 'it runs the way of the knee'); }
  assert.ok(shine(0.5, LIGHT.glow)[0] < 0.25 && shine(0, LIGHT.glow)[1] === 1); assert.deepEqual(shine(0.7, 2, true), [0.75, 0]);
});
test('the round closes: the same moment of the next rep is the same picture', () => { const v = run('row', REP, 3 * REP), n = Math.round(REP * 60); for (let i = 0; i < n; i += 7) { const [a, b] = [v[i], v[i + n]]; if (Math.abs(((b.t - a.t) - REP)) < 1e-6) assert.equal(a.strokes.length, b.strokes.length); } });
test('what moves is behind him: farther from the camera at his side (+z) than the joint or the weight it goes with', () => { for (const [ex, { side }] of Object.entries(MARKS)) for (const { trail } of side) if (trail) assert.ok((trail.lights ?? trail).off[2] <= -0.1, ex); });
test('at the end of the rep nothing is left of the way he came: under the split squat it stuck out behind him like a tail', () => {
  const x = run('split-squat', REP, 2 * REP).filter((y) => y.k === 1 && kAt(y.t + 0.35) === 1).at(-1), way = x.strokes.find((s) => s.pts.length === 61); assert.ok(way.ink(0) < 0.01 && way.ink(0.15) < 0.15 && way.ink(1) > 0.8, [0, 0.15, 1].map((u) => way.ink(u).toFixed(2)).join());
});
