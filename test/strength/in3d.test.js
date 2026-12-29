/** The 3D lifter in the running workout: on for the lifts that have moved, off by the address, gone the moment it is slow, and his rep ends where the count says it does. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { early } from '../../src/strength/early.js';
import { asked, noCard, slowness, IN_3D, MOVED, SLOW_FOR, paint, prepare, state, has, coming, roomIn, fade } from '../../src/strength/in3d.js';
import { parts, warp, secondAt } from '../../src/lifter3d/live.js';
import { repClock } from '../../src/lifter3d/rep.js';
import { liftClock } from '../../src/lifter3d/lifts/kit.js';
import { SPOTS } from '../../src/lifter3d/spots.js';
import { moveFor } from '../../src/strength/technique.js';
import { EXERCISES } from '../../src/strength/library.js';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { perform } from '../../src/lifter3d/lifts/move.js';
import { headUp } from '../../src/lifter3d/lifts/family-ways.js';
import { camera } from '../../src/lifter3d/swing.js';
import { turn } from '../../src/lifter3d/maths.js';
import { readBody } from '../../tools/lifter3d/body.mjs';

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
test('every lift in the library is done by the 3D lifter, each with a main view of its own, and his rep starts and ends where the app counts it', async () => {
  const lifts = await loadLifts();
  assert.deepEqual(Object.keys(EXERCISES).filter((id) => !MOVED.includes(id)), [], 'these still show the flat figure'); assert.deepEqual(MOVED.filter((id) => !SPOTS[id] || !lifts[id]), []);
  for (const id of MOVED) {
    const move = moveFor(id); if (!move) continue; // the two-dumbbell squat: ready here before it is in the library
    assert.equal(lifts[id].starts ?? 'top', move.starts ?? 'top', `${id} starts at the other end`);
    const { tempo, starts = 'top' } = move, c = id === 'db-bench' ? repClock() : liftClock({ ...lifts[id].beat, half: null }, starts), own = parts(starts, c.beat), app = parts(starts, { ...tempo, turn: 0.5, top: 0.5 }), at = (sec) => { const a = c.at(warp(sec, app, own)); return typeof a === 'number' ? a : a.k; };
    assert.ok(at(0) < 0.02 && at(app[0]) > 0.98 && at(app[0] + app[1] - 1e-6) > 0.98 && at(app[0] + app[1] + app[2]) < 0.03, id);
  }
});
test('from the main view of a set nobody lying on his back hangs upside down', async () => {
  const lifts = await loadLifts(), body = await readBody();
  for (const id of MOVED) {
    const c = camera({ at: [0, 0.8, 0], tall: 2, ...SPOTS[id].main }), v = c.from.map((x, i) => x - c.to[i]), l = Math.hypot(...v), show = perform(lifts[id], body);
    const s = show.by(0); if (turn(s.bones[body.rig.at.spine01].q, [0, 0, 1])[1] > 0.6) assert.ok(headUp(v.map((x) => x / l), s) > -0.12, `${id}: ${headUp(v.map((x) => x / l), s).toFixed(2)}`);
  }
});
test('a machine that would draw 3D with its processor is told apart before anything is fetched', () => {
  const card = (name) => () => ({ getContext: (kind, o) => { assert.equal(kind, 'webgl2'); assert.equal(o.failIfMajorPerformanceCaveat, true); return name && { getExtension: (x) => (x === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 1 } : { loseContext() {} }), getParameter: () => name }; } });
  assert.equal(noCard(card('ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Pro, Unspecified Version)')), '');
  assert.match(noCard(card('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))')), /processor/); assert.match(noCard(card(null)), /no graphics card/);
});
test('his skin is painted while the page is still coming, and not at all where he will not be shown', async () => {
  let painted = 0; const paint = async () => { painted += 1; };
  assert.equal(await early({ look: () => 'no graphics card for 3D', paint }), false); assert.equal(painted, 0);
  assert.equal(await early({ look: () => '', paint }), true); assert.equal(painted, 1);
  const page = readFileSync(new URL('../../strength.html', import.meta.url), 'utf8'), at = page.indexOf('m.early()');
  assert.ok(at > page.indexOf('id="boot-guard"') && at < page.indexOf('src="src/strength/main.js"'), 'asked for before the page\'s own scripts');
  assert.match(page, /m\.early\(\)\)\.catch\(/, 'lost on the way, it holds nothing up');
  assert.doesNotMatch(readFileSync(new URL('../../src/strength/early.js', import.meta.url), 'utf8'), /^import /m, 'it would wait for the page after all');
});
test('on an upright phone his picture never reaches past the screen', () => {
  assert.equal(roomIn(380, 414).over, 0); assert.ok(roomIn(1512, 700).over > 0);
  assert.match(fade(false), /^linear-gradient\(to right, transparent 0%, #000 3%, #000 97%/, 'nothing of him or his bench fades out at the sides, however wide the lift');
  const set = roomIn(1094, 640, [202, 216]); // between two columns of words his room still reaches the page's edges, and he stands in the middle one
  assert.ok(set.over * 1094 > 202 && (set.all - 1 - set.over) * 1094 > 216, JSON.stringify(set));
  assert.ok(set.room[0] * set.all * 1094 >= 202 && set.room[1] * set.all * 1094 >= 216);
  for (const [w, h] of [[380, 414], [1512, 700]]) { const { room } = roomIn(w, h); assert.ok(room.every((v) => v > 0 && v < 0.5), `${w}`); }
});
test('with no graphics card nobody is told that he is on his way', async () => {
  await prepare(['curl']); assert.equal(coming('curl'), false); assert.match(state().why, /\S/);
});
test('his pictures painted on another thread are the ones painted here', async () => {
  const { PAINT, makeNow, NAMES } = await import('../../src/lifter3d/muscles.js'), { paintings } = await import('../../src/lifter3d/painting.js');
  const there = await paintings(); // no Worker in Node: painted here, by the same names
  assert.deepEqual(Object.keys(there), Object.keys(PAINT)); assert.equal(await paintings(), there, 'painted once a page');
  const now = Float32Array.from({ length: NAMES.length * 8 }, (_, i) => (i % 4 === 3 ? 1 : (i % 7) / 7)), a = makeNow(), b = makeNow(there.plan); a.paint(now); b.paint(now); assert.deepEqual(a.data, b.data); assert.ok(a.data.some((v) => v > 0));
  const { readFile } = await import('node:fs/promises'); assert.match(await readFile(new URL('../../src/lifter3d/painter.js', import.meta.url), 'utf8'), /PAINT\[name\]\(\)/);
});
test("his times go into the report, counted from the workout's start", async () => {
  const { BuddyLog, reportText } = await import('../../src/strength/buddy-log.js'); let now = 1000000, f = null;
  const log = new BuddyLog({ storage: { getItem: () => null, setItem() {}, removeItem() {} }, now: () => now, figures: () => f }), text = () => reportText(log.workouts, { build: 'b', now });
  log.begin({ name: 'Easy', build: 'b' }); log.add('heard', { text: 'ready' }); log.sets([]);
  assert.doesNotMatch(text(), /3D lifter/, 'nothing to say while he is switched off');
  f = { ready: 14.9, at: now + 4600, tried: 11.2, quality: 'phone', card: 'A Card', shown: 0, gap: null, late: null, flat: '' }; now += 60000; log.sets([]);
  assert.match(text(), /### the 3D lifter.*\n\{"ready":14\.9,"tried":11\.2,"quality":"phone","card":"A Card","shown":0,"after":4\.6\}/);
  f = { ...f, shown: 900, gap: 41.7, late: 3.1, flat: 'a picture takes 90 ms' }; log.end({ calls: 0 });
  assert.match(text(), /"shown":900,"gap":41\.7,"late":3\.1,"flat":"a picture takes 90 ms","after":4\.6/);
});
