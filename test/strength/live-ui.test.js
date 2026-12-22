/**
 * The live screen's marks and numbers (src/strength/live-ui.js, words.js targetParts): what each one says, and that
 * splitting the target into big and small pieces never changes its words.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { El } from './page-dom.js'; // also puts the stand-in document in place
import { setMarks, tankAim, restShare, drawName } from '../../src/strength/live-ui.js';
import { targetParts, targetText, weightText, loadHow } from '../../src/strength/words.js';
import { buildSteps } from '../../src/strength/planner.js';
import { programView } from '../../src/strength/render.js';
import { StrengthStore, memoryStorage } from '../../src/strength/store.js';
import { SPLITS } from '../../src/strength/program.js';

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
  assert.equal(host.children[1].className, 'st-where');
  drawName(host, 'Split squat');
  assert.deepEqual(host.children, ['Split squat']);
  drawName(host, '');
  assert.equal(host.textContent, '');
});
