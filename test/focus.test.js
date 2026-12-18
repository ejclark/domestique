/** Tests for the Focus lead: by phase, a tap holds for one step, and the recovery readout. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { phaseHero, recoveryDrop, recoveryText, focusHero, pickHero, resetFocus, noteHr } from '../src/focus.js';

test('a rest leads with heart rate; other steps with the coached metric', () => {
  assert.equal(phaseHero('rest', 'power'), 'hr');
  assert.equal(phaseHero('work', 'power'), 'power');
  assert.equal(phaseHero('warmup', 'hr'), 'hr');
  assert.equal(phaseHero(null, 'power'), 'power');
});

test('a tap holds until the step changes', () => {
  resetFocus();
  const work = { kind: 'work' };
  const rest = { kind: 'rest' };
  assert.equal(focusHero(work, 'power'), 'power');
  pickHero('hr');
  assert.equal(focusHero(work, 'power'), 'hr');
  assert.equal(focusHero(rest, 'power'), 'hr'); // the phase's own lead
  assert.equal(focusHero(work, 'power'), 'power'); // the pick ended with its step
});

test('recovery needs 30 s of history and a real drop', () => {
  const s = (pairs) => pairs.map(([sec, bpm]) => [sec * 1000, bpm]);
  assert.equal(recoveryDrop(s([[0, 170], [10, 165]]), 10000), null);
  assert.equal(recoveryDrop(s([[0, 170], [15, 162], [30, 156]]), 30000), 14);
  assert.equal(recoveryDrop(s([[0, 150], [30, 149]]), 30000), null);
  assert.equal(recoveryDrop(s([[0, 140], [30, 150]]), 30000), null);
  assert.equal(recoveryText(14), 'Down 14 bpm in 30 s');
  assert.equal(recoveryText(null), '');
});

test('noteHr keeps a minute and measures the last 30 s', () => {
  resetFocus();
  let out = null;
  for (let t = 0; t <= 90; t++) out = noteHr(t * 1000, 180 - t * 0.5);
  assert.equal(out, 15);
});
