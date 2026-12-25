/** The rehearsal's own arithmetic (tools/rehearse/first-lift-faults.mjs): does it see a wrong record, and stay quiet about a right one? */
import test from 'node:test';
import assert from 'node:assert/strict';
import { faults, minutes, waitsIn } from '../../tools/rehearse/first-lift-faults.mjs';

const did = (more = {}) => ({ k: 1, lift: 'Dumbbell row', set: 'set 1', asked: 10, sides: 1, did: 10, lb: 20, left: 2, ...more });
const kept = (more = {}) => ({ kind: 'work', name: 'Dumbbell row', set: 1, reps: 10, weight: 20, rir: null, ...more });
const log = [
  { s: 0, who: 'TAPS', what: 'Start' }, { s: 30, who: 'LIFTER', what: 'set 1 begins: Dumbbell row' }, { s: 40, who: 'LIFTER', what: 'first rep' }, { s: 80, who: 'LIFTER', what: 'last rep: 10 done' },
  { s: 85, who: 'SAYS', what: 'coach, done' }, { s: 86, who: 'SCREEN', what: '', is: 'rest' }, { s: 86, who: 'COACH', what: 'Rest 90.' }, { s: 186, who: 'LIFTER', what: 'set 2 begins: Dumbbell row' },
];
const of = (sets, saved, more = {}) => faults({ sets, saved, stuck: false, errors: [], ...more }, log).map((f) => f.kind);

test('a right record is clean, and each way of being wrong is seen', () => {
  assert.deepEqual(of([did()], [kept()]), []);
  assert.deepEqual(of([did({ did: 3 })], [kept()]), ['kept'], 'reps he did not do');
  assert.deepEqual(of([did({ lb: 15 })], [kept()]), ['kept'], 'a weight he did not hold');
  assert.deepEqual(of([did()], []), ['lost'], 'a set gone');
  assert.deepEqual(of([did()], null), ['lost'], 'the workout gone');
  assert.deepEqual(of([did()], [kept(), kept({ set: 2 })]), ['kept'], 'a set nobody did');
  assert.deepEqual(of([did()], [kept()], { notes: [{ s: 50, said: 'feedback the 12 looked odd', screen: 'set' }], wrote: [] }), ['note']);
  assert.deepEqual(of([did()], [kept()], { notes: [{ s: 50, said: 'feedback the 12 looked odd', screen: 'set' }], wrote: [{ text: 'Feedback, the 12 looked odd.' }] }), []);
});

test('the minutes add up, and only what goes past the rest it asked for counts as setting up', () => {
  assert.deepEqual(minutes(log), { lift: 40, rest: 90, questions: 30, setUp: 10, countIn: 10, putDown: 6, end: 0 });
  assert.equal(Object.values(minutes(log)).reduce((a, b) => a + b, 0), 186);
  assert.equal(waitsIn([log[3], { s: 130, who: 'COACH', what: 'Still going?' }])[0].what, '50 s after the last rep with nothing said or shown');
});
