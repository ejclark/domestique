// The eight questions a script asks of every moment of a walk (tools/critic/questions.mjs, ADR 0132): each says no to a fault a reader or the owner once found, and yes to the page as it should be.
// The faults themselves, put into the real pages: test/faults, tools/critic/hunt.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS } from '../tools/critic/questions.mjs';
import { cover, kindsOf } from '../tools/critic/kinds.mjs';
import { plant } from '../tools/critic/hunt.mjs';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

let y = 0;
const line = (t, more = {}) => ({ t, b: [20, (y += 40), 20 + t.length * 10, y + 30], k: y, px: 24, w: 400, con: 9, ...more });
/** One moment, held for as long as a fault has to stand. */
const at = (s, state, ...lines) => [0, 1.2].map((d) => ({ s: s + d, state, w: 1512, h: 860, missed: [], lines: lines.map((l) => (typeof l === 'string' ? line(l) : l)) }));
const says = (s, what) => ({ s, t: s, who: 'IT SAYS', what });
const no = (q, it) => QUESTIONS[q]({ rows: [], kept: {}, ...it }).map((x) => x.what);
const REST = ['Rest', '0:45', 'Next', 'set 2 of 3', 'Bench press', '20 lb each hand', '10 reps'], SET = ['Set 2 of 3', '0', '10 to go', '20 lb each hand', '10 reps'];

test('see: covered, cut, faint, tiny or printed over is a no; a sheet over the page, or a line in one block, is not', () => {
  const seen = (l) => no('see', { moments: at(1, 'lift rest', ...REST, l) });
  assert.deepEqual(seen('Plan'), []);
  assert.match(seen(line('20 lb', { lid: 'On now on your phone' }))[0], /lies under On now/);
  assert.match(seen(line('20 lb', { cut: 1 }))[0], /cut off/);
  assert.match(seen(line('Say done', { con: 1.6 }))[0], /too faint/);
  assert.match(seen(line('Say done', { px: 7 }))[0], /7 px/);
  const [a, b] = [line('last time 20 lb'), line('Bench press: 10 reps?')];
  assert.match(no('see', { moments: at(1, '', a, { ...b, b: a.b }) })[0], /printed over/);
  assert.deepEqual(no('see', { moments: at(1, '', a, { ...b, b: a.b, off: 1 }) }), [], 'it waits under a sheet');
  assert.match(no('see', { moments: at(1, '', 'x').map((m) => ({ ...m, missed: ['Back under End workout'] })) })[0], /can't be pressed/);
  assert.match(no('see', { moments: at(1, '', 'x').map((m) => ({ ...m, laid: ['Start and Microphone'] })) })[0], /two things to press: Start and Microphone/);
  assert.deepEqual(no('see', { moments: at(1, '', line('Say done', { con: 1.6 })).slice(0, 1) }), [], 'met for less than a second');
});

test('know: a moment without its weight, reps, clock or way on is a no, whatever the lift is', () => {
  const know = (state, lines, rows = []) => no('know', { moments: at(1, state, ...lines), rows });
  assert.deepEqual(know('lift rest', REST), []);
  assert.deepEqual(know('lift set', SET), []);
  assert.deepEqual(know('lift set', SET.filter((x) => !/lb/.test(x))), ['lift set: nothing says how heavy']);
  assert.deepEqual(know('lift set', SET.filter((x) => x !== '10 reps')), ['lift set: nothing says how many']);
  assert.deepEqual(know('lift rest', REST.filter((x) => x !== '0:45')), ['lift rest: nothing says how long still, or what it waits for']);
  assert.ok(know('', ['20 each hand']).some((x) => /no unit/.test(x)));
  assert.deepEqual(know('', ['3 × 8-12 each hand']), []);
  assert.deepEqual(know('ride overview', ['8:20 left', '212–240 W', 'Pause'], [{ s: 0, who: 'I TAP', what: 'Pause' }]), ['ride paused: nothing says that it is paused', 'ride paused: nothing says the way on']);
  assert.equal(no('know', { moments: [], rows: [says(3, 'Interval 1 of 5 in 10 seconds.')] }).length, 1);
  assert.deepEqual(no('know', { moments: [], rows: [says(3, 'Interval 1 of 5 in 10 seconds. Then 212 to 240 watts, for 3 minutes.')] }), []);
});

test('agree: a number said is a number shown, a count adds up, and what is lost is not asked for', () => {
  const agree = (what, lines, state = 'lift rest') => no('agree', { rows: [says(1, what)], moments: at(1, state, ...lines) });
  assert.deepEqual(agree('Rest 45.', REST), []);
  assert.match(agree('Rest 90.', REST)[0], /1:30/);
  assert.match(agree('First real set. 12 reps.', REST)[0], /says 12/);
  assert.deepEqual(agree('What do you usually lift for ten reps?', REST), []);
  assert.match(agree('Push above 232 watts.', ['212–240 W'], 'ride')[0], /232/);
  assert.deepEqual(agree('Push above 212 watts.', ['212–240 W'], 'ride'), []);
  assert.match(no('agree', { moments: at(1, 'lift set', '3', '10 to go', '10 reps') })[0], /don't make 10/);
  const length = (b) => no('agree', { moments: [...at(1, '', 'Easy day', 'about 34 min'), ...at(5, '', `About ${b} min. Start now.`)] });
  assert.deepEqual(length(34), []);
  assert.match(length(51)[0], /34 min in one place and 51/);
  const other = (back) => no('agree', { moments: [...at(1, '', 'Easy day', 'about 34 min', ...back), ...at(5, '', 'Your next workout', 'Day A, today, about 49 min')] });
  assert.deepEqual(other(["Back to today's Day A"]), [], 'another workout than today\'s is on the screen, and it says so');
  assert.deepEqual(other(['Back to', "today's Day A"]), [], 'on two lines too');
  assert.match(other([])[0], /34 min in one place and 49/);
  const lost = (now) => no('agree', { rows: [says(1, 'Keep riding, power lost. Go by feel.'), says(20, 'Power back.')], moments: at(9, 'ride', now, 'Next: 212–240 W') });
  assert.deepEqual(lost('Feel 6–7 of 10'), []);
  assert.match(lost('212–240 W')[0], /lost by the voice/);
});

test('promise: the set that comes is the set that was announced, and every clock points at the same moment', () => {
  const comes = (rest) => no('promise', { moments: [...at(1, 'lift rest', ...rest), ...at(5, 'lift set', ...SET)] });
  assert.deepEqual(comes(REST), []);
  assert.match(comes(REST.map((x) => x.replace('set 2', 'set 1')))[0], /announced set 1, and set 2 came/);
  assert.match(comes(REST.map((x) => x.replace('20 lb', '25 lb')))[0], /weight 25/);
  const clocks = (b) => no('promise', { moments: [...at(1, 'ride a', '8:00 left'), ...at(11, 'ride b', b), ...at(21, 'ride a', '7:40 left')] });
  assert.deepEqual(clocks('Next in 7:50: Interval 1'), []);
  assert.equal(clocks('Next in 8:50: Interval 1').length > 0, true);
});

test('answer: what is said or pressed changes something or is answered out loud', () => {
  const press = (after, rows = []) => no('answer', { rows: [{ s: 2, who: 'I TAP', what: 'Swap this lift', m: 2 }, ...rows], moments: [...at(0, 'lift ready', 'Squat'), ...at(2, 'lift ready', ...after)] });
  assert.match(press(['Squat'])[0], /nothing was seen or heard/);
  assert.deepEqual(press(['Squat', 'Swap it for a lunge']), []);
  assert.deepEqual(press(['Squat'], [says(3, 'Nothing to swap it for.')]), []);
});

test('time: a line stays as long as it takes to read, and nothing is said twice', () => {
  assert.match(no('time', { rows: [says(1, 'Rest 45. Rest 45.')], moments: [] })[0], /twice in one breath/);
  assert.match(no('time', { rows: [says(1, 'Put the weights down.'), says(5, 'Put the weights down.')], moments: [] })[0], /again after 4 s/);
  const stood = (s) => no('time', { moments: [{ s: 0, state: 'x', lines: [line('Squat')] }, { s: 1, state: 'x', lines: [line('Squat'), line('Weights to your chest, then knees up, sit up')] }, { s: 1 + s, state: 'x', lines: [line('Squat')] }] });
  assert.match(stood(1)[0], /gone after 1.0 s/);
  assert.deepEqual(stood(5), []);
});

test('kept: every set done, its reps and its weight are in what is saved', () => {
  const rows = [{ s: 6, who: 'I SAY', what: 'done', t: 6 }], moments = [...at(4, 'lift set', ...SET), ...at(7, 'lift rest', ...REST)];
  const saved = (o) => ({ store: JSON.stringify({ sessions: [{ setsDone: 1, reps: 10, lifts: [{ sets: '1 × 10 at 20 lb each hand' }], ...o }] }) });
  assert.deepEqual(no('kept', { rows, moments, kept: saved({}) }), []);
  assert.match(no('kept', { rows, moments, kept: saved({ setsDone: 0 }) })[0], /1 sets were done, and 0/);
  assert.match(no('kept', { rows, moments, kept: saved({ reps: 8 }) })[0], /10 reps were done, and 8/);
  assert.match(no('kept', { rows, moments, kept: saved({ lifts: [{ sets: '1 × 10' }] }) })[0], /20 lb was lifted/);
  assert.match(no('kept', { rows, moments, kept: {} })[0], /no workout is kept/);
});

test('safe: what throws a ride away never stands out most', () => {
  const end = (save, discard) => no('safe', { moments: at(1, '', line('Save ride', { c: 1, f: save }), line('Discard', { c: 2, f: discard })) });
  assert.deepEqual(end(9, 1), []);
  assert.match(end(1, 9)[0], /Discard/);
});

test('a few workouts show every kind of lift, and a new lift of a known kind adds none', () => {
  const days = cover();
  assert.equal(days[0].id, 'easy');
  assert.ok(days.length <= 3, 'more than three walks to show every kind: is a new kind of lift really needed?');
  assert.deepEqual(kindsOf({ ex: 'row' }, { straight: true }), kindsOf({ ex: 'kickback' }, { straight: true }));
});

test('a fault goes into the code where its text stands once, and says so when the code has moved on', () => {
  const root = mkdtempSync(join(tmpdir(), 'plant-'));
  writeFileSync(join(root, 'a.js'), 'const n = 1;');
  plant(root, [{ id: 'x', edits: [{ file: 'a.js', from: 'n = 1', to: 'n = 2' }] }]);
  assert.equal(readFileSync(join(root, 'a.js'), 'utf8'), 'const n = 2;');
  assert.throws(() => plant(root, [{ id: 'x', edits: [{ file: 'a.js', from: 'n = 1', to: '' }] }]), /not in a.js once/);
});

test('somebody who does as he likes: a switch that springs back, a choice forgotten, a pause that runs on, more time that adds none', () => {
  const at = (s, t, state = 'lift rest') => ({ s, state, missed: [], w: 412, h: 700, lines: [{ t, b: [10, 10, 100, 60], k: 1, px: 60, w: 700, con: 9 }] });
  const row = (s, who, what, more = {}) => ({ s, who, what, ...more });
  const no = (q, rows, moments = [], kept = {}) => QUESTIONS[q]({ rows, moments, kept }).map((x) => x.what).join(' / ');
  assert.match(no('answer', [row(1, 'I CHOOSE', 'Lifts in pairs', { was: 'true', is: 'true' })]), /stays as it was/);
  assert.equal(no('answer', [row(1, 'I CHOOSE', 'Lifts in pairs', { was: 'true', is: 'false' })]), '');
  assert.match(no('kept', [row(1, 'I COME BACK', '', { lost: ['4 days'] })]), /4 days/);
  assert.match(no('agree', [row(10, 'I SAY', 'pause'), row(22, 'I SAY', 'carry on')], [at(9, '1:00'), at(12, 'Paused'), at(23, '0:47')]), /went on/);
  assert.match(no('agree', [row(20, 'I SAY', 'carry on'), row(40, 'I SAY', 'ready')], [at(27, 'Paused. Say it.'), at(30, 'Paused. Say it.')]), /still says/);
  assert.equal(no('agree', [row(10, 'I SAY', 'pause'), row(20, 'I SAY', 'carry on')], [at(9, '1:00'), at(12, 'Paused'), at(23, '0:59')]), '');
  assert.match(no('answer', [row(10, 'I SAY', 'more time')], [at(9, '1:00'), at(12, '0:57')]), /more time/);
  assert.equal(no('answer', [row(10, 'I SAY', 'more time'), row(11, 'IT SAYS', 'Thirty more.')], [at(9, '1:00'), at(12, '1:27')]), '');
  assert.match(no('agree', [], [at(60, 'About 48 min. Start now, done by 3:01 PM.', ''), at(63, 'About 48 min. Start now, done by 3:01 PM.', '')]), /isn't the time/);
  assert.equal(no('agree', [], [at(60, 'About 48 min. Start now, done by 3:49 PM.', ''), at(63, 'About 48 min. Start now, done by 3:49 PM.', '')]), '');
});

test('a warm-up that names the weight after it announces its own', () => {
  const at = (s, state, ...ts) => ({ s, state, missed: [], w: 1512, h: 860, lines: ts.map((t, k) => ({ t, b: [10, 40 * k, 100, 40 * k + 20], k, px: 30, w: 700, con: 9 })) });
  const go = (own) => QUESTIONS.promise({ rows: [], moments: [at(1, 'lift rest', 'Bench press', 'Warm-up', ', then 20 lb', '10', 'reps', '−', own, 'lb', '+'), at(2, 'lift set', 'Warm-up', '8 lb each hand', '10 reps', 'then', '−', '20', '+'), at(4, 'lift set', 'Warm-up', '8 lb each hand', '10 reps', 'then', '−', '20', '+')] }).map((x) => x.what);
  assert.deepEqual(go('8'), []);
  assert.match(go('15')[0], /weight 15, and weight 8/);
});
