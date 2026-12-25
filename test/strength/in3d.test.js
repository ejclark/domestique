/** The 3D lifter in the running workout: on for the lifts that have moved, off by the address, gone the moment it is slow, and his rep ends where the count says it does. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { asked, noCard, slowness, IN_3D, MOVED, SLOW_FOR, paint, prepare, state, has, roomIn, undim } from '../../src/strength/in3d.js';
import { parts, warp, secondAt } from '../../src/lifter3d/live.js';
import { repClock } from '../../src/lifter3d/rep.js';
import { liftClock } from '../../src/lifter3d/lifts/kit.js';
import { SPOTS } from '../../src/lifter3d/spots.js';
import { moveFor } from '../../src/strength/technique.js';

test('3D is on for the lifts that have moved, and one page can ask for it or against it', () => {
  assert.equal(IN_3D, true);
  assert.deepEqual(['', '?lifter=3d', '?day=easy&lifter=3d-any', '?lifter=flat', '?lifter=else'].map((s) => asked(s, false)), ['off', 'on', 'any', 'off', 'off']);
  assert.deepEqual(['', '?lifter=flat'].map((s) => asked(s, true)), ['on', 'off']);
});
test('with no graphics card at hand it draws nothing: the flat figure is asked for every time', async () => {
  await prepare(MOVED); assert.equal(paint({}, { ex: MOVED[0], k: 0 }, 16), false); assert.equal(state().ready, false); assert.equal(has(MOVED[0]), false);
  const page = ['main', 'technique-ui', 'in3d'].map((f) => readFileSync(new URL(`../../src/strength/${f}.js`, import.meta.url), 'utf8')).join('\n');
  assert.doesNotMatch(page, /^import .*lifter3d/m, 'three.js would come along for everybody');
});
test('slow for a second and a half is slow; one long wait is not, nor is 40 a second', () => {
  const run = (ms) => { const s = slowness(); return ms.some((x) => s.add(x)); }, many = (n, ms) => Array(n).fill(ms);
  assert.equal(run(many(300, 25)), false); assert.equal(run([...many(60, 16), 900, ...many(60, 16)]), false);
  assert.equal(run(many(SLOW_FOR - 1, 60)), false); assert.equal(run(many(SLOW_FOR, 60)), true); assert.equal(run([...many(100, 16), ...many(60, 45)]), true);
});
test('his rep starts, turns and ends when the count says, whichever end it starts from', () => {
  for (const ex of ['bodyweight-squat', 'db-bench', 'incline-press', 'row', 'curl']) {
    const { tempo, starts = 'top' } = moveFor(ex), c = ex === 'db-bench' ? repClock() : liftClock({}, starts), own = parts(starts, c.beat), app = parts(starts, { ...tempo, turn: 0.5, top: 0.5 });
    const at = (sec) => { const a = c.at(warp(sec, app, own)); return typeof a === 'number' ? a : a.k; }, whole = tempo.down + tempo.up + 1;
    assert.ok(at(0) < 0.02 && at(app[0]) > 0.98 && at(app[0] + app[1] - 1e-6) > 0.98 && at(app[0] + app[1] + app[2]) < 0.03, ex);
    let was = at(0); for (let s = 0; s <= whole * 2; s += 1 / 60) { const k = at(s); assert.ok(Math.abs(k - was) < 0.06, `${ex} jumps at ${s}`); was = k; }
  }
});
test('shown at any point of the rep, he is there, on the way out and on the way back', () => {
  for (const starts of ['top', 'bottom']) { const c = liftClock({}, starts), own = parts(starts, c.beat), k = (s) => c.at(s).k; for (let x = 0; x <= 1; x += 0.05) for (const back of [false, true]) { const s = secondAt(x, back, k, own); assert.ok(Math.abs(k(s) - x) < 0.01, `${starts} ${x} ${back}`); assert.equal(s > own[0] + own[1] / 2, back || x === 1 && s > own[0]); } }
});
test('only lifts with a scene of their own on the TV are moved', () => { for (const id of MOVED) assert.ok(SPOTS[id] && moveFor(id), id); });
test('a machine that would draw 3D with its processor is told apart before anything is fetched', () => {
  const card = (name) => () => ({ getContext: (kind, o) => { assert.equal(kind, 'webgl2'); assert.equal(o.failIfMajorPerformanceCaveat, true); return name && { getExtension: (x) => (x === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 1 } : { loseContext() {} }), getParameter: () => name }; } });
  assert.equal(noCard(card('ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Pro, Unspecified Version)')), '');
  assert.match(noCard(card('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))')), /processor/); assert.match(noCard(card(null)), /no graphics card/);
});
test('on an upright phone his picture never reaches past the screen', () => {
  assert.equal(roomIn(380, 414).over, 0); assert.ok(roomIn(1512, 700).over > 0);
  for (const [w, h] of [[380, 414], [1512, 700]]) { const { room } = roomIn(w, h); assert.ok(room.every((v) => v > 0 && v < 0.5), `${w}`); }
});
test('a page he never darkened stays as it is when the workout ends', () => { const root = { dataset: { theme: 'day' } }; undim(root); assert.equal(root.dataset.theme, 'day'); });
