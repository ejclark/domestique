/** "This is the perfect time to ask questions" (Eric, Dec 26): how a lift is done, asked in a rest and answered from the notes the app already has. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Asker } from '../../src/strength/ask-lift.ts';
import { SHEETS } from '../../tools/strength/sheets.ts';
import { gym } from './buddy-gym.ts';

const asker = new Asker(); await asker.prepare(Object.keys(SHEETS));
/** What each question has to hear. His own three first. */
const ASKED: Record<string, [string, RegExp][]> = {
  row: [['should I be in a rowing motion or straight up and down', /shallow arc/], ['should the weight go in an arc or straight up', /shallow arc/], ['how high should my elbow go', /no higher than the back/], ['where should I feel this', /side of your back/], ['is it okay to swing a little', /stay strict here/], ['do I pull to my chest or my hip', /ribs or waist/], ['what if my elbow goes out wide', /back of your shoulder/]],
  'split-squat': [['how wide should my stance be', /as long as your leg.*hip width/], ['how far apart should my feet be', /as long as your leg/], ['does my back knee touch the ground', /knee just above the floor/], ['should the knee touch the floor or not', /knee just above the floor/], ['can my front knee go past my toes', /Fine for a healthy knee/], ['should I lean forward', /small lean is natural/]],
  'db-bench': [['how far out should my elbows be', /halfway/], ['how low should I go', /mid-chest/], ['do I lock out at the top', /soft bend/]], 'incline-press': [['what angle should the bench be', /30 degrees/], ['how far out do my elbows go', /halfway/]],
  curl: [['can I swing it', /stand still/], ['should my elbows move', /Only the elbows bend/]], 'bodyweight-squat': [['how deep should I go', /level with the floor/], ['how wide should my feet be', /shoulder width/], ['when do I breathe', /Breathe in/]],
};
test('the questions he had, and the ones the easy day raises, get the answer the notes hold', () => {
  for (const [ex, list] of Object.entries(ASKED)) for (const [q, r] of list) assert.match(asker.answer(q, [ex])?.say ?? 'none', r, `${ex}: ${q}`);
});
test('every answer is a line of the notes, word for word: nothing is made up', () => {
  for (const [ex, list] of Object.entries(ASKED)) for (const [q] of list) { const a = asker.answer(q, [ex]); if (a.from === 'map') continue; const held = [...SHEETS[ex].ask.map((x) => x.answer), ...Object.values(SHEETS[ex].phases)].join(' '); for (const s of a.say.match(/[^.!?]+[.!?]+/g)) assert.ok(held.includes(s.trim()), `${ex}: ${s}`); }
});
test('what is no question about the lift is left alone', () => {
  for (const q of ['what is the weather', 'how many more sets', 'what weight is next', 'did the packers win', 'my knee touches the floor', 'the dog is on the floor', 'I kept my elbows in', 'how long is the rest', 'is dinner ready']) assert.equal(asker.answer(q, ['row', 'split-squat']), null, q);
});
test('of two lifts it answers about the one that is coming, unless the question only fits the one just done', () => {
  assert.equal(asker.answer('how wide should my stance be', ['split-squat', 'row']).ex, 'split-squat'); assert.equal(asker.answer('does my back knee touch the floor', ['row', 'split-squat']).ex, 'split-squat');
});
const technique = { asks: (t) => asker.asks(t), answer: (t) => asker.answer(t, ['row', 'goblet-squat'])?.say ?? null };
for (const room of [false, true]) test(`asked in a rest${room ? ', on the laptop across the room' : ''}, it is answered at once with no key, and the rest goes on`, async () => {
  const g = gym({ key: null, room, technique }); await g.say("I'm ready"); await g.wait(60); await g.say('done'); assert.equal(g.session.phase, 'rest'); await g.wait(12);
  const n = g.spoken.length; await g.say('should the weight go in an arc or straight up'); await g.wait(3);
  assert.match(g.spoken.slice(n).map((s) => s.text).join(' '), /shallow arc/); assert.equal(g.session.phase, 'rest'); assert.equal(g.calls.length, 0);
});
test('a question no note answers is said to be one, and kept', async () => {
  const g = gym({ key: null, technique }); await g.say("I'm ready"); await g.wait(60); await g.say('done'); await g.wait(12); const n = g.spoken.length;
  await g.say('should I look at my toes with my head tilted and my wrist on the bench'); await g.wait(4); assert.match(g.spoken.slice(n).map((s) => s.text).join(' '), /don't have a checked answer/);
});
test('the screen gets the sentence that answers, whole, where all of it has no room', () => {
  const a = asker.answer('should the weight go in an arc or straight up', ['row']); assert.equal(asker.short(a.say), 'The dumbbell follows in a shallow arc, hanging under the elbow.'); assert.equal(asker.short('Got it.'), 'Got it.');
  let long = []; for (const [ex, s] of Object.entries(SHEETS)) for (const x of s.ask) { const r = asker.answer(x.ask, [ex]); if (r && r.short.length > 175) long.push(`${ex}: ${r.short}`); } assert.deepEqual(long, []);
});
