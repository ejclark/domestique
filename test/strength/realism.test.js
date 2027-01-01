/**
 * Every lift animation keeps the realism rules (realism.ts): gear that keeps
 * its shape and place, feet that step instead of sliding, elbows that stay
 * put. Eric found the first of these by eye; on the engine he saw (c0d6b34)
 * 31 of 46 lifts broke at least one rule. The controls below plant each
 * fault in a good clip, so a rule that stopped seeing it fails here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import * as card from '../../src/strength/card.js';
import * as getin from '../../src/strength/getin.js';
import { joints } from '../../src/strength/figure.js';
import { tween } from '../../src/strength/tween.js';
import { faults, judge, clips, ankleOf } from './realism.js';
import { setLook } from '../../src/strength/look.js';

setLook('flat'); // this file judges how joints and gear move, read off the plain drawing, whichever look the page wears

const engine = { card, getin };

test('no lift animation does what a real body or real gear cannot: every lift, the rep and the way in, every 1%', () => {
  const bad = Object.values(MOVES).flatMap((m) => faults(m, engine).map((f) => `${m.id} ${f.clip} ${f.at}: ${f.rule}, ${f.what}`));
  assert.deepEqual(bad.slice(0, 12), [], `${bad.length} faults`);
});

// ---- controls: each rule sees its fault ------------------------------------------------

const isGear = (p) => p.k === 'poly' && p.stroke === 'kit';
/** A lift's way-in clip with every frame from the middle of its last step changed by edit(frame). */
function planted(id, edit, { clip = 'way in', from = 0.5 }                                   = {}) {
  const list = clips(MOVES[id], engine).filter((c) => c.clip === clip);
  const n = list[0].frames.length;
  list[0].frames = list[0].frames.map((f, i) => (i >= n * from ? edit(f, i - Math.ceil(n * from)) : f));
  return new Set(judge(MOVES[id], list, engine).map((f) => f.rule));
}
const map = (f, fn) => ({ ...f, prims: f.prims.map(fn), load: f.load.map((l) => l.map(fn)) });

test('controls: the untouched clips pass', () => {
  assert.deepEqual([...planted('db-bench', (f) => f)], []);
  assert.deepEqual([...planted('curl', (f) => f)], []);
});

test('controls: gear that vanishes, pops in, jumps, changes color or flips past the body is seen', () => {
  assert.ok(planted('db-bench', (f) => ({ ...f, prims: f.prims.filter((p) => !isGear(p)) })).has('appears'), 'vanishes');
  assert.ok(planted('db-bench', (f) => ({ ...f, prims: [...f.prims, { k: 'rect', x: 10, y: 10, w: 20, h: 8, c: 'panel', stroke: 'kit', sw: 2 }] })).has('appears'), 'pops in');
  assert.ok(planted('db-bench', (f) => map(f, (p) => (isGear(p) ? { ...p, pts: p.pts.map(([x, y]) => [x + 9, y]) } : p))).has('appears'), 'jumps');
  assert.ok(planted('db-bench', (f) => map(f, (p) => (isGear(p) ? { ...p, stroke: 'far' } : p))).has('appears'), 'changes color');
  assert.ok(planted('db-bench', (f) => ({ ...f, prims: [...f.prims.filter(isGear), ...f.prims.filter((p) => !isGear(p))] })).has('order'), 'behind the body');
});

test('controls: gear that shrinks or bends a little each frame is seen, though no single frame jumps', () => {
  const about = (p, fn) => { const c = [0, 1].map((k) => p.pts.reduce((s, q) => s + q[k], 0) / p.pts.length); return { ...p, pts: p.pts.map(([x, y]) => add(c, fn(x - c[0], y - c[1]))) }; };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  assert.ok(planted('db-bench', (f, i) => map(f, (p) => (isGear(p) ? about(p, (x, y) => [x * (1 - i / 400), y * (1 - i / 400)]) : p))).has('rigid'), 'shrinks');
  assert.ok(planted('db-bench', (f, i) => map(f, (p) => (isGear(p) ? about(p, (x, y) => [x + (y * i) / 200, y]) : p))).has('rigid'), 'leans over like a card house');
});

test('controls: gear moving with no hand on it, or hanging in the air, is seen', () => {
  const lift = (f, by) => map(f, (p) => (p.k === 'poly' || (p.k === 'line' && p.c !== 'bg') ? { ...p, pts: p.pts.map(([x, y]) => [x + by, y - by]) } : p));
  assert.ok(planted('curl', (f, i) => lift(f, Math.min(i, 30))).has('held'), 'drifts off');
});

test('controls: a foot dragged along the floor, turned backward or pushed through the floor is seen', () => {
  const foot = (f, fn) => ({ ...f, j: { ...f.j, near: { ...f.j.near, ...fn(f.j.near) } } });
  const by = (dx, dy) => (n) => ({ ankle: [n.ankle[0] + dx, n.ankle[1] + dy], toe: [n.toe[0] + dx, n.toe[1] + dy], heel: [n.heel[0] + dx, n.heel[1] + dy] });
  assert.ok(planted('curl', (f, i) => foot(f, by(i / 10, 0))).has('slide'));
  assert.ok(planted('curl', (f) => foot(f, by(0, 8))).has('floor'));
  assert.ok(planted('curl', (f) => foot(f, (n) => ({ toe: [n.ankle[0] - 15, n.ankle[1]] }))).has('ankle'));
});

test('controls: an elbow that swings out and back on the way is seen (the old curl)', () => {
  const swung = planted('curl', (f, i) => (i > 10 && i < 60 ? { ...f, j: { ...f.j, near: { ...f.j.near, elbow: [f.j.near.elbow[0] - 12, f.j.near.elbow[1] - 6] } } } : f), { clip: 'rep', from: 0.2 });
  assert.ok(swung.has('detour'));
});

// ---- how a body gets from one pose to the next (tween.ts) -------------------------------

test('a curl swings the forearm about a still elbow; a bench press keeps the forearm upright', () => {
  const at = (id, t) => card.jointsOf(MOVES[id], t).near;
  for (const id of ['curl', 'hammer-curl', 'ez-curl', 'ez-reverse-curl']) {
    const e = at(id, 0).elbow;
    for (const t of [0.25, 0.5, 0.75]) assert.ok(Math.hypot(at(id, t).elbow[0] - e[0], at(id, t).elbow[1] - e[1]) < 5, `${id} ${t}: the elbow stays at the ribs`);
  }
  for (const t of [0.25, 0.5, 0.75]) { const n = at('db-bench', t); assert.ok(Math.abs(n.wrist[0] - n.elbow[0]) < 9, `${t}: wrist over elbow`); }
});

test('both ends of a move are exactly its two poses, and a foot that changes place lifts on the way', () => {
  for (const m of Object.values(MOVES)) {
    if (m.cards.start.view === 'front') continue;
    const [a, b] = [m.cards.start.pose, m.cards[card.farCard(m)].pose];
    assert.deepEqual(joints(tween(a, b, 0)), joints(a), m.id);
    assert.deepEqual(joints(tween(a, b, 1)), joints(b), m.id);
  }
  const lunge = (t) => card.jointsOf(MOVES['reverse-lunge'], t).far.ankle;
  assert.ok(lunge(0.3)[1] < Math.min(lunge(0)[1], lunge(1)[1]) - 5, 'the back foot is off the floor on its way back');
  assert.ok(Math.hypot(lunge(0.6)[0] - lunge(1)[0], lunge(0.6)[1] - lunge(1)[1]) < 0.01, 'and down before the body drops onto it');
});

test('feet point the way feet do: lying on a bench the toes point away from the head', () => {
  for (const id of ['db-bench', 'incline-press', 'seated-ohp', 'close-press', 'skull-crusher']) {
    const j = card.jointsOf(MOVES[id], 'start');
    assert.ok(j.near.toe[0] < j.near.ankle[0] && j.head[0] > j.hip[0] - 5, `${id}: toes toward the bench's foot end`);
    assert.ok(Math.abs(ankleOf(j.near, j.face) - 90) < 30, `${id}: flat under the shin`);
  }
});
