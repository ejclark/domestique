/**
 * The rest on a laptop or a TV (Eric, Dec 26): "a hard connection" from the clock to the step to the joint, "a lot of the content remains static", the highlight
 * walks with what he does. Two slow rounds of the three steps, then one plain rep, and the rest is over.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ROUNDS, roundsOf, PACE } from '../../src/lifter3d/rounds.js';
import { TOURS } from '../../src/lifter3d/tour.js';
import { lensOf } from '../../src/lifter3d/live.js';
import { filmRounds, ENDS, STANDS } from '../../src/strength/rounds-film.js';
import { wayOf, rgbOf } from '../../src/strength/rest-wire.js';
import { threeOf } from '../../src/strength/teach.js';
import { repSec } from '../../src/strength/count.js';
import { DAYS } from '../../src/strength/program.js';
import { HOLD_SEC } from '../../src/strength/buddy.js';

const LIFTS = Object.keys(ROUNDS), dt = 1 / 30;
const film = (ex, o) => filmRounds(ex, { room: 90, ...o }, roundsOf);
const css = (f) => readFileSync(new URL(`../../${f}.css`, import.meta.url), 'utf8');

test('Q: "Is what he does what it says?" On every lift of the easy day he does each step of the list, in its order and its words', () => {
  assert.deepEqual(DAYS.easy.items.map((it) => it.ex).filter((ex) => !LIFTS.includes(ex)), []);
  for (const ex of LIFTS) assert.deepEqual(ROUNDS[ex].map((s) => s.say), threeOf(ex, TOURS[ex].stops.map((s) => s.step)), ex);
});

test('Q: "Where do I look?" One step is lit at a time, while he is on his way to it or there, and he waits there; nothing jumps', () => {
  for (const ex of LIFTS) {
    const r = roundsOf(ex), seen = []; let was = r.at(-3);
    for (let t = -3; t < r.sec; t += dt) {
      const m = r.at(t);
      assert.ok(Math.abs(m.k - was.k) < 0.04, `${ex} jumps at ${t.toFixed(2)}`);
      if (m.step >= 0) { assert.equal(m.go, 1, `${ex}: lit while the camera moves`); if (seen.at(-1) !== m.step) seen.push(m.step); }
      if (m.go < 1) { assert.equal(m.step, -1); assert.equal(m.k, was.go < 1 ? was.k : m.k, `${ex} moves while the camera does`); }
      was = m;
    }
    assert.deepEqual(seen, [0, 1, 2, 0, 1, 2], `${ex}: two rounds`);
    for (const n of [0, 1, 2]) { let there = 0; for (let t = 0; t < r.sec / 2; t += dt) { const m = r.at(t); if (m.step === n) there = Math.max(there, m.there); } assert.ok(there >= 0.95, `${ex} ${ROUNDS[ex][n].say}: he waits ${there.toFixed(1)} s`); }
    assert.ok(r.at(r.sec - 0.01).k < 0.01, `${ex} ends ready for a rep`);
  }
});

test('Q: "How much of the rest is it?" About the last 48 seconds of a new lift\'s 90, never more; what is left after it is one plain rep at the lift\'s own speed, and he stands', () => {
  for (const ex of LIFTS) {
    const f = film(ex); assert.equal(f.part, f.sec + ENDS);
    assert.ok(f.part <= 49 && f.part >= 38, `${ex} ${f.part}`);
    assert.ok(ENDS >= HOLD_SEC, 'a clock that stands and waits for "ready" never cuts a step in two');
    assert.ok(0.4 + repSec(ex) < ENDS - 2 && 0.4 + repSec(ex) + STANDS > ENDS, `${ex}: one rep, and no second one that "go" would cut off`);
    assert.equal(f.step(f.tOf(90)), -1); assert.equal(f.step(f.tOf(f.part) + 0.01), 0); assert.equal(f.step(f.tOf(10)), -1);
    assert.equal(f.solid(f.tOf(ENDS) + 1).sec > 0, true, 'a plain rep, at its own speed'); assert.equal(f.solid(f.tOf(1)).k, 0);
  }
});

test('Q: "And when the rest is short, or the same lift comes again?" One round, then the one step that matters most, then none; between two sets of a lift only that step', () => {
  assert.equal(film('db-bench', { room: 40 }).steps.length, 3);
  const rounds = (o) => { const f = film('db-bench', o), s = []; for (let t = 0; t < f.sec; t += dt) { const n = f.step(t); if (n >= 0 && s.at(-1) !== n) s.push(n); } return s; };
  assert.deepEqual(rounds({ room: 40 }), [0, 1, 2]); assert.deepEqual(rounds({ room: 28 }), [1]); assert.equal(film('db-bench', { room: 15 }), null);
  assert.deepEqual(rounds({ same: true }), [1]); assert.equal(film('db-bench', { same: true, level: 2 }), null); assert.equal(film('db-bench', { level: 3 }), null); assert.equal(film('db-bench', { hidden: true }), null);
  assert.equal(filmRounds('db-bench', { room: 90 }, () => null), null, 'no 3D lifter: the films that speak stay as they were');
});

test('Q: "I asked for more rest." It waits for the end that moved, and picks up where it was; "got it" lets him stand', () => {
  const f = film('row'); assert.equal(f.tOf(30) - f.tOf(60), 30);
  const g = f.without(); assert.equal(g.step(5), -1); assert.equal(g.at(-20), g.at(0)); assert.ok(g.at(0) < 0.01);
});

test('Q: "Where does the line go?" Out of the bar\'s lit end, down, along the left, under the words, to the joint; with no lifter in 3D it ends under the words', () => {
  const o = { bar: { x: 300, y: 100 }, left: 30, gutter: 200, base: 300, end: 280, unit: 1 }, w = wayOf({ ...o, spot: [600, 260] }), ends = (x) => [x.at(0), x.at(x.length)].map((p) => p.map(Math.round));
  assert.deepEqual(ends(w), [[300, 100], [600, 260]]);
  assert.ok(w.pts.some(([x, y]) => x > 200 && x < 280 && Math.abs(y - 300) < 1), 'under the words, from their first letter to their last');
  assert.ok(w.pts.every(([x]) => x >= 29 && x <= 601), 'never past the joint and back');
  assert.deepEqual(ends(wayOf({ ...o, spot: null })), [[300, 100], [280, 300]]);
  assert.deepEqual(ends(wayOf({ ...o, bar: null, spot: [600, 260] }))[0], [30, 300], 'before the first lift there is no clock to come from');
  assert.deepEqual([rgbOf('#62dcf0'), rgbOf(' rgb(1, 2, 3)')], [[98, 220, 240], [1, 2, 3]]);
});

test('Q: "Why is he bent?" Off the middle of the page the camera still looks straight at him: his place is the middle of a wider picture', () => {
  assert.equal(lensOf(1000, [0.2, 0.2, 0.05, 0.05]), null, 'in the middle nothing changes');
  const [l, r] = [0.55, 0.05], { full, from, room } = lensOf(1000, [l, r, 0.05, 0.05]);
  assert.ok(Math.abs(room[0] - room[1]) < 1e-9); assert.ok(Math.abs(full / 2 - from - 1000 * (l + (1 - l - r) / 2)) < 1e-6, 'the middle of the wide one is his middle');
  assert.ok(Math.abs(full * (1 - 2 * room[0]) - 1000 * (1 - l - r)) < 1e-6, 'and he has as much room as before'); assert.ok(from >= 0 && from + 1000 <= full + 1e-6);
});

test('Q: "Will it stay put?" One layout for the whole rest and for what stands before the first set; a mark never moves a word, and what is asked borrows the steps\' place', () => {
  const sheet = css('lift-rest'), main = readFileSync(new URL('../../src/strength/main.js', import.meta.url), 'utf8');
  assert.match(sheet, /:is\(\[data-screen="rest"\], \[data-screen="ready"\]\)[^{]*\{[^}]*grid-template-areas/);
  assert.match(sheet, /--one-layout: 1/); assert.match(main, /&& !single && \$\('live'\)\.dataset\.soon/, 'the last seconds keep the clock where it is');
  assert.match(sheet, /li\[data-done="true"\]::before \{ content: ""; [^}]*mask: var\(--done-mark\)/, 'in the number\'s place');
  assert.match(sheet, /\[data-busy="true"\] > \.st-steps-3 li \{ visibility: hidden; \}/, 'their room is kept');
  assert.match(sheet, /\.st-wire \{ display: none; \}/, 'on a phone there is no room for the line');
  assert.ok(PACE.swing > 1);
});

test('Q: "How should the bench stand?" Beside the weight and the reps, short: "bench flat", "back 30, seat 10"', async () => {
  const { benchChange } = await import('../../src/strength/bench-set.js');
  const says = [[{ ex: 'db-bench' }], [{ ex: 'incline-press' }]].map((steps) => benchChange(steps, 0).say); assert.deepEqual(says, ['Bench flat.', 'Back to 30. Seat to 10.']);
  assert.match(css('lift-rest'), /\.st-bench-say \{ display: block; order: 3; \}/); assert.match(css('strength'), /\.st-bench-say \{ display: none; \}/, 'elsewhere it is a picture');
});

test('Q: "Is he doing it wrong?" A step is in the light blue of the set\'s own cue: far from the red of "Avoid" and the green of "Go", clear on his skin and his shorts, and no light of it lands on him', async () => {
  const { contrast, deltaE } = await import('../../tools/audit/vision.mjs'), theme = css('theme'), all = (n) => [...theme.matchAll(new RegExp(`--${n}: (#[0-9a-f]{6})`, 'g'))].map((m) => m[1]);
  assert.equal(all('cue').length, 2, 'by night and by day'); assert.deepEqual(all('wire'), [], 'one color says "do this"');
  for (const [i, cue] of all('cue').entries()) for (const other of ['bad', 'go', 'ok']) assert.ok(deltaE(cue, all(other)[i]) >= 25, `${cue} and --${other} ${all(other)[i]}: ${deltaE(cue, all(other)[i]).toFixed(0)}`);
  const cue = all('cue')[0], him = { 'skin in the light': '#af8d81', skin: '#a07b69', 'skin in the shade': '#8b6a6c', shorts: '#142a59' }; // read off the 3D lifter's own pictures
  for (const [what, tone] of Object.entries(him)) assert.ok(deltaE(cue, tone) >= 40, `${what}: ${deltaE(cue, tone).toFixed(0)}`);
  assert.ok(contrast(cue, him.shorts) > 4.5);
  const wire = readFileSync(new URL('../../src/strength/rest-wire.js', import.meta.url), 'utf8');
  assert.doesNotMatch(wire, /\bglow\(|x\.closePath|--wire/, 'nothing filled in, nothing that shines'); assert.match(wire, /bare: Infinity, edge: night/);
});
