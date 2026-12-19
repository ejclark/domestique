/** One ride state per second: drift gating, the shown zone, Lab flags, surfaces. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { driftCue, shownZone, labFlags, rideState, Surfaces, DRIFT_TIP_MS } from '../src/ride-state.js';

test('the creep tip speaks only on a free ride, after 20 minutes, with Lab on', () => {
  const base = { plan: null, lab: { drift: true }, movingMs: DRIFT_TIP_MS, drift: 6 };
  assert.equal(driftCue(base), 6);
  assert.equal(driftCue({ ...base, plan: {} }), null);
  assert.equal(driftCue({ ...base, lab: { drift: false } }), null);
  assert.equal(driftCue({ ...base, movingMs: DRIFT_TIP_MS - 1 }), null);
  assert.equal(driftCue({ ...base, drift: null }), null);
});

test('the shown zone is empty when stopped and settling after a step change', () => {
  assert.equal(shownZone('stopped', false, 'in'), null);
  assert.equal(shownZone('riding', true, 'below'), 'settling');
  assert.equal(shownZone('riding', false, 'above'), 'above');
});

test('Lab flags read the page switches by id', () => {
  assert.deepEqual(labFlags({ labGhost: 'on', labDrift: 'off' }, ['ghost', 'drift', 'carry']), { ghost: true, drift: false, carry: false });
});

test('one state per second: frozen, drift hidden from cues unless allowed, ghost only with Lab', () => {
  const snap = { movingMs: DRIFT_TIP_MS * 2, driftPct: 7 };
  const s = rideState({ now: 1, live: { watts: 200 }, phase: 'riding', cue: null, mode: 'power', zone: 'in', plan: null, snap, lab: { drift: false, ghost: false }, ghost: { pts: [] }, breaths: null, inBand: 90 });
  assert.ok(Object.isFrozen(s));
  assert.equal(s.cueSnap.driftPct, null);
  assert.equal(s.snap.driftPct, 7); // Data still shows the number
  assert.equal(s.ghost, null);
  const on = rideState({ now: 1, live: {}, phase: 'riding', cue: null, mode: 'power', zone: 'in', plan: null, snap, lab: { drift: true, ghost: true }, ghost: { pts: [] }, breaths: null, inBand: null });
  assert.equal(on.drift, 7);
  assert.deepEqual(on.ghost, { pts: [] });
});

test('every surface draws the same state; one failing does not stop the rest', () => {
  const seen = [];
  const errors = [];
  new Surfaces()
    .add('a', (s) => seen.push(['a', s.now]))
    .add('broken', () => { throw new Error('boom'); })
    .add('b', (s) => seen.push(['b', s.now]))
    .draw({ now: 5 }, (name) => errors.push(name));
  assert.deepEqual(seen, [['a', 5], ['b', 5]]);
  assert.deepEqual(errors, ['broken']);
});
