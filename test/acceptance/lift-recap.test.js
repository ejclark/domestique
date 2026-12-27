/** W-strength: the end of a workout says what was done in pictures, and a day's list keeps even rows. All numbers made up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT_KIT as kit, EXERCISES } from '../../src/strength/library.js';
import { resolveDay } from '../../src/strength/program.js';
import { summarize } from '../../src/strength/summary.js';
import { liftLine, summaryView } from '../../src/strength/render.js';
import { lettersInTwo } from '../../src/strength/finish/scene-end.js';
import { tileName } from '../../src/strength/lift-tile.js';
import { tileWeight } from '../../src/strength/tile-weight.js';
import { nextWeight } from '../../src/strength/library.js';
import { moveFor } from '../../src/strength/technique.js';

const day = resolveDay('f3a', { kit });
const sets = (n, ...exs) => exs.flatMap((ex) => Array.from({ length: n }, (_, k) => { const it = day.items.find((i) => i.ex === ex); return { kind: 'work', ex, set: k + 1, reps: it.reps - k, weight: it.weight, rir: 2 }; }));
const over = (log, setsPlanned = log.length) => summaryView(summarize(day, log, kit, { startedAt: 0, endedAt: 18 * 60000, setsPlanned }), { dayId: 'f3a' });

test('Q: "What did I do today?" Two lifts of eight, the others skipped: every lift has its picture, and a skipped one says so and nothing more', () => {
  const vm = over(sets(2, 'split-squat', 'row'));
  assert.deepEqual(vm.menu.map((l) => l.id), day.items.map((it) => it.ex), 'the day’s own order, so it is the list they began with');
  assert.ok(vm.menu.every((l) => moveFor(l.id)), 'a picture each');
  assert.deepEqual(vm.menu.filter((l) => l.did).map((l) => [l.name, l.dose, l.load.weight]), [['Split squat', '10, 9', 10], ['One-arm dumbbell row', '10, 9', 20]]);
  for (const l of vm.menu.filter((x) => !x.did)) assert.deepEqual(Object.keys(l).sort(), ['brief', 'did', 'id', 'name', 'said'], 'no weight or reps it should have had');
  assert.equal(vm.title, 'Done for today');
  assert.doesNotMatch(JSON.stringify([vm.title, vm.menu, vm.still, vm.left]), /only|missed|fail|didn|incomplete/i);
});

test('Q: "And when I did it all?" The day is done, and nothing is dimmed. Stopped with sets left it says so; with nothing done there is no list of skipped lifts', () => {
  const all = over(day.items.flatMap((it) => sets(it.sets, it.ex)));
  assert.equal(all.title, 'Day A done');
  assert.ok(all.menu.every((l) => l.did));
  assert.equal(over(sets(2, 'split-squat'), 22).title, 'Day A, ended early');
  assert.deepEqual(over([], 22).menu, []);
});

test('Q: "Why is this row taller?" It isn’t: a tile has a word or two at most, and the whole note waits in the lift’s own sheet', () => {
  const swapped = resolveDay('f3b', { kit }).items.find((it) => it.swappedFrom), l = liftLine(swapped, kit);
  assert.match(l.note, /^instead of .* \(not in your kit\)/);
  assert.equal(l.brief, '');
  const it = { ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 20 };
  for (const o of [{ tempo: true }, { last: 'harder' }, { told: true }, { wasLight: true }, { last: 'up' }, { guess: true, like: 'incline-press' }, { swappedFrom: 'leg-curl' }]) {
    const { brief, note } = liftLine({ ...it, ...o }, kit, { markGuess: true });
    assert.ok(brief.length <= 17, `${brief} (${note})`);
  }
  const css = readFileSync(new URL('../../lift-recap.css', import.meta.url), 'utf8');
  assert.match(css, /\.st-tile-pic \{[^}]*aspect-ratio: 1/); assert.match(css, /\.st-plan \{ grid-auto-rows: 1fr/);
  assert.ok(Object.values(EXERCISES).length > 40);
});

test('a title is sized by the longer of its two lines', () => {
  assert.deepEqual(['Done for today', 'Thighs and calves done', 'Incline and curls, ended early'].map(lettersInTwo), [14, 11, 18]);
});

test('Q: "The title is pushed on three lines." The name on a tile is the short one the workout uses; the gear is in the drawing, and in the name only when a day has the same lift twice', () => {
  const all = Object.values(EXERCISES), name = (id, ...day) => tileName(EXERCISES[id], [id, ...day].map((x) => EXERCISES[x]));
  assert.deepEqual([name('rdl'), name('db-bench'), name('curl'), name('row'), name('db-squat')], ['Romanian deadlift', 'Bench press', 'Curl', 'One-arm row', 'Squat']);
  assert.deepEqual([name('rdl', 'ez-rdl'), name('ez-rdl', 'rdl'), name('rdl', 'curl')], ['Dumbbell RDL', 'EZ-bar RDL', 'Romanian deadlift']);
  assert.deepEqual([name('db-squat', 'bodyweight-squat'), name('split-squat', 'rfe-split-squat'), name('rfe-split-squat', 'split-squat')], ['Dumbbell squat', 'Split squat', 'Split squat, foot up']);
  for (const e of all) {
    assert.doesNotMatch(name(e.id), /dumbbell|\(/i, e.name);
    assert.ok(name(e.id).length <= 20, `${name(e.id)}: two lines at most (tools/e2e/lift-end.mjs reads them in Chrome)`);
  }
});

test('Q: "What is worth knowing about a lift I did?" That it beat last time, or fell short of the plan. Else its picture and its name are enough', () => {
  const log = [...sets(3, 'split-squat'), ...sets(2, 'row')], it = (ex) => day.items.find((i) => i.ex === ex);
  log.push(...[8, 5, 4].map((reps, k) => ({ kind: 'work', ex: 'db-bench', set: k + 1, reps, weight: it('db-bench').weight, rir: 0 })));
  const { menu } = summaryView(summarize(day, log, kit, { startedAt: 0, endedAt: 18 * 60000, setsPlanned: 22 }), { dayId: 'f3a', beat: { 'split-squat': { by: 'weight', more: 2.5 } } });
  const news = (id) => { const l = menu.find((x) => x.id === id); return [l.brief ?? '', Boolean(l.up)]; };
  assert.deepEqual([news('split-squat'), news('row'), news('db-bench')], [['+2.5 lb', true], ['2 of 3 sets', false], ['8, 5, 4 reps', false]]);
  const plain = summaryView(summarize(day, day.items.flatMap((i) => Array.from({ length: i.sets }, (_, k) => ({ kind: 'work', ex: i.ex, set: k + 1, reps: i.reps, weight: i.weight, rir: 2 }))), kit, { startedAt: 0, endedAt: 1, setsPlanned: 22 }));
  assert.ok(plain.menu.every((l) => !l.brief && l.dose && l.said), 'as planned: no word, and all of it a tap away');
});

test('Q: "I might actually be adjusting that." A tap on the weight, then a step at a time with what I own; a big step is said before it is taken, and small ones add up to a big one', () => {
  const it = { ex: 'row', weight: 20, sets: 3, low: 8, high: 12, reps: 10, last: 'hold' }, kept = [];
  let drawn = 0;
  const w = tileWeight({ save: (ex, lb) => { it.weight = lb; kept.push(lb); }, draw: () => { drawn += 1; } });
  const of = () => w.of(it, { kit, history: () => ({ best: { row: 20 } }) });
  assert.equal(of().open, false);
  of().toggle(); assert.deepEqual([of().open, w.open, drawn], [true, 'row', 1]);
  const [one, two] = [nextWeight(EXERCISES.row, kit, 20), nextWeight(EXERCISES.row, kit, nextWeight(EXERCISES.row, kit, 20))];
  of().up(); assert.deepEqual(kept, [one]);
  of().up(); assert.deepEqual([kept, of().ask], [[one], `${two} is a big step: + again`]);
  of().up(); assert.deepEqual([kept, of().ask], [[one, two], '']);
  of().down(); of().down(); of().down(); assert.ok(it.weight < 20, 'lighter is never asked about');
  of().toggle(); assert.equal(w.open, null);
  assert.equal(w.of({ ex: 'push-up', weight: 0 }, { kit }), null, 'nothing to set');
});
