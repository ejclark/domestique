/** What a screen teaches, moment by moment, with no page: the decision alone (src/strength/lesson-now.ts). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessonNow, type Film, type LessonMoment } from '../../src/strength/lesson-now.ts';
import { stepsOf, farStep } from '../../src/strength/teach.ts';
import { AVOID_AT } from '../../src/strength/part-film.ts';

const EX = 'goblet-squat', THREE = ['Sit between the heels', 'Chest up', 'Push the floor away'];
/** A rest before a lift they are still learning, its film at its first line. */
const moment = (o: Partial<LessonMoment> = {}): LessonMoment => ({
  phase: 'rest', step: { ex: 'curl', reps: 10 }, ex: EX, film: flat(), t: 1, look: false, setUp: false, before: true, single: false, has: false,
  line: () => null, lines: () => ({ steps: THREE, avoid: 'Knees falling in' }), under: (n) => `more about ${n}`, teach: () => ({ level: 1, hidden: false }), held: -1, lastReps: Infinity, ...o,
});
const flat = (o: Partial<Film> = {}): Film => ({ sec: 8, step: () => 0, ...o });
const rounds = (o: Partial<Film> = {}): Film => ({ sec: 20, steps: THREE, rounds: true, step: () => 1, moment: () => ({ step: 1, done: 0.4 }), part: 16, ...o });

test('before a lift they are learning its three lines stand there, with what to avoid, till the set', () => {
  const l = lessonNow(moment());
  assert.deepEqual([l.on, l.beside, l.list, l.avoid, l.alone], [true, true, THREE, 'Knees falling in', false]);
  assert.deepEqual(lessonNow(moment({ t: 9 })).list, THREE, 'and when the figure has done teaching');
});
test('between two sets of a lift they know nothing is said of it', () => {
  const l = lessonNow(moment({ before: false, step: { ex: EX, reps: 10 } }));
  assert.deepEqual([l.list, l.steps, l.beside, l.wrong], [[], [], false, false]);
});
test('the slow rounds light the line that the camera is at, or is on its way to once they asked for it', () => {
  assert.equal(lessonNow(moment({ film: rounds() })).up, 1);
  assert.equal(lessonNow(moment({ film: rounds({ parts: true, own: true, moment: () => ({ step: 1, to: 2 }) }) })).up, 2);
});
test('a little more stands under the line that is on, only in the walk they asked for', () => {
  const walk = { parts: true, own: true };
  assert.equal(lessonNow(moment({ film: rounds(walk) })).under, 'more about 1');
  assert.equal(lessonNow(moment({ film: rounds() })).under, '');
  assert.equal(lessonNow(moment({ film: rounds({ ...walk, moment: () => ({ step: -1 }) }) })).under, '', 'no line is on');
});
test('a rest about one line shows that one alone, and no list of what to avoid beside it', () => {
  const l = lessonNow(moment({ before: false, film: rounds({ one: 2 }) }));
  assert.deepEqual([l.list, l.alone, l.avoid, l.part], [[THREE[2]], true, '', 2]);
  assert.equal(lessonNow(moment({ film: rounds({ one: AVOID_AT, steps: [...THREE, 'x'] }) })).part, null, 'the mistake is none of the three parts');
  assert.deepEqual(lessonNow(moment({ film: rounds({ one: 2 }), look: true })).list, THREE, 'asked how it is done, they get all three');
});
test('a lesson of ours has one line at a time, and the list waits for its end', () => {
  const line = { text: 'This is the wrong way', tone: 'wrong' }, l = lessonNow(moment({ has: true, line: () => line }));
  assert.deepEqual([l.one, l.steps, l.list, l.up, l.at], [line, [line.text], [], 0, -1]);
  assert.deepEqual(lessonNow(moment({ has: true, t: 9 })).list, THREE);
});
test('right beside wrong, only while what to avoid is the line that is on, and only where it is news', () => {
  const avoiding = rounds({ parts: true, moment: () => ({ step: AVOID_AT }) }), same = { step: { ex: EX, reps: 10 }, before: false, film: avoiding };
  assert.equal(lessonNow(moment({ film: avoiding })).wrong, true, 'before another lift');
  assert.equal(lessonNow(moment(same)).wrong, false, 'between two sets that went well');
  assert.equal(lessonNow(moment({ ...same, lastReps: 7 })).wrong, true, 'after a set that fell short');
  assert.equal(lessonNow(moment({ ...same, lastReps: 10 })).wrong, false, 'as many as asked is not short');
  assert.equal(lessonNow(moment({ ...same, film: { ...avoiding, own: true } })).wrong, true, 'when they ask for it');
  assert.equal(lessonNow(moment({ film: rounds({ parts: true }) })).wrong, false, 'another line is on');
});
test('while the first lift waits for them no line leaves before the next is there, and how far to go stays', () => {
  const first = { phase: 'ready', setUp: true, step: { ex: EX, reps: 10 } }, none = flat({ step: () => -1 }), steps = stepsOf(EX);
  assert.equal(lessonNow(moment({ ...first, film: none, held: 1 })).up, 1, 'the one that was lit stays');
  const lit = lessonNow(moment({ ...first, held: 2 }));
  assert.deepEqual([lit.up, lit.keeps], [lit.at, lit.at], 'a new one takes its place, and is kept');
  assert.equal(lessonNow(moment({ ...first, film: none, t: 9, held: 1 })).up, farStep(EX, steps), 'the lesson over: how far to go');
  assert.equal(lessonNow(moment({ ...first, film: none, t: 9 })).keeps, null);
  assert.equal(lessonNow(moment({ film: none, held: 1 })).up, -1, 'in a rest it goes');
});
test('the lift just done is still on the screen: nothing about the next one yet', () => {
  const l = lessonNow(moment({ film: rounds({ over: (t) => t < 2 }) }));
  assert.deepEqual([l.over, l.list], [true, []]);
});
test('the demo has nothing to teach', () => {
  const l = lessonNow(moment({ ex: null, film: null, before: false }));
  assert.deepEqual([l.on, l.steps, l.list, l.up, l.at, l.slow], [false, [], [], -1, -1, null]);
});
test('the slow rounds have not begun: he does the lift meanwhile', () => {
  assert.equal(lessonNow(moment({ film: rounds(), t: -1 })).idle, true);
  assert.equal(lessonNow(moment({ film: rounds(), t: 0 })).idle, false);
  assert.equal(lessonNow(moment({ film: rounds({ own: true }), t: -1 })).idle, false, 'they asked for it');
});
test('the first of the three lights like any other, in the steps, in the list and in the walk', () => {
  const list = lessonNow(moment({ film: flat({ steps: THREE, step: () => 0 }) }));
  assert.deepEqual([list.up, list.part], [0, 0]);
  assert.equal(lessonNow(moment({ film: rounds({ parts: true, moment: () => ({ step: 0 }) }) })).under, 'more about 0');
});
test('a lesson ends on its last second', () => {
  assert.deepEqual([7.99, 8].map((t) => lessonNow(moment({ t })).on), [true, false]);
});
test('a line is held for the first lift only: not in the slow rounds, not when they ask, not beside a lesson of ours', () => {
  const first = { phase: 'ready', setUp: true, step: { ex: EX, reps: 10 }, held: 1 }, none = { step: () => -1 };
  for (const o of [{ film: rounds(none) }, { film: flat(none), look: true }, { film: flat(none), has: true, line: () => ({ text: 'So', tone: 'right' }) }, { film: null }]) assert.equal(lessonNow(moment({ ...first, ...o })).keeps, null);
});
