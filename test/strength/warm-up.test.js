/** The warm-up after Start (src/strength/warm-up.js): two minutes, as easy to skip as to take, never with what hurts, and never asked twice in a row. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { WARM, WarmUp, ONE_SEC, setWarm, warmDue, warmList, warmOn } from '../../src/strength/warm-up.js';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.js';
import { isMove } from '../../src/lifter3d/moves/index.js';

const T = 1_800_000_000_000;
const box = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const at = (o = {}) => { const c = { now: T }; const over = []; return { c, over, w: new WarmUp({ kit: DEFAULT_KIT, now: () => c.now, onOver: (x) => over.push(x), ...o }) }; };

test('two minutes: arms, slow squats, and the band only for who has one', () => {
  assert.deepEqual(warmList({ bands: true }), ['arm-swing', 'bodyweight-squat', 'band-pull-apart']);
  assert.deepEqual(warmList({ bands: false }), ['arm-swing', 'bodyweight-squat', 'arm-swing']);
  for (const kit of [{ bands: true }, {}]) assert.equal(warmList(kit).length * ONE_SEC, 120);
  for (const id of Object.keys(WARM)) assert.ok(isMove(id) || EXERCISES[id], `${id} can be shown`);
});

test('go runs it, one move after the other, and it ends by itself', () => {
  const { c, w, over } = at();
  assert.match(w.line(), /Two-minute warm-up first\?/);
  assert.deepEqual(w.view().options.map(([id]) => id), ['go', 'skip']);
  assert.match(w.tap('go'), /arms/);
  const said = [];
  for (let s = 0; s < 119; s += 1) { c.now += 1000; const line = w.tick(); if (line) said.push([s + 1, line]); }
  assert.deepEqual(said.map(([s]) => s), [40, 80]);
  assert.ok(w.open && w.shows().left <= 1.01);
  c.now += 1000; w.tick();
  assert.ok(!w.open);
  assert.deepEqual(over, [{ did: 'done' }]);
});

test('skip is one word or one tap, before it and at any moment of it', () => {
  for (const words of ['skip', 'Skip it.', 'no thanks', 'not today', 'skip the warm-up please', 'I’m already warm']) { const { w, over } = at(); assert.ok(w.mine(words), words); w.hear(words); assert.ok(!w.open, words); assert.deepEqual(over, [{ did: 'skipped' }]); }
  for (const words of ['skip', 'ready', "I'm ready", 'done', 'next', 'enough']) { const { c, w } = at(); w.tap('go'); c.now += 15000; assert.ok(w.mine(words), words); w.hear(words); assert.ok(!w.open, words); }
  for (const words of ['go', 'yes', "let's go", 'ready', 'okay', 'sure']) { const { w } = at(); w.hear(words); assert.equal(w.step, 'on', words); }
});

test('anything else said is no answer to it', () => {
  const { w } = at();
  for (const words of ['skip the bench today', 'what are we doing after this', 'end the workout', 'go easy on me today', 'did you skip lunch', 'make it 45']) assert.ok(!w.mine(words), words);
});

test('what hurts today is left out, and with nothing left it is not asked', () => {
  assert.deepEqual(warmList(DEFAULT_KIT, ['legs']), ['arm-swing', 'band-pull-apart']);
  assert.deepEqual(warmList(DEFAULT_KIT, ['shoulders']), ['bodyweight-squat']);
  assert.ok(!at({ sore: ['back'] }).w.open);
  assert.match(at({ sore: ['shoulders'] }).w.view().title, /^Short/);
});

test('done or skipped, a page that loads again does not ask again; the switch turns it off for good', () => {
  const storage = box(), { w } = at({ storage });
  assert.ok(warmDue(storage, T));
  w.tap('skip');
  assert.ok(!warmDue(storage, T + 60_000));
  assert.ok(warmDue(storage, T + 3 * 3600_000));
  setWarm(storage, false); assert.ok(!warmOn(storage) && !warmDue(storage, T + 9e9));
  setWarm(storage, true); assert.ok(warmOn(storage) && warmDue(storage, T));
});
