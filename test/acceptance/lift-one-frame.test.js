/**
 * One frame for a whole workout on a laptop or a TV (lift-frame.css). Eric, Dec 26, at the TV: a screen that swaps its parts "forces me to
 * focus on the screen", and of the joined run, "motion looks pretty good overall". So the number, the bar, the name and the lifter keep
 * their places from the rest to the set to the end. Where they really stand is measured in a browser: tools/e2e/lift-frame.mjs.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FRAME, cutAt, lettersIn, standsTall, underName } from '../../src/strength/frame.js';
import { endWords } from '../../src/strength/still-ui.js';
import { toGo } from '../../src/strength/live-ui.js';
import { shortName } from '../../src/strength/buddy-words.js';
import { goodbye, resultLine } from '../../src/strength/finish/line.js';
import { againstLast } from '../../src/strength/last-time.js';
import { fade, roomIn } from '../../src/strength/in3d.js';
import { EXERCISES } from '../../src/strength/library.js';

const step = (ex, o = {}) => ({ kind: 'work', ex, name: EXERCISES[ex].name, load: EXERCISES[ex].load, set: 1, of: 2, reps: 13, weight: 8, side: EXERCISES[ex].side, ...o });
const css = readFileSync(new URL('../../lift-frame.css', import.meta.url), 'utf8');

test('Q: "What am I lifting, and how many?" The set says it under the name, in the words the rest used', () => {
  assert.deepEqual(underName(step('curl')), ['8 lb each hand', '13 reps']);
  assert.deepEqual(underName(step('bodyweight-squat', { weight: 0 })), ['no weight', '13 reps']);
  assert.deepEqual(underName(step('row', { weight: 15, reps: 10 })), ['15 lb dumbbell', '10 reps each side']);
});

test('Q: "Which lift is this, and how many are left?" The reps lead, how many to go is second, and the name is small and quiet over them', () => {
  const v = (state, n, of = 13) => ({ state, n, of });
  assert.deepEqual([toGo(v('watch', 0)), toGo(v('follow', 5)), toGo(v('follow', 12)), toGo(v('switch', 13))], ['13 to go', '8 to go', '1 to go', '13 to go']);
  assert.deepEqual([toGo(v('finished', 13)), toGo(v('follow', 14)), toGo(v('own', 0)), toGo(v('off', 0)), toGo(null)], ['', '', '', '', ''], 'nothing counted, nothing left: no words');
  const set = readFileSync(new URL('../../strength-set.css', import.meta.url), 'utf8');
  const size = (sheet, sel) => Number(new RegExp(`${sel}[^{]*\\{[^}]*font(?:-size)?: (?:\\d+ )?(\\d+)px`).exec(sheet)?.[1]);
  assert.match(set, /st-label\[data-lift\][^{]*::before \{ content: attr\(data-lift\)/);
  assert.ok(size(css, '> \\.st-set-togo') < 68, 'smaller than the reps done');
  assert.ok(size(set, '> \\.st-label') < 20, 'the name is the smallest of the three');
});

test('Q: "Why did he move?" He doesn’t: his box goes by the lift alone, so the rest, the set and the last question give him the same one; the end has his side for what was lifted', () => {
  const boxes = [...css.matchAll(/> \.st-stage[^{]*\{ grid-area: ([^;]+);/g)].map((m) => m[1]);
  assert.deepEqual(boxes, ['var(--fr-him-from) / 5 / -1 / 6', 'var(--fr-him-from) / 5 / -1 / 6']);
  assert.match(readFileSync(new URL('../../lift-rest.css', import.meta.url), 'utf8'), /> \.st-stage:not\(\[hidden\]\) \{ grid-area: var\(--fr-him-from, 5\) \/ 5/, 'and the rest reads the same');
  assert.equal(standsTall(step('curl', { set: 2 })), standsTall(step('curl', { set: 1 })));
  assert.equal(standsTall(null), false);
});

test('Q: "Can I see him from the bench?" In a squat he has all the height beside its name, and in a curl he stands near, cut at the thighs like the film', () => {
  const tall = Object.keys(EXERCISES).filter((ex) => standsTall(step(ex)));
  assert.deepEqual(tall.sort(), ['bodyweight-squat', 'curl']);
  for (const ex of tall) assert.ok(shortName(step(ex)).length <= 5, `${ex}: its name would run behind his head`);
  assert.ok(cutAt('curl') > 0.4 && cutAt('curl') < 0.7, 'between the knee and the hands hanging down');
  assert.equal(cutAt('bodyweight-squat'), 0, '"Heels stay on the floor" has to be seen');
  assert.equal(cutAt('row'), 0);
});

test('Q: "Why did the room jump?" The picture fills the frame wherever his box in it stands, and he is framed in his box', () => {
  const low = roomIn(600, 480, [800, 0], [250, 60]), tall = roomIn(600, 700, [800, 0], [30, 60]);
  assert.ok(Math.abs(480 * low.tall - 700 * tall.tall) < 1, 'the same height of picture');
  assert.ok(Math.abs(480 * low.tall * low.room[3] - (250 + 24)) < 1, 'nothing of him over his box');
  assert.match(fade(true, [[10, 24], [1, 5]]), /^linear-gradient\(to right, transparent 10%, #000 24%, #000 95%, transparent 99%/, 'a head bent over a bench at the page’s edge doesn’t fade with the room');
  assert.deepEqual([roomIn(600, 480, [800, 0]).up, roomIn(600, 480, [800, 0]).tall], [0, 1], 'outside the frame it is as it was');
});

test('Q: "How did it go?" One line: what beat last time, more weight first; else how much was done, and never what was less', () => {
  const sum = { setsDone: 13, minutes: 34 }, set = (ex, weight, reps, n = 1) => ({ kind: 'work', ex, set: n, reps, weight, load: 'each' });
  const rows = [{ at: 1, dayId: 'easy', items: [], log: [set('curl', 8, 11), set('db-bench', 20, 10)] }];
  const line = (log) => resultLine(sum, againstLast(rows, log, { at: 9, dayId: 'easy' }), EXERCISES);
  assert.equal(line([set('curl', 8, 13), set('db-bench', 20, 10)]), 'Curl: 2 reps more than last time');
  assert.equal(line([set('curl', 8, 13), set('db-bench', 25, 8)]), 'Bench press: 5 lb more than last time');
  assert.equal(line([set('curl', 8, 9)]), '13 sets in 34 minutes');
  assert.equal(resultLine({ setsDone: 1, minutes: 1 }), '1 set in 1 minute');
  assert.equal(resultLine({ setsDone: 0, minutes: 0 }), '');
});

test('Q: "What do you say when I’m done?" One thing, and it leads somewhere', () => {
  assert.equal(goodbye({ day: 'Monday', focus: 'Incline press, curls' }), 'Good work. Monday is incline press and curls.');
  assert.equal(goodbye({ day: 'Next', focus: 'Split squat, bench' }), 'Good work. Next time is split squat and bench.');
  assert.equal(goodbye({ day: 'Today', focus: 'Legs' }), 'Good work. Next up is legs.');
  assert.equal(goodbye(null), '');
});

test('the page and its sheet agree on which windows have the frame, and every name fits its line', () => {
  assert.ok(css.includes(`@media ${FRAME} {`));
  assert.deepEqual([lettersIn('Leg extension (bench attachment)'), lettersIn('Curl')], ['13', '4']);
});

test('the rest’s own sheet leaves the count of a set alone: under its name stands the weight, and the big number is reps only', () => {
  const rest = readFileSync(new URL('../../lift-rest.css', import.meta.url), 'utf8');
  const loose = [...rest.matchAll(/^.*\.st-target.*$/gm)].map((m) => m[0]).filter((l) => !/\[data-screen="(ready|rest)"\] > (:is\([^)]*)?\.st-target/.test(l) && !/data-screen="ready"\] > \.st-target/.test(l));
  assert.deepEqual(loose, []);
});

test('a lift he may be cut off in is cut the same in the rest’s rounds as in the set, or he would grow as the set begins', () => {
  assert.match(readFileSync(new URL('../../src/lifter3d/live.js', import.meta.url), 'utf8'), /Math\.max\(room\[3\], 0\.09\), \.\.\.room\.slice\(4\)/);
});

test('Q: I want to stop now and send my notes. Is the way out in sight while I lift by voice, and does it say what happens?', () => {
  const words = endWords({ setsDone: 3, setsTotal: 13 }, '', 'Say “yes” or “no”.', 2);
  assert.equal(words.go.join(': '), 'End workout: Your 3 sets are kept. Next, copy your report with 2 notes in it');
  assert.equal(endWords({ setsDone: 1, setsTotal: 13 }, '', '', 0).go[1], 'Your set is kept. Next, copy your report');
  assert.equal(endWords({ setsDone: 3, setsTotal: 13 }).go[1], 'Your 3 sets are kept'); // no coach, no report
  const hides = readFileSync(new URL('../../strength.css', import.meta.url), 'utf8').split('\n').filter((l) => /data-buttons="false"/.test(l) && /visibility: hidden/.test(l)).join('\n');
  assert.match(hides, /#rest-ctl/);
  assert.doesNotMatch(hides, /#finish/); // seen in a browser by tools/e2e/lift-screens.mjs
});

test('Q: "Do I lie down already?" Before a lift that goes over him the screen says it too, over "Say ready": the figure is lying there by then', async () => {
  const { heldOver, heldWord } = await import('../../src/strength/buddy-ui.js'), v = { waiting: true, gate: true };
  assert.equal(heldWord(v), 'Say “ready”'); assert.equal(heldOver(v, 'db-bench'), 'Stay standing'); assert.equal(heldOver(v, 'curl'), '');
  assert.equal(heldOver({ ...v, gate: false }, 'db-bench'), ''); assert.equal(heldOver({ ...v, paused: true }, 'db-bench'), '', 'a pause says nothing of that');
});

test('Q: "10? reps. What does it want?" How to answer stands beside it, in the words\' own cyan; a number that was said has no such line', () => {
  const rest = readFileSync(new URL('../../lift-rest.css', import.meta.url), 'utf8'), ui = readFileSync(new URL('../../src/strength/live-ui.js', import.meta.url), 'utf8');
  assert.match(ui, /word\.dataset\.ask = String\(Boolean\(row\.unsure\)\)/);
  assert.match(rest, /\.st-fix-word\[data-ask="true"\] \{[^}]*--mark-cyan/); assert.match(rest, /\.st-fix-word:not\(\[data-ask="true"\]\)\)[^{]*\{ display: none; \}/);
});

test('Q: "Show me", said in the seconds before the first rep: the step has a place under the count, not over it', () => {
  const frame = readFileSync(new URL('../../lift-frame.css', import.meta.url), 'utf8');
  assert.match(frame, /#live\[data-screen="set"\] > \.st-steps-3:not\(\[hidden\]\) \{ grid-area: say;/);
});
