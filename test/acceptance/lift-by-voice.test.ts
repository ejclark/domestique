/**
 * After Start the phone lies untouched, so every control of a workout can be said. Each is,
 * in the words a person would use, to the coach as the phone runs it (tools/rehearse/by-voice.mts). Red on 79bb82d: many rows had a line that
 * did nothing or something else, and "take a rep off" kept the set as one rep.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { all, at, tryLine, unlisted } from '../../tools/rehearse/by-voice.mts';
import { gym } from '../strength/buddy-gym.ts';
import { parseHeard } from '../../src/strength/heard.ts';
import { poundsBy, repsBy } from '../../src/strength/by-steps.ts';
import { finishLine } from '../../src/strength/words.ts';
import { resultLine } from '../../src/strength/finish/line.ts';

test('Q: Can I do with a word whatever a button on the screen does? Every control, every way of saying it', async () => {
  const bad = (await all()).flatMap((r) => r.lines.filter((l) => !l.ok).map((l) => `${r.moment}, ${r.what}: "${l.line}" -> ${l.acts.join(',')} ${l.said}`));
  assert.deepEqual(bad, []);
});

test('Q: Was a button added that nobody can say?', () => assert.deepEqual(unlisted(), []));

test('Q: I say "one rep less". Is the set ever kept as one rep?', async () => {
  for (const [line, by] of [['one rep less', -1], ['take a rep off', -1], ['one less rep', -1], ['minus one', -1], ['add a rep', 1]] as const) {
    const { g } = await at('rest');
    const { reps } = g.session.log.at(-1);
    await g.say(line);
    await g.wait(2);
    assert.equal(g.session.log.at(-1).reps, reps + by, line);
  }
});

test('Q: Five pounds means five pounds, up and down, before the first set and in a rest; back takes it back', async () => {
  for (const moment of ['ready', 'rest']) for (const [line, lb] of [['five pounds lighter', 20], ['go up five', 30], ['take ten pounds off', 15], ['bump it up five pounds', 30]]) {
    const { g } = await at(moment);
    const now = () => (g.session.phase === 'rest' ? g.session.next : g.session.step).weight;
    await g.say(line);
    await g.wait(2);
    if (g.limits.open) { await g.wait(5); await g.say('yes'); await g.wait(2); } // a big step up is asked about first
    assert.equal(now(), lb, `${moment}: ${line}`);
    await g.wait(8);
    await g.say('go back');
    await g.wait(2);
    assert.equal(now(), 25, `${moment}: ${line}, back`);
  }
});

test('what could be pounds or reps, or is somebody muttering in a set, changes neither', async () => {
  for (const t of ['5 less', '5 more', 'add 5', 'one more rep', '2 more', 'take 5', '5 pounds', 'drop it to 20', 'lower the weight to 15', 'go up to 30 pounds', 'down', 'up', 'one', 'take one']) {
    assert.equal(poundsBy(t), null, t);
    assert.ok(!['poundsby', 'repsby'].includes(parseHeard(t)?.type), t);
  }
  assert.equal(repsBy('one more'), null);
  assert.ok((await tryLine('set', 'another ten pounds', ({ before, after }) => before.next === after.next && after.phase === 'set')).ok);
  assert.ok((await tryLine('set', 'one less', ({ before, after }) => before.sets === after.sets && after.phase === 'set')).ok);
});

test('Q: "End the workout here?" I say not yet, or never mind. Is it still on? And "end it" ends it', async () => {
  for (const line of ['not yet', 'never mind', 'hold on']) assert.ok((await tryLine('ending', line, ({ after }) => !after.ending && after.phase === 'set')).ok, line);
  assert.ok((await tryLine('ending', 'end it', ({ after }) => after.phase === 'done')).ok);
});

test('Q: I tell it my reps after a warm-up. Does it take them for a weight, or for the set before?', async () => {
  const g = gym({ key: null, warmup: true, workout: { name: 'W', items: [{ ex: 'db-bench', sets: 2, low: 8, high: 12, reps: 10, weight: 50 }] } });
  await g.wait(20);
  await g.say('ready');
  await g.wait(45);
  await g.say('done');
  await g.wait(6);
  assert.equal(g.session.log.at(-1).kind, 'warmup');
  const weight = g.session.next.weight;
  for (const [line, reps] of [['I got eight', 8], ['eight reps', 8], ['I did 9', 9], ['14x', 14]] as const) {
    const from = g.now();
    await g.say(line);
    await g.wait(4);
    assert.ok(g.since(from).includes(`${reps} on the warm-up.`), line);
    assert.equal(g.session.log.at(-1).reps, reps, 'kept with the warm-up');
  }
  assert.equal(g.session.next.weight, weight);
});

/** What an independent reader broke (its lines, and what each did): none of them is about the button. */
const NOTHING = {
  rest: ['one down', "okay that's one down", 'two down', 'one up', 'up one', 'down five', 'turn it up', 'turn it down', 'bring it down', 'take it down', 'I want to lose ten pounds', 'I need to lose 20 pounds', 'one less next set', 'maybe one less next time', 'drop two reps next set', 'add one next time', 'add one more rep next set',
    'set the reps to 12', 'make the reps 8', 'I did it with one dumbbell', 'I did that with two dumbbells', 'I did it at 9', 'that set was at 8', 'that set was with one', 'I did it with one', 'I did it with 12', 'I did that one with ten', "that's five pounds lighter", 'I need to drop 10 pounds', 'I want to cut ten pounds', 'go ahead'],
  ready: ['one down', 'two down', 'turn it down', 'take it down', 'I need to lose 20 pounds'],
};
test('what is said beside the lifting changes no weight, no reps, and begins nothing', async () => {
  const same = ({ before, after }) => ['phase', 'i', 'sets', 'reps', 'weight', 'next'].every((k) => before[k] === after[k]);
  const bad = [];
  for (const [moment, lines] of Object.entries(NOTHING)) for (const line of lines) { const r = await tryLine(moment, line, same); if (!r.ok) bad.push(`${moment}: ${line} -> ${r.acts} ${r.said}`); }
  assert.deepEqual(bad, []);
});

test('a "to" that got lost makes no jump: "go up 30" is never 30 more, "down 20" never 20 less', async () => {
  for (const line of ['go up 30', 'up 30', 'go up 30 pounds', 'go down 20', 'down 20', 'drop it down 20']) {
    const { g } = await at('rest');
    await g.say(line); await g.wait(3);
    const w = g.session.next.weight;
    assert.ok(w >= 20 && w <= 30, `${line}: ${w}`);
  }
});

test('a workout is left out only when it is named; a word about a test or one set leaves it in', async () => {
  for (const line of ['that was a test', 'well that was a test', "that one doesn't count", "that doesn't count", 'throw it away']) assert.ok((await tryLine('wrap', line, ({ did }) => !did.includes('not:true'))).ok, line);
});

test('one line written twice by the phone is one step; "finish workout" written twice still waits for an answer', async () => {
  const twice = async (line) => { const { g } = await at('rest'); g.b.heard(line, 0.9, false); await g.wait(1); g.b.heard(line, 0.9, false); await g.wait(3); return g; };
  assert.equal((await twice('take a rep off')).session.log.at(-1).reps, 9);
  assert.equal((await twice('five pounds lighter')).session.next.weight, 20);
  assert.notEqual((await twice('finish workout')).session.phase, 'done');
});

test('Q: I said "five pounds lighter" once and the phone wrote it down twice, the second time seconds later. Did my weight drop twice? And when I do ask again?', async () => {
  const kept = async (first, again) => { const { g } = await at('rest'), was = g.session.next.weight; await g.say(first); await again(g); await g.wait(3); return was - g.session.next.weight; };
  assert.equal(await kept('five pounds lighter', (g) => g.say('five pounds lighter')), 5, 'the copy began before the change was made');
  assert.equal(await kept('five pounds lighter', async (g) => { await g.wait(0.5); await g.say('5 lb lighter'); }), 5, 'and spelled another way');
  assert.equal(await kept('five pounds lighter', async (g) => { await g.wait(4); g.b.heard('five pounds lighter', 0.9); }), 5, 'whole, with no word of it on the way: nobody said that');
  for (const sec of [1, 2, 6]) assert.equal(await kept('five pounds lighter', async (g) => { await g.wait(sec); await g.say('five pounds lighter'); }), 10, `asked again ${sec} s after it changed: that is two`);
  assert.equal(await kept('five pounds lighter', async (g) => { await g.wait(1); await g.say('go back'); g.b.heard('five pounds lighter', 0.9); }), 5, 'taken back, and asked anew');
  const { g } = await at('rest'), was = g.session.restEnd;
  await g.say('more time'); await g.say('more time');
  assert.equal(g.session.restEnd - was, 15000, 'nor more time twice');
});

test('Q: "Yeah, I failed the last one." Is that a rep that got away, and no call for help?', async () => {
  for (const line of ['yeah I failed the last one', 'I failed the last one']) {
    const { g } = await at('rest');
    await g.say(line); await g.wait(8);
    assert.equal(Boolean(g.b.helped), false, line);
  }
});


/** Ten reps done and a rest on, without a key: what a stranger's first workout is. */
const resting = async (weight = 15) => {
  const g = gym({ key: null, warmup: true, workout: { name: 'W', items: [{ ex: 'db-squat', sets: 2, low: 8, high: 12, reps: 10, weight }] } });
  await g.wait(20);
  await g.say('ready');
  await g.wait(40);
  await g.say('done');
  await g.wait(12);
  return g;
};

test('Q: I say "end workout" and it writes "in workout" or "and workout". Do I have to say it three times?', async () => {
  for (const line of ['in workout', 'and workout', 'an workout', 'n workout', 'send workout', 'in work out', 'end work out', 'end the work out']) {
    const g = await resting(), from = g.now();
    await g.say(line);
    await g.wait(3);
    assert.deepEqual(g.since(from).filter((x) => x.startsWith('End')), ['End the workout here?'], line);
    assert.equal(g.session.phase, 'rest', `${line}: it asks, and ends nothing`);
    await g.say('no');
    await g.wait(2);
    assert.equal(g.session.phase, 'rest', `${line}: no`);
  }
});

test('Q: I talk about a workout. Does it ask me to end mine?', async () => {
  for (const line of ['in the workout', 'and the workout', 'in workout mode', 'and workout clothes', 'it was in my workout', 'in this workout', 'good workout', 'and a workout', 'pre workout', 'in workout one', 'I had a hard workout', 'the next workout', 'on workout days', 'and my workout']) {
    const g = await resting(), from = g.now();
    await g.say(line);
    await g.wait(6);
    assert.ok(!g.all().includes('End the workout here?'), line);
    assert.equal(g.session.phase, 'rest', line);
    assert.ok(g.now() > from);
  }
});

test('Q: It asks "End the workout here?" and writes down "in workout" again. Does that end it?', async () => {
  const g = await resting();
  await g.say('end workout');
  await g.wait(6);
  await g.say('in workout');
  await g.wait(2);
  assert.equal(g.session.phase, 'rest', 'only the words themselves, said again, are a yes');
  await g.say('yes');
  await g.wait(1);
  assert.equal(g.session.phase, 'done');
});

test('Q: I stop after "make it" and begin again, "make it 15". Does it take it the first time?', async () => {
  for (const [first, whole, lb] of [['make it', 'make it 15', 15], ['make it', 'make it twenty pounds', 20], ['make', 'make it 15', 15], ['make it', '15 pounds', 15]] as const) {
    const g = await resting(25), from = g.now();
    await g.say(first);
    await g.wait(0.5);
    await g.say(whole);
    await g.wait(3);
    assert.equal(g.session.steps.findLast((s) => s.kind === 'work').weight, lb, `${first} / ${whole}: ${g.since(from).join(' | ')}`);
  }
  const g = await resting(25), from = g.now();
  await g.say('end');
  await g.wait(0.5);
  await g.say('end workout');
  await g.wait(3);
  assert.ok(g.since(from).includes('End the workout here?'), g.since(from).join(' | '));
});

test('Q: I change the weight and say "go back". Which one does it say I am back at?', async () => {
  const g = await resting(25);
  await g.say('make it 15');
  await g.wait(8);
  const sets = g.session.log.length, from = g.now();
  await g.say('go back');
  await g.wait(2);
  assert.equal(g.session.steps.findLast((s) => s.kind === 'work').weight, 25);
  assert.equal(g.session.log.length, sets, 'the warm-up stays done');
  assert.match(g.since(from).join(' '), /Back to 25 pounds each hand\./);
});

test('Q: I stop after a warm-up, only to try it out. Does it tell me nothing counted, in words and on the screen?', () => {
  const none = { setsDone: 0, minutes: 1, upCount: 0, downCount: 0, lifts: [] };
  assert.equal(finishLine(none), 'Nothing counted: no working sets.');
  assert.equal(resultLine(none), 'Nothing counted: no working sets.');
});

test('Q: Somebody beside me talks, or the coach does. Can that end my workout?', async () => {
  const g = gym({ key: null, room: true, warmup: true, workout: { name: 'W', items: [{ ex: 'db-squat', sets: 2, low: 8, high: 12, reps: 10, weight: 25 }] } });
  await g.wait(20);
  await g.say('ready');
  await g.wait(40);
  await g.say('done');
  await g.wait(12);
  for (const line of ['did you see the game last night', 'it was on at the gym', 'they lost again right', 'in workout', 'yes']) { await g.say(line); await g.wait(1); }
  assert.ok(!g.all().includes('End the workout here?'));
  assert.notEqual(g.session.phase, 'done');
  const own = await resting();
  own.b.reply('You have two lifts left in workout.');
  while (own.last() !== 'You have two lifts left in workout.') await own.wait(0.25);
  await own.wait(1);
  own.b.heard('in workout', 0.9, true);
  await own.wait(4);
  assert.ok(!own.all().includes('End the workout here?'), 'its own words off the speaker');
});

test('Q: I begin the same line again, and it is about something that hurts, or a number nobody should keep. Is it still treated as that?', async () => {
  const hurt = await resting(25), from = hurt.now();
  await hurt.say('my shoulder hurts');
  await hurt.wait(0.3);
  await hurt.say('my shoulder hurts two left');
  await hurt.wait(60);
  assert.equal(hurt.session.phase, 'rest', `it waits for me: ${hurt.since(from).join(' | ')}`);
  const g = await resting(25);
  await g.say('nine one four');
  await g.wait(0.3);
  await g.say('nine one four ten reps');
  await g.wait(4);
  assert.ok(!JSON.stringify(g.log.workouts).includes('nine one four ten reps'));
  const told = await resting(25), reps = told.session.log.at(-1).reps;
  await told.say('my brother said');
  await told.wait(0.3);
  await told.say('my brother said nine reps');
  await told.wait(4);
  assert.equal(told.session.log.at(-1).reps, reps, 'his reps, not mine');
  const dont = await resting(25), lifts = dont.session.steps.length;
  await dont.say('do not');
  await dont.wait(0.3);
  await dont.say('do not skip this lift');
  await dont.wait(4);
  assert.equal(dont.session.steps.length, lifts);
});

test('Q: Two lifts take turns and I take a weight back. Does it say of which lift?', async () => {
  const g = gym({ key: null, superset: true, workout: { name: 'W', items: [{ ex: 'db-squat', sets: 2, low: 8, high: 12, reps: 10, weight: 25 }, { ex: 'db-bench', sets: 2, low: 8, high: 12, reps: 10, weight: 40 }] } });
  await g.wait(20);
  await g.say('ready');
  await g.wait(50);
  await g.say('done');
  await g.wait(6);
  const other = g.session.next.ex === 'db-squat' ? ['bench', 30] : ['squat', 15];
  await g.say(`make the ${other[0]} ${other[1]}`);
  await g.wait(8);
  const from = g.now();
  await g.say('go back');
  await g.wait(2);
  assert.match(g.since(from).join(' '), /^Dumbbell \S+( press)?, back to \d+ pounds each hand\./);
});

test('the record keeps what the phone wrote, so the next mishearing can be found', async () => {
  const g = await resting();
  await g.say('in workout');
  await g.wait(2);
  assert.match(JSON.stringify(g.log.workouts), /"in workout"/);
});
