/**
 * Hands-free from Start to the end, by someone who always stops a rep or two from failure (Dec 24): one short check before,
 * nothing to answer between sets, a word only when it was off, one question after. Made-up numbers only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.ts';
import { DEFAULT_KIT as kit } from '../../src/strength/library.ts';
import { dayPlan, effortOf, goEasy } from '../../src/strength/build-up.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { asksAgain } from '../../src/strength/usual-ui.ts';
import { EASY } from '../../src/strength/program.ts';
import { isOffDay, parseHeard, usualIn } from '../../src/strength/heard.ts';
import { nextForWorkout } from '../../src/strength/progression.ts';
import { Session } from '../../src/strength/session.ts';

const NOW = new Date(2030, 0, 7, 8).getTime();
const S = (more = {}) => ({ days: 4, planAt: NOW, startAt: NOW, kit, lifts: {}, sessions: [], now: NOW, usual: null, ...more });

/** A laptop across the room: the coach is called by name, and the page lays the day out again around what it hears. */
async function room(state = {}) {
  const s = S(state);
  const seen = { usual: null, easy: false };
  const lay = (session) => { const w = dayPlan('u4a', s); session.steps = buildSteps(seen.easy ? goEasy(w) : w, { kit }); };
  const g = gym({ key: null, room: true, workout: dayPlan('u4a', s), check: (session) => ({
    asks: !s.usual,
    onUsual: (weights) => { s.usual = { at: NOW, weights }; seen.usual = weights; lay(session); },
    onEasy: () => { seen.easy = true; lay(session); },
    onEffort: () => null,
  }) });
  Object.assign(g, { seen, state: s });
  await g.wait(14);
  return g as typeof g & { seen: typeof seen; state: typeof s };
}
const bench = (g) => g.session.steps.filter((x) => x.ex === 'db-bench').map((x) => x.weight);

test('Q: "The laptop is across the room. Can I just tell it what I lift?" One question, one answer, and it starts there', async () => {
  const g = await room();
  assert.match(g.all(), /^What do you usually lift for ten reps\?/);
  assert.equal(g.session.phase, 'ready');
  await g.say('bench thirty five and rows forty'); // no name needed: nobody says that by accident
  await g.wait(14);
  assert.deepEqual(g.seen.usual, { 'db-bench': 35, row: 40 });
  assert.deepEqual([...new Set(bench(g))], [17.5, 25, 35]);
  assert.match(g.all(), /Flat dumbbell bench 35|bench press 35/i);
  await g.say('coach ready');
  assert.equal(g.session.phase, 'set');
});

test('Q: "Forty in each hand." I answered what it asked, so why would I say bench again?', async () => {
  for (const [line, lb] of [['forty in each hand', 40], ['forty each', 40], ['forties', 40], ['the forties', 40], ['forty a side', 40], ['about forty', 40], ['forty pounds', 40], ['I usually do around forty for ten', 40], ['thirty five or forty', 35], ['twenty two and a half', 22.5], ['twenty each', 20]] as const) {
    const g = await room();
    await g.say(line);
    await g.wait(14);
    assert.deepEqual(g.seen.usual, { 'db-bench': lb }, line);
    assert.equal(bench(g).at(-1), lb, line);
  }
});

test('Q: "Same as last time." There is no last time yet: it starts light, and says so', async () => {
  const g = await room();
  await g.say('same as last time');
  await g.wait(14);
  assert.deepEqual(g.seen.usual, null);
  assert.equal(bench(g).at(-1), 20);
  assert.doesNotMatch(g.all().split('\n').slice(1).join('\n'), /usually lift/, 'and it is not asked twice');
});

test('Q: "I said not sure last night. This morning I know." It asks again on another day, until a workout has settled it', () => {
  const [w, h] = [dayPlan('u4a', S()), 3600000];
  const not = { at: NOW, weights: {} };
  assert.equal(asksAgain(w, not, [], NOW + h), false, 'not twice in one morning');
  assert.equal(asksAgain(w, not, [], NOW + 14 * h), true);
  assert.equal(asksAgain(w, not, [{ at: NOW + h }], NOW + 14 * h), false, 'lifted since: the weights are known');
  assert.equal(asksAgain(w, { at: NOW, weights: { 'db-bench': 35 } }, [], NOW + 14 * h), false, 'already told');
});

for (const day of ['u4a', EASY]) {
  test(`Q: "It thinks I'm not sure, so I just say my bench." The warm-ups lead to the new number (${day})`, async () => {
    for (const line of ['bench forty', 'forty in each hand', 'forty each']) {
      const g = gym({ key: null, workout: dayPlan(day, S({ usual: { at: NOW, weights: {} } })), warmup: true });
      await g.wait(12);
      await g.say(line);
      await g.wait(8);
      assert.deepEqual([...new Set(bench(g))], [20, 30, 40], line);
      assert.equal(g.session.steps.find((x) => x.ex === 'db-bench').kind, 'warmup');
    }
  });
}

test('Q: "I stopped to think between two lifts." The second one counts too, with no name', async () => {
  const g = await room();
  await g.say('bench thirty five');
  await g.wait(12);
  await g.say('and rows forty');
  await g.wait(12);
  assert.deepEqual(g.seen.usual, { 'db-bench': 35, row: 40 });
  assert.deepEqual([...new Set(bench(g))], [17.5, 25, 35]);
});

test('Q: "Do I have to say how many were left every time?" Not a word needed: it counts as 1 to 2, and never as something I said', async () => {
  const g = await room({ usual: { at: NOW, weights: { 'db-bench': 35, row: 40 } } });
  await g.say('coach ready');
  const from = g.now();
  for (let n = 0; n < 5; n++) {
    await g.wait(45);
    await g.say('coach done');
    await g.wait(20);
    await g.say('coach ready');
    await g.wait(8);
    if (g.session.phase === 'rest') await g.say('coach ready');
  }
  assert.doesNotMatch(g.since(from).join(' '), /left in the tank/);
  const sets = g.session.log.filter((r) => r.kind === 'work');
  assert.ok(sets.length >= 2);
  assert.ok(sets.every((r) => r.rir === null && r.aim.join() === '1,2'), 'kept as where they always stop, not as an answer');
  assert.match(g.all(), /Leave 1 or 2 in the tank/);
});

test('Q: "That one was way off." A word about it is enough, either way', async () => {
  const usual = { at: NOW, weights: { 'db-bench': 35 } };
  for (const [words, rir, weight] of [['coach that was easy', 4, 40], ['coach that was zero', 0, 35]] as const) {
    const g = await room({ usual });
    await g.say('coach ready');
    while (g.session.log.every((r) => r.kind !== 'work')) {
      if (g.session.phase === 'rest') await g.say('coach ready');
      await g.wait(45);
      await g.say('coach done');
      await g.wait(3);
    }
    await g.say(words);
    await g.wait(6);
    assert.equal(g.session.log.at(-1).rir, rir, words);
    assert.equal(g.session.next.weight, weight, words);
  }
});

test('Q: "When does it go up?" Every rep of every set, whether I said anything or not; a set to failure holds it', () => {
  const day = dayPlan('u4a', S({ usual: { at: NOW, weights: { 'db-bench': 35 } } }));
  const it = day.items.find((x) => x.ex === 'db-bench');
  const next = (reps, rir) => nextForWorkout(day, reps.map((n) => ({ kind: 'work', ex: 'db-bench', reps: n, weight: 35, rir, aim: [1, 2] })), kit)[0];
  assert.deepEqual([next([12, 12, 12], null).weight, next([12, 12, 11], null).weight], [40, 35]);
  assert.equal(next([12, 12, 12], 0).weight, 35);
  assert.equal(next([12, 12, 12], 1).weight, 40, '1 left is where they always stop');
  assert.deepEqual(it.rir, [1, 2]);
});

test('Q: "I never said how close I go." Someone new keeps 2 to 3 and the question; a choice of their own wins', () => {
  assert.equal(effortOf({ effort: null, usual: null }), null);
  assert.equal(effortOf({ effort: null, usual: { weights: {} } }), null);
  assert.deepEqual(effortOf({ effort: null, usual: { weights: { row: 40 } } }), [1, 2]);
  assert.deepEqual(effortOf({ effort: [0, 1], usual: { weights: { row: 40 } } }), [0, 1]);
});

test('Q: "The easy day is light on purpose." Those sets never count as close to failure', () => {
  const row = dayPlan('easy', S({ usual: { at: NOW, weights: { row: 40, 'db-bench': 35 } } })).items.find((x) => x.ex === 'row');
  assert.deepEqual([row.assume, row.quiet], [undefined, true], 'and nobody asks about them');
});

test('Q: "Not my day." One phrase before the start: a set less, a rep further off, the same weights', async () => {
  const g = await room({ usual: { at: NOW, weights: { 'db-bench': 35 } }, ease: false });
  const before = g.session.steps.length;
  await g.say('coach I am tired today');
  await g.wait(3);
  assert.ok(g.session.steps.length < before);
  assert.deepEqual([bench(g).at(-1), g.session.steps.at(-1).rir], [35, [2, 3]]);
});

test('Q: "Will it get what I say?" Ways to say the same thing', () => {
  for (const t of ['bench 35, rows 40', '35 on bench and 40 on rows', 'I bench 35s and row 40s', 'bench thirty five row forty']) assert.deepEqual(usualIn(t), { 'db-bench': 35, row: 40 }, t);
  assert.deepEqual(usualIn('incline twenty five, hammer curls 12.5'), { 'incline-press': 25, 'hammer-curl': 12.5 });
  assert.deepEqual(usualIn('about 10 reps at 35 on the bench press'), { 'db-bench': 35 });
  for (const t of ['the bench is wobbly', 'forty', 'row your boat', 'three sets of ten']) assert.equal(usualIn(t), null, t);
  for (const [t, type] of [['that was easy', 'easy'], ['easy', 'easy'], ['too easy', 'heavier'], ["that's too light", 'heavier'], ['closer to failure', 'closer']]) assert.equal(parseHeard(t).type, type, t);
  for (const t of ['that was zero', 'zero', 'nothing left']) assert.equal(parseHeard(t).rir, 0, t);
  assert.deepEqual([isOffDay('go easy'), isOffDay("I'm a bit tired"), isOffDay('feeling great'), isOffDay('not great')], [true, true, false, true]);
});

test('Q: "It started me far too light on a lift I never told it about." The first set finds the weight, the same day', async () => {
  const usual = { at: NOW, weights: { 'db-bench': 35 } }; // nothing about rows
  for (const how of ['coach done got twenty', null]) {
    const g = await room({ usual });
    await g.say('coach ready');
    for (let n = 0; n < 40 && !(g.session.phase === 'set' && g.session.step.ex === 'row'); n++) {
      if (g.session.phase === 'set') { await g.wait(45); await g.say('coach done'); }
      await g.wait(20);
      if (g.session.phase === 'rest') await g.say('coach ready');
    }
    await g.wait(12);
    assert.match(g.since(0).join(' '), /This weight's a guess\. Go until 1 or 2 are left, then tell me your count\./);
    await g.wait(60);
    await g.say(how ?? 'coach done');
    await g.wait(26);
    if (!how) {
      assert.equal(g.session.next.weight, 20, 'nothing said, nothing known');
      assert.match(g.all(), /How many did you get\?/);
      await g.say('twenty');
      await g.wait(4);
    }
    assert.deepEqual([g.session.next.ex, g.session.next.weight, g.session.next.reps], ['row', 30, 10], String(how));
    assert.match(g.all(), /20\. Too light\. One dumbbell, 30 pounds next set\./);
  }
});

test('Q: "Did it ask because I was quick, or because I was still getting in place?" The seconds before the first rep don\'t count as lifting', () => {
  const steps = buildSteps(dayPlan('u4a', S({ usual: { at: NOW, weights: { 'db-bench': 35 } } })), { kit, warmup: false });
  for (const [getIn, sec, quick] of [[10, 18, true], [10, 30, true], [10, 50, false], [0, 18, false], [0, 9, true]] as const) {
    const s = new Session(steps);
    s.getIn = () => getIn; // the count on, or off
    s.start(0);
    s.tick(1);
    s.done(sec * 1000);
    assert.equal(s.view(sec * 1000).quick, quick, `${getIn} s to get in, done after ${sec}`);
  }
});
