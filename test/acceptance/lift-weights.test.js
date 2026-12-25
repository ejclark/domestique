/**
 * The first time through, nobody knows what the lifter can lift. They say it, like to a lifting partner: the weight
 * they are about to use, the reps they really got. The next set follows at once, and next time starts from there.
 * By voice and by buttons. Made-up numbers only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';
import { parseHeard } from '../../src/strength/heard.js';
import { EASY, resolveDay } from '../../src/strength/program.js';
import { DEFAULT_KIT as kit } from '../../src/strength/library.js';
import { buildSteps } from '../../src/strength/planner.js';
import { Session } from '../../src/strength/session.js';
import { followSet, nextLoads, takeLoad } from '../../src/strength/next-load.js';
import { nextForWorkout, liftUpdates } from '../../src/strength/progression.js';

const easy = resolveDay(EASY, { kit });
const again = (log) => resolveDay(EASY, { kit, lifts: liftUpdates(easy, nextForWorkout(easy, log, kit)) });
const item = (day, ex) => day.items.find((i) => i.ex === ex);

/** Walk on, answering plainly, until this lift is the one ahead (or on). */
async function toLift(g, ex) {
  for (let n = 0; n < 60; n++) {
    const s = g.session;
    if (s.phase === 'rest' && s.next.ex === ex) return;
    if (s.phase === 'ready') await g.say('ready');
    else if (s.phase === 'set') { await g.wait(20); await g.say('done'); }
    else if (s.pending !== null) { await g.wait(3); await g.say('two left'); }
    else await g.say('ready');
    await g.wait(1);
  }
  throw new Error(`never reached ${ex}`);
}
/** Through the next working set, with what they say after it. */
async function lift(g, ...lines) {
  const n = g.session.log.filter((r) => r.kind === 'work').length;
  for (let k = 0; k < 8 && g.session.log.filter((r) => r.kind === 'work').length === n; k++) {
    if (g.session.phase === 'rest') await g.say('ready');
    await g.wait(20);
    if (g.session.phase === 'set') await g.say('done');
    await g.wait(1);
  }
  for (const l of lines) { await g.wait(3); await g.say(l); await g.wait(2); }
  return g.session.log.findLast((r) => r.kind === 'work');
}

for (const key of [null, 'k']) {
  test(`Q: "I'll tell you what I'm lifting and what I got." All five lifts follow, and next time starts there (${key ? 'with' : 'no'} key)`, async () => {
    const g = gym({ workout: easy, warmup: true, key });
    await g.wait(12);
    await g.say("I'm going to lift 25");
    await g.wait(20);
    assert.match(g.all(), /^No weight on this one/m, 'a bodyweight lift');

    await toLift(g, 'db-bench');
    await g.wait(3);
    await g.say("I'm going to lift twenty five");
    await g.wait(6);
    assert.match(g.all(), /Bench press, 25 pounds each hand\. Warm up with 12\.5 pounds each hand\./, 'said back, and the warm-up follows it');
    let row = await lift(g, 'I did 8 of 10', 'two left');
    assert.deepEqual([row.ex, row.weight, row.reps, row.rir], ['db-bench', 25, 8, 2]);
    assert.deepEqual([g.session.next.weight, g.session.next.reps], [25, 8], 'the same again, not the plan’s ten');
    row = await lift(g, 'I could only do six, nothing left');
    assert.deepEqual([row.weight, row.reps, row.rir], [25, 6, 0]);
    assert.equal(g.session.next.weight, 22.5, 'under the range: a step down by itself');
    assert.match(g.last(), /22\.5 pounds/);
    row = await lift(g, 'got 8 of 10 with two left');
    assert.deepEqual([row.weight, row.reps], [22.5, 8]);

    for (const [ex, says, want] of [['row', 'going with 25', 25], ['incline-press', 'start me at 17.5', 17.5], ['curl', "I'm gonna use fifteen", 15]]) {
      await toLift(g, ex);
      await g.wait(3);
      await g.say(says);
      await g.wait(3);
      assert.equal(g.session.next.weight, want, ex);
      while (g.session.next?.ex === ex || g.session.step.ex === ex) {
        row = await lift(g, '10 reps with two left');
        assert.deepEqual([row.ex, row.weight, row.reps, row.rir], [ex, want, 10, 2]);
        if (g.session.phase === 'done' || g.session.next?.ex !== ex) break;
      }
    }
    await g.wait(30); // the last word, then it closes the workout itself
    assert.equal(g.session.phase, 'done');
    const next = again(g.session.log);
    assert.deepEqual(['db-bench', 'row', 'incline-press', 'curl'].map((ex) => [item(next, ex).weight, item(next, ex).guess]), [[22.5, false], [25, false], [17.5, false], [15, false]], 'the light ones too: his weight, not the plan’s');
  });
}

test('Q: "I say it late." Between the warm-up and the first set, or with the bar in my hands, it still counts for that set', async () => {
  const g = gym({ workout: easy, warmup: true, key: null });
  await toLift(g, 'db-bench');
  for (let n = 0; n < 3 && g.session.phase === 'rest'; n++) await g.say('ready');
  await g.wait(10);
  await g.say('done'); // the warm-up
  await g.wait(3);
  assert.equal(g.session.next.kind, 'work');
  await g.say('going with 25');
  await g.wait(3);
  assert.deepEqual([g.session.next.kind, g.session.next.weight], ['warmup', 17.5], 'one more step up: 8 is too light to lead to 25');
  assert.match(g.all(), /25 pounds each hand\. Warm up with 17\.5/);
  for (let n = 0; n < 8 && !(g.session.phase === 'rest' && g.session.next.kind === 'work'); n++) { await g.say(g.session.phase === 'set' ? 'done' : 'ready'); await g.wait(10); }
  assert.deepEqual([g.session.next.kind, g.session.next.weight], ['work', 25]);
  await g.say('ready');
  await g.say('ready'); // with rest left, the first only says it's set up
  await g.wait(1);
  await g.say("actually I'm using 22.5");
  await g.wait(1);
  assert.equal(g.session.step.weight, 22.5);
  const row = await lift(g, 'I used 20');
  assert.equal(row.weight, 20, 'and after it, what it really was');
  assert.equal(g.session.next.weight, 20);
});

test('Q: "Ten." Ten what? It asks, and never writes down a guess', async () => {
  const g = gym({ workout: easy, warmup: true, key: null });
  await toLift(g, 'incline-press');
  await g.wait(3);
  const before = JSON.stringify(g.session.log);
  await g.say("let's do 10");
  await g.wait(8);
  assert.match(g.all(), /^Pounds or reps\?$/m);
  assert.deepEqual([JSON.stringify(g.session.log), g.session.next.weight], [before, 15]);
  await g.say('pounds');
  await g.wait(3);
  assert.equal(g.session.next.weight, 10);
  await g.say('my weight is 185');
  await g.wait(3);
  assert.equal(g.session.next.weight, 10, 'no dumbbell weighs that');
});

test('Q: "It heard itself." The buddy naming a weight out loud never sets it', async () => {
  const g = gym({ workout: easy, warmup: true, key: null });
  await toLift(g, 'db-bench');
  await lift(g, '8 reps with two left');
  await g.say("what's the next weight down");
  await g.wait(5);
  assert.match(g.last(), /17\.5 pounds/);
  g.buddy.heard('17.5 pounds', 0.9, false);
  await g.wait(2);
  assert.equal(g.session.next.weight, 20);
});

test('Q: Buttons only: the weight and reps I put right are what the next set and next time follow', () => {
  const s = new Session(buildSteps(easy, { kit }));
  let t = Date.UTC(2026, 0, 5, 18);
  const real = { 'db-bench': [25, 8, 2], row: [20, 10, 2], 'incline-press': [17.5, 9, 2], curl: [10, 12, 2] };
  s.start(t);
  while (s.phase !== 'done') {
    if (s.phase === 'rest') { s.skipRest(); continue; }
    s.done((t += 40000));
    const row = s.log[s.pending] ?? null;
    if (!row) continue;
    const [weight, reps, rir] = real[row.ex] ?? [0, 13, 2];
    s.adjust({ reps, ...(row.set === 1 && weight && { weight }) });
    s.rir(rir, t);
    followSet(s, row, kit);
    if (s.next?.ex === row.ex) {
      assert.equal(s.next.weight, weight, `${row.ex}: the next set follows`);
      const loads = nextLoads(s, row, kit);
      if (weight) { assert.ok(loads.some((l) => l.on && l.weight === weight)); takeLoad(s, row, weight); }
    }
  }
  const next = again(s.log);
  for (const [ex, [weight]] of Object.entries(real)) assert.deepEqual([item(next, ex).weight, item(next, ex).guess], [weight, false], ex);
  assert.deepEqual(buildSteps(next, { kit }).filter((x) => x.kind === 'work' && x.ex === 'curl').map((x) => x.weight), [10, 10]);
});

test('Q: "I got 8, not 10, and I never said done." Said at the end of the set it ends the set with 8; counting out loud does not', async () => {
  const g = gym({ workout: easy, warmup: true, key: null });
  await g.wait(12);
  await toLift(g, 'db-bench');
  for (let n = 0; n < 9 && !(g.session.phase === 'set' && g.session.step.kind === 'work'); n++) { await g.say(g.session.phase === 'set' ? 'done' : 'ready'); await g.wait(12); }
  const sets = g.session.log.length;
  for (const count of ['eight', 'I did two']) { await g.say(count); await g.wait(1); }
  assert.equal(g.session.log.length, sets, 'still counting');
  await g.say('I could only do 8');
  const row = g.session.log.at(-1);
  assert.deepEqual([g.session.log.length, row.ex, row.reps], [sets + 1, 'db-bench', 8]);
  await g.wait(16);
  await g.say('one more maybe');
  await g.wait(4);
  await g.say("let's go with 15");
  await g.wait(6);
  assert.equal(g.session.next.weight, 15);
  assert.ok(g.session.next.reps > 8, 'a lighter weight, so more reps');
  assert.match(g.last(), /15 pounds each hand\. Aim for \d+/);
  assert.equal(g.session.log.at(-1).rir, 1, 'the coach asks "how many more did you have?", so "one more" answers it');
});

test('Q: "Why is it still saying Go, I just finished?" A call still being said when the set ends is cut', async () => {
  const g = gym({ workout: easy, warmup: true, key: null });
  await g.wait(12);
  await g.say('ready');
  await g.wait(1);
  let cuts = 0;
  const { buddy } = g;
  buddy.voice = { say() {}, cut: () => { cuts += 1; }, active: () => cuts === 0 };
  buddy.saying = { kind: 'cue', text: 'Go. Set 1 of 3.' };
  buddy.play(g.session.done(g.now()));
  assert.equal(cuts, 1);
  assert.doesNotMatch(String(buddy.saying?.text ?? ''), /^Go/);
});

test('Q: "That was light. Give me 35." On a starting guess his own number goes up on every set, by voice and on the buttons', async () => {
  const g = gym({ workout: easy, warmup: true, key: null });
  await g.wait(12);
  await toLift(g, 'db-bench');
  await lift(g, 'four left', 'make it 35');
  assert.equal(g.session.next.weight, 35);
  assert.match(g.last(), /35 pounds each hand\. Aim for 8\./);
  await lift(g, 'two left');
  assert.ok(nextLoads(g.session, g.session.log.at(-1), kit).some((o) => o.way === 'up'), 'a step up is there to tap again');
  await g.say('too light');
  await g.wait(12);
  await g.say('anyway');
  await g.wait(3);
  assert.ok(g.session.next.weight > 35, 'and to ask for again');
  await toLift(g, 'row');
  await lift(g, 'four left');
  assert.deepEqual(nextLoads(g.session, g.session.log.at(-1), kit).filter((o) => o.way === 'up'), [], 'a lift the day keeps light offers no step up');
  await g.say("let's go with 25");
  await g.wait(3);
  assert.equal(g.session.next.weight, 25, 'his own number still goes');
});

test('Q: "It was far too light all night. What happens next time?" A guess with 4 or more left on every set goes up a step', () => {
  const sets = (rir) => [1, 2, 3].map(() => ({ kind: 'work', ex: 'db-bench', reps: 10, weight: 20, rir }));
  const next = (rir) => nextForWorkout(easy, sets(rir), kit).find((n) => n.ex === 'db-bench');
  assert.deepEqual([next(4).action, next(4).weight], ['up', 22.5]);
  assert.deepEqual([next(2).action, next(2).weight, next(2).reps], ['hold', 20, 11]);
});

test('Q: "It started by itself." The end of its own line coming back off the TV, a bare "set", starts nothing', () => {
  assert.equal(parseHeard('set.'), null);
  for (const t of ["I'm set", 'all set', 'ready', "let's go"]) assert.equal(parseHeard(t)?.type, 'ready', t);
});

test('Q: "What do I set up while I rest?" Before the incline press it says to raise the bench, as the rest starts', async () => {
  const g = gym({ workout: easy, warmup: true, key: null });
  await g.wait(12);
  await toLift(g, 'incline-press');
  await g.wait(4);
  assert.match(g.all(), /Incline press next\. Bench: back pad to the 2nd notch up from flat, seat up one notch\. Get the second dumbbell and dial it to 15 pounds too\./);
});

test('Q: "That\'s 12." Said at the end of a set it is the reps, and never the weight', async () => {
  for (const t of ["that's 12", 'that was twelve', "okay, that's 12 reps", "that's 12 done"]) assert.equal(parseHeard(t)?.reps, 12, t);
  for (const t of ["that's 12 pounds", "that's 2", "that's one", "that's it", "that's 12 minutes", 'is that 12']) assert.equal(parseHeard(t)?.reps, undefined, t);
  assert.equal(parseHeard("that's 25")?.type, 'unclear', 'could be pounds: it asks');
  const g = gym({ workout: easy, warmup: true, key: null });
  await g.wait(12);
  await toLift(g, 'db-bench');
  for (let n = 0; n < 9 && !(g.session.phase === 'set' && g.session.step.kind === 'work'); n++) { await g.say(g.session.phase === 'set' ? 'done' : 'ready'); await g.wait(12); }
  const { weight } = g.session.step;
  await g.wait(20);
  await g.say("that's 12");
  const row = g.session.log.at(-1);
  assert.deepEqual([g.session.phase, row.ex, row.reps, row.weight], ['rest', 'db-bench', 12, weight]);
  assert.equal(g.session.next.weight, weight);
});
