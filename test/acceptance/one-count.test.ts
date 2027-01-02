/**
 * "Done" and "ready" count the first time they are said, one short count follows, and nothing said moves a count that runs (Dec 30: fifteen
 * seconds after every "ready", a count begun again by "go"). Every sentence here is made up.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countedGym } from '../strength/counted-gym.ts';
import { dueWord, once } from '../../src/strength/due-word.ts';
import { RepCount } from '../../src/strength/count.ts';

const PAIR = { name: 'Day T', items: [{ ex: 'db-bench', sets: 3, low: 6, high: 10, reps: 6, weight: 20 }, { ex: 'row', sets: 3, low: 6, high: 12, reps: 6, weight: 20 }] };
const start = async (o = {}) => { const g = countedGym({ key: null, workout: PAIR, superset: true, ...o }); await g.wait(25); return g; };
const phase = (g) => `${g.session.phase}${g.session.i}`;
/** To the rest after set n, saying what is asked. */
const until = async (g, want) => { for (let k = 0; k < 400 && phase(g) !== want; k += 1) { if (g.session.phase === 'set' && g.count()?.view(g.now()).state === 'finished') { await g.wait(5); await g.say('done'); } else if (g.b.rest?.gate || g.session.phase === 'ready') { await g.say('ready'); } else await g.wait(1); } assert.equal(phase(g), want); };

test('Q: I say ready. How long until the first rep? One short count, and it is told to be under the weights first', async () => {
  const g = await start();
  assert.match(g.all(), /Get in place, weights up\. Say ready\./);
  await g.say('ready');
  await g.wait(12);
  assert.ok(g.first[0] >= 4 && g.first[0] <= 10, `${g.first[0]} s, with what the first set of all needs said`);
  await until(g, 'rest1');
  await until(g, 'rest2');
  await g.say('ready');
  await g.wait(12);
  assert.ok(g.first.at(-1) <= 7, `${g.first.at(-1)} s`);
});

test('ready with rest left goes at once: it is never asked for twice', async () => {
  const g = await start();
  await until(g, 'rest0');
  await g.wait(3);
  await g.say('ready');
  assert.equal(phase(g), 'set1');
});

test('"go" while they get in is now, and in a count that runs it does nothing', async () => {
  const c = new RepCount({ ex: 'db-bench', reps: 6 }, { now: 0 });
  assert.equal(c.go(2000), true);
  assert.equal(c.view(3000).state, 'follow');
  assert.equal(c.go(9000), false);
  assert.equal(c.view(9000).n, 1, 'and the reps stand');
  const lead = new RepCount({ ex: 'db-bench', reps: 6 }, { now: 0, lead: 3 });
  assert.equal(lead.go(500), false);
  assert.equal(lead.first, 3000);
  const g = await start();
  await g.say('ready');
  await g.wait(16);
  const { first } = g.count();
  for (const t of ['go', "let's go", 'come on', 'this is a lot of counting my friend', 'ready']) await g.say(t);
  assert.equal(g.count().first, first);
});

test('the coach talking moves the count only before its 3, 2, 1', () => {
  const c = new RepCount({ ex: 'db-bench', reps: 6 }, { now: 0, lead: 3 });
  c.wait(0);
  assert.equal(c.first, 3500);
  c.wait(1000);
  assert.equal(c.first, 3500);
});

test('no number is left out because they talk', async () => {
  const g = await start();
  await g.say('ready');
  await g.wait(9);
  await g.say('I am going to tell you a long story about my neighbour and the ladder now');
  await g.wait(25);
  assert.deepEqual(g.nums.filter((n) => n.startsWith('(')), []);
  assert.deepEqual(g.nums, ['Go.', '1.', '2.', '3.', '4.', '5.', '6.']);
});

test('one clock: the short move between two paired lifts has the getting in on it, and a rest ends on the first rep', async () => {
  const g = await start();
  await until(g, 'rest1');
  await until(g, 'rest2');
  const left = g.session.view(g.now()).restLeftSec;
  assert.equal(g.session.next.ex, 'row');
  assert.ok(left > 15, `${left}`);
  assert.equal(g.b.rest.gate, false);
  const at = g.now(), n = g.first.length;
  await g.wait(left + 4);
  assert.equal(phase(g), 'set3');
  assert.equal(g.first.length, n + 1);
  const rep = g.events.findLast((e) => e.type === 'go').at + g.first.at(-1) * 1000;
  assert.ok(Math.abs((rep - at) / 1000 - left) <= 2, `${(rep - at) / 1000} s, the clock said ${left}`);
});

test('a remark does not hold the rest: it starts when the clock says, and a new lift waits for "ready" however long', async () => {
  for (const left of [30, 13, 9, 5]) { // a story does: lift-between-sets.test.ts
    const g = await start();
    await until(g, 'rest1');
    await until(g, 'rest3');
    const end = g.session.restEnd;
    while (g.session.view(g.now()).toGoSec > left) await g.wait(0.25);
    await g.say('and then the ladder fell on the fence');
    for (let k = 0; k < 60 && g.session.phase === 'rest'; k += 1) await g.wait(1);
    assert.equal(phase(g), 'set4');
    assert.ok(g.session.restEnd - end <= 6000, `${left} s left: no more than the coach takes to finish its own line`);
  }
  const h = await start();
  await until(h, 'rest0');
  await h.wait(200);
  assert.equal(phase(h), 'rest0');
});

test('"done done" is done, and so is what is written for it once the count is through; before that it is nobody\'s word', async () => {
  for (const said of ['done done', 'yes I already said done', 'John']) {
    const g = await start();
    await g.say('ready');
    await g.wait(36);
    assert.equal(phase(g), 'set0');
    await g.say(said);
    assert.equal(phase(g), 'rest0', said);
  }
  const g = await start();
  await g.say('ready');
  await g.wait(14);
  await g.say('John');
  assert.equal(phase(g), 'set0');
});

test('"Rest now?" takes a yes', async () => {
  const g = await start();
  await g.say('ready');
  await g.wait(56);
  assert.match(g.all(), /Press Done|Say done|Rest now\?/);
  await g.say('yeah');
  assert.equal(phase(g), 'rest0');
});

test('"I told you I am ready" and "hurry up" start a lift that waits, and nothing else', async () => {
  for (const said of ['I told you I am ready', 'ready what are we waiting for', 'hurry up please', 'pretty']) {
    const g = await start();
    await until(g, 'rest0');
    await g.wait(4);
    await g.say(said);
    assert.equal(phase(g), 'set1', said);
  }
});

test('the words by themselves', () => {
  assert.equal(once('Done, done.'), 'done');
  assert.equal(once('done done done done'), 'done done done done', 'a song');
  assert.equal(once('stop stop'), 'stop stop');
  assert.equal(dueWord('John', { due: null }), null);
  assert.equal(dueWord('John', { due: 'ready' }), null);
  assert.equal(dueWord('I said I am not ready', { due: 'ready' }), null);
  assert.equal(dueWord('he said he was done with the car and then we drove all the way home to eat', { due: 'done' }), null);
  assert.equal(dueWord('yep', { due: 'done' }), null, 'nobody asked');
  assert.equal(dueWord('yep', { due: 'done', asked: true }), 'done');
  assert.equal(dueWord('', { due: 'done', asked: true }), null);
});

test('with others about, a song or a call says none of it for them', async () => {
  const g = await start({ room: true });
  await until(g, 'rest0');
  await g.wait(20);
  for (const line of ['pretty', 'come on', 'hurry up', 'John']) { await g.say(line); assert.equal(phase(g), 'rest0', line); }
});

test('stop still stops, in the count and in the middle of a story', async () => {
  const g = await start();
  await g.say('ready');
  await g.wait(12);
  await g.say('stop');
  await g.wait(1);
  assert.ok(g.session.stillFrom !== null);
});

test('"maybe two or three" is the lower of them, and "zero" counts in the middle of a story after the last set', async () => {
  const one = { name: 'S', items: [{ ex: 'curl', sets: 2, low: 6, high: 10, reps: 6, weight: 10 }] };
  const g = countedGym({ key: null, workout: one });
  await g.wait(20);
  await g.say('ready');
  await g.wait(36);
  await g.say('done');
  for (let k = 0; k < 40 && !/How many more/.test(g.last()); k += 1) await g.wait(1);
  await g.wait(4);
  await g.say('maybe two or three');
  await g.wait(2);
  assert.equal(g.session.log.at(-1).rir, 2);
  assert.match(g.last(), /2 left/);
  await until(g, 'checkin1');
  await g.wait(3);
  for (const t of ['and I would say', 'that there', 'zero']) await g.say(t, { settle: 0.1 });
  await g.wait(2);
  assert.equal(g.session.log.at(-1).rir, 0);
});

test('a remark about the coach is no question about the lift; a question still is', async () => {
  const { Asker } = await import('../../src/strength/ask-lift.ts');
  const a = new Asker();
  for (const t of ['my cat hides the screen, elbows tucked or not', 'the video repeats itself with elbows flared or not']) assert.equal(a.asks(t), false, t);
  for (const t of ['should my elbows be wide or not', 'how low do I go', 'my elbows go out wide is that right']) assert.equal(a.asks(t), true, t);
});

test('the word it waits for is taken in half a second; a sentence gets its time', async () => {
  const { Listener } = await import('../../src/talk-listen.ts');
  const got = [];
  let t = 0, timers = [], rec;
  class R { declare onstart?: () => void; start() { rec = this; this.onstart?.(); } abort() {} }
  const l = new Listener({ Recognition: R, onHeard: (x) => got.push([x, t]), onState() {}, brief: (x) => x === 'done', now: () => t, setTimer: (f, ms) => { const h = { f, at: t + ms }; timers.push(h); return h; }, clearTimer: (h) => { timers = timers.filter((x) => x !== h); } });
  const run = (to) => { for (;;) { const n = timers.filter((x) => x.at <= to).sort((a, b) => a.at - b.at)[0]; if (!n) break; timers = timers.filter((x) => x !== n); t = n.at; n.f(); } t = to; };
  const words = (text) => rec.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text, confidence: 0 }], { isFinal: false })] });
  l.start();
  words('done');
  run(3000);
  assert.deepEqual(got, [['done', 450]]);
  const h = got.length;
  rec.onend(); run(4000);
  words('done with the first'); run(5100);
  assert.equal(got.length, h, 'more is coming');
  run(8000);
  assert.equal(got.at(-1)[0], 'done with the first');
});

test('with others about, two of a word are one and three are a song', () => {
  assert.equal(once('done done', true), 'done');
  assert.equal(once('done done done', true), 'done done done');
  assert.equal(once('done done done'), 'done');
});

test('a line with "ready" or "done" in it that asks, waits or tells of something else starts and ends nothing', async () => {
  for (const t of ['I said I need more time to get ready', 'I said hold on I am getting ready', 'I said give me a minute to get ready', "let me say when I'm ready", 'I will say ready when I am set', 'when do I say ready', 'do I have to say ready', 'stop saying ready', 'my wife said dinner is ready', 'ready in a minute']) assert.equal(dueWord(t, { due: 'ready' }), null, t);
  for (const t of ['I will say when I am done', 'am I done already', 'I told you I was finished with that job years ago', 'he said he is done']) assert.equal(dueWord(t, { due: 'done' }), null, t);
  for (const t of ['I already said ready', 'yes I told you I am ready', 'ready so what are we waiting for', 'I have said ready about ten times', 'come on already', 'get on with it', 'what are you waiting for', 'ready already']) assert.equal(dueWord(t, { due: 'ready' }), 'ready', t);
  for (const t of ['you ask me if I am through and I have said done like ten times', 'I said done', "I've already told you I'm finished"]) assert.equal(dueWord(t, { due: 'done' }), 'done', t);
  const g = await start();
  await until(g, 'rest0');
  await g.say('I said I need more time to get ready');
  await g.wait(6);
  assert.equal(phase(g), 'rest0');
});

test('before each lift that goes over them it says where "ready" is said from; any other word keeps the time to get in', async () => {
  const two = { name: 'S', items: [{ ex: 'db-bench', sets: 1, low: 6, high: 10, reps: 6, weight: 20 }, { ex: 'incline-press', sets: 1, low: 6, high: 10, reps: 6, weight: 30 }] };
  for (const [word, least, most] of [['ready', 4, 9], ['good to go', 14, 22]]) {
    const g = countedGym({ key: null, workout: two });
    await g.wait(25);
    await until(g, 'rest0');
    await g.wait(35);
    assert.equal(g.all().match(/Get in place, weights up\. Say ready\./g).length, 2);
    await g.say(word);
    await g.wait(28);
    assert.ok(g.first.at(-1) >= least && g.first.at(-1) <= most, `${word}: ${g.first.at(-1)}`);
  }
});

test('something hurts, or "hold on": nothing starts over it', async () => {
  const curl = { name: 'S', items: [{ ex: 'curl', sets: 3, low: 6, high: 10, reps: 6, weight: 10 }] };
  for (const [line, sec] of [['ow my shoulder hurts', 90], ['hold on my phone is ringing', 20], ['just a sec', 20]] as const) {
    const g = countedGym({ key: null, workout: curl });
    await g.wait(20);
    await until(g, 'rest0');
    while (g.session.view(g.now()).toGoSec > 8) await g.wait(1);
    await g.say(line);
    await g.wait(sec);
    assert.equal(phase(g), 'rest0', line);
    await g.say('ready');
    assert.equal(phase(g), 'set1');
  }
});

test('with Claude in the talk, the rest waits for the answer, also in its last seconds', async () => {
  const curl = { name: 'S', items: [{ ex: 'curl', sets: 3, low: 6, high: 10, reps: 6, weight: 10 }] };
  const g = countedGym({ workout: curl, replyMs: 3000 });
  await g.wait(20);
  await until(g, 'rest0');
  while (g.session.view(g.now()).toGoSec > 6) await g.wait(1);
  await g.say('what do you think about doing these on the other bench');
  await g.wait(4);
  assert.equal(phase(g), 'rest0');
  assert.match(g.all(), /Fair enough/);
});

test('an open set ends on their word alone, and how many is said again when they talk over it', async () => {
  const open = { name: 'S', items: [{ ex: 'curl', sets: 2, low: 6, high: 10, reps: 6, weight: 10 }] };
  const g = countedGym({ key: null, workout: open });
  await g.wait(20);
  g.session.steps = g.session.steps.map((s) => ({ ...s, open: true, rir: [1, 2] }));
  await g.say('ready');
  await g.wait(40);
  await g.say('gone');
  assert.equal(phase(g), 'set0');
  const h = countedGym({ key: null, workout: open });
  await h.wait(20);
  await h.say('ready');
  await h.wait(0.5);
  await h.say('okay here goes nothing');
  await h.wait(6);
  assert.equal(h.all().match(/6 reps/g).length, 2);
});

test('a page that loads again in the short move keeps its one clock', async () => {
  const { Session } = await import('../../src/strength/session.ts');
  const g = await start();
  await until(g, 'rest1');
  await until(g, 'rest2');
  const back = Session.restore(JSON.parse(JSON.stringify(g.session.snapshot())), { now: g.now() + 1000, savedAt: g.now() });
  assert.equal(back.joined, g.session.joined);
  assert.ok(back.joined > 0);
});

test('Q: how many countdowns before a set? One, however long the rest is and whatever is on the bars', async () => {
  const lift = { ex: 'curl', sets: 3, low: 6, high: 12, reps: 6, weight: 15 };
  for (const heavy of [20, 30, 40]) { // a heavier press gives the longer rest
    const g = await start({ workout: { ...PAIR, items: [{ ...PAIR.items[0], ex: 'incline-press', weight: heavy }, lift] } });
    await until(g, 'rest2');
    await g.say('two left');
    assert.equal(g.session.waitsFor(), false);
    for (let k = 0; k < 200 && g.session.phase === 'rest'; k += 1) await g.wait(0.5);
    const over = (g.session.restEnd - g.now()) / 1000, { left } = g.count().view(g.now());
    assert.ok(Math.abs(over - left) <= 2, `${heavy}: the rest had ${over} s to go on its clock, and the count begins at ${left}`);
  }
});
