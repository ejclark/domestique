/** The lesson in the rest: the camera goes round to the technique, he shows right, wrong, right, and the clean reps begin in the set's own view (Eric, Dec 25). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOURS, tourOf, PACE } from '../../src/lifter3d/tour.ts';
import { along, placeWord, wordAt } from '../../src/lifter3d/tour-marks.ts';
import { camera, between } from '../../src/lifter3d/swing.ts';
import { film3d, OVER_SEC } from '../../src/strength/lesson3d.ts';
import { REPS_AFTER_SEC, filmFor } from '../../src/strength/film.ts';
import { MOVED } from '../../src/strength/in3d.ts';
import { EXERCISES, DEFAULT_KIT } from '../../src/strength/library.ts';
import { resolveDay } from '../../src/strength/program.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { SPOTS } from '../../src/lifter3d/spots.ts';
import { readBody } from '../../tools/lifter3d/body.mts';
import { loadLifts } from '../../src/lifter3d/lifts/index.ts';
import { onLegPiece } from '../../src/lifter3d/leg-lifts.ts';
import { whereIs } from '../../src/lifter3d/lifts/where.ts';
import { perform } from '../../src/lifter3d/lifts/move.ts';
import { SHEETS } from '../../tools/strength/sheets.ts';
import { teachingFor } from '../../src/strength/teaching/index.ts';
import { moveFor } from '../../src/strength/technique.ts';
import { MEASURES, solid } from '../../tools/lifter3d/lifts/measure.mts';
import { sub, dot, unit, cross, len } from '../../src/lifter3d/maths.ts';
import { madeUp } from '../../tools/types/made-up.mts';

/** The lifts with a lesson. The others rest in the set's own view, and a test below holds that. */
const TAUGHT = Object.keys(TOURS);
const dt = 1 / 30, walk = (t) => Array.from({ length: Math.ceil(t.sec / dt) + 1 }, (_, i) => t.at(Math.min(i * dt, t.sec)));

test('a lesson has two short steps at most, one with a right and a wrong side, all of it in under 25 seconds', () => {
  for (const id of TAUGHT) {
    const t = tourOf(id); assert.ok(t, id); assert.ok(t.steps.length <= 2 && t.sec < 25, `${id} ${t.sec}`);
    for (const s of TOURS[id].stops) { assert.ok(s.step.split(' ').length <= 5, s.step); assert.equal(Boolean(s.wrong), Boolean(s.cross)); }
    assert.equal(TOURS[id].stops.filter((s) => s.wrong).length, 1, id);
  }
});
test('every lift with a lesson is there in 3D; a lift without one rests on the flat film\'s clock, still in 3D, in a view of its own', () => {
  for (const id of TAUGHT) assert.ok(MOVED.includes(id), id);
  const plain = MOVED.filter((id) => EXERCISES[id] && !TAUGHT.includes(id)); assert.ok(plain.length > 10);
  for (const id of plain) { assert.equal(film3d(id, { level: 0, room: 120, from: 'row' }, (ex, o) => tourOf(ex, o)), null, id); assert.ok(SPOTS[id]?.main, `${id} has no view of its own`); const f = filmFor(id, { level: 0, room: 120, from: 'row' }); assert.ok(Number.isFinite(f.at(4)) && f.sec > 0, id); }
});
test('it begins at the lesson\'s first view and ends at the start of a rep in the set\'s own view, in one motion', () => {
  for (const id of TAUGHT) for (const o of [{}, { one: true }]) {
    const t = tourOf(id, o), all = walk(t), end = all.at(-1); assert.equal(all[0].from, 'home'); assert.equal(all[0].k, 0); assert.ok(end.k < 1e-6 && end.to === 'set' && end.go > 0.99, id);
    for (let i = 1; i < all.length; i++) {
      assert.ok(Math.abs(all[i].k - all[i - 1].k) < 0.03, `${id} jumps at ${i * dt}`); assert.ok(Math.abs(all[i].drift - all[i - 1].drift) < 0.08, `${id} snaps into the mistake at ${i * dt}`);
      const [a, b] = [all[i - 1], all[i]], moves = (m) => m.from !== m.to && m.go > 0 && m.go < 1; if (moves(a) && moves(b)) assert.equal(a.k, b.k, `${id} moves while the camera does`);
      const place = (m) => (m.go >= 0.5 ? m.to : m.from), view = (p) => (typeof p === 'number' ? TOURS[id].stops[p].view : p); if (!moves(a) && !moves(b) && a.to !== b.from && b.from === b.to) assert.deepEqual(view(place(a)), view(place(b)), `${id} cuts at ${i * dt}`);
    }
  }
});
test('right is long enough to see, then wrong, then right again; a line is up only where the camera waits', () => {
  for (const id of TAUGHT) {
    const all = walk(tourOf(id)), i = TOURS[id].stops.findIndex((s) => s.wrong), at = all.filter((m) => m.stop === i), turns = at.map((m) => (m.drift > 0.9 ? 'wrong' : m.drift < 0.1 ? 'right' : '')).filter(Boolean).filter((x, k, l) => x !== l[k - 1]);
    assert.deepEqual(turns, ['right', 'wrong', 'right'], id); assert.ok(at.filter((m) => m.drift > 0.9).length * dt > 1.5, id);
    for (const m of all) { if (m.show > 0) { assert.ok(m.from === m.to && m.stop === m.to); assert.equal(m.k, TOURS[id].stops[m.stop].at, `${id}: a line is up while he is elsewhere in the rep`); } if (m.stop !== i) assert.equal(m.drift, 0); }
  }
  assert.equal(wordAt(0.5), 0); assert.equal(wordAt(0), 1); assert.equal(wordAt(1), 1);
});
test('a rest too short for all of it shows the step that matters most, and a shorter one none; sent away, it goes home at once', () => {
  const whole = tourOf('db-bench'), one = tourOf('db-bench', { room: whole.sec - 1 }); assert.deepEqual(one.steps, ['Elbows halfway out']); assert.ok(one.sec < whole.sec); assert.equal(tourOf('db-bench', { room: 5 }), null); assert.equal(tourOf('ohp'), null);
  for (const t of [0.2, 2, 4.5, 7, 9, 12, 14, 17, 20]) { const c = whole.without(t), end = c.at(c.sec); assert.ok(c.sec <= t + PACE.slow * 2 + PACE.go * 2 + 1, `${t}: ${c.sec}`); assert.ok(end.k < 1e-6 && end.to === 'set'); const [a, b] = [whole.at(t), c.at(t)]; assert.equal(a.k, b.k); assert.equal(a.go, b.go); }
});
test('the second lift of a pair is taught too: in its 15 seconds the step that matters most, right and wrong, and home in time', () => {
  const steps = buildSteps(resolveDay('l4a', { kit: DEFAULT_KIT }), { superset: true, kit: DEFAULT_KIT }), walk = steps.find((s, i) => steps[i + 1]?.ex === 'leg-curl').restSec;
  assert.equal(walk, 15); // the shortest rest there is
  for (const id of TAUGHT) {
    const f = film3d(id, { level: 1, room: walk - 0.5 }, (ex, o) => tourOf(ex, o)); assert.ok(f, `${id} says nothing in the walk to it`);
    const seen = Array.from({ length: Math.floor(f.sec / 0.05) }, (_, i) => f.solid(i * 0.05).look), stop = TOURS[id].stops.find((s) => s.wrong);
    assert.deepEqual(f.steps, [stop.step], id); assert.ok(seen.some((m) => m.drift === 1 && m.show === 1), `${id}: the wrong way is never up`);
    assert.equal(seen[0].k, stop.at, id); const end = tourOf(id, { room: 0, brief: walk }).at(f.sec); assert.deepEqual([end.k, end.to, end.stop], [0, 'set', null], id);
    for (let i = 1; i < seen.length; i++) assert.ok(Math.abs(seen[i].k - seen[i - 1].k) < 0.06, `${id} jumps`);
  }
  assert.equal(film3d('leg-curl', { level: 1, room: 10 }, (ex, o) => tourOf(ex, o)), null);
});
test('the film the rest screen asks: steps by name, the lift just done first, and none once the lift is known or the teaching is off', () => {
  const ask = (ex, o) => tourOf(ex, o), f = film3d('db-bench', { level: 1, room: 90, from: 'row' }, ask); assert.ok(f.over(0) && !f.over(OVER_SEC + 0.1)); assert.equal(f.step(1), -1); assert.equal(f.steps[f.step(OVER_SEC + 6)], 'Elbows halfway out');
  assert.deepEqual(f.solid(f.sec + 1), { sec: 1 }); assert.equal(f.solid(4).look.from, 'home'); assert.match(f.svg(6), /^<svg/); assert.ok(f.sec + REPS_AFTER_SEC <= 90); assert.ok(f.rep > 2);
  assert.equal(film3d('db-bench', { level: 3 }, ask), null); assert.equal(film3d('db-bench', { hidden: true }, ask), null); assert.equal(film3d('db-bench', { level: 2, same: true }, ask), null); assert.equal(film3d('db-bench', { level: 1, same: true }, ask).steps.length, 1);
  assert.equal(film3d('db-bench', {}), null, 'no 3D on this page: the flat film');
});
const body = await readBody();
test('a lying lifter\'s head never ends up lower in the picture than his hips, wherever the camera is on its way', async () => {
  for (const id of ['db-bench', 'incline-press', 'close-press']) {
    const lift = (await loadLifts([id]))[id], show = perform(lift, body), view = (p) => (typeof p === 'number' ? TOURS[id].stops[p].view : p === 'home' ? TOURS[id].home : SPOTS[id].main), seat = (p) => ({ at: [0, 0.7, 0], tall: 2, ...view(p) });
    for (const m of walk(tourOf(id))) {
      const { from, to } = camera(between(seat(m.from), seat(m.to), m.go)), ahead = unit(sub(to, from)), side = unit(cross(ahead, [0, 1, 0])), up = cross(side, ahead), j = show.by(m.k).joints, high = (p) => dot(sub(p, from), up);
      assert.ok(high(j.head) > high(j.hips) - 0.09, `${id}: his head hangs at ${JSON.stringify(m)}`); // from the side a flat bench is level: the thickness of his seat
    }
  }
});
/** What he holds or works at a moment, by kind, as live.ts gives it. */
const held = (lift, s, k) => Object.fromEntries((lift.gear ?? []).map((g) => [g.kind, whereIs(g, s, k)]));
test('every line to hold is on him: worked out from his own joints, with somewhere for its word', async () => {
  for (const id of TAUGHT) { const lift = onLegPiece((await loadLifts([id]))[id]), show = perform(lift, body); for (const s of TOURS[id].stops) { const good = show.by(s.at), m = s.mark(good, good, held(lift, good, s.at)), lines = [m.holds, m.bright, m.arrows].find((x) => x?.length) ?? []; assert.ok(lines.length && m.label, `${id} ${s.step}`); for (const [a, b] of lines) { assert.ok(len(sub(a, b)) > (m.arrows ? 0.08 : 0.2), `${id} ${s.step}`); for (const v of [...a, ...b]) assert.ok(Number.isFinite(v)); } if (s.cross) assert.ok(s.cross(good).flat().every(Number.isFinite)); } }
});
test('a word keeps off him, off the edge, and off the column of words on a wide screen', () => {
  const him = [[400, 100], [800, 100], [400, 600], [800, 600]]; for (const at of [[800, 300], [400, 200], [600, 100]]) { const [l, t] = placeWord(madeUp(at), [150, 50], [1280, 720], him, 26); assert.ok(l >= 256 && l + 150 <= 1280 && t >= 0 && t + 50 <= 720); assert.ok(l >= 800 || l + 150 <= 400 || t >= 600 || t + 50 <= 100); }
  const [l, t] = placeWord([300, 300], [150, 40], [380, 414], [[40, 60], [340, 60], [40, 330], [340, 330]], 14); assert.ok(l >= 0 && l + 150 <= 380 && (t + 40 <= 60 || t >= 330));
  // arms out wide: the box round him is mostly air, and the word stays by his shoulder instead of down at his feet
  const wide = [...along([20, 100], [360, 100]), ...along([190, 40], [190, 400])], [m, n] = placeWord([250, 70], [120, 36], [380, 414], [[20, 40], [360, 40], [20, 400], [360, 400]], 14, undefined, wide); assert.ok(Math.hypot(m + 60 - 250, n + 18 - 70) < 120); for (const [a, b] of wide) assert.ok(!(a > m && a < m + 120 && b > n && b < n + 36));
});

/** Steps in words of our own: which check on the technique sheet they come from. The rest are the lift's own cue, or the sheet's own words, as they stand there. */
const OURS = {
  'db-bench': { 'Elbows halfway out': 'armToTorso' }, 'incline-press': { 'Elbows halfway out': 'armToTorso' }, 'bodyweight-squat': { 'Knees over your toes': 'kneeOverFoot' },
  row: { 'Back flat as the bench': 'backBend', 'Chest faces the floor': 'torsoLean' }, 'goblet-squat': { 'Keep your chest up': 'torsoLean' }, 'db-squat': { 'Knees over your toes': 'kneeOverFoot' },
  'split-squat': { 'Chest tall, hips straight down': 'torsoLean' }, rdl: { 'Back stays flat': 'backBend', 'Shins stay upright': 'shinLean' },
  triceps: { 'Low back on the pad': 'backBend' }, 'band-pull-apart': { 'Keep your arms long': 'elbowBend' },
  'calf-raise': { 'Ankle straight over your toes': 'handleSideways', 'Knee stays straight': 'kneeBend' },
};
test('every step comes from the lift\'s technique sheet or its own cues', () => {
  const plain = (x) => JSON.stringify(x ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/ +/g, ' ');
  for (const id of TAUGHT) {
    const words = plain([SHEETS[id], teachingFor(id), moveFor(id).mistake]);
    for (const { step } of TOURS[id].stops) { const check = OURS[id]?.[step]; assert.ok(check ? SHEETS[id].checks.some((c) => c.measure === check) : words.includes(plain(step).trim()), `${id}: "${step}" is nowhere on its sheet`); }
  }
});
/** Lessons whose mistake is not the one the sheet's red picture shows: the second view's, which a side view hides. */
const SECOND = ['bodyweight-squat', 'row'];
/** Lessons that show another check of the sheet than its red picture: the one every coaching source there calls the main fault. */
const OTHER = { rdl: { measure: 'backBend', min: 30 }, curl: { measure: 'armSway', min: 25 }, 'band-pull-apart': { measure: 'elbowBend', min: 45 }, 'reverse-crunch': { measure: 'torsoSway', max: 5 } };
test('the mistake he shows is the one on the sheet, far enough in to be it; done right, he is clear of it', async () => {
  for (const id of TAUGHT) {
    const dont = OTHER[id] ?? SHEETS[id]?.dont; if (!dont || SECOND.includes(id) || ['db-bench', 'incline-press'].includes(id)) continue; // the two presses: drift.ts, held to the sheet in lifter3d-hold
    const lift = onLegPiece((await loadLifts([id]))[id]), show = perform(lift, body), k = TOURS[id].stops.find((s) => s.wrong).at, first = solid(show.by(0), lift);
    const read = (off) => MEASURES[dont.measure](solid(show.by(k, 0, 1, null, 0, off), lift), dont.side ?? 'near', first, lift, k), is = (v) => v >= (dont.min ?? -Infinity) && v <= (dont.max ?? Infinity);
    assert.ok(is(read(1)), `${id}: ${dont.measure} reads ${read(1)}`); assert.ok(!is(read(0)), `${id} done right: ${read(0)}`);
  }
});
