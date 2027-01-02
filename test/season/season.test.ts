/**
 * Is the season simulator itself right? Lifters whose answer is known by hand, the study its fatigue is fitted to, and rules
 * broken on purpose: each must come out where it belongs, and nowhere when nothing is broken.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPO, copyWith, loadRules } from '../../tools/season/rules.ts';
import { season } from '../../tools/season/season.ts';
import { Body, draw, repsAt, tenFrom } from '../../tools/season/lifter.ts';
import { CHECKS, judge } from '../../tools/season/checks.ts';
import { NUMBERS, numbers } from '../../tools/season/numbers.ts';
import { PEOPLE } from '../../tools/season/people.ts';
import { TRIES } from '../../tools/season/tries.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const R = await loadRules();
const STEADY = { noise: false, misses: 'none', away: 0, badNights: 0, weekend: true, bonus: false, easy: false, early: false, told: false, leaves: null, taps: false, openedBefore: 3, does: 'asked', tells: 'honest', gain: 0.22, spare: 2.5 };
const lifted = (s, ex) => s.workouts.flatMap((w) => { const x = w.sets.filter((z) => z.ex === ex); return x.length ? [`${x[0].weight}x${x[0].asked}`] : []; });

test('someone who makes every rep asked and says two left climbs a rep a week and a step at the top, worked out by hand from the rule', async () => {
  const s = await season(R, draw('clockwork', STEADY), { set: (_body, step) => ({ reps: step.reps, spare: 2, says: 2 }) });
  assert.equal(s.workouts.length, 36);
  assert.deepEqual(lifted(s, 'db-bench'), ['20x10', '20x11', '20x12', '22.5x8', '22.5x9', '22.5x10', '22.5x11', '22.5x12', '25x8']);
  assert.deepEqual(lifted(s, 'close-press'), ['12.5x11', '12.5x12', '12.5x12', '15x10', '15x11', '15x12', '15x12', '17.5x10', '17.5x11'], 'a big step for the triceps: the top twice');
});

test('someone who never gets stronger ends near the weight that leaves them a few reps, not above what they can lift', async () => {
  const s = await season(R, draw('flat', { ...STEADY, gain: 0, spare: -2 }), {});
  assert.ok(Object.values<number>(s.truth.at(-1).strength).every((v, k) => Math.abs(v - Object.values<number>(s.truth[0].strength)[k]) < 1e-9), 'no gain means none');
  const bench = s.workouts.filter((w) => w.week >= 6).flatMap((w) => w.sets.filter((x) => x.ex === 'db-bench'));
  assert.ok(bench.every((x) => x.weight < 20), 'under the 20 lb that was too heavy');
});

test('someone who never opens the app has nothing counted for them', async () => {
  const s = await season(R, draw('gone', { ...STEADY, away: 70, awayFrom: 0 }));
  assert.equal(s.workouts.length, 0);
  assert.equal(s.after.workouts.done, 0);
  assert.equal(s.after.verdict.title, 'Not all the way');
});

test('the same seed is the same season, and another seed is another', async () => {
  const [a, b, c] = await Promise.all([5, 5, 6].map((n) => season(R, draw(n))));
  assert.deepEqual(a.workouts, b.workouts);
  assert.notDeepEqual(a.workouts, c.workouts);
});

test('three sets to failure lose reps as in Senna et al. 2009 (bench 10, 9.0, 7.1 after 2 minutes, 10, 9.7, 9.1 after 5), within one rep', () => {
  for (const [rest, want] of [[120, [10, 9, 7.1]], [300, [10, 9.7, 9.1]]] as const) {
    const body = new Body(draw('senna', { ...STEADY, spare: 0 }), R);
    body.wake(0);
    body.ten['db-bench'] = 24; // ten reps at 20 with the arms counted in
    const got = want.map((_, k) => { const reps = body.could('db-bench', 20, k * (rest + 30)); body.spend('db-bench', 0, k * (rest + 30)); return reps; });
    got.forEach((reps, k) => assert.ok(Math.abs(reps - want[k]) <= 1, `${rest} s, set ${k + 1}: ${reps.toFixed(1)} for ${want[k]}`));
  }
});

test('nine full sessions of one lift gain what the lifter was drawn to gain', () => {
  const body = new Body(draw('nine', STEADY, { transfer: 0 }), R);
  const before = body.start('curl');
  for (let w = 0; w < 9; w++) { body.wake(w * 7); for (let k = 0; k < 4; k++) body.spend('curl', 2, k * 150); body.rest(); }
  assert.ok(Math.abs(body.strength('curl') / before - 1.22) < 0.002, `${body.strength('curl') / before}`);
});

test('reps and loads turn into each other and back', () => {
  for (const reps of [5, 10, 17]) assert.ok(Math.abs(repsAt(tenFrom(reps, 25, 30), 25, 30) - reps) < 1e-9);
});

test('every number says where it comes from, and its low and high ends stand on both sides of it', () => {
  for (const [k, v] of Object.entries(NUMBERS)) {
    assert.ok(v.from && v.what, k);
    assert.ok(v.low < v.is && v.is < v.high, k);
  }
  assert.throws(() => numbers({ nope: 1 }), /nope/);
});

/** A rule broken on purpose: the check that must see it, and the lifters to look at. */
const P = 'src/strength/progression.ts';
const PLANTS: Record<string, { edits: [string, string, string][]; also?: [string, string, string][]; check: string; as: string }> = {
  'nothing ever goes up': { edits: [[P, 'const topAll = sets.every((s) => s.reps >= item.high);', 'const topAll = false;'], [P, 'if (up != null && !tooClose', 'if (false'], [P, 'if (!item.light && up != null', 'if (false']], check: 'not-up', as: 'leaves two' },
  'two steps at a time': { edits: [[P, ': nextWeight(ex, kit, from);', ': nextWeight(ex, kit, nextWeight(ex, kit, from) ?? from);']], check: 'jumped', as: 'ordinary' },
  'a missed range never comes down': { edits: [['src/strength/buddy-plan.ts', 'return Boolean(plan && !row.unsure && row.reps < plan.low);', 'return false;'], [P, 'if (half && lighter < from', 'if (false']], check: 'never-comes-down', as: 'starts too heavy' },
  'upper days may run together': { edits: [['src/strength/week-plan.ts', 'if (before !== null && (before - left[0]) % 2 === 0) return cell;', '']], check: 'piled-up', as: 'loses a week', also: [['src/strength/program.ts', 'by: [5, 6, 5, 6], ease', 'by: [6, 6, 6, 6], ease'], ['src/strength/program.ts', "days: ['u4a', 'l4a', 'u4b', 'l4b']", "days: ['u4a', 'u4b', 'l4a', 'l4b']"]] },
  'a workout counted in the week after': { edits: [['src/strength/finish-line.ts', 'const w = Math.floor(daysFrom(line.from, d) / 7);', 'const w = Math.floor(daysFrom(line.from, d) / 7) + 1;']], check: 'wrong-count', as: 'ordinary' },
  'done shown a day late': { edits: [['src/strength/week-plan.ts', "&& didDay(s) && liftDay(s.at) === day);", "&& didDay(s) && dayAt(liftDay(s.at), 1) === day);"]], check: 'wrong-day', as: 'ordinary' },
  'half the bench sets': { edits: [['src/strength/program.ts', "S('db-bench', 4, 8, 12, 20), S('row', 4, 8, 12, 20),\n    S('close-press'", "S('db-bench', 1, 8, 12, 20), S('row', 4, 8, 12, 20),\n    S('close-press'"]], check: 'few-sets', as: 'ordinary' },
};
/** Two seasons of one kind of lifter, judged. */
const judged = (rules, as) => Promise.all([0, 1].map(async (k) => {
  const { says, ...set } = PEOPLE[as];
  return judge(await season(rules, draw(`${as}-${k}`, set)), rules).hits;
}));
/** In how many of them a check caught something, and how many times in all. */
const seen = (hits, check) => ({ in: hits.filter((h) => h[check]?.length).length, times: hits.reduce((a, h) => a + (h[check]?.length ?? 0), 0) });
const whole: Loose = {}; // the rules as they are, once for each kind of lifter

for (const [name, plant] of Object.entries(PLANTS)) test(`broken on purpose, ${name}: "${plant.check}" sees it, over twice as often as without`, async () => {
  assert.ok(CHECKS.some((c) => c.id === plant.check));
  const was = seen(await (whole[plant.as] ??= judged(R, plant.as)), plant.check);
  const is = seen(await judged(await loadRules(copyWith([...plant.edits, ...(plant.also ?? [])])), plant.as), plant.check);
  assert.equal(is.in, 2, `seen in ${is.in} of 2 broken seasons`);
  assert.ok(is.times > 2 * was.times, `${is.times} times broken, ${was.times} as the rules are`);
});

test('rests twice as long show in the minutes a workout takes', async () => {
  const long = await loadRules(copyWith([['src/strength/planner.ts', 'ROUND_REST: 75', 'ROUND_REST: 150']]));
  const minutes = async (rules) => (await season(rules, draw('clock', STEADY), { line: { from: '2026-12-28', weeks: 3 } })).workouts.at(-4).minutes;
  const [was, is] = [await minutes(R), await minutes(long)];
  assert.ok(is - was >= 10 && is - was <= 16, `about eleven rests of 75 s more: ${was} to ${is} min`);
});

test('every try still fits the files it changes', () => {
  for (const [name, t] of Object.entries(TRIES)) { assert.ok(t.says, name); copyWith(madeUp(t.edits), REPO); }
});
