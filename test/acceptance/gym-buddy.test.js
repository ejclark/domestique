/**
 * The gym buddy (ADR 0038): the questions a lifter asks of a voice that walks them through a workout, each with what
 * must happen. Written from what the first voice ride got wrong (Dec 21, paraphrased): lines that overlapped the
 * coach were thrown away, it asked for shorter chunks, a cue cut in on a sentence, and feedback was lost.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym, says, WORKOUT } from '../strength/buddy-gym.js';
import { reportText } from '../../src/strength/buddy-log.js';

const RAMBLE = 'so the thing with the rest timer is it feels too short when I have to load the bar and also the picture on the squat looked wrong';

/** Say ready, then finish the first set. */
async function toFirstRest(g) {
  await g.wait(14);
  await g.say('ready');
  await g.wait(25);
  await g.say("okay I'm done");
}

test('Q: Can I get through a whole workout without touching the phone?', async () => {
  const g = gym();
  await g.wait(14);
  assert.match(g.spoken[0].text, /^First up, goblet squat, one dumbbell, 25 pounds\. Dial both ends in the cradle\. Shake it: no plate moves\. One dumbbell upright, hugged to your chest\. Palms half under its top\. Say ready\.$/);
  assert.equal(g.session.phase, 'ready', 'nothing starts until I say so');
  for (let i = 0; i < 80 && g.b.mode === 'lift'; i++) {
    if (g.session.phase === 'ready') await g.say('ready');
    else if (g.session.phase === 'set') { await g.wait(30); await g.say('done'); }
    else if (g.session.pending !== null) { await g.wait(16); await g.say('two left'); await g.wait(6); }
    else if (g.b.view().gate) await g.say('ready');
    else await g.wait(6);
  }
  assert.deepEqual(g.session.log.map((r) => [r.ex, r.rir]), [['goblet-squat', 2], ['goblet-squat', 2], ['row', 2], ['row', 2]]);
  assert.equal(g.b.mode, 'wrap');
});

test('Q: What am I lifting, how much, how many, and what do I watch? One cue, then silence', async () => {
  const g = gym();
  await g.wait(14);
  await g.say('ready');
  const at = g.now();
  await g.wait(60);
  const said = g.since(at);
  assert.deepEqual(said, ['Set 1 of 2, 10 reps. Thighs about level, lower if your heels stay down. Leave 2 or 3 in the tank. Say done.']);
});

test('Q: Does it stay quiet while I lift, even when I grunt, count or mutter?', async () => {
  const g = gym();
  await g.wait(14);
  await g.say('ready');
  await g.wait(12);
  const at = g.now();
  for (const t of ['one', 'two', 'five', 'come on', 'this is heavy']) await g.say(t);
  await g.wait(5);
  assert.deepEqual(g.since(at), []);
  assert.equal(g.session.phase, 'set', 'counting never ends the set');
  assert.equal(g.calls.length, 0);
  await g.say('done');
  await g.wait(16);
  await g.say('two left');
  await g.wait(3);
  assert.match(g.calls[0].body.messages.at(-1).content, /Said during the set, not answered: "come on" "this is heavy"/, 'what I muttered is not lost');
});

/** One set and it is over: the only time it asks how that went. */
const ONE = { name: 'One', items: [{ ex: 'goblet-squat', sets: 1, low: 8, high: 12, reps: 10, weight: 25 }] };

test('Q: Do I have to report after every set? No: it asks how many more I had once a lift, when I have my breath, and silence means it went to plan', async () => {
  const g = gym({ workout: { ...ONE, items: [{ ...ONE.items[0], sets: 2, guess: false }] } });
  await toFirstRest(g);
  const at = g.now();
  await g.wait(60);
  assert.equal(g.since(at).filter((s) => /could you have done/.test(s)).length, 1, 'Eric, Dec 27: he had five or ten more in him, and nothing asked');
  assert.equal(g.session.log.at(-1).rir, null, 'nothing made up');
  await g.say('I had four left');
  assert.equal(g.session.log.at(-1).rir, 4, 'and it hears me when it was off');
  const h = gym({ workout: ONE });
  await toFirstRest(h);
  const over = h.now();
  await h.wait(6);
  assert.deepEqual(h.since(over).filter((s) => s.includes('?')), []);
  await h.wait(8);
  assert.equal(h.since(over).filter((s) => s.includes('?')).length, 1);
});

test('Q: I talk over it. Does it stop, and does it keep every word?', async () => {
  const g = gym({ workout: ONE });
  await toFirstRest(g);
  await g.wait(8.5);
  assert.equal(g.voice.active(), true, 'it is asking');
  await g.say('that was heavier than I thought it would be');
  assert.equal(g.spoken.at(-1).cut, true, 'it stopped');
  await g.wait(3);
  assert.match(g.calls[0].body.messages.at(-1).content, /They said: that was heavier than I thought it would be$/);
});

test('Q: Its own voice comes back through the mic mixed with mine. Mine survives', async () => {
  const g = gym({ workout: ONE });
  await toFirstRest(g);
  await g.wait(8.5);
  const own = g.last();
  g.b.heard(`${own} my grip went before my legs did`, 0.9, true);
  await g.wait(3);
  assert.match(g.calls[0].body.messages.at(-1).content, /They said: my grip went before my legs did$/);
  const at = g.now();
  g.b.heard(own, 0.9, true);
  await g.wait(3);
  assert.equal(g.calls.length, 1, 'an echo alone is nobody');
  assert.ok(g.now() > at);
});

test('Q: I stop to think halfway. Does it wait, and answer the whole thought once?', async () => {
  const g = gym({ replyMs: 1500, reply: (_, n) => says(`Answer ${n}.`) });
  await toFirstRest(g);
  await g.wait(5);
  await g.say('I was thinking about the squat');
  await g.wait(1.5); // it has asked Claude by now
  await g.say('and whether I should go lower');
  await g.wait(6);
  assert.match(g.calls.at(-1).body.messages.at(-1).content, /They said: I was thinking about the squat and whether I should go lower$/);
  assert.equal(g.since(0).filter((s) => /^Answer/.test(s)).length, 1);
});

test('Q: Does it ever ask me to repeat myself or talk in shorter chunks? The prompt forbids it', async () => {
  const { SYSTEM } = await import('../../src/strength/buddy-claude.js');
  assert.match(SYSTEM, /Never ask them to repeat themselves, talk in shorter pieces, slow down/);
  assert.match(SYSTEM, /Never flatter/);
  assert.match(SYSTEM, /Say when you're unsure/);
  assert.match(SYSTEM, /Never push them past it/);
});

test('Q: I give a long, rambling piece of feedback. Is it kept whole, with no clock running me over?', async () => {
  const g = gym();
  await toFirstRest(g);
  await g.wait(6);
  await g.say('I have some feedback');
  const at = g.now();
  for (let i = 0; i < 5; i++) { await g.say(RAMBLE); await g.wait(2.5); } // about 95 s, in a 90 s rest
  assert.deepEqual(g.since(at).filter((s) => s !== 'Go ahead.'), [], 'not a word from it while I talk');
  assert.equal(g.session.phase, 'rest', 'the next set waited');
  await g.say('done');
  await g.wait(1);
  assert.equal(g.last(), 'Noted. Carrying on.');
  const [f] = g.log.workouts[0].feedback;
  assert.equal(f.text, Array(5).fill(RAMBLE).join('. '));
  assert.equal(f.where, 'after Goblet squat, set 1 of 2');
  assert.equal(g.calls.length, 0, 'and it cost nothing');
});

test('Q: I only say "feedback", then think. Does it wait for me until I say done, and is it one piece?', async () => {
  const g = gym();
  await toFirstRest(g);
  await g.wait(4);
  await g.say('feedback');
  await g.wait(3);
  assert.equal(g.last(), 'Go ahead.');
  await g.wait(6);
  await g.say('the elbows bend the wrong way on the row picture');
  await g.wait(6);
  await g.say('and the bench one too');
  await g.wait(6);
  await g.say('done');
  assert.deepEqual(g.log.workouts[0].feedback.map((f) => f.text), ['the elbows bend the wrong way on the row picture. and the bench one too']);
});

test('Q: I complain without saying the word feedback. Does it still land in the report?', async () => {
  const g = gym({ reply: () => says("Got it, that's in the report.", { feedback: true }) });
  await toFirstRest(g);
  await g.wait(5);
  await g.say(RAMBLE);
  await g.wait(4);
  assert.deepEqual(g.log.workouts[0].feedback.map((f) => f.text), [RAMBLE]);
});

test('Q: What do I send, and can it be turned into work items? Feedback first, whole; then sets, then every line', async () => {
  const g = gym({ key: 'sk-ant-made-up-key', reply: () => says('Two in the tank is right where you want it.', { sets: [{ n: 1, reps: null, left: 2 }] }) });
  await toFirstRest(g);
  await g.wait(14);
  await g.say('I think I had about two in me');
  await g.wait(4);
  await g.say(`note this for the report ${RAMBLE}`);
  await g.wait(6);
  const text = reportText(g.log.workouts, { build: 'abc1234', now: g.now(), userAgent: 'Pixel', key: 'sk-ant-made-up-key' });
  assert.match(text, /^domestique-gym-report v1\nbuild: abc1234/);
  assert.ok(text.indexOf('### feedback') < text.indexOf('### sets') && text.indexOf('### sets') < text.indexOf('### lines'));
  const row = JSON.parse(text.split('### feedback\n')[1].split('\n')[0]);
  assert.equal(row.text, RAMBLE);
  assert.match(row.where, /Goblet squat, set 1 of 2/);
  assert.match(text, /"lift":"Goblet squat","set":"1\/2","reps":10,"weight":25,"load":"one","left":2/);
  assert.match(text, /heard \{"text":"I think I had about two in me"/);
  assert.doesNotMatch(text, /sk-ant/);
});

test('Q: Loading a bar takes longer than the rest. Does the set wait until I say ready?', async () => {
  const g = gym({ superset: true });
  await toFirstRest(g); // the 15 second move to a lift not set up yet
  assert.match(g.since(0).at(-1), /Say done|one-arm row/);
  await g.wait(50);
  assert.equal(g.session.phase, 'rest');
  assert.equal(g.b.view().gate, true);
  assert.match(g.all(), /Now one-arm row\. .*Dial one to 20\. .*Palm faces the bench\. .*Say ready\./);
  await g.say('okay ready');
  await g.wait(1);
  assert.equal(g.session.phase, 'set');
  assert.match(g.last(), /^Go\. Set 1 of 2, 10 reps each side\. .*Leave 2 or 3 in the tank\.$/);
});

test('Q: A lift I already set up starts on the clock, with the set said before it', async () => {
  const g = gym();
  await toFirstRest(g);
  await g.wait(16);
  await g.say('two left');
  const at = g.now();
  await g.wait(90);
  assert.equal(g.session.phase, 'set');
  assert.ok(g.since(at).some((s) => /^Same again\. 10 reps\. Last set\.$/.test(s)));
  assert.equal(g.since(at).at(-1), 'Go.', 'and nothing that is not needed now');
  assert.ok(!g.since(at).some((s) => /seconds/.test(s)), 'nothing at the half minute: the clock shows it');
});

test('Q: It was too heavy. Does it drop the weight for my next set, to one my dumbbell has?', async () => {
  const g = gym();
  await toFirstRest(g);
  await g.wait(5);
  await g.say('that was way too heavy');
  await g.wait(2);
  assert.equal(g.session.next.weight, 22.5);
  assert.match(g.last(), /^Lighter for the next set\. Put it back in its cradle\. Dial one dumbbell to 22\.5 pounds\.$/);
});

test('Q: It was easy and I want more. Only the program\'s own rule lets it go up, one step, once', async () => {
  const up = gym({ reply: () => says('Thirty it is.', { sets: [{ n: 1, reps: 12, left: 4 }], weight: 'heavier' }) });
  await toFirstRest(up);
  await up.wait(5);
  await up.say('got all twelve and that was nothing give me more');
  await up.wait(4);
  assert.equal(up.session.next.weight, 30);

  const no = gym({ reply: () => says('Thirty it is.', { sets: [{ n: 1, reps: 10, left: 2 }], weight: 'heavier' }) });
  await toFirstRest(no);
  await no.wait(5);
  await no.say('ten with two left but give me more anyway I feel like it');
  await no.wait(4);
  assert.equal(no.session.next.weight, 25, 'Claude can ask; the rule says no');
  assert.match(no.last(), /^Staying at one dumbbell, 25 pounds: /);
});

test('Q: Can I just tell it the weight, and does it say the change back?', async () => {
  const g = gym();
  await toFirstRest(g);
  await g.wait(5);
  await g.say('make it 20 pounds');
  await g.wait(2);
  assert.equal(g.session.next.weight, 20);
  assert.equal(g.last(), 'Goblet squat, one dumbbell, 20 pounds.');
  await g.wait(5);
  g.session.steps = g.session.steps.map((s) => ({ ...s, guess: false }));
  await g.say('make it 45');
  await g.wait(2);
  assert.equal(g.session.next.weight, 20, 'a weight known from last time goes up by the program (a starting guess is theirs: lift-weights.test.js)');
  assert.match(g.last(), /^45 is a big jump from 20\./, 'and says why, then it is their call (knows-limits.test.js)');
  await g.wait(5);
  await g.say('make it 19');
  await g.wait(2);
  assert.match(g.last(), /^Goblet squat, one dumbbell, 17\.5 pounds\. That's the nearest your gear sets\.$/);
});

test('Q: It heard "done" but I was not. One word takes me back to the set', async () => {
  const g = gym();
  await toFirstRest(g);
  await g.wait(3);
  await g.say("I wasn't done");
  assert.equal(g.session.phase, 'set');
  assert.equal(g.session.log.length, 0);
  await g.wait(5);
  await g.say('done');
  assert.equal(g.session.log.length, 1);
});

test('Q: Something hurts mid-set. It stops me at once, over anything, and never starts the next set on me', async () => {
  const g = gym();
  await g.wait(14);
  await g.say('ready');
  await g.wait(1);
  const at = g.now();
  await g.say('ow my knee hurts');
  assert.match(g.since(at).at(-1), /^Stop there\. Put it down\. Is it sharp, or in a joint\? If so, we drop the goblet squat\.$/);
  assert.equal(g.calls.length, 0, 'no waiting on a network');
  await g.wait(150);
  assert.equal(g.session.phase, 'rest', 'the clock is held');
  await g.say('yeah it is sharp');
  await g.wait(1);
  assert.match(g.last(), /^Then we're done with the goblet squat today\./);
  assert.ok(!g.session.steps.slice(g.session.i + 1).some((s) => s.ex === 'goblet-squat'));
  await g.wait(150);
  assert.equal(g.session.phase, 'rest');
  await g.say('carry on');
  await g.wait(3);
  await g.say('ready');
  assert.equal(g.session.step.ex, 'row');
});

test('Q: It was only tired muscle. I say so and carry on', async () => {
  const g = gym();
  await toFirstRest(g);
  await g.wait(5);
  await g.say('my quads are burning'); // a burn is not pain
  assert.equal(g.b.paused, null);
  await g.wait(8);
  await g.say('my shoulder hurts');
  assert.equal(g.b.paused.why, 'pain');
  await g.wait(6);
  await g.say("no it's just tired");
  assert.equal(g.b.paused, null);
});

test('Q: I feel faint. Stop, sit, and who to call, whatever else was going on', async () => {
  const g = gym();
  await toFirstRest(g);
  await g.wait(12.5);
  await g.say('I feel dizzy');
  assert.match(g.last(), /^Put the weight down and sit\..*call 911 now\. The workout's paused\.$/);
  await g.wait(200);
  assert.equal(g.session.phase, 'rest');
});

test('Q: I am stuck under the dumbbells. The way out comes first, then a lighter next set', async () => {
  const g = gym({ workout: { name: 'P', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 30, guess: true }] } });
  await g.wait(14);
  await g.say('ready');
  await g.wait(20);
  await g.say("I'm stuck");
  assert.match(g.last(), /^Lower them to your chest, hold them tight, knees up, rock up to sitting\. Can't\? Let go, one out to each side\. That set's over\. Down to 25 pounds each hand for the next set\. How many clean ones did you get\?$/);
  await g.wait(12);
  await g.say('six');
  assert.deepEqual([g.session.log[0].reps, g.session.log[0].rir, g.session.next.weight], [6, 0, 25]);
});

test('Q: Chrome drops the end of my sentence. Are the words it had still kept, and not counted twice?', async () => {
  const g = gym();
  await toFirstRest(g);
  await g.wait(5);
  g.b.words('the bench felt wobbly');
  await g.wait(4);
  assert.match(g.calls[0].body.messages.at(-1).content, /They said: the bench felt wobbly$/);
  g.b.heard('the bench felt wobbly on the left', 0.9, false); // the finished line turns up late
  await g.wait(3);
  assert.match(g.calls[1].body.messages.at(-1).content, /They said: the bench felt wobbly on the left$/);
});

test('Q: No Claude key on this phone. It says so plainly, and still runs the sets and keeps my words', async () => {
  const g = gym({ key: null });
  await toFirstRest(g);
  assert.match(g.all(), /No Claude key, so I run the sets and write down what you say\./);
  await g.wait(14);
  await g.say('two left');
  await g.wait(3);
  assert.equal(g.last(), '2 left.');
  await g.say(`feedback ${RAMBLE}`);
  await g.wait(6);
  assert.equal(g.log.workouts[0].feedback.length, 1);
  assert.equal(g.calls.length, 0);
});

test('Q: The signal drops. It says so once, keeps what I said, and the workout goes on', async () => {
  const g = gym({ reply: () => ({ error: 'offline' }) });
  await toFirstRest(g);
  await g.wait(5);
  await g.say(RAMBLE);
  await g.wait(4);
  assert.equal(g.last(), 'No signal. I kept what you said.');
  assert.equal(g.log.workouts[0].feedback[0].text, RAMBLE);
});

test('Q: The mic is blocked. It says to use the buttons, and never waits for a word it cannot hear', async () => {
  const g = gym({ mic: false, superset: true });
  g.b.mic('blocked');
  await g.wait(20);
  assert.match(g.all(), /I can't hear you\. Use the buttons\./);
  g.b.onStart();
  await g.wait(5);
  g.b.play(g.session.done(g.now()));
  await g.wait(20);
  assert.equal(g.session.phase, 'set', 'the 15 second move ran out by itself');
});

test('Q: After the last set, can I say what should change before it hangs up? And does it hang up?', async () => {
  const g = gym({ workout: { name: 'S', items: [{ ex: 'curl', sets: 1, low: 8, high: 12, reps: 10, weight: 20 }] } });
  await toFirstRest(g);
  await g.wait(10);
  assert.match(g.all(), /Last set done\./);
  await g.say('two left');
  await g.wait(16);
  assert.equal(g.session.phase, 'done');
  assert.match(g.last(), /^1 set in .* Anything to change next time\?/);
  await g.wait(9);
  await g.say(RAMBLE);
  await g.wait(6);
  assert.equal(g.last(), 'Got it.');
  assert.equal(g.log.workouts[0].feedback[0].where, 'after the workout');
  assert.equal(g.stopped, 0);
  await g.wait(20);
  assert.equal(g.stopped, 1, 'quiet closes the microphone');
});

test('Q: "Be quiet." Then it only runs the sets, until I ask it back', async () => {
  const g = gym();
  await toFirstRest(g);
  await g.wait(4);
  await g.say('stop talking');
  await g.wait(4);
  const at = g.now();
  await g.wait(16);
  await g.say('that felt fine by the way');
  await g.wait(3);
  assert.deepEqual(g.since(at), []);
  await g.say('talk to me');
  await g.wait(2);
  assert.equal(g.last(), "I'm here.");
});

test('Q: I set it down and leave the room. The question is asked once, not nagged', async () => {
  const g = gym();
  await toFirstRest(g);
  const at = g.now();
  await g.wait(80);
  assert.ok(g.since(at).filter((s) => s.includes('?')).length <= 2);
});

test('the made-up workout has the shape the program gives', () => assert.ok(WORKOUT.items.every((i) => i.low < i.high)));

test('Q: "I skipped a lift by tapping." It says what is next and waits', async () => {
  const g = gym();
  await toFirstRest(g);
  const at = g.spoken.length;
  g.buddy.skipLift(g.session.next.ex, true);
  await g.wait(5);
  assert.match(g.since(at).join(' '), new RegExp(`Dropping the .*${g.session.next.name.split(' ').at(-1)}`, 'i'));
});
