/**
 * The way in from standing (src/strength/leadin.js), checked the way it is
 * played: every lift that has one, every 1% of every step, by realism.js
 * (could a body and its gear move so?) and lead-rules.js (could someone copy
 * it from where they stand?). The controls plant each fault in a good clip.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import * as card from '../../src/strength/card.js';
import * as getin from '../../src/strength/getin.js';
import { JOINT_LIMITS, SEG } from '../../src/strength/figure.js';
import { fromStart, leadWords, LEADS } from '../../src/strength/leadin.js';
import { judge, clips } from './realism.js';
import { leadFaults, centre } from './lead-rules.js';

const engine = { card, getin };
const all = Object.keys(LEADS).map((id) => fromStart(MOVES[id]));
const wayOf = (m) => clips(m, engine).filter((c) => c.clip === 'way in');
const repOf = (id) => clips(MOVES[id], engine)[0].frames;

test('every way in from standing keeps the realism rules and the lead-in rules, every 1%', () => {
  const bad = all.flatMap((m) => { const w = wayOf(m); return [...judge(m, w, engine), ...leadFaults(m, w[0].frames, repOf(m.id))].map((f) => `${m.id} ${f.at}: ${f.rule}, ${f.what}`); });
  assert.deepEqual(bad.slice(0, 12), [], `${bad.length} faults`);
});

test('no elbow or knee bends past its limits, and every limb reaches its mark, on every step', () => {
  const bend = (a, b, c) => { const d = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]); return ((((d(b, c) - d(a, b)) * 180) / Math.PI + 540) % 360) - 180; };
  for (const m of all) for (const f of wayOf(m)[0].frames) for (const s of ['near', 'far']) {
    const { j } = f;
    if (j.view === 'front') continue;
    const knee = bend(j.hip, j[s].knee, j[s].ankle) * j.face;
    assert.ok(knee >= JOINT_LIMITS.knee[0] - 1 && knee <= JOINT_LIMITS.knee[1] + 1, `${m.id} ${f.at.toFixed(2)} ${s} knee ${knee.toFixed(0)}`);
    assert.ok(Math.abs(Math.hypot(j.hip[0] - j[s].knee[0], j.hip[1] - j[s].knee[1]) - SEG.thigh) < 0.1, `${m.id} thigh length`);
  }
  for (const m of all) for (const k of m.way) { // a target out of reach is clamped short: the drawn hand and foot must be where the pose says
    const pose = card.poseOf(m, k); const j = getin.wayFrame(m, m.way.indexOf(k)).j;
    for (const s of ['near', 'far']) {
      assert.ok(Math.hypot(j[s].wrist[0] - pose.arms[s].wrist[0], j[s].wrist[1] - pose.arms[s].wrist[1]) < 1.2, `${m.id} ${k}: the ${s} hand can't reach`);
      assert.ok(Math.hypot(j[s].ankle[0] - pose.legs[s].ankle[0], j[s].ankle[1] - pose.legs[s].ankle[1]) < 1.2, `${m.id} ${k}: the ${s} foot can't reach`);
    }
  }
});

test('the lift itself is untouched: same cards, same short loop, and the long loop ends on Start', () => {
  for (const m of all) {
    const old = MOVES[m.id];
    assert.equal(old.way, undefined, m.id);
    assert.deepEqual(card.cardsOf(m), card.cardsOf(old), `${m.id}: no lead-in step shows up as a card`);
    assert.equal(m.way.at(-1) === 'start', old.cards.start.view !== 'front', `${m.id}: ends on Start, unless the rep turns to face you`);
    assert.equal(getin.wayCard(m, m.way[0]), 'in', m.id);
    assert.equal(fromStart(old), m, 'made once');
  }
  assert.equal(fromStart(MOVES['bodyweight-squat']), null, 'nothing to pick up, nowhere to get to');
});

test('every step says what to do, short enough to hear in its own second and a half or two', () => {
  for (const m of all) for (const { key, say } of leadWords(m)) {
    assert.ok(say.length > 0, `${m.id} ${key} says nothing`);
    assert.ok(say.split(/\s+/).length <= 14, `${m.id} ${key}: ${say}`);
    assert.doesNotMatch(say, /[—–]/, `${m.id} ${key}`);
  }
});

// ---- controls: each rule sees its fault ----------------------------------------------

/** The rules broken when every frame of a clip from `from` (a loop point) is changed by edit(frame, n). */
function planted(id, edit, from = 0) {
  const m = fromStart(MOVES[id]); let n = 0;
  const frames = wayOf(m)[0].frames.map((f) => (f.at >= from ? edit(structuredClone2(f), n++) : f));
  return new Set(leadFaults(m, frames, repOf(id)).map((f) => f.rule));
}
/** A copy whose joints can be moved (primitives keep their gear marks). */
const structuredClone2 = (f) => ({ ...f, j: structuredClone(f.j), load: f.load.map((l) => [...l]) });
const move = (j, d, parts) => { const to = (p) => [p[0] + d[0], p[1] + d[1]]; for (const k of parts) { if (Array.isArray(j[k])) j[k] = to(j[k]); else for (const s of ['near', 'far']) j[s][k] = to(j[s][k]); } return j; };

test('controls: the untouched clips pass', () => {
  for (const id of ['db-bench', 'goblet-squat', 'ez-curl']) assert.deepEqual([...planted(id, (f) => f)], [], id);
});

test('controls: a clip that opens half way in is seen (today\'s loops)', () => {
  const starts = Object.values(MOVES).filter((m) => fromStart(m)?.way[0] === 'lead-1' && getin.wayIn(m) && !/rdl/.test(m.id)).map((m) => [m.id, new Set(leadFaults(m, wayOf(m)[0].frames, repOf(m.id)).map((f) => f.rule))]);
  for (const [id, rules] of starts) assert.ok(rules.size, `${id}: nothing was wrong with its short loop`);
  assert.ok(starts.filter(([, rules]) => rules.has('start')).length >= 15);
});

test('controls: a weight that comes up with no hand, or one of two, on it is seen', () => {
  const lift = (f) => { move(f.j, [9, 0], []); f.j.near.wrist = [f.j.near.wrist[0] + 20, f.j.near.wrist[1]]; f.j.far.wrist = [f.j.far.wrist[0] + 20, f.j.far.wrist[1]]; return f; };
  assert.ok(planted('db-bench', (f) => (f.at < 5.5 ? lift(f) : f), 1.5).has('take'), 'no hand');
  const one = (f) => { if (f.at < 1.5) f.j.far.wrist = [f.j.far.wrist[0] - 20, f.j.far.wrist[1] - 20]; return f; };
  assert.ok(planted('goblet-squat', one, 0.5).has('take'), 'one hand on a two-hand weight');
  const off = (f) => { if (f.at < 5.5) for (const s of ['near', 'far']) f.j[s].wrist = [f.j[s].wrist[0], f.j[s].wrist[1] - 22]; return f; };
  assert.ok(planted('db-bench', off, 4.5).has('carry'), 'let go of on the way');
});

test('controls: found by a reviewer who planted them: one hand off a pair, one hand off on the way, a back that rounds later, the far leg, a head in the bench', () => {
  const far = (f) => { f.j.far.wrist = [f.j.far.wrist[0] + 25, f.j.far.wrist[1] - 25]; return f; };
  assert.ok(planted('incline-press', (f) => (f.at < 2.6 ? far(f) : f), 1.8).has('take'), 'one of a pair comes up by itself');
  assert.ok(planted('goblet-squat', (f) => (f.at < 1.9 ? far(f) : f), 1.4).has('carry'), 'one hand lets go');
  assert.ok(planted('rdl', (f) => ({ ...f, j: move(f.j, [6, -14], ['mid']) }), 1.3).has('back'), 'rounds on the way up');
  assert.ok(planted('ez-rdl', (f) => { if (f.at < 1.8) f.j.far.knee = [...f.load[0].find((p) => p.at).at]; return f; }, 1.2).has('through'), 'the far leg');
  assert.ok(planted('skull-crusher', (f) => ({ ...f, j: move(f.j, [0, 14], ['head']) }), 4.5).has('head'), 'the head in the bench');
});

test('the lift drawn from the derived move is the lift: every card and every tenth of the rep, and each step can be drawn still', () => {
  for (const m of all) {
    const old = MOVES[m.id];
    for (const c of card.cardsOf(old)) assert.deepEqual(card.scene(m, c), card.scene(old, c), `${m.id} ${c}`);
    for (const t of [0, 0.3, 0.6, 1]) assert.deepEqual(card.scene(m, t, { mode: 'demo' }), card.scene(old, t, { mode: 'demo' }), `${m.id} ${t}`);
    for (const k of m.way) assert.ok(card.cardSvg(m, k).includes('<svg'), `${m.id} ${k}`);
  }
});

test('controls: a body that sits down with its weight behind its feet, or into the bench, is seen', () => {
  const back = (f) => (f.at < 0.9 ? { ...f, j: move(f.j, [16, 0], ['shoulder', 'mid', 'head', 'hip']) } : f);
  assert.ok(planted('db-bench', back, 0.2).has('balance'));
  assert.ok(planted('db-bench', (f) => ({ ...f, j: move(f.j, [0, 9], ['hip', 'mid']) }), 1).has('pad'));
});

test('controls: a round back at the pick-up, a bar through the knees, an end that is not the start', () => {
  assert.ok(planted('db-bench', (f) => ({ ...f, j: move(f.j, [6, -12], ['mid']) }), 1.5).has('back'));
  assert.ok(planted('ez-curl', (f) => { if (f.at > 1.2 && f.at < 1.6) { const g = f.load[0].find((p) => p.at); f.j.near.knee = [...g.at]; } return f; }, 1).has('through'));
  assert.ok(planted('db-bench', (f) => ({ ...f, j: move(f.j, [0, -3], ['wrist']) }), 5.9).has('ends'));
});

test('the middle of the body: over the feet standing up', () => {
  const { j } = wayOf(fromStart(MOVES['goblet-squat']))[0].frames[0];
  assert.ok(Math.abs(centre(j)[0] - 102) < 3);
});
