/** The next lift as one figure (film.js) and its time (figure-clock.js): nothing jumps, nothing races, nothing goes back (Eric, Dec 25). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filmFor, filmOf, countdown, repShown, REPS_AFTER_SEC, LOOK_SEC } from '../../src/strength/film.js';
import { FigureClock, STALL_MS, AFTER_MS } from '../../src/strength/figure-clock.js';
import { RepCount } from '../../src/strength/count.js';
import { stepsNow, taughtIn, stepsOf, stepLit } from '../../src/strength/teach.js';
import { MOVES, moveFor } from '../../src/strength/technique.js';
import { EXERCISES } from '../../src/strength/library.js';
import { teachingFor } from '../../src/strength/teaching/index.js';
import { putDown } from '../../src/strength/put-down.js';
import { onCard, passage } from '../../src/strength/passage.js';
import { wayFrame } from '../../src/strength/getin.js';
import { viewOf } from '../../src/strength/card.js';

const FPS = 30;
/** The most any joint may move between two pictures, in the drawing's units: a person is about 160 tall. */
const JUMP = 9;
const PARTS = (j) => [j.head, j.shoulder, j.hip, ...['near', 'far'].flatMap((s) => [j[s].elbow, j[s].wrist, j[s].knee, j[s].ankle])].filter(Boolean);

for (const id of Object.keys(MOVES)) {
  test(`${id}: from standing to clean reps in one motion, no part of the body ever jumps`, () => {
    const film = filmFor(id, { level: 1, room: Infinity });
    let [was, box] = [null, null];
    let worst = [0, 0];
    for (let k = 0; k <= (film.sec + 8) * FPS; k += 1) {
      const t = k / FPS;
      const now = PARTS(film.joints(t));
      if (was) now.forEach((p, i) => { const d = Math.hypot(p[0] - was[i][0], p[1] - was[i][1]); if (d > worst[0]) worst = [d, t]; });
      const b = film.box(t);
      if (box) assert.ok(Math.abs(b[2] / box[2] - 1) < 0.01, `the camera jumps at ${t.toFixed(2)} s`);
      [was, box] = [now, b];
    }
    assert.ok(worst[0] <= JUMP, `a joint moves ${worst[0].toFixed(1)} between two pictures at ${worst[1].toFixed(2)} s`);
  });
}

test('Q: "He was lying on a bench, now he stands. What happened?" From every lift to every other he gets up and walks over: no joint jumps, and it is short', () => {
  const STEP = 17.5; // an arm or a foot at its fastest
  const ids = Object.keys(MOVES);
  const pairs = ids.flatMap((id, k) => [[id, ids[(k + 7) % ids.length]], [id, 'goblet-squat'], ['db-bench', id]]).filter(([a, b]) => a !== b);
  let walked = 0;
  for (const [from, to] of pairs) {
    const film = filmFor(to, { level: 1, room: Infinity, from });
    const front = [from, to].some((id) => viewOf(MOVES[id], 'start') === 'front');
    assert.equal(Boolean(film.over), !front, `${from} to ${to}`);
    if (front) continue;
    walked += 1;
    assert.ok(film.over(0) && !film.over(2), 'first: that one is done');
    const alone = filmFor(to, { level: 1, room: Infinity }).sec;
    assert.ok(film.sec - alone < 8, `${from} to ${to}: ${(film.sec - alone).toFixed(1)} s more`);
    let [was, box] = [null, null];
    for (let k = 0; k <= (film.sec - alone + 3) * FPS; k += 1) {
      const now = PARTS(film.joints(k / FPS));
      const b = film.box(k / FPS);
      if (was) now.forEach((p, i) => assert.ok(Math.hypot(p[0] - was[i][0], p[1] - was[i][1]) <= STEP, `${from} to ${to}: part ${i} jumps ${Math.hypot(p[0] - was[i][0], p[1] - was[i][1]).toFixed(1)} at ${(k / FPS).toFixed(2)} s`));
      if (box) assert.ok(Math.abs(b[2] / box[2] - 1) < 0.06 && Math.abs(b[0] - box[0]) < 12, `${from} to ${to}: the camera jumps at ${(k / FPS).toFixed(2)} s: ${box} ${b}`);
      [was, box] = [now, b];
    }
  }
  assert.ok(walked > 80);
});

test('Q: "Where did his foot go?" Walking over to the next lift, every part of him stays in the picture', () => {
  const points = (j) => Object.values(j).flatMap((v) => (Array.isArray(v) && typeof v[0] === 'number' ? [v] : v && typeof v === 'object' && !Array.isArray(v) ? points(v) : []));
  const ids = Object.keys(MOVES);
  const easy = ['bodyweight-squat', 'db-bench', 'row', 'incline-press', 'curl'];
  const pairs = [...easy.slice(1).map((id, k) => [easy[k], id]), ...ids.flatMap((id, k) => [[id, ids[(k + 7) % ids.length]], ['band-row', id], ['ez-row', id]])];
  for (const [from, to] of pairs) {
    for (const down of [0, 1, 2]) {
      const way = passage(from, to, down);
      if (!way) continue;
      for (let t = 0; t <= way.sec; t += 1 / FPS) {
        const [x, y, w, h] = way.box(t);
        for (const [px, py] of points(way.joints(t))) assert.ok(px >= x && px <= x + w && py >= y && py <= y + h, `${from} to ${to}, ${down} steps up already: out of the picture at ${t.toFixed(2)} s`);
      }
    }
  }
});

test('each step lights while the figure shows it, in order, long enough to read; then only clean reps', () => {
  for (const id of ['db-bench', 'row', 'bodyweight-squat', 'curl', 'incline-press']) {
    const film = filmFor(id, { level: 1, room: Infinity });
    const seen = new Map();
    for (let t = 0; t < film.sec + 6; t += 0.1) { const k = film.step(t); if (k >= 0) seen.set(k, (seen.get(k) ?? 0) + 0.1); }
    assert.deepEqual([...seen.keys()], taughtIn(id).map((_, k) => k), id);
    for (const sec of seen.values()) assert.ok(sec > LOOK_SEC - 0.2, `${id}: a step shows for ${sec.toFixed(1)} s`);
    assert.equal(film.step(film.sec + 0.1), -1);
  }
});

test('the rest is never longer for it: less room, less film; known or sent away, clean reps only', () => {
  const sec = (o) => filmFor('db-bench', { level: 1, room: Infinity, ...o }).sec;
  const whole = sec({});
  assert.ok(whole > 15 && whole < 25, `${whole}`);
  assert.equal(sec({ room: 90 }), whole);
  for (const room of [30, 25, 20, 15, 5]) assert.ok(sec({ room }) <= Math.max(0, room - REPS_AFTER_SEC), `${room} s of rest, ${sec({ room })} of film`);
  assert.deepEqual([sec({ level: 3 }), sec({ hidden: true })], [0, 0]);
  assert.ok(sec({ level: 2 }) < whole / 2 && sec({ level: 2 }) > 0);
});

test('sent away halfway: the figure finishes the move it is in, never jumps to the reps', () => {
  const film = filmOf('db-bench', { lead: true, teach: 'all' });
  for (let cut = 0; cut < film.sec; cut += 0.7) {
    const short = film.without(cut);
    assert.ok(short.sec <= film.sec);
    assert.ok(Math.abs(short.at(cut) - film.at(cut)) < 1e-9, `at ${cut.toFixed(1)} s the figure moves by itself`);
    for (let t = cut; t < short.sec + 3; t += 1 / FPS) assert.ok(Math.abs(short.at(t + 1 / FPS) - short.at(t)) < 0.06);
  }
});

test('a stall is left out: the figure goes on from where it was, and the count, the number and the body stay together', () => {
  const count = new RepCount({ ex: 'db-bench', reps: 10 }, { now: 0, lead: 0 });
  const clock = new FigureClock((ms) => count.slip(ms));
  let [now, was, most, frames] = [0, -1, 0, 0];
  clock.frame(now);
  const lag = [16, 16, 33, 900, 16, 90, 120, 16, 2500, 16, 16, 60, 400, 16];
  for (let k = 0; k < 600; k += 1) {
    now += lag[k % lag.length];
    if (k % 5 === 0) clock.check(now - 1); // the page's own timer reads the count in between
    clock.frame(now);
    const { reps = 0, state } = count.view(now);
    if (state !== 'follow') continue;
    if (was >= 0) { assert.ok(reps >= was - 1e-9, `back from ${was} to ${reps}`); most = Math.max(most, (reps - was) * count.rep * 1000); }
    was = reps;
    frames += 1;
  }
  assert.ok(frames > 50 && most <= STALL_MS + 1, `the most it moved between two pictures: ${most.toFixed(0)} ms of the rep`);
});

test('a slow machine drops frames and keeps the pace; time in the background is no stall', () => {
  const lost = [];
  const clock = new FigureClock((ms) => lost.push(ms));
  let t = 0;
  clock.frame(0);
  for (let k = 1; k <= 80; k += 1) t += clock.frame(k * 125);
  assert.deepEqual([t, lost], [10000, []]);
  clock.away();
  assert.equal(clock.frame(500000), 0);
  assert.deepEqual(lost, []);
  assert.equal(clock.frame(500900), AFTER_MS);
  assert.deepEqual(lost, [900 - AFTER_MS]);
});

test('one long stall after a row of slow pictures is still a stall: the figure never leaps', () => {
  const clock = new FigureClock();
  let now = 0;
  clock.frame(now);
  const on = (ms) => clock.frame(now += ms);
  const moved = [150, 160, 140, 170, 150, 160, 920, 150, 16].map(on);
  assert.ok(Math.max(...moved) <= 170, `the most it moved: ${moved}`);
  assert.equal(moved[5], 160, 'a machine that is only slow keeps the pace');
});

test('pictures that stop coming, or are always slow, are no stall: the count goes on', () => {
  for (const every of [5000, 300, 200]) {
    const count = new RepCount({ ex: 'db-bench', reps: 10 }, { now: 0, lead: 0 });
    const clock = new FigureClock((ms) => count.slip(ms));
    for (let now = 0; now <= 60000; now += 100) { if (now % every === 0) clock.frame(now); else clock.check(now); }
    assert.equal(count.view(60000).state, 'finished', `a picture every ${every} ms`);
  }
});

test('Q: "It might as well count along." The clean reps in a rest are counted, and the last one ends as the rest does', () => {
  const film = filmFor('goblet-squat', { level: 1, room: 75 });
  for (const [reps, left] of [[13, 50], [10, 33], [5, 60]]) {
    const line = countdown(film, reps, left);
    const seen = [];
    for (let t = 0; t <= left - line.wait + 1e-6; t += 0.05) { const n = repShown(film, line, reps, film.sec + t); if (n !== seen.at(-1)) seen.push(n); }
    const most = Math.min(reps, Math.floor(left / film.rep));
    assert.deepEqual(seen, Array.from({ length: most + 1 }, (_, k) => k), `${reps} reps, ${left} s`);
    assert.ok(line.wait < film.rep, 'it stands still for less than a rep');
    assert.equal(film.at(film.sec + left - line.wait), 0, 'and ends where a rep ends');
  }
  assert.equal(repShown(film, { skip: 0 }, 3, film.sec + 5 * film.rep), 0, 'nothing once they are done');
});

test('Q: "How far do my elbows open?" On the way down a press is seen from the feet, and the camera goes there and back without a jump', () => {
  for (const ex of ['db-bench', 'incline-press', 'close-press']) {
    const film = filmOf(ex, { lead: true, teach: 'all', swing: true });
    let was = null;
    const from = [];
    for (let t = 0; t < film.sec; t += 1 / FPS) {
      const box = film.box(t);
      const svg = film.svg(t);
      if (/st-turned/.test(svg)) from.push(film.step(t));
      if (was) assert.ok(box.every((v, k) => Math.abs(v - was[k]) < 5), `${ex}: the camera jumps at ${t.toFixed(2)} s: ${was} ${box}`);
      assert.doesNotMatch(svg, /NaN|undefined/);
      was = box;
    }
    assert.deepEqual([...new Set(from)], [0, 1], `${ex}: going down, and back on the way up`);
    assert.doesNotMatch(film.svg(film.sec + 1), /st-turned/, 'the clean reps are seen from the side, as in the set');
  }
});

test('Q: How deep do my elbows go? On the page a press is seen from the side the whole way, where the depth can be read', () => {
  for (const ex of ['db-bench', 'incline-press', 'close-press']) {
    const film = filmFor(ex, { level: 1, room: Infinity });
    for (let t = 0; t < film.sec + film.rep; t += 0.1) assert.doesNotMatch(film.svg(t), /st-turned/, `${ex} at ${t.toFixed(1)} s`);
  }
});

test('Q: "I had put them down already": getting up goes on from where the weights are, not from the last rep again', () => {
  for (const ex of ['db-bench', 'incline-press', 'close-press']) {
    for (const sec of [0, 1, 2.4, 9]) {
      const { way, down } = putDown(ex, sec);
      const before = onCard(moveFor(ex), wayFrame(moveFor(ex), way).j);
      const after = filmFor(ex === 'db-bench' ? 'goblet-squat' : 'db-bench', { level: 1, room: Infinity, from: ex, down }).joints(0);
      const by = [after.hip[0] - before.hip[0], after.hip[1] - before.hip[1]]; // the whole picture lies further off
      for (const part of ['shoulder', 'head']) assert.ok(Math.hypot(after[part][0] - by[0] - before[part][0], after[part][1] - by[1] - before[part][1]) < 1, `${ex} at ${sec} s: ${part}`);
      for (const s of ['near', 'far']) for (const part of ['wrist', 'ankle']) assert.ok(Math.hypot(after[s][part][0] - by[0] - before[s][part][0], after[s][part][1] - by[1] - before[s][part][1]) < 1, `${ex} at ${sec} s: ${s} ${part}`);
    }
  }
});

test('Q: "What are the steps?" Every lift lists up to three, and each one the figure shows is one of them', () => {
  for (const id of Object.keys(MOVES)) {
    const all = stepsOf(id);
    assert.equal(all.length, 3, id);
    assert.deepEqual(taughtIn(id).map((s, k) => all[stepLit(id, k)]), taughtIn(id).map((s) => s.say), id);
    assert.equal(stepLit(id, -1), -1);
    assert.ok(all.every((s) => s.length <= 32), `${id}: one line each`);
  }
});

test('Q: "Breathe out as I push, and it goes down?" A step for the way back comes after the far end, and the figure is on its way back while it is up', () => {
  for (const ex of Object.keys(EXERCISES)) {
    const film = filmFor(ex, { level: 1, room: 300 });
    const { taught } = teachingFor(ex);
    let far = 0;
    let was = 0;
    for (let t = 0; t < film.sec; t += 0.05) {
      const now = film.at(t);
      far = Math.max(far, now);
      const step = taught[film.step(t)];
      if (step?.role === 'breath' && step.at > 1) assert.ok(far > 0.99 && now <= was + 0.01, `${ex} at ${t.toFixed(2)} s`);
      was = now;
    }
    assert.ok(far > 0.99, `${ex}: the whole rep is shown`);
  }
});
