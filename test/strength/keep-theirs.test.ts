/** The workout is laid out anew while "What do you usually lift?" is open: which weight of theirs stays (next-load.ts keepTheirs, nameAgain). Made-up numbers. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT as kit } from '../../src/strength/library.ts';
import { keepTheirs, nameAgain, putOn } from '../../src/strength/next-load.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { Session } from '../../src/strength/session.ts';

const EX = 'db-bench', lay = (weight: number) => buildSteps({ items: [{ ex: EX, sets: 3, low: 8, high: 12, reps: 10, weight, rir: [1, 2] }, { ex: 'row', sets: 3, low: 8, high: 12, reps: 10, weight: 35, rir: [1, 2] }] }, { kit, superset: false });
const at = (s: Session) => s.steps.find((x) => x.ex === EX && x.kind === 'work');
/** Laid out at 35, a weight said, and laid out again at `again`. */
function said(weight: number|null, { again = 35, before = (_: Session) => {}, sore = false } = {}) {
  const s = new Session(lay(35)); if (weight) putOn(s, EX, weight, kit);
  before(s); s.sore = sore;
  const was = s.steps; s.steps = lay(again); keepTheirs(s, was, kit);
  return at(s);
}

test('what they said stays, up or down, with its marks; a number of ours doesn\'t', () => {
  assert.equal(said(30).weight, 30); assert.equal(said(40).weight, 40);
  assert.equal(said(null, { again: 25 }).weight, 25, 'nothing said: the new layout');
  assert.equal(said(30, { before: (s) => s.doubt(EX) }).doubt, true); assert.equal(said(30, { before: (s) => s.stays(EX) }).stays, true);
});
test('the newest counts: a lift they name after its weight goes by that, and a weight after the name stays', () => {
  assert.equal(said(30, { again: 40, before: (s) => nameAgain(s, [EX]) }).weight, 40);
  assert.equal(said(null, { again: 40, before: (s) => { nameAgain(s, [EX]); putOn(s, EX, 30, kit); } }).weight, 30);
  assert.equal(said(30, { again: 40, before: (s) => nameAgain(s, ['row']) }).weight, 30);
});
test('on a day something hurts a lighter one stays and a heavier one doesn\'t', () => {
  assert.equal(said(30, { sore: true }).weight, 30); assert.equal(said(40, { sore: true }).weight, 35);
});
