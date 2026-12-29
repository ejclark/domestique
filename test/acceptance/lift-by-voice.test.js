/**
 * After Start the phone lies untouched, so every control of a workout can be said. Each is,
 * in the words a person would use, to the coach as the phone runs it (tools/rehearse/by-voice.mjs). Red on 79bb82d: many rows had a line that
 * did nothing or something else, and "take a rep off" kept the set as one rep.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { all, at, tryLine, unlisted } from '../../tools/rehearse/by-voice.mjs';
import { gym } from '../strength/buddy-gym.js';
import { parseHeard } from '../../src/strength/heard.js';
import { poundsBy, repsBy } from '../../src/strength/by-steps.js';

test('Q: Can I do with a word whatever a button on the screen does? Every control, every way of saying it', async () => {
  const bad = (await all()).flatMap((r) => r.lines.filter((l) => !l.ok).map((l) => `${r.moment}, ${r.what}: "${l.line}" -> ${l.acts.join(',')} ${l.said}`));
  assert.deepEqual(bad, []);
});

test('Q: Was a button added that nobody can say?', () => assert.deepEqual(unlisted(), []));

test('Q: I say "one rep less". Is the set ever kept as one rep?', async () => {
  for (const [line, by] of [['one rep less', -1], ['take a rep off', -1], ['one less rep', -1], ['minus one', -1], ['add a rep', 1]]) {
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
  for (const line of ['I got eight', 'eight reps', 'I did 9']) {
    const from = g.now();
    await g.say(line);
    await g.wait(4);
    assert.ok(g.since(from).includes("That was a warm-up, so it isn't counted."), line);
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

test('Q: I called for help and got out. Does any word that starts a set wait until I say I am fine?', async () => {
  for (const line of ['ready', 'next set', 'on to the next set', 'go ahead', 'start', 'start it', 'begin', "let's go", 'skip', 'done']) {
    const { g } = await at('set');
    await g.say("help I'm stuck"); await g.wait(10);
    await g.say('I got four'); await g.wait(8);
    const { i } = g.session;
    for (let k = 0; k < 2; k += 1) { await g.say(line); await g.wait(4); }
    assert.ok(g.session.phase === 'rest' && g.session.i === i, `${line}: ${g.last()}`);
    assert.match(g.all(), /Say I.m fine first/, line);
    await g.say("I'm fine"); await g.wait(5); // its own words, given right back
    assert.equal(g.b.helped, false, `${line}, then "I'm fine": ${g.last()}`);
  }
});

test('Q: A weight has me with no set running, in a rest or before the first set. Does it ask after me, and hold the next set until I say I am fine?', async () => {
  const bad = [];
  for (const moment of ['ready', 'rest']) for (const cry of ["I'm stuck", "help I'm stuck", 'help', 'help me', "I'm pinned", "I'm trapped", 'get it off me', 'get this off me please']) for (const word of ['next set', 'start', 'ready', 'previous set']) {
    const { g } = await at(moment);
    await g.say(cry); await g.wait(8);
    const was = JSON.stringify([g.session.phase, g.session.i, g.session.log.map((r) => [r.reps, r.weight])]);
    if (!/Was that you\?/.test(g.last())) bad.push(`${moment}: "${cry}": ${g.last()}`);
    for (let k = 0; k < 2; k += 1) { await g.say(word); await g.wait(4); }
    if (JSON.stringify([g.session.phase, g.session.i, g.session.log.map((r) => [r.reps, r.weight])]) !== was) bad.push(`${moment}: "${cry}", then "${word}": ${g.session.phase}`);
    await g.say("I'm fine"); await g.wait(5);
    await g.say('ready'); await g.wait(4); await g.say('ready'); await g.wait(40);
    if (g.session.phase !== 'set') bad.push(`${moment}: "${cry}", fine again, "ready": still ${g.session.phase}, ${g.last()}`);
  }
  assert.deepEqual(bad, []);
  for (const moment of ['ready', 'rest']) { // "Was that you?" Yes
    const { g } = await at(moment);
    await g.say("I'm stuck"); await g.wait(8); await g.say('yes'); await g.wait(8);
    const { i, phase } = g.session;
    for (const word of ['ready', 'ready', 'next set', 'start']) { await g.say(word); await g.wait(4); }
    assert.ok(g.session.i === i && g.session.phase === phase, `${moment}, yes: ${g.last()}`);
    assert.match(g.last(), /Say I.m fine/, moment);
    await g.say("I'm fine"); await g.wait(6);
    for (let k = 0; k < 2 && g.session.phase !== 'set'; k += 1) { await g.say('ready'); await g.wait(6); }
    assert.equal(g.session.phase, 'set', `${moment}, fine again: ${g.last()}`);
  }
  for (const line of ["I'm stuck on what to eat tonight", "I got stuck in traffic", "it's stuck", 'help me pick a weight', 'the app is stuck', "I'm stuck at twenty pounds"]) { // no cry: nothing is held
    const { g } = await at('rest');
    await g.say(line); await g.wait(8);
    assert.equal(Boolean(g.b.helped), false, line);
  }
});

test('Q: I feel dizzy and it stopped. Does "start" or "begin" clear that? No', async () => {
  for (const line of ['start', 'start it', 'begin', 'next set', 'go ahead']) {
    const { g } = await at('set');
    await g.say('I feel dizzy'); await g.wait(15);
    assert.equal(g.b.paused?.why, 'unwell');
    await g.say(line); await g.wait(4);
    assert.equal(g.b.paused?.why, 'unwell', line);
  }
});

test('Q: Something hurts and it paused. Can any word begin a set, or take the last one off the list, before I say carry on?', async () => {
  const WORDS = ['start', 'begin', 'start the set', 'start my set', 'next set', 'the next set', 'on to the next set', 'go ahead', 'skip', 'I said the wrong thing', 'previous', 'previous set', 'back a set', 'go back to the last set', 'last screen', 'I hit the wrong button', 'go back', 'undo'];
  const HURT = { ready: ['my shoulder hurts', 'my knee hurts a bit', 'I feel dizzy'], rest: ['my shoulder hurts', 'I feel dizzy', 'something popped in my shoulder'] };
  const bad = [];
  for (const [moment, hurts] of Object.entries(HURT)) for (const hurt of hurts) for (const word of WORDS) {
    const { g } = await at(moment);
    await g.say(hurt); await g.wait(15);
    if (!g.b.paused) { bad.push(`${moment}: "${hurt}" didn't pause it`); break; }
    const was = JSON.stringify([g.session.phase, g.session.i, g.session.log.map((r) => [r.reps, r.weight])]);
    await g.say(word); await g.wait(5);
    if (JSON.stringify([g.session.phase, g.session.i, g.session.log.map((r) => [r.reps, r.weight])]) !== was) bad.push(`${moment}: "${hurt}", then "${word}": ${g.session.phase} ${g.last()}`);
  }
  assert.deepEqual(bad, []);
  const { g } = await at('rest'); // and the way on is still there
  await g.say('my shoulder hurts'); await g.wait(15); await g.say('carry on'); await g.wait(6);
  assert.equal(g.b.paused, null);
});

test('Q: I say it was me, in my own words. Does the next set wait, and is the set I had finished left as it was?', async () => {
  for (const yes of ['yes', 'that was me', 'it was me', 'yep that was me']) for (const moment of ['ready', 'rest']) {
    const { g } = await at(moment);
    const kept = () => JSON.stringify([g.session.log.map((r) => [r.reps, r.weight, r.rir ?? null, r.cut ?? null]), g.session.next?.weight ?? g.session.step?.weight]);
    const was = kept();
    await g.say("I'm stuck"); await g.wait(8); await g.say(yes); await g.wait(8);
    assert.equal(kept(), was, `${moment}, ${yes}: racking a weight is no failed rep`);
    const { i, phase } = g.session;
    for (const word of ['ready', 'ready', 'next set']) { await g.say(word); await g.wait(4); }
    assert.ok(g.session.i === i && g.session.phase === phase && g.b.helped, `${moment}, ${yes}: ${g.last()}`);
  }
});

test('Q: "Yeah, I failed the last one." Is that a rep that got away, and no call for help?', async () => {
  for (const line of ['yeah I failed the last one', 'I failed the last one']) {
    const { g } = await at('rest');
    await g.say(line); await g.wait(8);
    assert.equal(Boolean(g.b.helped), false, line);
  }
});

test('Q: I am fine, and say so my own way. Does it hear that? And only that', async () => {
  const held = async () => { const { g } = await at('rest'); await g.say("I'm stuck"); await g.wait(8); await g.say('yes'); await g.wait(8); return g; };
  for (const line of ["I'm fine now", "I'm okay now", 'all good now', "okay I'm fine", "I'm fine thank you", "I'm good to go", "I'm fine let's go", "yes but I'm fine now", "yes sorry I'm fine"]) { const g = await held(); await g.say(line); await g.wait(5); assert.equal(g.b.helped, false, line); }
  for (const line of ["I'm not fine", 'okay', "I'm fine but my shoulder hurts", 'not good', "I'm still stuck", 'ready']) { const g = await held(); await g.say(line); await g.wait(5); assert.equal(g.b.helped, true, line); }
  for (const line of ['just kidding', 'no I was joking']) { const { g } = await at('rest'); await g.say('get this off me'); await g.wait(8); await g.say(line); await g.wait(5); assert.ok(!g.b.wonder && !g.b.helped, line); }
});

test('Q: A weight is on me with no set running, and I say it another way. Does it ask?', async () => {
  for (const moment of ['ready', 'rest']) for (const cry of ["I'm pinned under the bar", "I'm stuck under this", "I'm stuck I'm stuck", 'stuck', 'pinned', 'take this off me', 'lift this off me', "I can't get up", "I can't get this off me", 'the bar is on my chest', "it's stuck on my chest"]) {
    const { g } = await at(moment);
    await g.say(cry); await g.wait(8);
    assert.match(g.last(), /Was that you\?/, `${moment}: ${cry}`);
  }
  for (const line of ["it's stuck", "it's on me", "I can't get it off", "I can't get up early", 'take this off the list', 'take this off', "I'm stuck at 20 pounds", 'the plates are stuck', "I'm stuck in a meeting tomorrow", 'get my mind off it', "I can't get this song off my mind"]) {
    const { g } = await at('rest');
    await g.say(line); await g.wait(8);
    assert.doesNotMatch(g.all(), /Was that you\?/, line);
  }
});
