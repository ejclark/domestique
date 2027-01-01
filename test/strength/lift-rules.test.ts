/**
 * Every rep reads as its lift, done by a person (lift-rules.ts): the misses
 * four blind readers found that the realism rules had passed. On the engine
 * they watched (f372be64) 23 of 46 lifts broke at least one of these. Each
 * control puts one of those misses back, so a rule that goes blind fails.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.ts';
import * as card from '../../src/strength/card.ts';
import * as getin from '../../src/strength/getin.ts';
import { dumbbell } from '../../src/strength/figure.ts';
import { clips } from './realism.ts';
import { liftFaults } from './lift-rules.ts';

const engine = { card, getin };
const run = (m) => liftFaults(m, clips(m, engine));

test('every rep shows its lift: weight in the hand, long arms under a hanging weight, nothing through the body', () => {
  const bad = Object.values(MOVES).flatMap((m) => run(m).map((f) => `${m.id} ${f.at}: ${f.rule}, ${f.what}`));
  assert.deepEqual(bad.slice(0, 12), [], `${bad.length} faults`);
});

/** The rules a lift breaks once its poses and hold are changed. */
function broken(id, { pose = (p) => p, hold = MOVES[id].hold, kit }: { pose?: any; hold?: any; kit?: any } = {}) {
  const m = MOVES[id];
  const cards = Object.fromEntries(Object.entries(m.cards).map(([k, c]) => [k, c.pose ? { ...c, pose: pose(structuredClone(c.pose), k), ...(kit && k === card.farCard(m) ? kit : {}) } : c]));
  return new Set(run({ ...m, cards, hold }).map((f) => f.rule));
}
const hands = (p, d) => { for (const s of ['near', 'far']) p.arms[s].wrist = [p.arms[s].wrist[0] + d[0], p.arms[s].wrist[1] + d[1]]; return p; };
const far = (k) => k === 'top' || k === 'bottom';

test('controls: no weight in the picture, a weight beside the hand, a handle along the forearm', () => {
  assert.ok(broken('lateral-raise', { hold: () => ({ near: [], far: [] }) }).has('empty'));
  assert.ok(broken('hammer-curl', { hold: (j) => ({ near: dumbbell([j.near.wrist[0] + 9, j.near.wrist[1]]), far: [] }) }).has('grip'));
  assert.ok(broken('hammer-curl', { hold: (j) => ({ near: dumbbell(j.near.wrist, { deg: 90 }), far: [] }) }).has('twist'), 'the old hammer curl: upright all the way');
});

test('controls: elbows bent under a hanging weight, a bar inside the legs', () => {
  assert.ok(broken('ez-rdl', { pose: (p, k) => (far(k) ? hands(p, [0, -8]) : p) }).has('hang'));
  assert.ok(broken('ez-rdl', { pose: (p, k) => (far(k) ? hands(p, [-8, 0]) : p) }).has('through'));
  assert.ok(broken('ez-curl', { pose: (p, k) => (k === 'start' ? hands(p, [-10, 2]) : p) }).has('through'), 'the old start: the bar in the thighs');
  assert.ok(broken('db-hip-thrust', { pose: (p, k) => (k === 'start' ? { ...p, hip: [p.hip[0] - 3, p.hip[1] + 4] } : p) }).has('through'), 'the old start: the back inside the bench');
});

test('controls: a hinge\'s weight out in front of the legs, hands off the bar on the hips', () => {
  for (const id of ['ez-rdl', 'rdl']) assert.ok(broken(id, { pose: (p, k) => (k === 'start' ? hands(p, [6, -1]) : p) }).has('drift'), id);
  assert.ok(broken('ez-hip-thrust', { pose: (p) => hands(p, [0, -16]) }).has('grip'));
});

test('controls: a thigh that lifts off the seat, a bent plank, a fly that folds into a row', () => {
  assert.ok(broken('leg-extension', { pose: (p, k) => { if (far(k)) p.legs.far.ankle[1] -= 12; return p; } }).has('still'));
  for (const id of ['kickback', 'preacher-curl']) assert.ok(broken(id, { pose: (p, k) => (far(k) ? hands(p, [8, 10]) : p) }).has('still'), `${id}: only the forearm moves`);
  assert.ok(broken('push-up', { pose: (p) => ({ ...p, hip: [p.hip[0] - 1.5, p.hip[1]] }) }).has('still'));
  assert.ok(broken('rear-delt-fly', { pose: (p, k) => { if (far(k)) { p.arms.near.wrist[0] -= 12; p.arms.far.wrist[0] += 12; } return p; } }).has('still'));
});

test('controls: a foot that lands late, toes that creep, a bowed band, a press out in front, a line nobody reaches', () => {
  const late = clips(MOVES['reverse-lunge'], engine);
  late[0].frames.forEach((f) => { if (f.at > 0.3 && f.at < 0.95) f.j = { ...f.j, far: { ...f.j.far, toe: [f.j.far.toe[0], 160], heel: [f.j.far.heel[0], 160] } }; });
  assert.ok(liftFaults(MOVES['reverse-lunge'], late).some((f) => f.rule === 'lands'));
  assert.ok(broken('calf-raise-bw', { pose: (p, k) => { if (far(k)) for (const s of ['near', 'far']) p.legs[s].ankle[0] -= 3.5; return p; } }).has('toes'));
  const bow = (l) => l.map((p) => (p.band ? { ...p, pts: p.pts.map(([x, y], i) => [x + 8 * Math.sin((Math.PI * i) / (p.pts.length - 1)), y]) } : p));
  assert.ok(broken('band-curl', { hold: (j) => { const h = MOVES['band-curl'].hold(j); return { near: bow(h.near), far: bow(h.far) }; } }).has('taut'));
  const out = clips(MOVES.ohp, engine);
  out[0].frames.forEach((f) => { const push = 14 * Math.sin(Math.PI * f.at); f.j = { ...f.j, near: { ...f.j.near, wrist: [f.j.near.wrist[0] + push, f.j.near.wrist[1]] } }; });
  assert.ok(liftFaults(MOVES.ohp, out).some((f) => f.rule === 'path'));
  assert.ok(broken('kickback', { kit: { depthAt: { x0: 60, x1: 100, y: 40 } } }).has('target'));
});
