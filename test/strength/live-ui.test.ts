/**
 * The live screen's marks and numbers (src/strength/live-ui.ts, words.ts targetParts): what each one says, and that
 * splitting the target into big and small pieces never changes its words.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { El } from './page-dom.ts'; // also puts the stand-in document in place
import { setMarks, tankAim, restShare, drawName, drawLoads, getWord, setupLines, restFoot, drawClock, drawKept, drawNext, drawWorks } from '../../src/strength/live-ui.ts';
import { targetParts, targetText, weightText, loadHow } from '../../src/strength/words.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { programView } from '../../src/strength/render.ts';
import { StrengthStore, memoryStorage } from '../../src/strength/store.ts';
import { SPLITS } from '../../src/strength/program.ts';
import { EXERCISES } from '../../src/strength/library.ts';
import { shortName } from '../../src/strength/buddy-words.ts';
import { worksOf, worksSvg } from '../../src/strength/body-map.ts';
import { handsFree, NEAR_MS, READ_MS } from '../../src/strength/hands-free.ts';

const store = new StrengthStore(memoryStorage(), 1_000_000);
const daySteps = (days, pick, superset = true) => buildSteps(programView({ ...store.data, days, pick, kit: store.kit, lifts: {}, sessions: [], now: 1_000_000 }).workout, { superset, kit: store.kit });
const every = [2, 3, 4].flatMap((n) => SPLITS[n].days.flatMap((id) => daySteps(n, id)));

test('Q: "What am I lifting?" one number and its unit in each cell, and read in a row they are the words the page always said', () => {
  assert.ok(every.length > 100);
  for (const s of every) {
    const { reps, load, tempo } = targetParts(s);
    assert.equal(reps.n, String(s.reps));
    assert.equal(load.word ?? load.n + load.u + load.sub, weightText(s));
    assert.equal(targetText(s), `${s.reps} reps${s.side ? ' each side' : ''} × ${weightText(s)}${tempo}`);
  }
  assert.deepEqual(targetParts({ reps: 8, side: true, load: 'each', weight: 12.5, tempo: true }), { reps: { n: '8', u: ' reps', sub: ' each side' }, load: { n: '12.5', u: ' lb', sub: ' each hand' }, tempo: ' · lower over 3 s' });
  assert.deepEqual(targetParts({ reps: 18, load: 'band', weight: 1 }).load, { word: 'medium band' });
  assert.deepEqual(targetParts({ reps: 18, load: 'body', weight: 0 }).load, { word: 'bodyweight' });
});

test('Q: "What do I put on the bar?" the plates are said when the number alone does not say', () => {
  assert.equal(loadHow({ load: 'ez', weight: 30 }), '20 lb bar + 5 each side');
  assert.equal(loadHow({ load: 'plates', weight: 10 }), '5 lb on each peg');
  assert.equal(loadHow({ load: 'plates', weight: 0 }), '');
  assert.equal(loadHow({ load: 'each', weight: 20 }), '');
});

test('Q: "How far along am I?" a mark a set, warm-ups lower, grouped by superset pair, one lit', () => {
  const steps = daySteps(3, 'f3a');
  const first = steps.findIndex((s) => s.kind === 'work');
  const work = (groups) => groups.map((g) => g.filter((m) => !m.startsWith('warm')));
  assert.deepEqual(work(setMarks(steps, 0, 'set')).map((g) => g.length), [6, 6, 6, 4], 'the sets that count');
  assert.deepEqual(setMarks(steps, 0, 'set')[0], ['warm now', ...Array(first - 1).fill('warm todo'), ...Array(6).fill('todo')], 'a warm-up has its own mark, so the weight that climbs is no surprise');
  assert.deepEqual(work(setMarks(steps, first, 'set'))[0].slice(0, 2), ['now', 'todo']);
  assert.deepEqual(work(setMarks(steps, first, 'rest'))[0].slice(0, 3), ['done', 'next', 'todo'], 'resting: that set is behind you');
  assert.deepEqual(work(setMarks(steps, first + 5, 'rest')).slice(0, 2).map((g) => g.join(' ')), ['done done done done done done', 'next todo todo todo todo todo'], 'and the next pair starts a group');
  assert.ok(setMarks(steps, steps.length - 1, 'checkin').flat().every((m) => m.endsWith('done')));
  assert.deepEqual(work(setMarks(daySteps(3, 'f3a', false), 0, 'set')).map((g) => g.length), [3, 3, 3, 3, 3, 3, 2, 2], 'one lift at a time: a group a lift');
});

test('a superset partner that was dropped leaves no gap, and a lift alone after a pair starts its own group', () => {
  const s = (ex, pair?) => ({ kind: 'work', ex, pair });
  assert.deepEqual(setMarks([s('a', 'A'), s('b', 'B'), s('a', 'A'), s('b', 'B'), s('b', 'B'), s('c')], 0, 'set').map((g) => g.length), [5, 1]);
  assert.deepEqual(setMarks([s('a', 'A'), s('c', 'A'), s('d', 'B')], 0, 'set').map((g) => g.length), [1, 2]);
});

test('Q: "How many do I leave?" the aim is lit on the same five marks the rest screen asks with; a warm-up has none', () => {
  assert.deepEqual(tankAim({ kind: 'work', rir: [2, 3] }), [false, false, true, true, false]);
  assert.deepEqual(tankAim({ kind: 'work', rir: [0, 1] }), [true, true, false, false, false]);
  assert.equal(tankAim({ kind: 'warmup' }), null);
});

test('Q: "How long have I got?" the line is the rest still left, and more rest makes it longer again', () => {
  assert.equal(restShare({ restSec: 75, restLeftSec: 75 }), 1);
  assert.equal(restShare({ restSec: 75, restLeftSec: 15 }), 0.2);
  assert.equal(restShare({ restSec: 105, restLeftSec: 45 }).toFixed(2), '0.43');
  assert.equal(restShare({ restSec: 0, restLeftSec: 0 }), 0);
});

test('Q: "Which lift is it?" the name leads; its bracketed note is there, small, and the words never change', () => {
  const host = new El('h2');
  drawName(host, 'Leg extension (bench attachment)');
  assert.equal(host.textContent, 'Leg extension (bench attachment)');
  assert.equal(host.children[0], 'Leg extension');
  assert.equal(host.children[1].className, 'st-off');
  drawName(host, 'Split squat');
  assert.deepEqual(host.children, ['Split squat']);
  drawName(host, '');
  assert.equal(host.textContent, '');
});

test('Q: "What do I pick up?" a word over the weight only when the hands have something to do, and never two weights at once', () => {
  const s = (load, weight) => ({ load, weight });
  assert.equal(getWord(s('each', 20), s('each', 20)), '', 'the same pair again');
  assert.equal(getWord(s('each', 20), s('each', 22.5)), 'Get two 22.5s');
  assert.equal(getWord(s('each', 20), s('one', 15)), 'Get one 15');
  assert.equal(getWord(s('body', 0), s('ez', 40)), 'Get', 'what goes on the bar stands under its picture');
  assert.equal(getWord(s('body', 0), s('each', 8)), 'Get two 8s', 'the number is for each hand, and the word says so');
  assert.equal(getWord(s('each', 15), s('one', 15)), 'Just one');
  assert.equal(getWord(s('one', 15), s('each', 15)), 'Two now');
  assert.equal(getWord(s('each', 15), s('body', 0)), '', 'nothing to fetch');
});

test('Q: "How do I set up?" how to hold it, in one line; the bench is drawn, so it is not told as well; not again for the same lift', () => {
  const s = (ex, load, weight, set = 1) => ({ ex, load, weight, set });
  assert.deepEqual(setupLines(s('bodyweight-squat', 'body', 0, 3), s('db-bench', 'each', 8)), ['Palms face your feet.']);
  assert.deepEqual(setupLines(s('row', 'one', 15, 2), s('incline-press', 'each', 15)), ['Palms face your feet.']);
  assert.deepEqual(setupLines(s('row', 'one', 15), s('row', 'one', 15, 2)), []);
});

test('Q: "What is it telling me now?" a rest has one line of text: what matters most at this moment', () => {
  const at = (o) => restFoot({ ms: 20000, voice: true, ...o });
  const setup = ['Bench flat.', 'Palms face your feet.'];
  assert.deepEqual(at({ step: 'Lower beside your mid-chest', setup }), { say: 'Lower beside your mid-chest', hint: '', cue: true }, 'a guideline, while its ring is on the figure, is the only line');
  assert.deepEqual(at({ setup, soon: true }), { say: '', hint: '' }, 'the last ten seconds are quiet');
  assert.equal(at({ ms: 0, setup, soon: true, gate: true }).say, 'Bench flat.', 'but not where the set waits for them: there is no last second');
  assert.deepEqual([at({ ms: 0, setup }).say, at({ ms: 7000, setup }).say, at({ ms: 13000, setup }).say], ['Bench flat.', 'Palms face your feet.', 'Bench flat.']);
  assert.equal(at({ back: 'Back in Incline and curls, where you left it.', step: 'x' }).say, 'Back in Incline and curls, where you left it.');
  assert.equal(at({ answer: 'Take a minute.', answerMs: 2000, step: 'x' }).say, 'Take a minute.', 'what they asked for, first');
  assert.equal(at({ answer: 'Take a minute.', answerMs: 60000, step: 'x' }).say, 'x');
  assert.equal(at({ answer: 'Take a minute.', answerMs: 60000 }).say, 'Take a minute.', 'and it stays while nothing else is due');
  assert.equal(at({ wait: 'Paused.', answer: 'x' }).say, 'Paused.');
  assert.deepEqual(at({}), { say: '', hint: '' }, 'nothing to say: nothing said');
  assert.match(at({ first: true }).hint, /“ready”.*“options”/, 'the first rests say what can be said');
  assert.equal(at({ first: true, soon: true }).hint, '', 'not when it is about to go by itself');
});

test('Q: "Which set does it mean, and do I have to answer?" the question names the last set, says how to answer it, and steps aside', () => {
  const question = 'How many more could you have done?';
  const ask = (o) => restFoot({ ms: 5000, voice: true, question, ...o });
  assert.deepEqual(ask({}), { say: 'Last set: how many more could you have done?', hint: '“Two left”, or say nothing', asks: true });
  assert.equal(ask({ soon: true }).say, '', 'the last seconds are the next set’s');
  assert.equal(ask({ setup: ['Bench flat.'] }).say.slice(0, 9), 'Last set:', 'with a new lift ahead: at first');
  assert.equal(ask({ setup: ['Bench flat.'], ms: 15000 }).say, 'Bench flat.', 'then what they have to do');
  assert.equal(ask({ voice: false }).say, '', 'by hand it stands with its buttons');
  const asked = (o) => restFoot({ ms: 80000, voice: true, asked: 'Did you get them all?', askedMs: 0, reps: 13, setup: ['Bench flat.'], ...o });
  assert.deepEqual(asked({}), { say: 'Last set: all 13?', hint: '“Yes” or “I got 8”', asks: true });
  assert.equal(asked({ askedMs: 13000 }).say, 'Bench flat.');
  assert.equal(asked({ reps: 6 }).hint, '“Yes” or “I got 4”', 'never a number above what the set had');
  assert.equal(asked({ soon: true, setup: [] }).say, '', 'no question beside the last seconds');
  assert.deepEqual(asked({ step: 'x' }).asks, true, 'it is asked alone: the guideline waits');
});

test('Q: "Too light. What now?" A step each way says what it is for, the weight that comes next stands between them with its reps, and any other is on its list', () => {
  const host = new El('div'), took = [];
  const aim = { id: 'row', weight: 15, reps: 10, unit: 'lb', weights: [12.5, 15, 17.5, 40], set: (w) => took.push(w), up: () => took.push(17.5), down: () => took.push(12.5) };
  drawLoads(host, 'One-arm row', aim);
  const [less, mid, more] = host.children[0].children;
  assert.deepEqual([less.textContent, more.textContent], ['−Too heavy?', '+Too easy?']);
  assert.match(mid.textContent, /^15lbabout 10 reps/);
  less.click(); more.click();
  const pick = mid.children.find((e) => e.tagName === 'SELECT'); pick.value = '40'; pick.change();
  assert.deepEqual(took, [12.5, 17.5, 40]);
  drawLoads(host, 'One-arm row', { ...aim, up: null });
  const [, , none] = host.children[0].children;
  assert.deepEqual([none.tagName, none.textContent, host.children[0].children.length], ['I', '', 3], 'no further: nothing gray to press, and the others keep their places');
  drawLoads(host, '', null);
  assert.equal(host.hidden, true);
});

test('the microphone works: a touch brings the buttons back for a moment, unfolded options stay long enough to be read', () => {
  const at = (ms, open?) => handsFree({ phase: 'rest', hears: true, touchedAt: 0, now: ms, open }).buttons;
  assert.deepEqual([at(NEAR_MS - 1), at(NEAR_MS), at(NEAR_MS, true), at(READ_MS, true)], [true, false, true, false]);
});

test('Q: "How long have I got?" from across the room: in the last seconds only the seconds are left, as one figure', () => {
  const host = new El('div');
  const seen = (t, soon) => { drawClock(host, t, soon); return [host.textContent, host.dataset.big]; };
  assert.deepEqual(seen('0:42', false), ['0:42', '']);
  assert.deepEqual(seen('0:07', true), ['0:07', '1'], 'a screen reader still has the whole time');
  assert.equal(host.children.at(-1).textContent ?? host.children.at(-1), '7');
  assert.deepEqual(seen('0:17', true), ['0:17', '2'], 'the getting in is part of it');
  assert.deepEqual(seen('Say “ready”', true), ['Say “ready”', ''], 'words stay words');
});

test('Q: "It has my last set wrong. What now?" what was kept stands there, with the words that put it right', () => {
  const host = new El('button');
  drawKept(host, { ex: 'curl', reps: 10, load: 'each', weight: 20 }, { hears: true });
  assert.equal(host.textContent, 'Last set10 reps · 20 lbFix: “I got 8”');
  assert.equal(host.hidden, false);
  drawKept(host, { reps: 1, load: 'body', weight: 0 }, { hears: true });
  assert.equal(host.textContent, 'Last set1 repFix: “I got 8”', 'the words put another number, not the same one');
  const row = { ex: 'incline-press', reps: 10, load: 'each', weight: 22.5 };
  drawKept(host, row, { next: 'incline-press' });
  assert.deepEqual([host.textContent, host.disabled], ['Last set10 reps · 22.5 lb', false], 'nobody listens: no words to say, and a touch still puts it right');
  drawKept(host, row, { next: 'hammer-curl' });
  assert.equal(host.textContent, 'Last setIncline press10 reps · 22.5 lb', 'another lift comes: whose numbers these are');
  drawKept(host, row, { open: false });
  assert.equal(host.disabled, true, 'only to be read');
  drawKept(host, null);
  assert.equal(host.hidden, true);
});

test('Q: "8 lb? The plan said 20." the lighter first set says Warm-up', () => {
  const host = new El('p');
  const step = { ex: 'db-bench', name: 'Dumbbell bench press', kind: 'warmup', set: 1, of: 1, reps: 10, load: 'each', weight: 8 };
  drawNext(host, step, { from: { ex: 'bodyweight-squat', load: 'body', weight: 0 }, kit: store.kit });
  assert.match(host.textContent, /Warm-up/);
});

test('Q: "What is that lift?" a short name on one line in a workout; the full one only where there is room for it', () => {
  const name = (ex) => shortName({ ex, name: EXERCISES[ex].name });
  assert.deepEqual(['db-bench', 'row', 'bodyweight-squat', 'curl', 'incline-press'].map(name), ['Bench press', 'Row', 'Squat', 'Curl', 'Incline press']);
  for (const ex of Object.keys(EXERCISES)) assert.ok(name(ex).length <= 19 && !/[()]/.test(name(ex)), `${ex}: ${name(ex)}`);
  assert.equal(shortName({ ex: 'made-up', name: 'Something new' }), 'Something new');
});

test('Q: "What will this one work?" the next lift’s muscles on a small body, front and back, in two words at most', () => {
  const host = new El('p');
  drawWorks(host, 'db-bench');
  assert.equal(host.hidden, false);
  assert.equal(host.children[1].textContent, 'Chest, triceps');
  for (const [ex, { muscles, also }] of Object.entries(EXERCISES)) {
    const svg = worksSvg(worksOf({ muscles, also }));
    assert.equal(svg.match(/<svg /g).length, 2);
    for (const m of worksOf({ muscles, also })) assert.match(worksSvg([m]), /data-tone="works"/, `${ex}: ${m} is on the body`);
  }
  assert.doesNotMatch(worksSvg(['chest']).split('</svg>')[1], /data-tone="works"/, 'the chest is not lit from behind');
  drawWorks(host, null);
  assert.equal(host.hidden, true);
});
