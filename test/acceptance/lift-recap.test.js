/** W-strength: the end of a workout says what was done in pictures, and a day's list keeps even rows. All numbers made up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT_KIT as kit, EXERCISES } from '../../src/strength/library.js';
import { resolveDay } from '../../src/strength/program.js';
import { summarize } from '../../src/strength/summary.js';
import { liftLine, summaryView } from '../../src/strength/render.js';
import { lettersInTwo } from '../../src/strength/finish/scene-end.js';
import { moveFor } from '../../src/strength/technique.js';

const day = resolveDay('f3a', { kit });
const sets = (n, ...exs) => exs.flatMap((ex) => Array.from({ length: n }, (_, k) => { const it = day.items.find((i) => i.ex === ex); return { kind: 'work', ex, set: k + 1, reps: it.reps - k, weight: it.weight, rir: 2 }; }));
const over = (log, setsPlanned = log.length) => summaryView(summarize(day, log, kit, { startedAt: 0, endedAt: 18 * 60000, setsPlanned }), { dayId: 'f3a' });

test('Q: "What did I do today?" Two lifts of eight, the others skipped: every lift has its picture, and a skipped one says so and nothing more', () => {
  const vm = over(sets(2, 'split-squat', 'row'));
  assert.deepEqual(vm.menu.map((l) => l.id), day.items.map((it) => it.ex), 'the day’s own order, so it is the list they began with');
  assert.ok(vm.menu.every((l) => moveFor(l.id)), 'a picture each');
  assert.deepEqual(vm.menu.filter((l) => l.did).map((l) => [l.name, l.dose, l.each, l.load.weight]), [['Split squat', '10, 9', 'each side', 10], ['One-arm dumbbell row', '10, 9', 'each side', 20]]);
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
