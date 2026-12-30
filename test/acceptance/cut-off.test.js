/**
 * "The mic still seems to cut off when I start to talk" (Eric, Dec 22, after a practice ride at his desk). The rider's questions:
 * "when I start talking over it, does it stop and hear me?", "can I stop for breath?" and "does it answer all of what I said?"
 * The rider-first tests passed all along because their microphone never heard the coach; this one sits beside the
 * speakers (desk.mjs). The words are made up, because the repo is public.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { normal } from '../../src/talk.js';
import { unsent, wordsOf } from '../../src/words-out.js';
import { desk } from '../fixtures/desk.mjs';

const COACH = [
  'That is a lovely start, so ease into the warm-up and let your heart rate come to you slowly over the next few minutes.',
  'Interval 2. Five minutes at 150 to 170 watts, then a rest.',
  'Heart rate 124, right where it should be for this part of the ride.',
];
/** Not a question: it only has to be in the record that goes to his account. */
const REMARK = 'the numbers on this screen are too small to read';
const RIDER = ['what should I do about my sore knee when it starts to hurt', REMARK, 'how is my power', 'should I ease off a bit now because my legs are really heavy today'];
/** Everything that got anywhere: answered, asked, or kept. */
const reached = (r, say) => normal([...r.asked.map((q) => q.messages.at(-1).content.split('Heard: ').at(-1)), ...(say === REMARK ? unsent(r.log.sessions.at(-1)).map(wordsOf) : []), ...r.lines('heard').filter((h) => h.act === 'answer').map((h) => h.text)].join(' ')).split(' ');
const share = (say, r) => { const got = reached(r, say); const words = normal(say).split(' '); return words.filter((w) => got.includes(w)).length / words.length; };
/** The rider starts `at` ms into a line of the coach's. */
const talkOver = async (line, at, say, o) => {
  const r = desk({ ms: 1500, reply: () => 'Hold it there for now.', ...o });
  await r.wait(20000); r.director.answer(line); await r.wait(at);
  const span = await r.talks(say); await r.wait(12000);
  return { r, span, heard: share(say, r) };
};

for (const hears of ['near', 'even', 'headset']) {
  test(`talking over the coach, ${hears === 'headset' ? 'on a headset' : `through the speakers (${hears})`}: it stops, and the words get through`, async () => {
    const shares = [];
    for (const line of COACH) for (const at of [500, 1500, 2500, 3500]) for (const say of RIDER) {
      const { r, span, heard } = await talkOver(line, at, say, { hears });
      shares.push(heard);
      if (hears === 'even' && say === 'how is my power') continue; // four words, all of them under the coach's: only the mean counts
      const what = `"${say}" ${at} ms into "${line.slice(0, 20)}"`;
      if (r.spoken[0].end - span.from > 3500) assert.ok(r.spoken[0].cut, `the coach talked on over ${what}`);
      assert.ok(r.over(span) <= (hears === 'even' ? 3500 : 2200), `${r.over(span)} ms of the coach over ${what}`);
      assert.ok(heard >= 0.5, `${Math.round(heard * 100)}% got through of ${what}`);
    }
    const mean = shares.reduce((a, b) => a + b) / shares.length;
    assert.ok(mean >= (hears === 'even' ? 0.9 : 0.97), `${Math.round(mean * 100)}% of the words got through`);
  });
}

test("the coach alone in the room never stops itself, answers itself or takes its own words for the rider's", async () => {
  for (const line of COACH) {
    const r = desk(); await r.wait(20000); r.director.answer(line); await r.wait(15000);
    assert.ok(!r.spoken[0].cut, line); assert.equal(r.asked.length, 0); assert.ok(r.lines('heard').every((h) => /own voice/.test(h.why)));
  }
});

test('a room that garbles the coach badly stops it twice at most, and what was cut is said again; one that garbles a little, never', async () => {
  const calm = desk({ garbled: [2, 5, 9, 14, 18] }); await calm.wait(20000); calm.director.answer(COACH[0]); await calm.wait(20000); assert.ok(!calm.spoken[0].cut); assert.equal(calm.asked.length, 0);
  const r = desk({ garbled: [6, 7, 8] }); await r.wait(20000);
  for (let i = 0; i < 5; i++) { r.director.answer(`${COACH[0]} ${i}`); await r.wait(25000); }
  assert.equal(r.spoken.filter((x) => x.cut).length, 2); assert.ok(!r.spoken.findLast((x) => x.text.endsWith('0')).cut, 'in the end it is heard whole'); assert.equal(r.asked.length, 0);
});

test('a pause for breath, twice: nothing is said over the rider, and the answer is to all of it', async () => {
  for (const hears of ['near', 'headset']) {
    const r = desk({ hears, ms: 1500, reply: () => 'Three is plenty today.' }); await r.wait(20000);
    const span = await r.talks('I think the intervals are ... far too long for me ... and should I cut them down ... or keep going as they are for now'); await r.wait(8000);
    assert.equal(r.over(span), 0, 'not a word over them');
    assert.match(r.asked.at(-1).messages.at(-1).content, /I think the intervals are far too long for me and should I cut them down or keep going as they are for now/);
    assert.equal(r.lines('spoke').length, 1, 'one answer, not one for each piece'); assert.ok(r.asked.length <= 4, `${r.asked.length} calls`);
  }
});

test('an answer never starts over the rider, however long they take to finish', async () => {
  const r = desk({ hears: 'headset', ms: 1500 }); await r.wait(20000);
  const span = await r.talks('should I ease off a bit ... because my legs are heavy and I slept badly and to be fair I have been sitting at this desk all day without moving and I had a big lunch'); await r.wait(8000);
  assert.equal(r.over(span), 0); assert.equal(r.lines('spoke').length, 1);
});

test('tapped to talk: the coach stops at the tap, waits for the first word, and takes the line as meant for it', async () => {
  const r = desk(); await r.wait(20000); r.director.answer(COACH[0]); await r.wait(1000); r.talk.attend(); await r.wait(100);
  assert.ok(r.spoken[0].cut); await r.wait(2500); assert.equal(r.director.say('Pick it up a little.', 'nudge'), false, 'time to think first');
  await r.talks('the lights in here are a funny colour'); await r.wait(5000);
  assert.match(r.asked[0].messages.at(-1).content, /funny colour/); assert.equal(r.said().at(-1), 'Nice.');
});

test('near max heart rate a tap still gets an answer, and it is to ease off', async () => {
  const r = desk(); await r.wait(20000); r.s.hot = { kind: 'ease', hr: 186, over: false }; r.talk.attend(); await r.talks('the lights in here are a funny colour'); await r.wait(3000);
  assert.equal(r.asked.length, 0); assert.match(r.said().at(-1), /near your max/);
});

test('a tap that led to nothing does not make a line minutes later the coach\'s', async () => {
  const r = desk(); await r.wait(20000); r.talk.attend(); await r.wait(60000); await r.talks('the lights in here are a funny colour'); await r.wait(3000); assert.equal(r.asked.length, 0);
});
