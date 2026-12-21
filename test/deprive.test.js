/**
 * Deprivation test tool (tools/ux-eval/deprive.mjs): the screen shows only
 * the signals asked for, every signal has a value at every moment, and the
 * tally ranks ladders by Borda score with glance share.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOMENTS, SIGNALS, show, catalog, tally } from '../tools/ux-eval/deprive.mjs';

test('every signal has a value at every moment', () => {
  for (const [id, s] of Object.entries(SIGNALS)) {
    for (const m of Object.keys(MOMENTS)) assert.ok(s.v[m], `${id} at ${m}`);
  }
});

test('power alone shows no other signal', () => {
  const t = show('interval');
  assert.match(t, /POWER \(3 S AVERAGE\): 204 W/);
  assert.doesNotMatch(t, /212-240|1:30|bpm/);
});

test('show adds only the asked signals, and logs a wish', () => {
  const t = show('rest', ['time_left', 'wish:beep before next']);
  assert.match(t, /Time left in this step: 1:30 of 3:00/);
  assert.match(t, /beep before next: \(not available yet/);
  assert.doesNotMatch(t, /Interval 2 of 5/);
});

test('the catalog names signals without their values', () => {
  const c = catalog();
  assert.match(c, /^target: Power target for this step$/m);
  assert.doesNotMatch(c, /212-240/);
});

test('zone values follow the base FTP of 200 W', () => {
  assert.match(SIGNALS.zone.v.interval, /^Z4/); // 204 W = 102% FTP
  assert.match(SIGNALS.zone.v.rest, /^Z1/); // 96 W = 48%
  assert.match(SIGNALS.zone.v.last30, /^Z5/); // 226 W = 113%
});

test('tally ranks by Borda score and counts the glance cut', () => {
  const t = tally([
    { riders: [{ rider: 'a', moments: { rest: { ladder: ['time_left', 'next_step', 'hr'], glance: 1 } } }] },
    { rider: 'b', moments: { rest: { ladder: ['next_step', 'time_left'], glance: 2 } } },
  ]);
  assert.equal(t.ladders, 2);
  assert.deepEqual(t.overall.map((e) => [e.id, e.score, e.glance]), [['time_left', 4, 2], ['next_step', 4, 1], ['hr', 1, 0]]);
  assert.equal(t.moments.rest[0].id, 'time_left');
});

test('any metric can be the anchor, in either workout', () => {
  const t = show('late', [], { workout: 'endurance', anchor: 'hr' });
  assert.match(t, /HEART RATE: 143 bpm/);
  assert.doesNotMatch(t, /W\b/);
  assert.doesNotMatch(catalog({ workout: 'endurance', anchor: 'hr' }), /^hr:/m);
  assert.match(catalog({ workout: 'endurance', anchor: 'hr' }), /^power:/m);
});

test('tally compares anchors by add-backs to a glance and fit', () => {
  const t = tally([{ rider: 'a', moments: {
    'endurance/hr/early': { ladder: ['hr_target', 'time_left'], glance: 1, fit: 6 },
    'endurance/power/early': { ladder: ['hr', 'hr_target', 'time_left'], glance: 3, fit: 3 },
  } }]);
  assert.deepEqual(t.anchors['endurance/hr'], { ladders: 1, toGlance: 1, fit: 6 });
  assert.equal(t.anchors['endurance/power'].toGlance, 3);
});
