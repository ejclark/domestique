/** Q: is my form right from the front too? In the lesson he holds the position, then shows one rep from each side, round and round (src/lifter3d/way-in/two-sides.js). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readBody } from '../../tools/lifter3d/body.mjs';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { kneelIn } from '../../src/lifter3d/way-in/split-squat.js';
import { lessonOf } from '../../src/lifter3d/way-in/lesson.js';
import { HOLDS, ROUND, sidesAt, stillsAt, wayTo } from '../../src/lifter3d/way-in/two-sides.js';

const all = Array.from({ length: Math.round(ROUND * 50) + 1 }, (_, i) => i / 50);
test('one round: a rep from the front and a rep from the side, 9 to 11 seconds, and it ends where it began', () => {
  assert.ok(ROUND >= 9 && ROUND <= 11, `${ROUND} s`);
  assert.deepEqual(sidesAt(0), sidesAt(ROUND)); assert.deepEqual([sidesAt(0).k, sidesAt(0).turn, sidesAt(0).home], [1, 0, true]);
  for (const view of ['front', 'side']) for (const back of [false, true]) { const ks = all.map(sidesAt).filter((s) => s.view === view && s.back === back && s.turn === (view === 'front' ? 1 : 0)).map((s) => s.k); assert.ok(Math.min(...ks) < 0.03 && Math.max(...ks) > 0.97, `${view}, ${back ? 'up' : 'down'}`); }
});
test('nothing jumps, he stands still while the camera moves, and no mark is drawn then', () => {
  let was = sidesAt(0);
  for (const t of all) { const s = sidesAt(t); assert.ok(Math.abs(s.k - was.k) < 0.03 && Math.abs(s.turn - was.turn) < 0.05, `${t} s`); if (s.turn > 0 && s.turn < 1) assert.deepEqual([s.k, s.chalk], [0, false], `${t} s`); was = s; }
  const [side, front] = [wayTo(0, 0.14), wayTo(1, 0.14)]; assert.ok(Math.abs(side[0]) < 1e-9 && side[2] === 1); assert.ok(front[0] === -1 && Math.abs(front[2]) < 1e-3);
});
test('the lesson: he goes down and holds it for a breath first, then goes on from that very picture; the next step goes straight on only from there', async () => {
  const way = kneelIn(await readBody(), (await loadLifts(['split-squat']))['split-squat']), l = lessonOf(way, 'freeze'), at = l.sec + HOLDS, far = (a, b) => Math.hypot(...a.joints.hips.map((v, i) => v - b.joints.hips[i]));
  assert.equal(l.at(at - 0.02).sides, undefined); let was = l.at(at - 0.02).solved;
  for (let t = at; t < at + ROUND + 0.5; t += 0.04) { const { solved } = l.at(t); assert.ok(far(solved, was) < 0.04, `${t.toFixed(2)} s: ${far(solved, was)}`); was = solved; }
  assert.deepEqual([l.settled(l.sec - 0.1), l.settled(l.sec), l.settled(at + 0.1), l.settled(at + 3), l.settled(at + ROUND + 0.1)], [false, true, true, false, true]);
  assert.equal(lessonOf(way, 'stand').at(60).sides, undefined, 'only where the position is held');
});
test('a device that asks for less motion: he stays down, and is shown from each side in turn', () => {
  assert.deepEqual([0, 4.9, 5.1, 10.1].map((t) => { const s = stillsAt(t); return [s.k, s.turn, s.view]; }), [[1, 0, 'side'], [1, 0, 'side'], [1, 1, 'front'], [1, 0, 'side']]);
});
test('a working set has no loop: only the how-to makes one', () => {
  const src = (f) => readFileSync(new URL(`../../src/strength/${f}`, import.meta.url), 'utf8');
  for (const f of ['main.js', 'peek-ui.js', 'live-ui.js', 'in3d.js']) assert.doesNotMatch(src(f), /lift-loop/, f);
  assert.match(src('technique-ui.js'), /createElement\('lift-loop'\)/);
});
