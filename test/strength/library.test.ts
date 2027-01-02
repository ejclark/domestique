import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT, EXERCISES, SELECTTECH_552, weightsFor, nextWeight, prevWeight, atOrBelow, maxFor, platesText, hornText, fitKit, startFor } from '../../src/strength/library.ts';

const kit = DEFAULT_KIT;
const E = EXERCISES;

test('adjustable dumbbells use the maker\'s 15 settings, 5 to 52.5 lb, plus the 8 and 15 lb fixed pairs', () => {
  assert.deepEqual(SELECTTECH_552, [5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 30, 35, 40, 45, 50, 52.5]);
  assert.deepEqual(weightsFor(E.curl, kit), [5, 7.5, 8, 10, 12.5, 15, 17.5, 20, 22.5, 25, 30, 35, 40, 45, 50, 52.5]);
  assert.deepEqual(weightsFor(E.curl, { ...kit, lightdb: false }), SELECTTECH_552);
  assert.equal(maxFor(E['db-bench'], kit), 52.5);
});

test('next and previous dumbbell settings', () => {
  assert.equal(nextWeight(E.curl, kit, 25), 30);
  assert.equal(nextWeight(E.curl, kit, 22.5), 25);
  assert.equal(nextWeight(E.curl, kit, 52.5), null);
  assert.equal(prevWeight(E.curl, kit, 30), 25);
  assert.equal(prevWeight(E.curl, kit, 5), 5);
  assert.equal(atOrBelow(E.curl, kit, 18.75), 17.5);
  assert.equal(atOrBelow(E.curl, kit, 1), 5);
});

test('EZ bar: a 20 lb estimated bar plus one plate of each size a side, 20 to 195 lb', () => {
  const ws = weightsFor(E['ez-rdl'], kit);
  assert.equal(ws[0], 20);
  assert.equal(ws.at(-1), 195);
  assert.ok(!ws.includes(60) && !ws.includes(65), 'no second 10 lb plate: 20 a side cannot be made');
  assert.equal(weightsFor(E['ez-rdl'], { ...kit, ezBar: 25 })[0], 25, 'a weighed bar moves every total');
});

test('how to load the EZ bar and the leg attachment', () => {
  assert.equal(platesText(85, kit), 'a 25, a 5 and a 2.5 on each side');
  assert.equal(platesText(115, kit), 'a 45 and a 2.5 on each side');
  assert.equal(platesText(25, kit), 'a 2.5 on each side');
  assert.equal(platesText(20, kit), 'empty bar');
  assert.equal(platesText(60, kit), null);
  assert.equal(hornText(25, kit), 'a 10 and a 2.5 on each peg');
  assert.equal(hornText(20, kit), 'a 10 on each peg');
  assert.equal(hornText(0, kit), 'no plates');
});

test('bands: lighter, heavier, both', () => {
  assert.deepEqual(weightsFor(E['face-pull'], kit), [1, 2, 3]);
});

test('every exercise names real alts and harder lifts', () => {
  for (const ex of Object.values(E)) {
    if (ex.alt) assert.ok(E[ex.alt], `${ex.id} alt ${ex.alt}`);
    if (ex.harder) assert.ok(E[ex.harder], `${ex.id} harder ${ex.harder}`);
    assert.ok(ex.muscles.length, ex.id);
  }
});

/** One lift of a day, as the gear leaves it. */
const fitOne = (it: {ex: string, weight: number, alt?: string}, has: typeof kit) => fitKit({ items: [{ reps: 10, high: 12, ...it }] }, has).items[0];

test('no EZ bar: the EZ lifts swap to dumbbell versions at a guessed weight', () => {
  const w = [{ ex: 'ez-rdl', sets: 3, low: 8, high: 12, reps: 10, weight: 85 }, { ex: 'ez-curl', sets: 3, low: 10, high: 12, reps: 11, weight: 45 }].map((it) => fitOne(it, { ...kit, ezbar: false }));
  assert.deepEqual(w.map((it) => [it.ex, it.weight, it.guess, it.swappedFrom]), [['rdl', 15, true, 'ez-rdl'], ['curl', 20, true, 'ez-curl']]);
});

test('no bench: bench press becomes a floor press, split squat a plain split squat, weight kept', () => {
  const w = [{ ex: 'db-bench', weight: 40 }, { ex: 'rfe-split-squat', weight: 25 }].map((it) => fitOne(it, { ...kit, bench: false }));
  assert.deepEqual(w.map((it) => [it.ex, it.weight]), [['floor-press', 40], ['split-squat', 25]]);
});

test('a slot can name its own first swap', () => {
  assert.equal(fitOne({ ex: 'leg-curl', weight: 20, alt: 'sl-rdl' }, { ...kit, legcurl: false }).ex, 'sl-rdl');
});

test('starting guess moving from dumbbells to the bar: about 90% of both dumbbells', () => {
  assert.equal(startFor(E['ez-floor-press'], kit, E['db-bench'], 52.5), 90);
  assert.equal(startFor(E['ez-row'], kit, E.row, 52.5), 75);
});

test('starting guesses for loads with no weight to carry over', () => {
  assert.equal(startFor(E['push-up'], kit, E.row, 40), 0);
  assert.equal(startFor(E['face-pull'], kit, E.row, 40), 1);
  assert.equal(startFor(E['ez-row'], kit, E['band-row'], 2), 40, 'from a band: the bar plus a 10 a side');
  assert.equal(startFor(E['ez-row'], kit, E['ez-curl'], 45), 45, 'bar to bar keeps the weight');
  assert.equal(startFor(E.rdl, kit, E['leg-curl'], 20), 15, 'from attachment plates: the lift\'s own start');
});

test('a slot\'s own swap is used only when the kit lacks the lift', () => {
  assert.equal(fitOne({ ex: 'leg-curl', weight: 20, alt: 'sl-rdl' }, { ...kit, legcurl: true }).ex, 'leg-curl');
});
