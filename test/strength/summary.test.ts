import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.ts';
import { nextMark, summarize } from '../../src/strength/summary.ts';
import { nextTime } from '../../src/strength/progression.ts';
import { summaryView } from '../../src/strength/render.ts';
import { finishLine } from '../../src/strength/words.ts';
import { workedSvg } from '../../src/strength/body-map.ts';
import { endWords } from '../../src/strength/still-ui.ts';

const w = { name: 'Test', items: [
  { ex: 'goblet-squat', sets: 2, low: 8, high: 12, reps: 12, weight: 35 },
  { ex: 'push-up', sets: 2, low: 8, high: 12, reps: 10, weight: 0 },
  { ex: 'curl', sets: 2, low: 8, high: 12, reps: 10, weight: 15 },
] };
const log = [
  { kind: 'warmup', ex: 'goblet-squat', reps: 8, weight: 15, rir: null },
  { kind: 'work', ex: 'goblet-squat', reps: 12, weight: 35, rir: 2 },
  { kind: 'work', ex: 'goblet-squat', reps: 12, weight: 35, rir: 2 },
  { kind: 'work', ex: 'push-up', reps: 10, weight: 0, rir: 1 },
  { kind: 'work', ex: 'push-up', reps: 9, weight: 0, rir: null },
];

test('summary: time, sets, reps, and what goes up next time', () => {
  const s = summarize(w, log, DEFAULT_KIT, { startedAt: 0, endedAt: 26.6 * 60000, setsPlanned: 6 });
  assert.equal(s.minutes, 27);
  assert.equal(s.setsDone, 4);
  assert.equal(s.reps, 43, 'warm-up reps not counted');
  assert.equal(s.upCount, 1);
  assert.equal(s.lifts[0].sets, '2 × 12, 12 at 35 lb dumbbell');
  assert.match(s.lifts[0].nextText, /Up next time: 35 lb dumbbell → 40 lb dumbbell/);
  assert.equal(s.lifts[1].sets, '2 × 10, 9 at bodyweight');
  assert.equal(s.lifts[1].rir, '1');
  assert.match(s.lifts[1].nextText, /Same weight.*aim for 10 reps$/);
  assert.equal(s.lifts[2].sets, 'not done');
  assert.equal(s.lifts[2].nextText, 'Not done this time');
});

test('a short workout still says at least 1 minute', () => {
  assert.equal(summarize(w, [], DEFAULT_KIT, { startedAt: 0, endedAt: 5000, setsPlanned: 6 }).minutes, 1);
});

/* ---------- the finish screen: what it says, and the mark for next time ---------- */

test('Q: What does next time bring? A mark and a word a lift, the same as the sentence says', () => {
  const s = summarize(w, log, DEFAULT_KIT, { startedAt: 0, endedAt: 60000, setsPlanned: 6 });
  assert.deepEqual(s.lifts.map((l) => l.mark), [{ to: 'up', word: '40 lb' }, { to: 'more', word: '1 rep' }, null]);
  const [goblet, , curl] = w.items;
  const ex = (it) => EXERCISES[it.ex];
  const mark = (it, sets, o = {}) => nextMark(nextTime({ ...it, ...o }, sets, DEFAULT_KIT), ex(it), sets);
  const did = (weight, ...reps) => reps.map((r) => ({ reps: r, weight, rir: 2 }));
  assert.deepEqual(mark(curl, did(15, 5, 5)), { to: 'down', word: '12.5 lb' }, 'every set short of the range: lighter, and it says how light');
  assert.deepEqual(mark(goblet, did(52.5, 12, 12)), { to: 'more', word: 'up to 20 reps' }, 'nothing heavier to go to');
  assert.deepEqual(mark(goblet, did(35, 12, 6)), { to: 'more', word: '2 reps' }, 'back to the bottom of the range');
});

test('Q: I stopped after a few sets. Does it say I finished, and are the lifts I did still on top?', () => {
  const sum = (rows, planned) => summaryView(summarize(w, rows, DEFAULT_KIT, { startedAt: 0, endedAt: 60000, setsPlanned: planned }));
  const early = sum(log, 6);
  assert.equal(early.title, 'Test, ended early');
  assert.deepEqual(early.facts, ['4 of 6 sets', '43 reps', '1 min']);
  assert.deepEqual(early.lifts.map((l) => l.name), ['Goblet squat', 'Push-up']);
  assert.equal(early.left, 'Not today: Dumbbell curl.', 'lifts picked on the body: no plan to go back to');
  const vm = (rows, n, o?) => summaryView(summarize(w, rows, DEFAULT_KIT, { startedAt: 0, endedAt: 60000, setsPlanned: n }), { dayId: 'u4b', ...o });
  const planned = (rows, n) => vm(rows, n).left;
  assert.equal(planned(log, 6), 'Not today: Dumbbell curl. It comes back with the next Test.');
  assert.equal(planned(log, 20), 'Not today: Dumbbell curl.');
  assert.deepEqual([vm(log, 6).still, vm(log, 20).still, vm([], 20).still], ['', 'Test is still to do.', ''], 'that is what the calendar does (didDay)');
  assert.equal(vm(log, 20, { due: { id: 'u4b', when: 'today or tomorrow' } }).still, 'Test is still to do, today or tomorrow.');
  assert.equal(vm(log, 20, { due: { id: 'l4b', when: 'tomorrow' } }).still, 'Test is still to do.', 'another day is next: its day is not this one\'s');
  assert.deepEqual([endWords({ setsDone: 3, setsTotal: 20 }, 'Incline and curls').sub, endWords({ setsDone: 12, setsTotal: 20 }, 'Incline and curls').sub, endWords({ setsDone: 3, setsTotal: 20 }).sub],
    ['3 of 20 sets done. Under half, so Incline and curls is still to do.', '12 of 20 sets done. The other 8 are skipped.', '3 of 20 sets done. The other 17 are skipped.']);
  const all = sum(log, 4);
  assert.deepEqual([all.title, all.facts[0]], ['Done for today', '4 sets'], 'one lift was skipped, so not the whole day');
  assert.equal(sum([], 6).title, 'Test, not started');
});

test('Q: Ten rows with each arm. Is that ten or twenty? The screen counts both arms and says so; what is saved stays a side', () => {
  const one = { name: 'Test', items: [{ ex: 'row', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }] };
  const sum = summarize(one, [1, 2].map((set) => ({ kind: 'work', ex: 'row', set, reps: 10, weight: 20, rir: 2 })), DEFAULT_KIT, { startedAt: 0, endedAt: 60000, setsPlanned: 2 });
  const vm = summaryView(sum);
  assert.equal(sum.reps, 20);
  assert.equal(vm.facts[1], '40 reps');
  assert.deepEqual([vm.lifts[0].reps, vm.lifts[0].each], ['2 × 10', 'each side']);
});

test('Q: Which parts of me did it work? What the lifts are for, what only helped, and nothing no lift lists', () => {
  const { worked } = summarize(w, log, DEFAULT_KIT, { startedAt: 0, endedAt: 60000, setsPlanned: 6 });
  assert.equal(worked.quads, 'main');
  assert.equal(worked.calves, undefined, 'no calf lift');
  assert.equal(worked.back, undefined);
  assert.equal(worked.biceps, undefined, 'the curl was not done');
  const did = Object.entries(worked).map(([m, how]) => [m, how]);
  for (const [m, how] of did) assert.ok([EXERCISES['goblet-squat'], EXERCISES['push-up']].some((ex) => ex[how === 'main' ? 'muscles' : 'also'].includes(m)), m);
  assert.ok(did.some(([, how]) => how === 'helped'));
  const [front, behind] = workedSvg({ quads: 'main', triceps: 'helped' }).split('</svg>').map((s) => [...s.matchAll(/data-tone="(full|some)"/g)].map((x) => x[1]));
  assert.deepEqual([front, behind], [['full'], ['some']], 'the calves are a shape of their own');
});

test('Q: I stopped halfway through a lift. Does it ask for a rep more?', () => {
  const rows = [{ kind: 'work', ex: 'push-up', reps: 10, weight: 0, rir: 2 }];
  const vm = (log2, n): [ReturnType<typeof summaryView>, string] => { const s = summarize(w, log2, DEFAULT_KIT, { startedAt: 0, endedAt: 60000, setsPlanned: n }); return [summaryView(s), finishLine(s)]; };
  const [half, said] = vm(rows, 6);
  assert.deepEqual([half.up, half.lifts[0].mark, half.lifts[0].next], ['Same weights next time', { to: 'same', word: 'same' }, 'Same weight next time']);
  assert.match(said, /\. Same weights next time\.$/);
  const [whole, all] = vm([...rows, ...rows], 2);
  assert.deepEqual([whole.up, whole.lifts[0].mark.word], ['Same weights next time, a rep more', '1 rep']);
  assert.match(all, /a rep more\.$/);
});
