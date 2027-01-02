import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fared, fitness, lines, sum, written, type Wrote } from '../tools/mic/talk.mts';
import { mostMs } from '../tools/look/run.mts';
import { madeUp } from '../tools/types/made-up.mts';

const said = [{ text: 'the blue towel is wet', from: 1, to: 3 }, { text: 'hello can you hear me', from: 5, to: 6 }];
const grows = (id, t, text, i = 0): Wrote => ({ k: 'result', id, t, i, got: [[0, 0.9, text]] });

test('the same seed says the same made-up things, and a ramble lasts about as long as it was asked to', () => {
  const plan = [['ramble', 60, 0.6], ['quiet', 5], ['test', 3, 4]], a = lines(madeUp(plan), 3);
  assert.deepEqual(a, lines(madeUp(plan), 3));
  assert.notDeepEqual(a, lines(madeUp(plan), 4));
  const talk = a.filter((l) => l.kind === 'ramble').reduce((s, l) => s + l.text.split(' ').length / 2.9 + l.gap, 0);
  assert.ok(talk >= 60 && talk < 68, `${talk} s`);
  assert.throws(() => lines([['sing', 3]]), /no such thing/);
});

test('a word came when it first stood there, not each time the line is sent again', () => {
  const w = written(madeUp([grows(1, 2, 'the blue'), grows(1, 4, 'the blue towel is wet'), grows(2, 7, 'hello')]));
  assert.deepEqual(w.map((x) => x.t), [2, 2, 4, 4, 4, 7]);
  const both = written(madeUp([grows(1, 2, 'the blue'), grows(2, 7, 'hello'), grows(1, 8, 'the blue towel is wet')]));
  assert.equal(both.map((x) => x.w).join(' '), 'the blue towel is wet hello', 'a session that is still writing while the next one listens');
});

test('a line that comes late from a slow connection counts as said before the next one', () => {
  const ev = [{ k: 'heard', t: 2, text: 'the blue' }, { k: 'start', t: 3 }, { k: 'heard', t: 7, text: 'hello can you hear me' }, { k: 'heard', t: 9, text: 'towel is wet', late: true }];
  assert.equal(written(ev, 'heard').map((x) => x.w).join(' '), 'the blue towel is wet hello can you hear me');
});

test('heard at once, heard late and never heard are told apart', () => {
  const now = fared(said, written(madeUp([grows(1, 3.2, 'the blue towel is wet'), grows(2, 6.1, 'hello can you hear me')])));
  assert.deepEqual(now.map((r) => r.lag), [0.2, 0.1]);
  const late = fared(said, written(madeUp([grows(1, 40, 'the blue towel is wet')])));
  assert.deepEqual(late.map((r) => r.lag), [37, null]);
  assert.deepEqual(sum(late), { lines: 2, heard: 1, half: 37, nine: 37, worst: 37, missed: [5] });
});

test('a short line that was never called final and made way for the next one stood on the screen all the same', () => {
  const next = { k: 'result', id: 1, i: 0, t: 6.2, got: [[1, 0.9, 'hello can you hear me']] }, w = written(madeUp([grows(1, 3.2, 'the blue towel is wet'), next]));
  assert.deepEqual(fared(said, w).map((r) => r.lag), [0.2, 0.2]);
  const better = written(madeUp([grows(1, 3, 'the blue trowel'), grows(1, 3.2, 'a blue towel is wet')]));
  assert.equal(better.length, 5, 'the same line, read better a moment later');
});

test('words that stood there before he said them are not his', () => {
  assert.equal(fared([said[1]], written(madeUp([grows(1, 2, 'hello can you hear me')])))[0].lag, null);
});

test('a look gets twenty minutes, more when it is asked for, an hour at most', () => {
  assert.deepEqual([undefined, '', '45', '500'].map((m) => mostMs(m) / 60000), [20, 20, 45, 60]);
});

test('deaf counts only while the page says it is listening', () => {
  const lost = [{ k: 'state', t: 0, state: 'listening' }, grows(1, 3.2, 'the blue towel is wet')];
  assert.equal(fitness(said, lost).deaf, 1);
  assert.equal(fitness(said, [...lost, { k: 'state', t: 4, state: 'offline' }]).deaf, 0);
});
