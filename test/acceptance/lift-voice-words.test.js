/** Eric's voice notes of Dec 27, in a workout: does it hear me, can I go back, can I say what's on my mind, and does it ask how much I had left? Made-up lines. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';
import { liveLine, micSwitch } from '../../src/strength/buddy-ui.js';
import { stillWords } from '../../src/strength/still-ui.js';
import { canSay } from '../../src/strength/hands-free.js';
import { endsNote, unhappy } from '../../src/strength/note.js';
import { moreLeft, isNote, parseHeard } from '../../src/strength/heard.js';
import { nextTime } from '../../src/strength/progression.js';
import { DEFAULT_KIT } from '../../src/strength/library.js';

const ROWS = { name: 'T', items: [{ ex: 'row', sets: 3, low: 8, high: 12, reps: 10, weight: 20, assume: true, rir: [1, 2] }, { ex: 'curl', sets: 2, low: 8, high: 12, reps: 10, weight: 20, assume: true, rir: [1, 2] }] };
const at = async (where, o = {}) => {
  const g = gym({ room: true, key: null, workout: ROWS, ...o });
  await g.wait(24);
  if (where === 'ready') return g;
  await g.say('ready');
  await g.wait(where === 'set' ? 12 : 110);
  if (where === 'rest') { await g.say('done'); await g.wait(8); }
  return g;
};
const look = (g) => { const v = g.buddy.view(); return { sign: micSwitch(v, 'listening', g.now()).sign, title: liveLine(v, 'listening', g.now()).title, moving: v.sounding }; };

test('Q: Can it hear me at all? Three looks, no two alike', async () => {
  const g = await at('rest');
  await g.wait(20);
  assert.deepEqual(look(g), { sign: '', title: '', moving: false }, 'nobody speaks: still');
  g.buddy.words('so the thing with');
  assert.deepEqual([look(g).sign, look(g).moving], ['you', true], 'my voice comes in: it moves, whoever I talk to');
  await g.wait(12);
  await g.say('did you see where the keys went');
  await g.wait(0.5);
  assert.equal(look(g).sign, 'missed', 'heard and left alone: it says so');
  assert.match(look(g).title, /^Heard you, but not as mine\. Say “note” first\.$/);
  await g.wait(8);
  await g.say('wait');
  await g.wait(0.5);
  assert.deepEqual([look(g).sign, look(g).title], ['noted', 'Got “wait”']);
  await g.wait(6);
  assert.equal(look(g).title, '', 'and it goes by itself');
});

test('Q: Others are talking. Does my screen fill up with words about it?', async () => {
  const g = await at('rest');
  for (const l of ['did you see where the keys went', 'they were next to the oven last night', 'well then ask your sister']) await g.say(l);
  await g.wait(0.5);
  assert.deepEqual([look(g).sign, look(g).title], ['missed', 'Not for me?'], 'the sign and three words, never the talk');
});

test('Q: Before the first set: what can I say to it?', async () => {
  const g = await at('ready');
  await g.wait(10);
  assert.equal(look(g).title, 'Say “ready” “wait” “back” “note”');
  for (const t of ['what can I say', 'can I say', 'what can I say here', 'commands']) assert.equal(parseHeard(t)?.type, 'words', t); // a microphone that starts again drops a first word
  for (const phase of ['ready', 'set', 'rest']) assert.deepEqual(canSay({ phase }).filter(Array.isArray).map(([w]) => w).filter((w) => w !== 'done'), ['ready', 'wait', 'back', 'note'], phase);
});

test('Q: I ended a set by mistake, started one too soon, or picked the wrong weight. "Back", as often as it takes', async () => {
  const g = await at('rest');
  const [set] = g.session.log;
  await g.say('back');
  assert.deepEqual([g.session.phase, g.session.i, g.session.log.length], ['set', 0, 0], 'the set is open again');
  assert.deepEqual(g.session.undone.map((r) => [r.ex, r.reps]), [[set.ex, set.reps]], 'and what was logged is kept aside, never thrown away');
  await g.wait(100); await g.say('done'); await g.wait(9); await g.say('ready'); await g.wait(2);
  assert.deepEqual([g.session.phase, g.session.i], ['set', 1]);
  await g.say('back');
  assert.deepEqual([g.session.phase, g.session.i, g.session.log.length], ['rest', 0, 1], 'back to the rest');
  assert.ok(g.session.view(g.now()).restLeftSec >= 25, 'with time to get ready');
  await g.wait(8);
  const before = g.session.steps;
  await g.say('skip this lift'); await g.wait(4);
  assert.notEqual(g.session.steps, before);
  await g.say('undo'); await g.wait(2);
  assert.deepEqual(g.session.steps.map((s) => s.ex), before.map((s) => s.ex), 'the lift is back');
});

test('Q: "Back" with nothing to undo, and "I am not done yet" in a set: does either do harm?', async () => {
  const g = await at('ready');
  await g.say('back'); await g.wait(3);
  assert.deepEqual([g.session.phase, g.last()], ['ready', 'Nothing to undo yet.']);
  const s = await at('set');
  await s.say("I'm not done yet"); await s.wait(1);
  assert.deepEqual([s.session.phase, s.session.i], ['set', 0]);
});

test('Q: Some reps are in, and I say "back" about my own. Is my set gone?', async () => {
  const g = await at('set');
  await g.wait(18);
  await g.say('back'); await g.wait(2);
  assert.equal(g.session.phase, 'set', 'it asks first');
  assert.equal(g.last(), 'Back to the rest?');
});

test('Q: An idea in the middle of a rest: does the clock stop, is every word kept, and does it carry on where I was?', async () => {
  const g = await at('rest');
  const left = g.session.view(g.now()).restLeftSec;
  await g.say('note'); await g.wait(2);
  assert.equal(g.last(), 'Go ahead.');
  assert.equal(g.session.stillFrom !== null, true, 'the clock stands');
  await g.say('the arm change is a pain and it takes forever'); await g.wait(9);
  assert.match(stillWords(g.session.view(g.now()), '', g.buddy.view().note).sub, /arm change is a pain/, 'my words are on the screen as I say them');
  assert.equal(g.buddy.paused, null, '"a pain" is about the app');
  await g.say('two seconds is enough'); await g.wait(3);
  await g.say('done'); await g.wait(2);
  assert.equal(g.last(), 'Noted. Carrying on.');
  assert.ok(Math.abs(g.session.view(g.now()).restLeftSec - left) <= 6, 'the rest has the time it had');
  assert.deepEqual(g.log.workouts.at(-1).feedback.map((f) => [f.where, f.text]), [['after One-arm dumbbell row, set 1 of 3', 'the arm change is a pain and it takes forever. two seconds is enough']]);
});

test('Q: A note in the middle of a set: do I lose the reps I did?', async () => {
  const g = await at('set');
  await g.say('note the picture is too small'); await g.wait(3);
  await g.say('done'); await g.wait(2);
  assert.deepEqual([g.session.phase, g.session.log.length, g.session.stillFrom], ['set', 0, null], '"done" ended the note, not the set');
});

test('Q: I say "stop", in a note or over the coach. Does it always win?', async () => {
  const g = await at('rest');
  await g.say('note'); await g.wait(2); await g.say('the bars'); await g.wait(1); await g.say('stop'); await g.wait(2);
  assert.notEqual(g.session.stillFrom, null, 'everything goes on standing still');
  assert.equal(g.log.workouts.at(-1).feedback[0].text, 'the bars', 'and the note is kept');
  const s = gym({ room: true, key: null, workout: ROWS });
  await s.wait(24); await s.say('ready'); await s.wait(5.5); // the coach is still telling the set
  await s.say('stop'); await s.wait(1);
  assert.notEqual(s.session.stillFrom, null);
  for (const word of ['wait', 'back', 'note']) { const x = await at('set'); await x.say(word); await x.wait(1); assert.equal(x.buddy.paused, null, `${word} is no alarm`); assert.doesNotMatch(x.all(), /put it down/i); }
  for (const pain of ['I feel dizzy', "I'm going to faint"]) { const x = await at('rest'); await x.say('note'); await x.wait(2); await x.say(pain); await x.wait(1); assert.equal(x.buddy.paused?.why, 'unwell', `${pain}, in a note`); }
});

test('Q: I forget to say done. Is my note lost, or my workout gone?', async () => {
  const g = await at('rest');
  await g.say('note'); await g.wait(2); await g.say('bigger numbers on the left'); await g.wait(75);
  assert.equal(g.log.workouts.at(-1).feedback[0].text, 'bigger numbers on the left');
  assert.deepEqual([g.session.phase, g.session.stillFrom !== null, g.last()], ['rest', true, 'Noted. Say carry on.']);
});

test('Q: "Note" and "done" are everyday words. Which lines are the one or the other?', () => {
  for (const t of ['note', 'note this', 'okay note', 'note the rests are too long', 'take a note', 'I have a note', 'feedback']) assert.ok(isNote(t), t);
  for (const t of ['no', 'not yet', 'the notes are in the kitchen', 'he left a note is what she said on the phone', 'on that note is fine']) assert.ok(!isNote(t), t);
  for (const t of ['done', 'note done', "okay I'm done", "that's it", 'the rests are too long, done', 'ready']) assert.equal(endsNote(t)?.how, 'on', t);
  for (const t of ['it should say when I am done', 'the button says done', 'I never know when a set is done']) assert.equal(endsNote(t), null, t);
});

test('Q: I had five to ten more in me. Does it ask, and is the next set heavier?', async () => {
  const g = await at('rest');
  await g.wait(18);
  assert.equal(g.last(), 'How many more could you have done?');
  await g.say('five to ten more'); await g.wait(3);
  assert.equal(g.session.next.weight, 22.5);
  assert.deepEqual([g.session.log[0].rir, g.session.log[0].more, g.session.log[0].reps], [4, 7, 10]);
  await g.wait(20); await g.say('ready'); await g.wait(100); await g.say('done'); await g.wait(25);
  assert.equal(g.spoken.filter((s) => /could you have done/.test(s.text)).length, 1, 'out loud once a lift');
  assert.equal(g.buddy.view().ask?.id, 'tank', 'and on the screen after every set');
  const sets = [{ reps: 10, weight: 20, rir: 4 }, { reps: 10, weight: 22.5, rir: null }, { reps: 10, weight: 22.5, rir: 4 }];
  assert.equal(nextTime({ ex: 'row', low: 8, high: 12, weight: 20, sets: 3, assume: true, rir: [1, 2] }, sets, DEFAULT_KIT).weight, 25, 'and heavier again next time');
});

test('Q: Which answers mean how many more, and which how many I did?', () => {
  assert.deepEqual(['five to ten more', '5-10 more', 'ten', 'at least six', 'a lot', 'probably three more'].map((t) => moreLeft(t)?.n), [7, 7, 10, 6, 6, 3]);
  for (const t of ['eight reps', 'I got eight', 'fifteen', '30 pounds', 'done']) assert.equal(moreLeft(t), null, t);
});

test('Q: I am plainly not happy with it. Does it say "Got it.", or ask what went wrong?', async () => {
  const g = await at('set');
  await g.wait(90);
  await g.say("this thing isn't listening to me"); await g.wait(3);
  assert.doesNotMatch(g.all(), /What went wrong/, 'not with a weight in my hands');
  await g.say('done'); await g.wait(35);
  assert.equal(g.spoken.filter((s) => s.text === 'What went wrong?').length, 1);
  await g.say('it never tells me when to switch arms'); await g.wait(8);
  assert.deepEqual(g.log.workouts.at(-1).feedback.map((f) => f.text), ["this thing isn't listening to me", 'it never tells me when to switch arms']);
  for (const t of ['that was heavy', 'my arms suck today', 'come on', 'this is hard']) assert.ok(!unhappy(t), t);
});
