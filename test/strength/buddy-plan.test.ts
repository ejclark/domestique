/** What talk may change in a workout: the edges of the program's own rule, both sides. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../../src/strength/session.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { DEFAULT_KIT as kit } from '../../src/strength/library.ts';
import { mayGoUp, lighterTo, missedLow, weightLine } from '../../src/strength/buddy-plan.ts';

/** One lift, its first set done with these numbers. */
function after({ ex = 'goblet-squat', reps = 10, rir = null, weight = 25, sets = 3, guess = true, superset = false, more = [] }: { ex?: string; reps?: number; rir?: any; weight?: number; sets?: number; guess?: boolean; superset?: boolean; more?: any } = {}) {
  const s = new Session(buildSteps({ items: [{ ex, sets, low: 8, high: 12, reps: 10, weight, guess }, ...more] }, { kit, warmup: false, superset }));
  s.start(0);
  s.done(1000);
  s.fix(0, { reps, rir });
  return { s, row: s.log[0] };
}
const up = (o, raised = new Set()) => { const { s, row } = after(o); return mayGoUp(s, row, kit, raised); };

test('up a step: the top of the range with 2 to spare, on a guessed weight, once', () => {
  assert.equal(up({ reps: 12, rir: 2 }).to, 30);
  assert.equal(up({ reps: 10, rir: 4 }).to, 30, '4 or more on top of 10');
  assert.equal(up({ reps: 12, rir: 1 }).to, null);
  assert.equal(up({ reps: 10, rir: 3 }).to, null);
  assert.equal(up({ reps: 9, rir: 4 }).to, null);
  assert.match(up({ reps: 12, rir: 1 }).why, /^you'd want 12 reps with 2 to spare first$/);
  assert.match(up({ reps: 10 }).why, /^only with 4 or more left/, 'not told yet: says what would do it');
  assert.match(up({ reps: 9 }).why, /^you'd want 12 reps/, 'not told, and no answer could do it');
  assert.match(up({ reps: 12, rir: 4, guess: false }).why, /next session/);
  assert.match(up({ reps: 12, rir: 4, sets: 1 }).why, /last set today/);
  assert.match(up({ reps: 12, rir: 4, weight: 52.5 }).why, /heavy as your gear goes/);
  assert.match(up({ reps: 12, rir: 4 }, new Set(['goblet-squat'])).why, /already went up/);
  assert.equal(up({ ex: 'push-up', reps: 12, rir: 4, weight: 0 }).to, null);
  assert.equal(mayGoUp(after().s, null, kit, new Set()).to, null);
});

test('down a step whenever they want it, to a weight the gear has; never below the lightest', () => {
  const at = (o) => { const { s, row } = after(o); return lighterTo(s, row, kit); };
  assert.equal(at({}), 22.5);
  assert.equal(at({ weight: 3 }), null);
  assert.equal(at({ sets: 1 }), null, 'no sets left to change');
  assert.equal(at({ ex: 'push-up', weight: 0 }), null);
  assert.equal(lighterTo(after().s, null, kit), null);
});

test('missing the low end counts from under it, not at it', () => {
  const miss = (reps) => { const { s, row } = after({ reps }); return missedLow(s, row); };
  assert.equal(miss(7), true);
  assert.equal(miss(8), false);
  assert.equal(missedLow(after().s, null), false);
});

test('a new weight reaches only the sets still to come', () => {
  const { s } = after({ more: [{ ex: 'row', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }] });
  s.setWeight('goblet-squat', 22.5);
  assert.deepEqual(s.steps.map((x) => x.weight), [25, 22.5, 22.5, 20, 20]);
});

test('dropping a superset partner gives the lift left behind a whole rest', () => {
  const { s } = after({ superset: true, more: [{ ex: 'row', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] });
  assert.equal(s.restSec, 15);
  s.skipLift('row', 2000);
  assert.deepEqual(s.steps.map((x) => [x.ex, x.restSec]), [['goblet-squat', 15], ['goblet-squat', 75], ['goblet-squat', 0]]);
  assert.equal(s.view(2000).restLeftSec, 75);
  assert.equal(s.next.ex, 'goblet-squat');
});

test('dropping the only lift left ends the workout, after the last answer if one is owed', () => {
  const { s } = after({ rir: 2 });
  assert.deepEqual(s.skipLift('goblet-squat', 2000), [{ type: 'finished' }]);
  const b = after();
  assert.equal(b.s.skipLift('goblet-squat', 2000)[0].type, 'ask-last');
  assert.equal(b.s.phase, 'checkin');
  assert.deepEqual(b.s.skipLift('row', 2000), [], 'nothing of it to drop');
});

test('the clock holds for talk and its calls come round again', () => {
  const { s } = after();
  const t0 = 1000;
  assert.equal(s.tick(t0 + 81000)[0].type, 'heads-up');
  s.hold(t0 + 85000, 12);
  assert.equal(s.view(t0 + 85000).restLeftSec, 12);
  s.hold(t0 + 86000, 4);
  assert.equal(s.view(t0 + 86000).restLeftSec, 11, 'only ever holds, never shortens');
  assert.equal(s.tick(t0 + 87100)[0].type, 'heads-up');
});

test('Claude is told what is allowed in the words the lifter would hear', () => {
  const { s, row } = after({ reps: 12, rir: 3 });
  assert.equal(weightLine(s, row, kit, new Set()), 'Goblet squat is at 25 lb dumbbell. Lighter: allowed, 22.5 lb dumbbell. Heavier: allowed if they want it, 30 lb dumbbell.');
  assert.equal(weightLine(s, null, kit, new Set()), '');
});
