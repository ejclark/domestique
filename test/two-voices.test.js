/** Whose words are whose, in a line with the coach and the rider in it (src/two-voices.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { split, joinedIn } from '../src/two-voices.js';
import { EchoGuard } from '../src/talk.js';

const COACH = 'that is a lovely start so ease into the warm up and let your heart rate come to you slowly over the next few minutes'.split(' ');
const rider = (text, coach = COACH) => { const w = text.split(' '); const { keep } = split(w, coach); return w.filter((x, i) => keep[i]).join(' '); };

test('the coach first, then the rider: only the rider is left, words they share included', () => {
  assert.equal(rider('that is a lovely start so ease into what should I do about the pain in my knee'), 'what should I do about the pain in my knee');
  assert.equal(rider('ease into the warm up and hold on'), 'hold on');
  assert.equal(rider('ease into the how warm up is and my let power'), 'how is my power', 'both at once');
});

test("the coach alone, garbled, is all the coach's", () => {
  assert.equal(rider(COACH.join(' ')), ''); assert.equal(rider('a lovely start so he is into the warm up and let your part rate come to you'), '');
  assert.equal(joinedIn('a lovely start so he is into the warm up and let your part rate come to you'.split(' '), COACH), false);
});

test("the rider alone keeps every word, the coach's own phrase said back to it too", () => {
  for (const t of ['no I meant the next few minutes', 'my heart rate is high', 'how is my power']) assert.equal(rider(t), t);
  assert.equal(joinedIn('what about my'.split(' '), COACH), true); assert.equal(joinedIn(['my', 'knee'], COACH), false);
});

test('two lines back to back are one stream, a line said twice is not, and the words keep their capitals', () => {
  let t = 0; const g = new EchoGuard({ now: () => t }); g.said('Ease under 180 watts.'); t = 2000; g.said('Then a rest.'); g.said('Then a rest.', { cue: true });
  assert.deepEqual(g.stream(), ['ease', 'under', '180', 'watts', 'then', 'a', 'rest']); assert.equal(g.joined('ease under 180 watts then a rest'), false);
  assert.equal(g.rider('Ease under 180 watts then a rest. What about Sunday?'), 'What about Sunday?'); assert.equal(g.rider('ease under'), ''); assert.equal(g.rider('What about Sunday?'), 'What about Sunday?');
});
