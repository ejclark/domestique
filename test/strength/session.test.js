import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT } from '../../src/strength/library.js';
import { buildSteps } from '../../src/strength/planner.js';
import { Session } from '../../src/strength/session.js';

const W = (pairs) => ({ items: pairs.map(([ex, weight]) => ({ ex, sets: 3, low: 8, high: 12, reps: 10, weight })) });
/** Fixtures: a 4-lift short day and a 6-lift, 18-set full body (the planner, not the program, is under test here). */
const TEMPLATES = {
  q: W([['goblet-squat', 35], ['row', 30], ['push-up', 0], ['rdl', 30]]),
  a: W([['goblet-squat', 35], ['row', 30], ['db-bench', 30], ['rdl', 30], ['ohp', 20], ['curl', 15]]),
};
const s0 = (superset = false) => new Session(buildSteps(TEMPLATES.q, { kit: DEFAULT_KIT, warmup: false, superset }));
const types = (evs) => evs.map((e) => e.type);

test('start puts the first set on; Done starts a 90 s rest and opens the check-in', () => {
  const s = s0();
  assert.deepEqual(types(s.start(0)), ['set-start']);
  const ev = s.done(40000);
  assert.equal(ev[0].type, 'rest-start');
  assert.equal(ev[0].sec, 90);
  assert.equal(ev[0].ask, true);
  assert.equal(s.view(40000).restLeftSec, 90);
  assert.equal(s.view(40000).asking.reps, 10);
});

test('rest calls: 30 s, a heads-up with the next set at 10 s, ticks 3-2-1, then go (each once)', () => {
  const s = s0();
  s.start(0);
  s.done(0);
  const at = (sec) => types(s.tick((90 - sec) * 1000));
  assert.deepEqual(at(31), []);
  assert.deepEqual(at(30), ['rest-call']);
  assert.deepEqual(at(29), []);
  assert.deepEqual(at(10.001), []);
  const h = s.tick(80000);
  assert.equal(h[0].type, 'heads-up');
  assert.equal(h[0].next.set, 2);
  assert.deepEqual(at(10), []);
  assert.deepEqual(at(3), ['tick']);
  assert.deepEqual(at(2), ['tick']);
  assert.deepEqual(at(1), ['tick']);
  assert.deepEqual(at(0.001), []);
  assert.deepEqual(at(0), ['go']);
  assert.equal(s.phase, 'set');
  assert.equal(s.step.set, 2);
});

test('a clock jump past several calls fires only the latest', () => {
  const s = s0();
  s.start(0);
  s.done(0);
  assert.deepEqual(types(s.tick(85000)), ['heads-up']);
  assert.deepEqual(types(s.tick(86000)), []);
  assert.deepEqual(types(s.tick(200000)), ['go']);
});

test('a superset move (15 s) gets no heads-up, only ticks and go; its start names the next lift', () => {
  const s = s0(true);
  s.start(0);
  const ev = s.done(0);
  assert.equal(ev[0].sec, 15);
  assert.equal(ev[0].move, true);
  assert.equal(ev[0].next.ex, 'row');
  const seen = [];
  for (let t = 0; t <= 15000; t += 250) seen.push(...types(s.tick(t)));
  assert.deepEqual(seen, ['tick', 'tick', 'tick', 'go']);
});

test('the reps-in-reserve answer is logged against the set just done, clamped to 0-4', () => {
  const s = s0();
  s.start(0);
  s.done(1);
  s.adjust({ reps: 12, weight: 40 });
  s.rir(7, 2);
  assert.deepEqual([s.log[0].reps, s.log[0].weight, s.log[0].rir], [12, 40, 4]);
  assert.equal(s.view(2).asking, null);
  assert.deepEqual(s.rir(1, 3), [], 'a second answer has nothing to attach to');
});

test('+30 s adds rest and re-arms only the calls still ahead', () => {
  const s = s0();
  s.start(0);
  s.done(0);
  s.tick(80000); // heads-up fired at 10 s left
  s.addRest(30, 80000); // 40 s left
  assert.equal(s.view(80000).restLeftSec, 40);
  assert.deepEqual(types(s.tick(90000)), ['rest-call']);
  assert.deepEqual(types(s.tick(110000)), ['heads-up']);
});

test('+30 s from 25 s left re-arms the 30 s call, which is ahead again', () => {
  const s = s0();
  s.start(0);
  s.done(0);
  s.tick(65000); // 25 s left: call fired
  s.addRest(30, 65000); // 55 s left
  assert.deepEqual(types(s.tick(66000)), []);
  assert.deepEqual(types(s.tick(90000)), ['rest-call']);
});

test('skip rest starts the next set at once', () => {
  const s = s0();
  s.start(0);
  s.done(0);
  assert.deepEqual(types(s.skipRest()), ['go']);
  assert.equal(s.step.set, 2);
});

test('the last set asks for reps in reserve, then finishes', () => {
  const s = new Session(buildSteps({ items: [{ ex: 'curl', sets: 1, low: 8, high: 12, reps: 10, weight: 15 }] }, { kit: DEFAULT_KIT, warmup: false }));
  s.start(0);
  assert.deepEqual(types(s.done(30000)), ['ask-last']);
  assert.equal(s.phase, 'checkin');
  assert.deepEqual(types(s.rir(1, 35000)), ['finished']);
  assert.equal(s.view(99999).elapsedSec, 35);
});

test('Done does nothing while resting (a double tap cannot skip a set)', () => {
  const s = s0();
  s.start(0);
  s.done(0);
  assert.deepEqual(s.done(100), []);
  assert.equal(s.log.length, 1);
});

test('warm-up sets log but never ask for reps in reserve', () => {
  const s = new Session(buildSteps(TEMPLATES.a, { kit: DEFAULT_KIT }));
  s.start(0);
  const ev = s.done(0);
  assert.equal(ev[0].ask, false);
  assert.equal(s.view(0).asking, null);
});

test('finish early keeps what was logged', () => {
  const s = s0();
  s.start(0);
  s.done(10);
  assert.deepEqual(types(s.finish(20)), ['finished']);
  assert.equal(s.view(20).setsDone, 1);
  assert.deepEqual(s.finish(30), []);
});

const one = (restSec) => new Session([{ kind: 'work', ex: 'curl', name: 'Curl', load: 'each', set: 1, of: 2, reps: 10, weight: 15, rir: [0, 1], restSec }, { kind: 'work', ex: 'curl', name: 'Curl', load: 'each', set: 2, of: 2, reps: 10, weight: 15, rir: [0, 1], restSec: 0 }]);
const calls = (restSec) => {
  const s = one(restSec);
  s.start(0);
  s.done(0);
  const seen = [];
  for (let t = 0; t <= restSec * 1000; t += 250) seen.push(...types(s.tick(t)));
  return seen;
};

test('edges: a 45 s rest gets the 30 s call, 44 s does not; a 21 s rest gets the heads-up, 20 s does not', () => {
  assert.ok(calls(45).includes('rest-call'));
  assert.ok(!calls(44).includes('rest-call'));
  assert.ok(calls(21).includes('heads-up'));
  assert.ok(!calls(20).includes('heads-up'));
});

test('edge: +30 s re-arms a call only when it is ahead again by more than a millisecond', () => {
  const s = one(10);
  s.start(0);
  s.done(0);
  assert.deepEqual(types(s.tick(7000)), ['tick']); // 3 s left: tick-3 fired
  s.addRest(0.001, 7000); // 3.001 s left: tick-3 is ahead again
  assert.deepEqual(types(s.tick(7001)), ['tick']);
  const u = one(10);
  u.start(0);
  u.done(0);
  u.tick(7000);
  u.addRest(0, 7000); // still exactly 3 s left: not re-armed
  assert.deepEqual(types(u.tick(7001)), []);
});

test('view: work sets only in the total; rest seconds round up and never go negative; elapsed rounds', () => {
  const s = new Session(buildSteps(TEMPLATES.a, { kit: DEFAULT_KIT }));
  assert.equal(s.view(0).setsTotal, 18);
  assert.equal(s.view(0).elapsedSec, 0);
  s.start(0);
  assert.equal(s.view(1499).elapsedSec, 1);
  assert.equal(s.view(1500).elapsedSec, 2);
  s.done(0); // warm-up: 45 s rest
  assert.equal(s.view(500).restLeftSec, 45);
  assert.equal(s.view(1000).restLeftSec, 44);
  assert.equal(s.view(1001).restLeftSec, 44);
  assert.equal(s.view(99000).restLeftSec, 0);
  assert.equal(s.view(0).restSec, 45);
});

test('adjust can set the weight to 0 and the reps to 0, never below', () => {
  const s = s0();
  s.start(0);
  s.done(0);
  s.adjust({ weight: 0, reps: 0 });
  assert.deepEqual([s.log[0].weight, s.log[0].reps], [0, 0]);
  s.adjust({ weight: -5, reps: -1 });
  assert.deepEqual([s.log[0].weight, s.log[0].reps], [0, 0]);
});

test('more edges: rest fields before any rest, negative answers clamp to 0, a late fix lands on the last set', () => {
  const s = s0();
  assert.equal(s.view(0).restSec, 0);
  s.start(0);
  assert.equal(s.view(0).restLeftSec, 0, 'no rest on a set');
  s.done(0);
  assert.equal(s.view(90000 - 1001).restLeftSec, 2);
  s.rir(-3, 1);
  assert.equal(s.log[0].rir, 0);
  s.skipRest();
  s.done(2);
  s.rir(2, 3);
  s.adjust({ reps: 7 });
  assert.deepEqual(s.log.map((l) => l.reps), [10, 7]);
});
