/**
 * The live screen's marks and numbers (src/strength/live-ui.js, words.js targetParts): what each one says, and that
 * splitting the target into big and small pieces never changes its words.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { El } from './page-dom.js'; // also puts the stand-in document in place
import { setMarks, tankAim, restShare, drawName, drawLoads, getWord, setupLines, restFoot } from '../../src/strength/live-ui.js';
import { targetParts, targetText, weightText, loadHow } from '../../src/strength/words.js';
import { buildSteps } from '../../src/strength/planner.js';
import { programView } from '../../src/strength/render.js';
import { StrengthStore, memoryStorage } from '../../src/strength/store.js';
import { SPLITS } from '../../src/strength/program.js';
import { handsFree, NEAR_MS, READ_MS } from '../../src/strength/hands-free.js';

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

test('Q: "How far along am I?" a mark a working set, grouped by superset pair, one lit', () => {
  const steps = daySteps(3, 'f3a');
  const first = steps.findIndex((s) => s.kind === 'work');
  assert.deepEqual(setMarks(steps, 0, 'set').map((g) => g.length), [6, 6, 6, 4], 'warm-ups have no mark');
  assert.deepEqual(setMarks(steps, 0, 'set')[0], ['next', 'todo', 'todo', 'todo', 'todo', 'todo'], 'warming up for the first');
  assert.deepEqual(setMarks(steps, first, 'set')[0].slice(0, 2), ['now', 'todo']);
  assert.deepEqual(setMarks(steps, first, 'rest')[0].slice(0, 3), ['done', 'next', 'todo'], 'resting: that set is behind you');
  assert.deepEqual(setMarks(steps, first + 5, 'rest').slice(0, 2).map((g) => g.join(' ')), ['done done done done done done', 'next todo todo todo todo todo'], 'and the next pair starts a group');
  assert.ok(setMarks(steps, steps.length - 1, 'checkin').flat().every((m) => m === 'done'));
  assert.deepEqual(setMarks(daySteps(3, 'f3a', false), 0, 'set').map((g) => g.length), [3, 3, 3, 3, 3, 3, 2, 2], 'one lift at a time: a group a lift');
});

test('a superset partner that was dropped leaves no gap, and a lift alone after a pair starts its own group', () => {
  const s = (ex, pair) => ({ kind: 'work', ex, pair });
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
  assert.equal(getWord(s('each', 20), s('each', 22.5)), 'Get');
  assert.equal(getWord(s('body', 0), s('each', 8)), 'Get');
  assert.equal(getWord(s('each', 15), s('one', 15)), 'Just one');
  assert.equal(getWord(s('one', 15), s('each', 15)), 'Two now');
  assert.equal(getWord(s('each', 15), s('body', 0)), '', 'nothing to fetch');
});

test('Q: "How do I set up?" the bench where it moves and how to hold it, in one line when they fit, else one after the other; not again for the same lift', () => {
  const s = (ex, load, weight, set = 1) => ({ ex, load, weight, set });
  assert.deepEqual(setupLines(s('bodyweight-squat', 'body', 0, 3), s('db-bench', 'each', 8)), ['Bench flat. Palms face your feet.']);
  assert.deepEqual(setupLines(s('row', 'one', 15, 2), s('incline-press', 'each', 15)), ['Bench: back pad to the 2nd notch up from flat, seat up one notch.', 'Palms face your feet.']);
  assert.deepEqual(setupLines(s('row', 'one', 15), s('row', 'one', 15, 2)), []);
});

test('Q: "What is it telling me now?" a rest has one line of text: what matters most at this moment', () => {
  const at = (o) => restFoot({ ms: 20000, voice: true, named: true, ...o });
  const setup = ['Bench flat.', 'Palms face your feet.'];
  assert.equal(at({ step: 'Lower beside your mid-chest', setup }).say, 'Lower beside your mid-chest', 'what the figure is showing');
  assert.deepEqual([at({ ms: 0, setup }).say, at({ ms: 7000, setup }).say, at({ ms: 13000, setup }).say], ['Bench flat.', 'Palms face your feet.', 'Bench flat.']);
  assert.equal(at({ back: 'Back in Upper 2, where you left it.', step: 'x' }).say, 'Back in Upper 2, where you left it.');
  assert.equal(at({ answer: 'Take a minute.', answerMs: 2000, step: 'x' }).say, 'Take a minute.', 'what they asked for, first');
  assert.equal(at({ answer: 'Take a minute.', answerMs: 60000, step: 'x' }).say, 'x');
  assert.equal(at({ answer: 'Take a minute.', answerMs: 60000 }).say, 'Take a minute.', 'and it stays while nothing else is due');
  assert.equal(at({ wait: 'Paused.', answer: 'x' }).say, 'Paused.');
  assert.deepEqual(at({}), { say: '', hint: '' }, 'nothing to say: nothing said');
  assert.match(at({ first: true }).hint, /“coach, ready”.*“coach, options”/, 'the first rests say what can be said');
  assert.equal(at({ first: true, soon: true }).hint, '', 'not when it is about to go by itself');
});

test('Q: "Which set does it mean, and do I have to answer?" the question names the last set, says how to answer it, and steps aside', () => {
  const question = 'How many more could you have done?';
  const ask = (o) => restFoot({ ms: 5000, voice: true, named: true, question, ...o });
  assert.deepEqual(ask({}), { say: 'Last set: how many more could you have done?', hint: '“Coach, two left”, or say nothing' });
  assert.equal(ask({ named: false }).hint, '“Two left”, or say nothing');
  assert.equal(ask({ soon: true }).say, '', 'the last seconds are the next set’s');
  assert.equal(ask({ setup: ['Bench flat.'] }).say.slice(0, 9), 'Last set:', 'with a new lift ahead: at first');
  assert.equal(ask({ setup: ['Bench flat.'], ms: 15000 }).say, 'Bench flat.', 'then what they have to do');
  assert.equal(ask({ voice: false }).say, '', 'by hand it stands with its buttons');
  const asked = (o) => restFoot({ ms: 80000, voice: true, named: true, asked: 'Did you get them all?', askedMs: 0, setup: ['Bench flat.'], ...o });
  assert.deepEqual(asked({}), { say: 'Last set: did you get them all?', hint: '“Coach, yes” or “coach, I did 8”' });
  assert.equal(asked({ askedMs: 13000 }).say, 'Bench flat.');
});

test('Q: "Which one is chosen?" only the other weights are offered, each with why; the chosen one stands in what comes next', () => {
  const host = new El('div');
  let took = null;
  drawLoads(host, 'One-arm row', [{ weight: 12.5, reps: 14, on: false, way: 'down' }, { weight: 15, reps: 10, on: true, way: 'same' }], (w) => { took = w; });
  assert.equal(host.textContent, 'Too heavy?12.5 lbabout 14 reps');
  host.children[0].children[0].click();
  assert.equal(took, 12.5);
  drawLoads(host, 'One-arm row', [{ weight: 15, reps: 10, on: true, way: 'same' }], () => {});
  assert.equal(host.hidden, true);
});

test('the microphone works: a touch brings the buttons back for a moment, unfolded options stay long enough to be read', () => {
  const at = (ms, open) => handsFree({ phase: 'rest', hears: true, touchedAt: 0, now: ms, open }).buttons;
  assert.deepEqual([at(NEAR_MS - 1), at(NEAR_MS), at(NEAR_MS, true), at(READ_MS, true)], [true, false, true, false]);
});
