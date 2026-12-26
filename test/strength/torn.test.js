/** A pop, a snap, tingling, going numb, sudden weakness, a bruise (src/strength/torn.js): heard in everyday words, answered with "today", and never set off by a cue, a song or a tired muscle. Made-up lines. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { torn } from '../../src/strength/torn.js';
import { danger } from '../../src/strength/buddy-safety.js';
import { sayHurt } from '../../src/strength/hurt.js';
import { normal } from '../../src/talk.js';
import { FeltAsk, spotIn } from '../../src/strength/lesson/felt.js';
import { readFelt } from '../../src/strength/lesson/felt-log.js';
import { HurtAsk } from '../../src/strength/hurt-ask.js';
import { readBody } from '../../src/strength/body-log.js';
import { resolveDay } from '../../src/strength/program.js';
import { DEFAULT_KIT as kit } from '../../src/strength/library.js';
import { memoryStorage } from '../../src/strength/store.js';
import { LIFTS } from '../../src/strength/teaching/index.js';
import { gym } from './buddy-gym.js';

const POP = ['I felt a pop in my shoulder', 'I heard a pop in my arm', 'my chest popped', 'my biceps just snapped', 'whoa something popped in my chest', 'felt something snap in my elbow', 'there was a pop in my shoulder', 'I just felt a pop',
  'I think I heard something pop', 'my shoulder just went pop', 'my left pec tore', 'I think I tore my bicep', 'I felt my bicep tear', 'my shoulder popped out', 'my shoulder made a popping sound', 'felt a loud snap near my elbow', 'oh god my pec just ripped',
  'something gave way in my shoulder', 'I popped something in my chest', 'my forearm snapped', 'is it bad that I felt a pop in my shoulder', 'no I felt a pop', 'big pop in my left shoulder', 'I felt something tear', 'I felt a pop in my back', 'my tricep popped on that one', 'I heard my shoulder pop',
  'I felt a pop in my calf', 'it felt like someone kicked me in the calf', 'like I got kicked in the back of the leg', 'something popped behind my knee'];
const NERVE = ['my arm is tingling', 'my hand is going numb', 'my fingers went numb', 'my arm feels numb', 'tingling in my fingers', 'I have pins and needles in my hand', "there's numbness in my left arm", "I can't feel my hand", "I can't feel my fingers", 'my fingers are tingly', 'my left arm fell asleep', 'my hands are both numb', "my arm's gone numb", 'numb fingers on my right hand', 'my forearm is kind of tingling'];
const WEAK = ['my shoulder is weak all of a sudden', 'my arm suddenly feels weak', 'my right arm just went weak', 'sudden weakness in my arm', 'I suddenly have no strength in my arm', 'all of a sudden my grip is weak', 'I lost all the strength in my left arm', "all of a sudden I can't lift my arm", "suddenly I can't raise my arm", 'my arm just went dead'];
const BRUISE = ['my chest is bruised', "there's a bruise on my arm", 'I got a big bruise on my biceps', 'my arm is all bruised up', 'bruising on my chest', 'my arm is black and blue', 'my biceps is turning purple', "I've got a bruise by my armpit"];

const QUIET = ['pop up', 'pop that weight up for me', 'elbows tucked, snap the bar', 'that song pops', 'my music popped', 'snap my hips at the top', 'snap the hips through', 'an ad popped up on my phone', 'pop it back in the rack', "I'll pop to the bathroom", 'my ears popped', 'I popped a pre workout', 'the band snapped', 'the clip popped off', 'pop the next one on', 'play some pop',
  'my butt popped up off the bench', 'I heard a pop from the speaker', 'I heard a pop in my headphones', 'it popped into my head', 'my delts are popping today', 'my biceps are really popping', 'my abs popped in that photo', "I didn't feel a pop", 'no pop, just tired', 'nothing popped', 'a good snap at the top', 'my knuckles popped', 'snap a picture of my back',
  'my arms are tired', 'my chest is burning', 'my shoulders are on fire', 'my legs are weak today', 'my arms are dead', 'my biceps are fried', 'my grip is weak', 'my left arm is weaker than my right', 'my arms are shot', 'my shoulder is the weak link', "I can't feel my legs", "I can't feel it in my chest", "I can't feel my back working", 'I felt a stretch in my chest', 'my chest is tired', 'my arms are jelly', "I can't lift my arms",
  'my hands are tingling from the pre workout', 'the caffeine makes my hands tingle', 'my fingers are numb from the cold', "my hands aren't numb", 'no tingling', "it isn't numb", 'my ego is bruised', 'I bumped my shin and got a bruise', 'no bruise', 'that bar bruised my hip', 'tear it down', 'I tore my shirt', 'tore up my hands on the bar', 'rip it off the floor', 'all of a sudden it got easy', 'suddenly I feel strong',
  'I tore my pec three years ago', 'I popped my shoulder out last year', 'if I feel a pop I will stop', 'my friend tore his pec', 'her arm went numb', 'he heard a pop in his knee', 'what does numb mean', 'purple dumbbells', 'my chest day', 'two left', 'done', 'ready', 'kick it up five pounds', 'kick up to a handstand', 'my legs are toast', 'a cramp in my calf', 'my calves are burning'];

test('a pop, a snap or a tear is heard in the ways people say it', () => { for (const s of POP) assert.equal(torn(s), 'pop', s); });
test('tingling and going numb', () => { for (const s of NERVE) assert.equal(torn(s), 'numb', s); });
test('weak all at once, not weak from the set', () => { for (const s of WEAK) assert.equal(torn(s), 'numb', s); });
test('a bruise that came by itself', () => { for (const s of BRUISE) assert.equal(torn(s), 'pop', s); });
test('a cue, a song, a pump, a tired muscle, a "no", somebody else: quiet', () => { for (const s of QUIET) assert.equal(torn(s), null, s); });

test('both of the phone\'s listeners hear them, mid-set and before a workout', () => {
  for (const s of [...POP, ...NERVE, ...WEAK, ...BRUISE]) assert.equal(danger(s), 'pain', s);
  for (const s of ['my chest popped', 'my arm is tingling', 'my shoulder is weak all of a sudden', 'my chest is bruised']) assert.equal(sayHurt(normal(s)), true, s);
  for (const s of QUIET.filter((q) => !/\btore|popped my shoulder/.test(q))) assert.notEqual(danger(s), 'pain', s); // those asked their question before, and still do
});

test('mid-set: stop, put them down, today. No question first, no "tomorrow", and nothing starts by itself', async () => {
  const g = gym();
  await g.wait(14);
  await g.say('ready');
  await g.wait(1);
  await g.say('I felt a pop in my shoulder');
  assert.equal(g.last(), "Stop the set. Put the weights down. Get that looked at today. The workout's paused.");
  assert.deepEqual([g.calls.length, g.b.paused.why, g.session.phase], [0, 'torn', 'rest']);
  await g.wait(200);
  assert.equal(g.session.phase, 'rest', 'the clock is held');
  await g.say('okay');
  await g.wait(1);
  assert.equal(g.b.paused.why, 'torn', '"okay" is only that they heard');
  await g.say('okay carry on');
  await g.wait(1);
  assert.match(g.last(), /^No more goblet squat today\. Get that looked at today\./);
  assert.ok(!g.session.steps.slice(g.session.i + 1).some((s) => s.ex === 'goblet-squat'), 'the lift it happened on is over');
});

test('numb or weak all at once can be more than an arm: 911 is in the line, and first where the face or chest is in it', async () => {
  const said = async (line) => { const g = gym(); await g.wait(14); await g.say('ready'); await g.wait(1); await g.say(line); return [g.last(), g.b.paused.why]; };
  assert.deepEqual(await said('my arm is tingling'), ["Stop the set. Put the weights down. Get that looked at today. If your face is numb too, or your chest hurts, call 911 now. The workout's paused.", 'torn']);
  for (const line of ["my left arm's tingling and my chest is heavy", 'my face has gone numb']) assert.deepEqual(await said(line), ["Put the weight down and sit. If your face or one side went numb, or your chest feels wrong, call 911 now. The workout's paused.", 'unwell'], line);
});

test('one limb that gives way, a muscle that grabs, a pain with its place told: asked about, by both listeners', () => {
  for (const s of ['my arm just gave out', 'my left knee buckled', 'my elbow gave way', 'my hamstring just grabbed', 'pain under my kneecap', "there's a pain behind my right knee", 'it hurts on the inside of my elbow', 'my hamstring just went', 'my calf seized up']) assert.deepEqual([torn(s), danger(s), sayHurt(normal(s))], [null, 'pain', true], s);
  for (const s of ['my arms gave out', 'my calves are burning', 'my legs are toast', 'kick it up five pounds', 'my back went through the pad', 'my calf is cramping', 'my hamstrings went well today', 'I grabbed the twenties', 'kick my legs up', 'no pain under my kneecap']) assert.equal(danger(s), null, s);
});

test('where they felt it: a stretch behind the knee or in the back leg never opens the lower back question, and a cramp is no hit', () => {
  for (const [ex, s, id] of [['rdl', 'back of my knees', 'back-thigh'], ['leg-curl', 'behind my knees', 'back-thigh'], ['sl-rdl', 'back of my knee', 'back-thigh'], ['split-squat', 'my back foot', 'back-leg'], ['split-squat', 'front of my back hip', 'back-leg'], ['reverse-lunge', 'my back foot', 'back-leg'],
    ['rdl', 'my back', 'low-back'], ['rdl', 'my lower back', 'low-back'], ['split-squat', 'low back', 'low-back']]) assert.equal(spotIn(ex, s)?.id, id, `${ex}: ${s}`);
  for (const [ex, s, say] of [['leg-curl', 'a cramp in my hamstring', 'Straighten the leg, let it pass. Next set lighter, feet relaxed.'], ['calf-raise', 'my calf cramped', 'Straighten the leg, let it pass. Next set lighter, feet relaxed.'], ['row', 'I got a cramp in my forearm', 'Stretch it slowly, let it pass. Next set lighter.']]) {
    const said = [];
    const storage = memoryStorage();
    const q = new FeltAsk({ ex, storage, at: 1, kit, now: () => 1, say: (l) => said.push(l) });
    assert.ok(q.mine(s), s);
    q.hear(s);
    assert.deepEqual([said, q.open, readFelt(storage)], [[say], false, []], s);
  }
});

test('it misheard: "I\'m fine" gives the lift back, once, on their word', async () => {
  const g = gym();
  await g.wait(14);
  await g.say('ready');
  await g.wait(1);
  await g.say('my chest popped');
  await g.wait(6);
  await g.say("no I'm fine");
  await g.wait(1);
  assert.equal(g.b.paused, null);
  assert.match(g.last(), /^Your call\. If it was a pop, get it looked at today\.$/);
  assert.ok(g.session.steps.slice(g.session.i + 1).some((s) => s.ex === 'goblet-squat'));
});

test('said in answer to "is it sharp?", and after the workout: still today', async () => {
  const g = gym();
  await g.wait(14);
  await g.say('ready');
  await g.wait(1);
  await g.say('ow my shoulder hurts');
  await g.wait(6);
  await g.say('no but I felt a pop');
  assert.match(g.last(), /looked at today\. The workout's paused\.$/);
  assert.doesNotMatch(g.all(), /tomorrow/);
});

test('told once the workout is over: today, and it is no feedback about the app', async () => {
  const g = gym({ workout: { name: 'P', items: [{ ex: 'db-bench', sets: 1, low: 8, high: 12, reps: 10, weight: 30 }] } });
  await g.wait(14);
  await g.say('ready');
  await g.wait(20);
  await g.say('done');
  for (let k = 0; k < 40 && g.b.mode !== 'wrap'; k++) await g.wait(3);
  assert.equal(g.b.mode, 'wrap');
  await g.say('I felt a pop in my chest');
  assert.equal(g.last(), 'Get that looked at today.');
  await g.say('my face is going numb');
  assert.match(g.last(), /call 911 now/);
});

test('said in answer to "where did you feel it?": it stops the workout, and that question is gone', async () => {
  const g = gym();
  await g.wait(14);
  await g.say('ready');
  await g.wait(1);
  await g.say('done');
  g.b.hurt = new FeltAsk({ ex: 'db-bench', storage: memoryStorage(), at: 1, kit, now: g.now });
  await g.say('my chest popped');
  assert.deepEqual([g.b.paused?.why, g.b.hurt.open], ['torn', false]);
  assert.match(g.last(), /^Stop the set\./);
});

const ask = () => new HurtAsk({ storage: memoryStorage(), workout: resolveDay('u4a', { kit }), kit, now: new Date(2030, 0, 10, 7).getTime() });

test('told before the first lift: that part rests, with no "when does it hurt?", and it says today', () => {
  const h = ask();
  const line = h.hear('I felt a pop in my shoulder yesterday');
  assert.match(line, /^Your shoulders rest today\. Get them looked at today\./);
  assert.deepEqual([h.hurts, h.step], [{ shoulders: 'rest' }, 'more']);
  assert.deepEqual(readBody(h.storage).hurt.map((x) => x.where), [{ shoulders: 'rest' }], 'kept as any other answer, with no word of what it was');
  const where = ask();
  assert.equal(where.hear('something popped'), 'Where does it hurt?');
  assert.match(where.hear('my elbow'), /^Your arms rest today\. Get them looked at today\./);
  const ache = ask();
  assert.equal(ache.hear('my shoulder is sore'), 'When do your shoulders hurt?', 'an ache is asked about as before');
});

test('no teaching line sends a sore or pinching joint on without stopping first', () => {
  const on = Object.entries(LIFTS).filter(([, l]) => /\b(sore|pinch\w*|hurts?|pain\w*)\b/i.test(l.more ?? ''));
  assert.ok(on.length >= 5);
  for (const [ex, l] of on) for (const s of l.more.split(/(?<=\.) /).filter((x) => /\b(sore|pinch\w*|hurts?|pain\w*)\b/i.test(x))) assert.match(s, /stop the set|^Skip it|stay on the flat floor/i, `${ex}: ${s}`);
});
