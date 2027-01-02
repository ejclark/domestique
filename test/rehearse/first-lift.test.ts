/** The rehearsal's own arithmetic (tools/rehearse/first-lift-faults.mts): does it see a wrong record, and stay quiet about a right one? */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { El } from '../strength/page-dom.ts'; // also puts the stand-in document in place
import { drawNext, drawTarget } from '../../src/strength/live-ui.ts';
import { DEFAULT_KIT } from '../../src/strength/library.ts';
import { changeovers, faults, minutes, waitsIn } from '../../tools/rehearse/first-lift-faults.mts';

const did = (more = {}) => ({ k: 1, lift: 'Dumbbell row', set: 'set 1', asked: 10, sides: 1, did: 10, lb: 20, left: 2, ...more });
const kept = (more = {}) => ({ kind: 'work', name: 'Dumbbell row', set: 1, reps: 10, weight: 20, rir: null, ...more });
const log = [
  { s: 0, who: 'TAPS', what: 'Start' }, { s: 30, who: 'LIFTER', what: 'set 1 begins: Dumbbell row' }, { s: 40, who: 'LIFTER', what: 'first rep' }, { s: 80, who: 'LIFTER', what: 'last rep: 10 done' },
  { s: 85, who: 'SAYS', what: 'coach, done' }, { s: 86, who: 'SCREEN', what: '', is: 'rest' }, { s: 86, who: 'COACH', what: 'Rest 90.' }, { s: 186, who: 'LIFTER', what: 'set 2 begins: Dumbbell row' },
];
const of = (sets, saved, more = {}) => faults({ sets, saved, stuck: false, errors: [], ...more }, log).map((f) => f.kind);

test('a right record is clean, and each way of being wrong is seen', () => {
  assert.deepEqual(of([did()], [kept()]), []);
  assert.deepEqual(of([did({ lift: 'Squat' })], [kept({ ex: 'bodyweight-squat', name: 'Bodyweight squat' })]), [], 'the screen says its short name, the record its full one');
  assert.deepEqual(of([did({ lift: 'Squat' })], [kept({ ex: 'db-bench', name: 'Dumbbell bench press' })]), ['lost', 'kept'], 'and another lift is not it');
  assert.deepEqual(of([did({ did: 3 })], [kept()]), ['kept'], 'reps he did not do');
  assert.deepEqual(of([did({ lb: 15 })], [kept()]), ['kept'], 'a weight he did not hold');
  assert.deepEqual(of([did()], []), ['lost'], 'a set gone');
  assert.deepEqual(of([did()], null), ['lost'], 'the workout gone');
  assert.deepEqual(of([did()], [kept(), kept({ set: 2 })]), ['kept'], 'a set nobody did');
  assert.deepEqual(of([did()], [kept()], { notes: [{ s: 50, said: 'the 12 looked odd', screen: 'set' }], wrote: [] }), ['note']);
  assert.deepEqual(of([did()], [kept()], { notes: [{ s: 50, said: 'the 12 looked odd', screen: 'set' }], wrote: [{ text: 'The 12 looked odd.' }] }), []);
});

test('the minutes add up, and only what goes past the rest it asked for counts as setting up', () => {
  assert.deepEqual(minutes(log), { lift: 40, rest: 90, questions: 30, setUp: 10, countIn: 10, putDown: 6, end: 0 });
  assert.equal(Object.values(minutes(log)).reduce((a, b) => a + b, 0), 186);
  assert.equal(waitsIn([log[3], { s: 130, who: 'COACH', what: 'Still going?' }])[0].what, '50 s after the last rep with nothing said or shown');
});

test('weights nobody says how to put down, a silent change of arm and a second countdown are each seen, and a good one is not', () => {
  const press = (say, first) => [
    { s: 0, who: 'LIFTER', what: 'set 1 begins: Bench press, set 1, 10 at 20 lb' }, { s: 50, who: 'SCREEN', came: ['Weights to your chest'], is: 'set' }, ...(say ? [{ s: 51, who: 'COACH', what: say }] : []),
    { s: 60, who: 'SCREEN', came: ['Rest'], is: 'rest' }, { s: 60, who: 'COACH', what: 'Rest 90.' }, { s: first - 15, who: 'LIFTER', what: 'set 2 begins: Bench press, set 2, 10 at 20 lb' }, { s: first, who: 'LIFTER', what: 'first rep' },
  ];
  const kinds = (log) => changeovers(log).map((f) => f.kind);
  assert.deepEqual(kinds(press('', 165)), ['down', 'twice']);
  assert.deepEqual(kinds(press('Weights to your chest. Knees up. Sit up with them.', 150)), []);
  const said = press('Weights to your chest. Knees up, sit up.', 150);
  assert.deepEqual(kinds([...said.slice(0, 3), { s: 53, who: 'SCREEN', came: ["Set 1 of 3 · that's 10 · Knees up, sit up"], is: 'set' }, ...said.slice(3)]), [], 'the second half of the way down is not a second last rep');
  const row = (say, sec) => [{ s: 0, who: 'LIFTER', what: 'set 1 begins: Row, set 1, 10 a side at 20 lb' }, { s: 40, who: 'SCREEN', came: [`Now the left arm, start in ${sec}`], is: 'set' }, { s: 41, who: 'COACH', what: say }];
  assert.deepEqual(kinds(row('10.', 2)), ['arm', 'arm']);
  assert.deepEqual(kinds(row('Left arm.', 5)), []);
});

test('a made-up lifter does the reps the set asks for, not the count it shows: "0 / 13 reps" is 13', () => {
  for (const f of ['gym-lifters.ts', 'lifter.ts', 'hear.mts', 'new-week.mts']) {
    const read = readFileSync(new URL(`../../tools/rehearse/${f}`, import.meta.url), 'utf8').split('\n').filter((l) => /target'\)/.test(l) && /reps = Number|asked = Number/.test(l));
    assert.equal(read.length, 1, f);
    const pattern = new RegExp(/Number\(\/(.+?)\/\.exec/.exec(read[0])[1]);
    for (const [shown, want] of [['0 / 13 reps', 13], ['7 / 10 reps', 10], ['12 reps × 20 lb each hand', 12], ['0 / 10 reps right arm × 30 lb', 10], ['0 / 10+ reps × 25 lb', 10]] as const) assert.equal(Number(pattern.exec(shown)?.[1]), want, `${f} on “${shown}”`);
  }
});

test('a set that shows one arm at a time is done with both', () => {
  for (const f of ['gym-lifters.ts', 'hear.mts', 'new-week.mts']) {
    const lines = readFileSync(new URL(`../../tools/rehearse/${f}`, import.meta.url), 'utf8').split('\n').filter((l) => /each side.*\? 2 : 1/.test(l));
    assert.equal(lines.length, 1, f);
    const both = new RegExp(/(each side.+?)\/i\.test/.exec(lines[0])[1], 'i');
    for (const [shown, want] of [['0 / 10 reps right arm × 30 lb', true], ['10 reps each side × 30 lb', true], ['0 / 10 reps × 25 lb each hand', false]] as const) assert.equal(both.test(shown), want, `${f} on “${shown}”`);
  }
});

Object.assign(El.prototype, { prepend(this: El, ...k: El[]) { this.children.unshift(...k); } }); // the stand-in page has no such thing of its own yet
test('a made-up lifter picks up the weight of the set that comes, not the one it leads up to: "Warm-up 1 of 2, then 35 lb" and 17.5 lb each hand is 17.5', () => {
  const read = readFileSync(new URL('../../tools/rehearse/gym-lifters.ts', import.meta.url), 'utf8').split('\n').filter((l) => /const lbs = /.test(l));
  assert.equal(read.length, 1);
  const pattern = new RegExp(/const m = \/(.+)\/i\.exec/.exec(read[0])[1], 'i'), lb = (shown) => Number(pattern.exec(shown)?.[1]);
  const step = (more) => ({ ex: 'db-bench', name: 'Dumbbell bench press', load: 'each', set: 1, of: 2, reps: 8, rir: [1, 2], ...more }), aim = { id: 'db-bench', weight: 35, reps: 10, weights: [17.5, 35], set() {}, up() {}, down() {} };
  for (const [next, want] of [[step({ kind: 'warmup', weight: 17.5 }), 17.5], [step({ kind: 'warmup', set: 2, reps: 5, weight: 25 }), 25], [step({ kind: 'work', weight: 35 }), 35]] as const) {
    const rest = new El('p'), set = new El('p');
    drawNext(rest, next, { from: step({ ex: 'bodyweight-squat', name: 'Bodyweight squat', load: 'body', kind: 'work', weight: 0 }), kit: DEFAULT_KIT, aim });
    drawTarget(set, new El('p'), next, DEFAULT_KIT, null, null, aim);
    if (next.kind === 'warmup') for (const shown of [rest, set]) assert.match(shown.textContent, /then 35 lb/, 'what it was mistaken for stands there too');
    assert.equal(lb(rest.textContent), want, `in the rest, on “${rest.textContent}”`);
    assert.equal(lb(set.textContent), want, `in the set, on “${set.textContent}”`);
  }
});
