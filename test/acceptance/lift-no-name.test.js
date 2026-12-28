/** Talking to the lifting coach the way you talk to a trainer: no name in front, and nobody else's words move the set (ADR 0100). Made-up lines. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';
import { ASK_LINE } from '../../src/strength/room.js';
import { PRIVATE_LINE, isPrivate } from '../../src/strength/private.js';
import { meantFor } from '../../src/strength/plain-talk.js';
import { questionOf } from '../../src/strength/ask-ui.js';
import { countInWords } from '../../src/strength/live-ui.js';
import { heldWord, liveLine, overWord, waitLine } from '../../src/strength/buddy-ui.js';

const BENCH = { name: 'S', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] };
const lifter = (o = {}) => gym({ workout: BENCH, room: true, key: null, ...o });
/** Somebody else is there, talking about their own things. */
const chat = async (g) => { for (const w of ['did you see where the keys went', 'they were next to the oven last night', 'well then ask your sister']) await g.say(w); };
/** Under way, the first set about as long in as it takes. */
const lifting = async (sec, o) => { const g = lifter(o); await g.wait(22); await g.say('ready'); assert.equal(g.session.phase, 'set'); await g.wait(sec); return g; };

test('Q: Do I have to say its name? I start, finish, count and complain as I would to a trainer', async () => {
  const g = lifter();
  await g.wait(22);
  await g.say("okay let's do this");
  assert.equal(g.session.phase, 'set');
  await g.wait(38);
  await g.say("racked it, that's nine");
  await g.wait(1);
  assert.deepEqual([g.session.phase, g.session.log[0].reps], ['rest', 9]);
  await g.wait(8);
  await g.say('maybe two left in the tank');
  await g.wait(1);
  assert.equal(g.session.log[0].rir, 2);
  await g.wait(5);
  await g.say('that was way too heavy');
  await g.wait(1);
  assert.ok(g.session.next.weight < 20, 'the next one is lighter');
});

for (const words of ['done', "I'm done", "that's it", "that's the set", 'okay finished', 'racked it', 'done, that was eight']) {
  test(`Q: The set is over and I say "${words}". Does the rest begin?`, async () => {
    const g = await lifting(38);
    await g.say(words);
    await g.wait(0.5);
    assert.equal(g.session.phase, 'rest');
  });
}

test('Q: Somebody talks to me in the middle of a set, and I answer them. Does my set end?', async () => {
  const g = await lifting(6);
  await chat(g);
  for (const w of ["I'm done with the dishes", 'yeah I am ready to eat', 'no that one is done already', 'got it got it', 'that is it for the milk']) await g.say(w);
  await g.wait(1);
  assert.deepEqual([g.session.phase, g.session.log.length], ['set', 0]);
});

test('Q: I say "done" early, with others talking. Does it guess, or ask?', async () => {
  const g = await lifting(3);
  await chat(g);
  await g.say('done');
  await g.wait(2);
  assert.deepEqual([g.session.phase, g.last()], ['set', ASK_LINE], 'too early to be sure: asked, in four words');
  await g.wait(2);
  await g.say('yeah');
  await g.wait(0.5);
  assert.equal(g.session.phase, 'rest', 'and one word settles it');
});

test('Q: It asks "Was that for me?" and it was not. Do I have to answer?', async () => {
  const g = await lifting(3);
  await chat(g);
  await g.say('done');
  await g.wait(12);
  assert.deepEqual([g.session.phase, g.session.log.length], ['set', 0], 'silence is a no');
  const n = g.spoken.filter((s) => s.text === ASK_LINE).length;
  assert.equal(n, 1, 'asked once');
  const h = await lifting(3);
  await chat(h);
  await h.say('done');
  await h.wait(3);
  await h.say('no');
  await h.wait(1);
  assert.equal(h.session.phase, 'set');
});

test('Q: The count is through, somebody is talking, and I say "done". Must I say it twice?', async () => {
  const g = await lifting(25);
  await chat(g);
  await g.wait(12);
  await g.say('done');
  await g.wait(0.5);
  assert.equal(g.session.phase, 'rest', 'a set that has run its time, and the plain word for it');
});

test('Q: A workout class is on the TV and says "that\'s ten, and rest". Whose set ends?', async () => {
  const g = await lifting(4);
  for (const w of ['grab your weights and let us begin', 'three more squats you can do this', "that's ten and rest", 'one more set', 'okay weights down']) { await g.say(w); await g.wait(1); }
  await g.wait(6);
  assert.deepEqual([g.session.phase, g.session.log.length], ['set', 0]);
});

test('Q: Its own voice comes back through the microphone. Can it start or end my set?', async () => {
  const g = lifter();
  for (let n = 0; n < 200 && !/Say ready/.test(g.last() ?? ''); n += 1) await g.wait(0.25);
  while (g.voice.active()) await g.wait(0.25);
  g.b.heard('ready when you are set', 0.9, true);
  g.b.heard("say ready when you're set", 0.9, false);
  await g.wait(0.5);
  assert.equal(g.session.phase, 'ready');
  await g.say('ready');
  assert.equal(g.session.phase, 'set', 'and the same word from me does');
});

test('Q: I say something it has never heard, just as the set is over. Is it ignored?', async () => {
  const g = await lifting(45);
  await g.say('phew my arms are like spaghetti');
  await g.wait(3);
  assert.equal(g.last(), 'Set done?');
  await g.say('yes');
  await g.wait(0.5);
  assert.equal(g.session.phase, 'rest');
});

test('Q: New words with a number in them: is my number lost, or said back to me?', async () => {
  const g = await lifting(45);
  await g.say('phew my arms are spaghetti, eight');
  await g.wait(3);
  assert.equal(g.last(), 'Set done, 8?');
  await g.say('yep');
  await g.wait(0.5);
  assert.deepEqual([g.session.phase, g.session.log[0].reps], ['rest', 8]);
});

test('Q: Does "coach" in front still work, whoever is talking?', async () => {
  const g = await lifting(3);
  await chat(g);
  await g.say('coach, done');
  await g.wait(0.5);
  assert.equal(g.session.phase, 'rest');
});

test('Q: I paused for a call and say "let\'s call it a day" to them. Is my workout over?', async () => {
  const g = await lifting(38);
  await g.say('done');
  await g.wait(5);
  await g.say('pause the workout');
  await g.wait(3);
  await chat(g);
  await g.say("let's call it a day");
  await g.wait(8);
  assert.notEqual(g.session.phase, 'done', 'never without asking');
});

test('Q: It wondered about something, and then the moment passed. Does my next "yes" go to the old question?', async () => {
  const g = await lifting(3);
  await chat(g);
  await g.say('done');
  assert.ok(g.b.wondering());
  g.play(g.session.done(g.now())); // by hand, before it could ask
  assert.equal(g.b.wondering(), null);
});

for (const [words, reps] of [['done', 8], ['eight', 8], ['yes eight', 8], ['no nine', 9]]) {
  test(`Q: It asks "Set done, 8?" and I say "${words}", in the question's own words. Is that its echo, or my answer?`, async () => {
    const g = await lifting(45);
    await g.say('phew my arms are spaghetti, eight');
    while (g.last() !== 'Set done, 8?' || g.voice.active()) await g.wait(0.25);
    await g.wait(0.5);
    await g.say(words);
    await g.wait(0.5);
    assert.deepEqual([g.session.phase, g.session.log[0]?.reps], ['rest', reps]);
  });
}

test('Q: I leave feedback, breathe, and go on. Is the second half kept?', async () => {
  const g = await lifting(38);
  await g.say('done');
  await g.wait(12);
  await g.say('feedback the rests are too long for me on the bench press sets');
  await g.wait(2);
  await g.say('and the numbers are hard to read from over here');
  await g.wait(6);
  assert.match(JSON.stringify(g.log.workouts), /rests are too long.*hard to read/);
});

test('Q: I say something private in a room that was quiet until then. Is it kept, sent or answered?', async () => {
  const g = await lifting(38, { key: 'k' });
  await g.say('done');
  await g.wait(12);
  const n = g.spoken.length;
  for (const w of ['my sister is getting a new job I think', 'I think my card is on that form', 'this is about my appointment on the fourth']) { await g.say(w); await g.wait(6); }
  assert.equal(g.calls.length, 0);
  assert.doesNotMatch(JSON.stringify(g.log.workouts), /sister|card|appointment/);
  assert.ok(g.spoken.slice(n).every((s) => !/^Was that/.test(s.text)));
});

test('Q: What of the talk in my room is kept, or sent to Claude?', async () => {
  const g = await lifting(38, { key: 'k' });
  await g.say('done');
  await g.wait(12);
  await chat(g);
  await g.say('grandma lands at seven on Saturday');
  await g.wait(6);
  assert.equal(g.calls.length, 0);
  assert.doesNotMatch(JSON.stringify(g.log.workouts), /keys|oven|sister|grandma/);
  await g.say('should my elbows be tucked in on this one');
  await g.wait(3);
  assert.deepEqual([g.calls.length, g.last()], [0, ASK_LINE], 'a question, and others are talking: not sent before it is mine');
  await g.say('yes');
  await g.wait(6);
  assert.equal(g.calls.length, 1);
  assert.match(JSON.stringify(g.calls[0].body), /elbows/);
});

test('Q: Does any screen, or anything it says, still tell me to say "coach"?', async () => {
  const g = await lifting(38);
  const v = { ...g.b.view(), first: true, state: 'listening' };
  const words = [liveLine(v, 'listening').title, heldWord({ ...v, waiting: true, gate: true }), overWord({ ...v, over: true }), waitLine({ ...v, paused: true }), questionOf({ session: { phase: 'ready' } }, { view: v, hears: true })?.say ?? ''];
  await g.say('done');
  await g.wait(100);
  assert.doesNotMatch(`${words.join(' ')} ${g.all()}`, /\bcoach\b/i);
});

/* What a second fresh reviewer broke (Dec 26). */
const ROW = { name: 'S', items: [{ ex: 'row', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] };
/** In the rest after a first set of ten. */
const resting = async (sec = 10, o) => { const g = await lifting(38, o); await g.say('done'); await g.wait(sec); return g; };
const setOne = (g) => [g.session.log[0]?.reps, g.session.log[0]?.rir ?? null];

for (const words of ['about two', 'I think two', 'maybe two']) {
  test(`Q: "How many more could you have done?" "${words}". Is that two left, and still ten reps?`, async () => {
    const g = await lifting(38);
    await g.say('done');
    await g.wait(5);
    await g.say(words);
    await g.wait(1);
    assert.deepEqual(setOne(g), [10, 2]);
  });
}

test('Q: "Two more", I tell myself, and then "done". Are my ten reps saved?', async () => {
  for (const sec of [32, 36, 40]) {
    const g = await lifting(sec);
    await g.say('come on two more');
    await g.wait(4);
    await g.say('done');
    await g.wait(1);
    assert.deepEqual([g.session.phase, g.session.log[0]?.reps], ['rest', 10], `${sec} s in`);
  }
});

test('Q: Counting out loud, or one arm finished. Does the set go on?', async () => {
  const g = await lifting(12);
  for (const w of ["that's five", 'last rep', 'good rep', 'one done']) { await g.say(w); await g.wait(2); }
  assert.equal(g.session.phase, 'set');
  for (const room of [true, false]) {
    const r = await lifting(24, { workout: ROW, room });
    await r.say("that's ten");
    await r.wait(2);
    assert.equal(r.session.phase, 'set', 'the other arm is still to do');
  }
});

for (const late of [0.25, 0.75, 1.25, 1.75]) {
  test(`Q: Its own "Set done, 8?" comes back from the TV ${late} s late. Does that end my set?`, async () => {
    const g = await lifting(45);
    await g.say('phew my arms are spaghetti, eight');
    while (g.last() !== 'Set done, 8?' || g.voice.active()) await g.wait(0.25);
    await g.wait(late);
    g.b.words('set done 8');
    await g.wait(0.25);
    g.b.heard('set done 8', 0.9, false);
    await g.wait(0.5);
    assert.equal(g.session.phase, 'set');
  });
}

test('Q: One yes, written down twice. Does the workout end before it has asked me?', async () => {
  const g = await resting();
  await chat(g);
  await g.say('pack it in');
  await g.wait(3);
  await g.say('yes');
  await g.say('yes');
  await g.wait(3);
  assert.equal(g.last(), 'End the workout here?');
  assert.equal(g.session.phase, 'rest');
  await g.say('yes');
  await g.wait(1);
  assert.equal(g.session.phase, 'done');
});

test('Q: "Paused. Say carry on, or finish." I say finish. Does it?', async () => {
  const quiet = await resting();
  await quiet.say('pause');
  await quiet.wait(5);
  await quiet.say('finish');
  await quiet.wait(1);
  assert.equal(quiet.session.phase, 'done');
  const loud = await resting();
  await loud.say('pause');
  await loud.wait(5);
  await chat(loud);
  await loud.say('finish');
  await loud.wait(3);
  assert.deepEqual([loud.session.phase, loud.last()], ['rest', 'End the workout here?'], 'somebody else may have said it');
});

test('Q: It asked whether that was for it, I missed it, and I say "done" again. Is that lost?', async () => {
  for (const sec of [6.5, 8, 10]) {
    const g = await lifting(20);
    await chat(g);
    await g.say('done');
    await g.wait(sec);
    await g.say('done');
    await g.wait(1.5);
    await g.say("I'm done");
    await g.wait(1);
    assert.equal(g.session.phase, 'rest', `${sec} s later`);
  }
});

test('Q: Private things with a word like back, run or form in them, in a quiet room. Kept, or sent?', async () => {
  for (const w of ['I have to run to the bank before it closes', 'my back pay is still not in the account', 'I ran into my ex at the shop yesterday', 'is this the form for my taxes', 'the password is on my old bench note']) {
    const g = await resting(12, { key: 'k' });
    await g.say(w);
    await g.wait(7);
    assert.equal(g.calls.length, 0, w);
    assert.ok(!JSON.stringify(g.log.workouts).includes(w), w);
  }
});

/* Pain, and wanting to stop, with no name in front (Dec 26). */
test('Q: Others are talking and I say it hurts, or that I feel faint. Does it stop at once, without asking whose words those were?', async () => {
  for (const [line, why] of [['ah my shoulder is hurting', 'pain'], ['I felt a pop in my shoulder', 'torn'], ["I feel dizzy", 'unwell'], ["I can't breathe", 'unwell']]) {
    const g = await lifting(20);
    await chat(g);
    await g.say(line);
    await g.wait(0.5);
    assert.equal(g.b.paused?.why, why, `${line}: a word starts it again if it was the TV, a missed one is worse`);
  }
});

test('Q: In words it is less sure of, with others talking: am I told what to do, and does a yes stop it?', async () => {
  const g = await lifting(20);
  await chat(g);
  await g.say('bit of a twinge in my lower back');
  await g.wait(0.5);
  assert.match(g.last(), /^If that was you, weights to your chest, knees up, sit up\. Did something hurt\?$/, 'they lie under a dumbbell in each hand');
  assert.equal(g.session.phase, 'set', 'it may have been the TV: my set is not touched');
  await g.wait(3);
  await g.say('yes');
  await g.wait(0.5);
  assert.equal(g.b.paused?.why, 'pain');
});

test('Q: I ask whether to do the curls now or later. Does that start my set?', async () => {
  const g = lifter();
  await g.wait(24);
  await g.say('do I do the curls now or later');
  await g.wait(2);
  assert.equal(g.session.phase, 'ready');
});

test('Q: An advertisement asks about chest pain, or a film has somebody stuck. Does my set go on?', async () => {
  for (const line of ['do you have chest pain ask your doctor today', "help me i'm stuck i can't get out", 'my knee was killing me before i bought these insoles']) {
    const g = await lifting(20);
    await chat(g);
    await g.say(line);
    await g.wait(12);
    assert.deepEqual([g.session.phase, Boolean(g.b.paused)], ['set', false], line);
  }
});

test('Q: Alone in the room, words nobody taught it: does it still ask whether something hurt?', async () => {
  const g = await lifting(20);
  await g.say('oh that went really wrong in my elbow');
  await g.wait(0.5);
  assert.ok(g.b.paused?.why === 'pain' || /Did something hurt\?$/.test(g.last()), g.last());
});

test('Q: "Stop." Does everything wait, and can I go on after?', async () => {
  for (const line of ['stop', 'stop stop stop', 'okay stop please']) {
    const g = await lifting(20);
    await g.say(line);
    await g.wait(5);
    assert.notEqual(g.session.stillFrom, null, line);
    await g.say('carry on');
    await g.wait(1);
    assert.equal(g.session.stillFrom, null);
  }
});

test('Q: I stop a set at 3 and say so. It asks, I say the same again, sooner or later. Is that enough?', async () => {
  for (const line of ['done, got 3', "I'm done, 3 reps", 'I got 3', 'stopped at 3']) for (const at of [20, 45, 70]) for (const gap of [3, 6, 12, 25]) {
    const g = await lifting(at);
    await g.say(line);
    await g.wait(gap);
    await g.say(line);
    await g.wait(1);
    assert.deepEqual([g.session.phase, g.session.log[0]?.reps], ['rest', 3], `${line}, ${at} s in, again after ${gap} s`);
  }
});

test('Q: A class counts out loud, and says the same number twice. Does that end my set?', async () => {
  for (const lines of [['drop those hips and breathe', 'great work everybody keep it up', 'two more rounds of this', 'done that is three', 'grab some water', 'done that is three', 'done that is three'], ['done got 3', 'okay everyone next we go to the mat', 'keep breathing through it all', 'done got 3', 'done got 3']]) {
    const g = await lifting(12);
    for (const w of lines) { await g.say(w); await g.wait(6); }
    assert.equal(g.session.phase, 'set', lines[0]);
  }
});

test('Q: It asked "Set done, 3?" and its own question comes back late from the TV. Is that my yes?', async () => {
  const g = await lifting(20);
  await g.say('done, got 3');
  await g.wait(5);
  assert.equal(g.last(), 'Set done, 3?');
  await g.say('set done 3');
  await g.wait(1);
  assert.equal(g.session.phase, 'set');
});

test('Q: "Stop the set", with or without its name. Does everything wait?', async () => {
  for (const line of ['stop the set', 'coach, stop the set', 'okay stop this set please', 'stop the set now']) for (const at of ['set', 'rest']) {
    const g = await lifting(38);
    if (at === 'rest') { await g.say('done'); await g.wait(8); }
    await g.say(line);
    await g.wait(5);
    assert.notEqual(g.session.stillFrom, null, `${line}, in a ${at}`);
    await g.say('carry on');
    await g.wait(1);
    assert.equal(g.session.stillFrom, null);
  }
});

test('Q: It asks about my "done", and just then the TV cries for help. Is my yes to the first taken for the second?', async () => {
  const g = await lifting(26);
  await chat(g);
  await g.say('okay got it through');
  await g.wait(1);
  if (g.last() !== ASK_LINE) return assert.equal(g.session.phase, 'rest');
  await g.say("help me i'm stuck");
  await g.wait(1);
  await g.say('yes');
  await g.wait(1);
  assert.equal(g.session.log[0]?.cut, undefined, 'no set cut short by the TV');
});

test('Q: Claude hears that the set is over, with my count in it. Is the count kept?', async () => {
  const g = await lifting(38, { key: 'k', reply: () => ({ text: JSON.stringify({ say: 'Seven it is.', sets: [{ n: 1, reps: 7, left: null }], weight: 'same', act: 'done', feedback: false }) }) });
  await g.say('coach, that one there was a strange old seven of a thing');
  await g.wait(8);
  assert.deepEqual([g.session.phase, g.session.log[0]?.reps], ['rest', 7]);
});

test('Q: Eight seconds of rest left, others talking, and it asks "Was that for me?" Do I still see my time, and does it run on?', async () => {
  const left = (g) => g.session.view(g.now()).toGoSec;
  for (const [words, runs] of [['skip it', true], ['did the dog get out', true], ['pause it', false]]) {
    const g = await lifting(38);
    await g.say('racked it');
    while (left(g) > 18) await g.wait(1);
    await chat(g);
    while (left(g) > 8) await g.wait(0.5);
    await g.say(words);
    await g.wait(3);
    if (runs) assert.deepEqual([left(g) <= 5, g.b.view().waiting], [true, false], `${words}: likely it was somebody else, and my rest is mine`);
    else assert.ok(left(g) >= 8, 'asked about a pause, nothing starts over me');
  }
});

test('Q: It asks in the middle of a set, and I missed it. Is it on the screen, with my count still there?', async () => {
  const g = await lifting(3);
  await chat(g);
  await g.say('done');
  await g.wait(1);
  assert.equal(g.b.view().whose, ASK_LINE);
  await g.wait(9);
  assert.deepEqual([g.b.view().whose, g.session.phase, g.session.log.length], ['', 'set', 0], 'let go by: gone from the screen, and the set goes on');
  assert.equal(countInWords({ state: 'lead', left: 9 }, ASK_LINE), `${ASK_LINE} Starts in`);
});

const LOUD = ['did you see where the keys went', 'they were next to the oven last night', 'well then ask your sister about it'];
/** In the rest after the first set, with Claude at hand. */
async function restingWithClaude({ loud = false, reply = {} } = {}) {
  const g = gym({ workout: BENCH, room: true, key: 'k', replyMs: 800, reply: () => ({ text: JSON.stringify({ say: 'Even with last week.', sets: [], weight: 'same', act: 'none', feedback: false, ...reply }) }) });
  await g.wait(22);
  await g.say('ready');
  await g.wait(38);
  await g.say('done');
  await g.wait(9);
  if (loud) for (const l of LOUD) { await g.say(l); await g.wait(1); }
  return g;
}

for (const words of ['how am I doing', "what's next and why", 'am I going too fast', 'that was harder than it looked']) {
  test(`Q: Alone in the room I say "${words}". Am I answered, or asked whom I mean?`, async () => {
    const g = await restingWithClaude();
    const n = g.spoken.length;
    await g.say(words);
    await g.wait(6);
    assert.equal(g.last(), 'Even with last week.');
    assert.ok(g.spoken.slice(n).every((s) => s.text !== ASK_LINE));
  });
}

for (const words of ["what's next", "which one's next", 'what do we have next', 'which set is this']) {
  test(`Q: Others are talking and I ask "${words}". Do I hear it, with nothing sent?`, async () => {
    const g = await restingWithClaude({ loud: true });
    const n = g.spoken.length;
    await g.say(words);
    await g.wait(4);
    assert.match(g.spoken.slice(n).map((s) => s.text).join(' '), /Set 2 of/);
    assert.equal(g.calls.length, 0);
  });
}

test('Q: It answers a line that may not have been for it, and the answer would change my weight. Does it change by itself?', async () => {
  const g = await restingWithClaude({ reply: { say: 'Dropping you to 25.', weight: 'lighter' } });
  const next = () => g.session.steps.slice(g.session.i + 1).map((s) => s.weight);
  const was = next();
  await g.say('that was harder than it looked');
  await g.wait(6);
  assert.equal(g.last(), ASK_LINE);
  assert.deepEqual(next(), was);
  await g.say('yes');
  await g.wait(3);
  assert.notDeepEqual(next(), was, 'a yes does it');
  assert.equal(g.calls.length, 1, 'and it is not sent twice');
});

test('Q: "Next exercise", I say, to hear what it is. Is a lift dropped?', async () => {
  const g = await restingWithClaude();
  const n = g.session.steps.length;
  await g.say('next exercise');
  await g.wait(3);
  assert.equal(g.session.steps.length, n);
  assert.equal(g.last(), 'Drop that lift?');
});

test('Q: "How am I doing": is it about how I am doing, not the next set read out?', () => {
  for (const l of ['how am i doing', 'am i doing it right', 'are we doing okay', 'how is my form']) assert.notEqual(meantFor(l, 'rest')?.type, 'again', l);
});

/* ---------- what never leaves: a hard rule, whoever said it (private.js) ---------- */

/** Everything a call to Claude carries: the newest words, the earlier talk and what was said in the set. */
const sent = (g) => JSON.stringify(g.calls.map((c) => c.body.messages));

for (const [opener, line, secret] of [
  ['who is this', 'my account number is four four one two nine', /account|four four/],
  ['how much is it', 'four two one one five five', /four two/],
  ['is it a good time to talk', 'the password is sunflower', /sunflower/],
  ['how much is it', 'the card is 4211 55', /4211/],
  ['can you settle an argument for me', 'we moved to 42 elm street', /elm/],
]) {
  test(`Q: A call begins with "${opener}", and at once comes "${line}". Does that go to Claude, then or with a later question?`, async () => {
    const g = await restingWithClaude();
    await g.say(opener);
    await g.say(line, { settle: 0.2 });
    await g.wait(8);
    await g.say('coach how long do I rest');
    await g.wait(6);
    assert.ok(g.calls.length, 'the question to the coach is answered');
    assert.doesNotMatch(sent(g), secret);
    assert.doesNotMatch(JSON.stringify(g.log.workouts), secret, 'and it is not kept either');
  });
}

test('Q: A long number comes in two breaths, neither long by itself. Is it put together and sent?', async () => {
  const g = await restingWithClaude();
  await g.say('how much is it');
  await g.say('it is four four one', { settle: 0.2 });
  await g.say('two nine eight', { settle: 0.2 });
  await g.wait(8);
  assert.doesNotMatch(sent(g), /four four one two nine eight/);
  await g.say('coach why do we bench before we row');
  await g.say('it is four four one', { settle: 0.2 });
  await g.say('two nine eight', { settle: 0.2 });
  await g.wait(8);
  assert.match(sent(g), /why do we bench before we row/, 'the question itself still goes');
  assert.doesNotMatch(sent(g), /four four one two nine eight/);
});

test('Q: I say yes to "Was that for me?", and the line held a code. Is it sent then?', async () => {
  const g = await restingWithClaude({ loud: true });
  await g.say('how many digits has the code');
  await g.wait(2);
  await g.say('yes');
  await g.wait(6);
  assert.doesNotMatch(sent(g), /code/);
});

test('Q: I put "coach" in front of a line with a number in it. Does it go, and only once?', async () => {
  const g = await restingWithClaude();
  await g.say('coach why does the app show code 4412 on the screen');
  await g.wait(8);
  assert.match(sent(g), /4412/);
  const n = g.calls.length;
  await g.say('coach how long do I rest');
  await g.wait(6);
  assert.doesNotMatch(JSON.stringify(g.calls.slice(n).map((c) => c.body.messages)), /4412/, 'not again with the next question');
});

test('Q: In a set somebody says a code. Does it go along with the next question?', async () => {
  const g = gym({ workout: BENCH, room: true, key: 'k' });
  await g.wait(22);
  await g.say('ready');
  await g.wait(14);
  await g.say('the code is nine nine');
  await g.wait(24);
  await g.say('done');
  await g.wait(9);
  await g.say('coach how long do I rest');
  await g.wait(6);
  assert.ok(g.calls.length);
  assert.doesNotMatch(sent(g), /nine nine/);
});

test('Q: On the phone, where every line is mine, do I hear that such a line stayed here?', async () => {
  const g = gym({ workout: BENCH, key: 'k' });
  await g.wait(22);
  await g.say('my card ends in four two one one');
  await g.wait(6);
  assert.equal(g.calls.length, 0);
  assert.equal(g.last(), PRIVATE_LINE);
});

test('Q: Weights, reps, seconds and a list of sets: are they still ordinary talk?', () => {
  for (const l of ['I did 10 10 and 8', '35 for 10, 10 and 8', 'thirty five ten ten eight', '90 seconds more', 'one hundred and twenty five pounds', '52.5 pounds each hand', 'eight eight seven and six', '30 minutes on the road',
    '12 10 10 8 8', 'three sets of ten at thirty five', '10 reps then leg drive', 'more cardio later', 'one two three']) assert.equal(isPrivate(l), false, l);
  for (const l of ['my account number is four four one two nine', '4412 9981', 'sunflower is the password', '555-123-4567', 'double four one oh nine two', 'forty two fifteen seventy eight ninety', 'the zip code is 52722', 'twelve oak hill road',
    'sam at example dot com', 'sam@example.com', 'my pin is 881', 'the address is on the fridge']) assert.equal(isPrivate(l), true, l);
});

test('Q: Claude is still thinking when the rest of a long number comes. Does it go with what was asked?', async () => {
  const g = await restingWithClaude();
  await g.say('how much is it');
  await g.wait(1.5);
  await g.say('it is four four one', { settle: 0.2 });
  await g.say('two nine eight', { settle: 0.2 });
  await g.wait(8);
  assert.doesNotMatch(sent(g), /four four one two nine eight/);
});
