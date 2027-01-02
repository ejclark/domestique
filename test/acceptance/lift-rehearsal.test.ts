/**
 * What going through the whole first workout showed (tools/rehearse/first-lift.mts, Dec 25). Each is the lifter's question, and every
 * number is made up. Red on the version it was found on.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.ts';
import { Session } from '../../src/strength/session.ts';
import { RepCount, getInSec } from '../../src/strength/count.ts';
import { HurtAsk } from '../../src/strength/hurt-ask.ts';
import { DEFAULT_KIT } from '../../src/strength/library.ts';
import { memoryStorage } from '../../src/strength/store.ts';
import { readBody } from '../../src/strength/body-log.ts';
import { overWord } from '../../src/strength/buddy-ui.ts';

const S = { name: 'S', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }, { ex: 'curl', sets: 2, low: 10, high: 15, reps: 12, weight: 8 }] };
/** Named, as on the laptop, one whole set in and a quarter minute into the rest. */
async function rested(o = {}) {
  const g = gym({ workout: S, room: true, key: null, ...o });
  await g.wait(16);
  await g.say('coach ready');
  await g.wait(60);
  await g.say('coach done');
  await g.wait(14);
  return g;
}

test('Q: "End the workout here?" I say yes. Does it end?', async () => {
  const g = await rested();
  await g.say("coach, I'm done for the day");
  await g.wait(4);
  assert.equal(g.last(), 'End the workout here?');
  await g.say('yes');
  await g.wait(2);
  assert.equal(g.session.phase, 'done', 'it asked me, so my yes is for it');
});

test('Q: I followed the count, stopped at 3 of 10, put them down and said done. Is that ever kept as 10 without a question?', () => {
  const steps = [1, 2].map((set) => ({ kind: 'work', ex: 'db-bench', name: 'Bench', load: 'each', set, of: 2, reps: 10, weight: 20, low: 8, high: 12, rir: [1, 2], restSec: 90 }));
  const after = (reps) => { const s = new Session(steps); s.getIn = (x) => getInSec(x.ex); s.start(0); s.done((getInSec('db-bench') + reps * 4 + 5) * 1000); return s.quick; };
  assert.deepEqual([3, 5, 7].map(after), [true, true, true], 'the count had only got that far');
  assert.equal(after(10), false, 'a whole set is not questioned');
});

test('Q: I said a number, it was wrong, and I put it right. Which one is kept?', async () => {
  const kept = async (...lines) => { const g = await rested(); for (const l of lines) { await g.say(l); await g.wait(6); } const r = g.session.log.at(-1); return { reps: r.reps, rir: r.rir, weight: r.weight, next: g.session.next.weight }; };
  assert.equal((await kept('coach, got twelve', 'coach, I mean ten')).reps, 10);
  assert.equal((await kept('coach, got twelve', 'coach, sorry, ten reps')).reps, 10);
  assert.equal((await kept('coach, four left', 'coach, no, two left')).rir, 2);
  assert.equal((await kept('coach, I used twenty five', 'coach, no, I used fifteen')).weight, 15);
  assert.equal((await kept('coach, make it fifty', 'coach, no, make it fifteen')).next, 15);
});

test('Q: "Anything hurting?" I think for twelve seconds and say no. Does it go on?', async () => {
  const g = gym({ workout: S, room: true, key: null, hurt: new HurtAsk({ storage: memoryStorage(), workout: S, kit: DEFAULT_KIT, onClose: ({ go }) => g.b.hurtDone(go) }) });
  await g.wait(20);
  assert.match(g.all(), /Anything hurting/);
  await g.say('no');
  await g.wait(6);
  assert.match(g.all(), /ready/i, 'nothing else could be meant while that question stands alone on the screen');
});

test('Q: "Anything hurting?" and all I say is "ready". Does it hear me, and does it ever write down that nothing hurts?', async () => {
  const asked = async (...lines) => {
    const storage = memoryStorage();
    const hurt = new HurtAsk({ storage, workout: S, kit: DEFAULT_KIT, onClose: ({ go }) => g.b.hurtDone(go) });
    const g = gym({ workout: S, room: true, key: null, hurt });
    await g.wait(20);
    for (const l of lines) { await g.say(l); await g.wait(6); }
    return { open: hurt.open, kept: readBody(storage).hurt.length, said: g.all() };
  };
  const once = await asked('ready');
  assert.deepEqual([once.open, once.kept], [true, 0]);
  assert.match(once.said, /One thing first\. Anything hurting\? Say no, or where\./, 'asked once more');
  const twice = await asked('ready', "I'm ready");
  assert.deepEqual([twice.open, twice.kept], [false, 0], 'on we go, and the question stays open: no answer is kept');
  const no = await asked('ready', 'no');
  assert.deepEqual([no.open, no.kept], [false, 1], 'a no is an answer');
  const where = await asked('ready', 'my shoulder', 'ready');
  assert.equal(where.open, true, 'a part was named: when it hurts is asked until it is said');
  for (const other of ['are you ready to go', 'is dinner ready']) assert.deepEqual((({ open, said }) => [open, /One thing first/.test(said)])(await asked(other)), [true, false], 'said to somebody else');
});

test('Q: I say pause. Does everything wait, and go on from there when I say so?', async () => {
  const g = await rested();
  const left = () => g.session.view(g.now()).restLeftSec;
  const was = left();
  await g.say('coach, pause');
  await g.wait(120);
  assert.equal(g.session.phase, 'rest', 'no set starts while I am away');
  await g.say('coach, carry on');
  await g.wait(1);
  assert.ok(Math.abs(left() - was) <= 5, `the rest goes on where it was: ${was} s then, ${left()} now`);
  assert.equal(g.session.log.length, 1);
});

test('Q: I warmed up and said "that was easy". Is the answer about the lift I am on?', async () => {
  const g = gym({ workout: { name: 'S', items: [{ ex: 'bodyweight-squat', sets: 1, low: 10, high: 15, reps: 13, weight: 0 }, { ...S.items[0], weight: 40, warm: 12 }] }, warmup: true, room: true, key: null });
  await g.wait(16);
  for (let n = 0; n < 9 && g.session.log.at(-1)?.kind !== 'warmup'; n += 1) { await g.say(g.session.phase === 'set' ? 'coach done' : 'coach ready'); await g.wait(g.session.phase === 'set' ? 60 : 20); }
  await g.say('coach, that was easy');
  await g.wait(3);
  assert.equal(g.session.log.at(-1).kind, 'warmup');
  assert.doesNotMatch(g.last(), /no weight|as light as it goes/i, `that is about the squat, one lift ago: ${g.last()}`);
  assert.equal(g.session.log[0].rir, null, 'and it is not written on the squat');
});

test('Q: The count says 3 of 10 and I never answered. Are the reps I did taken away?', async () => {
  const kept = async (got, line = null, late = null) => {
    const g = gym({ workout: S, room: true, key: null });
    Object.assign(g.session, { getIn: () => 10, reached: () => got });
    await g.wait(16);
    await g.say('coach ready');
    await g.wait(25);
    await g.say('coach done');
    await g.wait(4);
    if (line) await g.say(line);
    await g.wait(30);
    if (late) { await g.say(late); await g.wait(4); }
    return [g.session.log[0].reps, g.session.log[0].unsure ?? false, /Did you get them all/.test(g.all()), /I'll put/.test(g.all())];
  };
  for (const got of [2, 3, 7]) assert.deepEqual(await kept(got), [10, true, true, false], `the count saw ${got}: someone faster than it did all ten, so "10?" until somebody has said`);
  assert.deepEqual(await kept(3, 'yes'), [10, false, true, false], 'their word goes');
  assert.deepEqual(await kept(3, 'coach, no, four'), [4, false, true, false]);
  assert.deepEqual(await kept(3, null, 'coach, I got 8'), [8, false, true, false], 'said later, it still puts it right');
});

test('Q: I stopped at 7 of 10, or it lost count, and I never answered. Is 10 kept behind my back?', async () => {
  const kept = async (got, { line = null, late = null, end = false }: { line?: any; late?: any; end?: boolean } = {}) => {
    const g = gym({ workout: S, room: true, key: null });
    Object.assign(g.session, { getIn: () => 10, reached: () => got });
    await g.wait(16);
    await g.say('coach ready');
    await g.wait(25);
    await g.say('coach done');
    await g.wait(4);
    if (line) await g.say(line);
    if (end) { await g.say("coach, I'm done for the day"); await g.wait(3); await g.say('yes'); }
    await g.wait(30);
    if (late) { await g.say(late); await g.wait(4); }
    return { row: g.session.log[0], all: g.all() };
  };
  for (const got of [7, 5, 0]) {
    const { row, all } = await kept(got);
    assert.deepEqual([row.reps, row.unsure], [10, true], `the count saw ${got}: 10 stays up as a question, "10?", until somebody has said`);
    assert.doesNotMatch(all, /I'll (keep|put) 10/, 'and it is not called done');
    assert.doesNotMatch(all, /How many more could you|How many were left|How hard was that/, 'and no second question about that set on top of it');
  }
  const yes = await kept(7, { line: 'yes' });
  assert.deepEqual([yes.row.reps, yes.row.unsure], [10, undefined], 'answered: nothing left to ask');
  const late = await kept(7, { late: 'coach, I got 8' });
  assert.deepEqual([late.row.reps, late.row.unsure], [8, undefined], 'and it can still be put right');
  const ended = await kept(7, { end: true });
  assert.deepEqual([ended.row.reps, ended.row.unsure], [10, true], `ending the workout before the answer hides nothing: ${ended.all.slice(-300)}`);
});

test('Q: It asks how many I got. Is my number written down, or does the next lift talk over it?', async () => {
  const stopped = async ({ sec, got = 1, lifts = 20 }) => {
    const g = gym({ workout: S, room: true, key: null });
    Object.assign(g.session, { getIn: () => 10, reached: () => got });
    for (const step of g.session.steps) step.restSec = sec;
    await g.wait(16);
    await g.say('coach ready');
    await g.wait(lifts);
    await g.say('coach done');
    for (let n = 0; n < 20 && !/Did you get them all/.test(g.all()); n += 1) await g.wait(1);
    await g.say('no');
    for (let n = 0; n < 20 && !/How many did you get/.test(g.all()); n += 1) await g.wait(1);
    return g;
  };
  for (const sec of [24, 30, 36, 45]) { // the next set's own lines come at another moment of the question each time
    const g = await stopped({ sec });
    const from = g.all().length;
    await g.wait(5);
    assert.doesNotMatch(g.all().slice(from), /seconds\.|Same again|10 reps/, `rest ${sec}: it waits for my number`);
    assert.equal(g.session.phase, 'rest', `rest ${sec}: and so does the next set`);
    await g.say('one');
    await g.wait(3);
    assert.equal(g.session.log[0].reps, 1, `rest ${sec}`);
  }
  const quiet = await stopped({ sec: 24, got: 6, lifts: 38 });
  await quiet.wait(60);
  assert.equal(quiet.session.log[0].reps, 6, 'I said they were not all there, so 10 is never kept: the count knows how far it got');
  assert.match(quiet.all(), /I'll put 6 reps for that set\./);
});

test('Q: I am faster than the count, and "did you get them all?" gets "three left". Is that kept as 4 of 10?', async () => {
  const kept = async (line = null) => {
    const g = gym({ workout: S, room: true, key: null });
    Object.assign(g.session, { getIn: () => 10, reached: () => 4 });
    await g.wait(16);
    await g.say('coach ready');
    await g.wait(38);
    await g.say('coach done');
    for (let n = 0; n < 20 && !/Did you get them all/.test(g.all()); n += 1) await g.wait(1);
    await g.wait(3); // it has finished asking
    await g.say('coach, three left');
    await g.wait(6);
    if (line) await g.say(line);
    await g.wait(40);
    const { reps, rir } = g.session.log[0];
    return [reps, rir, g.all().match(/Did you get them all/g).length];
  };
  assert.deepEqual(await kept('yes'), [10, 3, 2], 'that was no answer to the question, so it asks once more');
  assert.deepEqual(await kept('no, four'), [4, 3, 2]);
  assert.deepEqual(await kept(), [10, 3, 2], 'still silent: what was left is said of a set that was finished');
});

test('Q: I am faster than the count. Does it doubt every set?', () => {
  const steps = [1, 2, 3, 4].map((set) => ({ kind: 'work', ex: 'db-bench', name: 'Bench', load: 'each', set, of: 4, reps: 10, weight: 20, low: 8, high: 12, rir: [1, 2], restSec: 90 }));
  const s = new Session(steps);
  s.getIn = () => 10;
  let t = 0;
  s.start(t);
  const asked = [];
  for (let n = 0; n < 3; n += 1) { t += 40000; s.done(t); asked.push(s.quick); s.sure(true); if (s.next) s.go(t += 90000); }
  assert.deepEqual(asked, [true, true, false], 'two yeses, and it believes them for the day');
});

test('Q: I say pause at rep 4. When I carry on, am I still on 4?', () => {
  const c = new RepCount({ ex: 'db-bench', reps: 10 }, { now: 0, lead: 10 });
  const at = (10 + 4 * c.rep + 1) * 1000;
  assert.equal(c.view(at).n, 4);
  c.hold(at);
  assert.deepEqual([c.view(at + 600000).n, c.reached(at + 600000)], [4, 4], 'ten minutes at the door');
  c.goOn(at + 600000);
  assert.deepEqual([c.view(at + 600500).state, c.view(at + 600500).n], ['lead', 4], '3, 2, 1');
  assert.equal(c.view(at + 603000 + c.rep * 1000).n, 5);
  const early = new RepCount({ ex: 'db-bench', reps: 10 }, { now: 0, lead: 10 });
  early.hold(2000);
  early.goOn(62000);
  assert.equal(early.view(62000).left, 8, 'still getting in: the same seconds as before');
});

test('Q: I pause mid-set and talk to someone for ten minutes. Does it stay quiet, keep what I said, and give me the same set back?', async () => {
  const g = gym({ workout: S, room: true, key: null });
  await g.wait(16);
  await g.say('coach ready');
  await g.wait(20);
  await g.say('coach, pause the workout');
  await g.wait(5);
  assert.match(g.last(), /^Paused\. Say carry on\.$/);
  const n = g.spoken.length;
  await g.wait(600);
  assert.equal(g.spoken.length, n, 'not a word for ten minutes');
  await g.say('coach, the text is too small');
  await g.wait(12);
  assert.equal(g.session.asked, true, 'a remark is no reason to go on');
  await g.say('coach, ready');
  await g.wait(2);
  assert.deepEqual([g.session.phase, g.session.asked, g.session.log.length], ['set', false, 0]);
  assert.ok(g.session.awayMs >= 600000, 'and those minutes are nobody\'s');
  await g.wait(20);
  await g.say('coach, done');
  assert.equal(g.session.log.length, 1);
});

test('Q: I pause after the last set, or before the first. Does it end, or start, without me?', async () => {
  const g = gym({ workout: { name: 'S', items: [{ ...S.items[0], sets: 1 }] }, room: true, key: null });
  await g.wait(16);
  await g.say('coach, pause');
  await g.wait(30);
  assert.equal(g.session.phase, 'ready');
  await g.say('coach ready');
  await g.wait(50);
  await g.say('coach done');
  await g.wait(1);
  await g.say('coach, pause');
  await g.wait(120);
  assert.equal(g.session.phase, 'checkin');
  await g.say('coach, carry on');
  await g.wait(40);
  assert.equal(g.session.phase, 'done');
});

test('Q: "Did you get them all?" "No." Then I ask something else and forget the number. Is 10 kept all the same?', async () => {
  const stopped = async (after) => {
    const g = gym({ workout: S, room: true });
    g.session.getIn = (x) => getInSec(x.ex);
    await g.wait(16);
    await g.say('coach ready');
    await g.wait(getInSec('db-bench') + 7 * 4 + 3);
    await g.say('coach done');
    await g.wait(3);
    for (const line of after) { await g.say(line); await g.wait(3); }
    await g.wait(40);
    return g;
  };
  const no = await stopped(['no']);
  assert.match(no.all(), /How many did you get\?/);
  assert.equal(no.session.log[0].reps, no.session.got ?? 6, 'the count knows how far it got, and he said that it was not all');
  assert.ok(no.session.log[0].reps < 10);
  const late = await stopped(['no', 'coach, how long is left', '7']);
  assert.equal(late.session.log[0].reps, 7, 'the number still answers it after a question in between');
  assert.equal((await stopped([])).session.log[0].reps, 10, 'no answer at all: a slow count is no proof');
});

test('Q: I got all my squats, faster than the count, and said yes twice. Then I stop at 6 on the bench. Is 10 written down without a word?', () => {
  const lift = (ex) => [1, 2, 3].map((set) => ({ kind: 'work', ex, name: ex, load: 'each', set, of: 3, reps: 10, weight: 20, low: 8, high: 12, rir: [2, 3], restSec: 90 }));
  const s = new Session([...lift('goblet-squat'), ...lift('db-bench')]);
  Object.assign(s, { getIn: () => 10, reached: () => 4 }); // done is said while the count is at 4
  let t = 0;
  s.start(t);
  const asked = (answer) => {
    s.skipRest?.(t);
    if (s.phase === 'rest') s.tick(t += 200_000);
    if (s.phase !== 'set') s.go?.(t);
    assert.equal(s.phase, 'set');
    s.done(t += 28_000);
    const { quick } = s;
    if (quick) answer === 'yes' ? s.sure(true) : s.fix(s.log.length - 1, { reps: answer });
    return quick;
  };
  assert.deepEqual([asked('yes'), asked('yes'), asked('yes')], [true, true, false], 'the same lift: it has learned that I am quick, and leaves me alone');
  assert.deepEqual([asked(6), asked(6), asked(6)], [true, true, true], 'another lift: it asks again');
});

test('Q: I finished and forgot how to say so. Does the screen tell me the words?', async () => {
  const g = gym({ workout: S, room: true, key: null });
  await g.wait(16);
  await g.say('coach ready');
  assert.equal(overWord(g.b.view()), '', 'not while I lift');
  await g.wait(60);
  g.b.countedOut();
  await g.wait(8);
  assert.equal(overWord(g.b.view()), 'Say “done”');
  await g.say('coach done');
  await g.wait(1);
  assert.equal(overWord(g.b.view()), '', 'and it goes with the set');
});

test('Q: The coach asks "Did you get them all?" Does the screen ask me something else at the same time?', async () => {
  const g = gym({ workout: S, room: true, key: null });
  Object.assign(g.session, { getIn: () => 10, reached: () => 4 });
  await g.wait(16);
  await g.say('coach ready');
  await g.wait(20);
  await g.say('coach done');
  for (let n = 0; n < 20 && !/Did you get them all/.test(g.all()); n += 1) await g.wait(1);
  await g.wait(3);
  assert.equal(g.b.view().all, true, 'main.js puts the same question up');
  await g.say('yes');
  await g.wait(1);
  assert.equal(g.b.view().all, false, 'then how many more');
});

/** A guessed 10 on the easy day: done after `lifts` seconds, the count at `got`. */
async function stoppedShort({ lifts, got }) {
  const g = gym({ workout: { name: 'S', items: [{ ...S.items[0], guess: true }] }, room: true, key: null });
  Object.assign(g.session, { getIn: () => 10, reached: () => got });
  Object.assign(g.session.steps[0], { assume: true, guess: true });
  await g.wait(16);
  await g.say('coach ready');
  await g.wait(lifts);
  await g.say('coach done');
  return g;
}
const until = async (g, line, n = 30) => { for (let k = 0; k < n && !line.test(g.all()); k += 1) await g.wait(1); assert.match(g.all(), line); };

test('Q: "How many did you get?" Seven. And then I say three: I had three left. Are my seven still seven?', async () => {
  for (const [did, sec, got] of [['seven', 34, 5], ['one', 16, 1]] as const) { // stopped at seven, and at one (chaos 130098, 140018)
    const g = await stoppedShort({ lifts: sec, got });
    await until(g, /Did you get them all/);
    await g.wait(2);
    await g.say('coach, no');
    await until(g, /How many did you get/);
    await g.wait(3);
    await g.say(`coach, ${did}`, { settle: 0 }); // before the coach has said a word to it
    await g.say('coach, three');
    await g.wait(8);
    const { reps, rir } = g.session.log[0];
    assert.deepEqual([reps, rir], [{ seven: 7, one: 1 }[did], 3], did);
  }
});

test('Q: I said seven, but it was six. Can I still put it right?', async () => {
  const g = await stoppedShort({ lifts: 34, got: 5 });
  await until(g, /Did you get them all/);
  await g.wait(2);
  await g.say('coach, no');
  await until(g, /How many did you get/);
  await g.wait(3);
  await g.say('coach, seven');
  await g.wait(1);
  await g.say('coach, no, six');
  await g.wait(8);
  assert.equal(g.session.log[0].reps, 6);
});

test("Q: I said done, then I wasn't done, did one more, and it asks how many I got. I say one. Does it guess what I mean?", async () => {
  const again = async (...lines) => {
    const g = await stoppedShort({ lifts: 60, got: 10 });
    await g.wait(1);
    await g.say("coach, I wasn't done");
    await g.wait(8);
    await g.say('okay coach, done');
    await until(g, /How many did you get/);
    await g.wait(3);
    for (const l of lines) { await g.say(l); await g.wait(6); }
    return g;
  };
  const g = await again('coach, one');
  assert.match(g.all(), /How many in all\?/, 'one more, or one? It asks');
  assert.equal(g.session.log[0].rir, null, 'and never takes it for one left');
  const more = await again('coach, one', 'eleven');
  assert.equal(more.session.log[0].reps, 11);
  const one = await again('coach, one', 'coach, one');
  assert.equal(one.session.log[0].reps, 1, 'asked twice, one is one');
  assert.equal(one.session.log[0].rir, null);
  const left = await again('coach, one', 'coach, eleven', 'coach, two');
  assert.deepEqual([left.session.log[0].reps, left.session.log[0].rir], [11, 2], 'answered, so the next number is what was left');
  const quiet = await again('coach, eleven');
  assert.equal(quiet.session.log[0].reps, 11);
  assert.doesNotMatch(quiet.all(), /in all/, 'a number that can only be the count is not asked about');
});

test('Q: "One." And before it asks "How many in all?" I add: two left. Is the two ever the count, and does it still ask?', async () => {
  for (const line of ['coach, two', 'coach, two left']) {
    const g = await stoppedShort({ lifts: 60, got: 10 });
    await g.wait(1);
    await g.say("coach, I wasn't done");
    await g.wait(8);
    await g.say('okay coach, done');
    await until(g, /How many did you get/);
    await g.wait(3);
    await g.say('coach, one', { settle: 0 });
    await g.say(line, { settle: 0 });
    await until(g, /How many in all\?/);
    await g.wait(3);
    await g.say('eleven');
    await g.wait(4);
    assert.deepEqual([g.session.log[0].reps, g.session.log[0].rir], [11, 2], line);
  }
});

/** Done far sooner than ten reps take, then "end workout" before I have answered about the reps. */
const quick = async () => { const g = await stoppedShort({ lifts: 15, got: 3 }); await until(g, /Did you get them all/); await g.wait(2); await g.say('coach, end workout'); await g.wait(1); return g; };

test('Q: "End the workout here?" I am about to answer. Does it ask me something else first, so my yes could mean either?', async () => {
  const g = await stoppedShort({ lifts: 15, got: 3 });
  g.session.got = 3; // as far as the count on the screen had come
  await g.say('coach, end workout');
  await g.wait(20);
  assert.deepEqual(g.spoken.map((x) => x.text).filter((x) => x.endsWith('?')), ['End the workout here?'], 'one question at a time');
  await g.say('yes');
  await g.wait(2);
  assert.equal(g.session.phase, 'done');
  assert.deepEqual([g.session.log.at(-1).reps, g.session.log.at(-1).unsure], [10, true], 'and a set it counted to 3 is not called done because I left: the last screen asks');
});

test('Q: "End the workout here?" I say no. Does that no touch the set I just did?', async () => {
  const g = await quick();
  await g.say('no');
  await g.wait(1);
  assert.notEqual(g.session.phase, 'done');
  assert.doesNotMatch(g.all(), /How many did you get/, 'the no was about ending');
  await g.wait(4);
  assert.equal(g.last(), 'Did you get them all?', 'what it still wants to know, it asks again');
  await g.say('yes');
  await g.wait(2);
  assert.notEqual(g.session.phase, 'done', 'and this yes is about the set');
  assert.equal(g.session.log.at(-1).reps, 10);
});

test('Q: "End the workout here?" I never answered, and lift on. A yes ten minutes later is about what?', async () => {
  const g = await rested();
  await g.say('coach, end workout');
  await g.wait(45);
  await g.say('coach, yes');
  await g.wait(2);
  assert.notEqual(g.session.phase, 'done', 'not about a question from a set ago');
});

test('Q: The same, out loud: "yes", "yes" at the squats, then "coach done" after 6 on the bench. Does it ask, and is 6 what it keeps?', async () => {
  const lift = (ex, weight) => ({ ex, sets: 2, low: 8, high: 12, reps: 10, weight });
  const g = gym({ workout: { name: 'S', items: [lift('bodyweight-squat', 0), lift('db-bench', 20)] }, named: true, key: null });
  Object.assign(g.session, { getIn: () => 10, reached: () => 4 }); // done is said while the count is at 4
  await g.wait(16);
  for (const answer of ['yes', 'yes', 'no']) {
    for (let n = 0; n < 9 && g.session.phase !== 'set'; n += 1) { await g.say('coach ready'); await g.wait(12); }
    const from = g.now();
    await g.wait(28);
    await g.say('coach done');
    for (let n = 0; n < 25 && !/Did you get them all\?/.test(g.since(from).join(' ')); n += 1) await g.wait(1);
    assert.match(g.since(from).join(' '), /Did you get them all\?/, `${g.session.log.at(-1).ex}: it asks`);
    await g.say(answer);
    await g.wait(4);
  }
  await g.say('6');
  await g.wait(3);
  assert.deepEqual(g.session.log.map((x) => [x.ex, x.reps]), [['bodyweight-squat', 10], ['bodyweight-squat', 10], ['db-bench', 6]]);
});
