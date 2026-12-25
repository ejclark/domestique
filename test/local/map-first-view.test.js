import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/** The map opens on his own steps and one sentence. However much is being built, that view must stay as small as it is today. */
const map = new URL('../../docs/picks/map/', import.meta.url);
const page = readFileSync(new URL('index.html', map), 'utf8');
const part = page.split('/* first view: start */')[1]?.split('/* first view: end */')[0];
const first = new Function(`${part}; return first;`)();
const star = (n) => ({ id: `s${n}`, text: `Step ${n}`, before: 'a' });
const his = (n, more = {}) => ({ walls: [{ id: 'a', text: 'Soon', mine: true }, { id: 'b', text: 'Not his' }, { id: 'c', text: 'Last', mine: true }], touch: Array.from({ length: n }, (_, i) => star(i)), ...more });

test('more work under way never adds to the first view', () => {
  const road = JSON.parse(readFileSync(new URL('map.json', map), 'utf8')).road;
  const busy = { ...road, lines: Array.from({ length: 12 }, () => road.lines).flat(), path: Array(9).fill(road.path?.[0]) };
  assert.deepEqual(first(busy), first(road));
  assert.ok(!JSON.stringify(first({ ...busy, ...his(2) })).includes(road.lines[0].name));
});

test('five steps at most, the next one first and the last wall last, and it says how many it left out', () => {
  const f = first(his(9));
  assert.deepEqual(f.steps.map((s) => s.text), ['Step 0', 'Step 1', 'Step 2', 'Step 3', 'Last']);
  assert.equal(f.left, 6);
  assert.ok(!first(his(1)).steps.some((s) => s.text === 'Not his'));
});

test('one short sentence: a long one is dropped for the plain one', () => {
  assert.equal(first(his(1, { say: 'Your turn: the 3D press.', act: true })).say, 'Your turn: the 3D press.');
  const long = first(his(1, { say: 'word '.repeat(13), act: true }));
  assert.deepEqual([long.say, long.act], ['Nothing needs you now.', false]);
});

test('a step that is over leaves by itself', () => {
  assert.equal(first(his(2, { settled: ['s0'] })).steps[0].text, 'Step 1');
});
