/** What plain talk means at which moment, and what it never means (ADR 0100). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aboutLifting, meantFor, namesLifting, wholeLine, yesNo, surelyLifting, only } from '../../src/strength/plain-talk.ts';

const is = (at, type, lines) => { for (const l of lines) assert.equal(meantFor(l, at)?.type ?? null, type, `${at}: "${l}"`); };

test('a set ends on the words people have for it, and only in a set', () => {
  is('set', 'done', ["I'm done", 'racked it', "that's the set", 'hit failure', 'okay finished that one', 'set complete', 'eight and done']);
  is('ready', null, ['racked it', "that's the set"]);
  assert.equal(meantFor("that's nine reps", 'set').reps, 9);
});

test('the same words about something else mean nothing here', () => {
  is('set', null, ["I'm done with the dishes", 'are you done', 'almost done', "she's finished her homework", 'we got about seven days', 'he said he was done', 'yeah I did it at six']);
  is('ready', null, ['are you ready', 'dinner is almost ready', "when you're ready to go home"]);
  is('rest', null, ['can I skip the meeting', 'no you can start with the fives', 'it was a heavy week for the team at work']);
});

test('a rest: more of it, less of it, the weight, what is next', () => {
  is('rest', 'more', ['I need another minute', 'not ready yet', 'let me catch my breath']);
  is('rest', 'skip', ['skip the rest', "I'm rested up"]);
  is('rest', 'lighter', ['that was way too heavy', 'can we go lighter']);
  is('rest', 'heavier', ['that was too easy', 'give me more weight']);
  is('rest', 'again', ["what's next", 'how much weight is this one']);
  assert.equal(meantFor('that felt heavier than it should have', 'rest'), null, 'not a wish for more: Claude reads it');
  assert.notEqual(meantFor('bump it up five pounds', 'rest')?.weight, 5, 'five more, not five');
  assert.deepEqual([meantFor('could have done two more', 'rest').rir, meantFor('one in reserve', 'rest').rir], [2, 1]);
});

test('a phrase inside a longer line is marked loose: with others talking it is asked about, never acted on', () => {
  assert.equal(meantFor('holy cow that is way too heavy for my arms today', 'rest').loose, true);
  assert.equal(meantFor("that's the set", 'set').loose, undefined);
});

test('yes and no are the whole line', () => {
  assert.deepEqual(['yes', 'yeah all of them', 'nope', 'no I missed two', 'yes good boy', 'no it should not go there'].map(yesNo), ['yes', 'yes', 'no', 'no', null, null]);
});

test('what sounds like something for a trainer: my body, this lift; "set it down" is no set', () => {
  assert.equal(aboutLifting('should my elbows be tucked in on this one'), true);
  assert.equal(aboutLifting('my sister wants us there by six'), false);
  assert.deepEqual([namesLifting('okay set it down easy'), namesLifting('that set was hard')], [false, true]);
});

test('the numbers in it: how many were done, how many were left, how heavy; each at its edges', () => {
  const D = (reps, plain, loose?) => ({ type: 'done', ...(reps && { reps }), plain, ...(loose && { loose }) });
  const left = (rir, plain = true) => ({ type: 'log', rir, plain });
  const table = [
    ['set', 'one rep and done', D(1, true)], ['set', 'I did one and I am finished', D(1, false)], ['set', 'fifty reps and done', D(50, true, true)], ['set', 'fifty one reps and done', D(null, true, true)],
    ['set', 'that was nine and I am done', D(9, false)], ['set', 'cranked out 12 done', D(12, true, true)], ['set', 'did 11 per arm and finished', D(11, true, true)], ['set', 'I got eight and ten reps done', null], ['set', 'I did 185 for five', null], ['set', 'it was nine', null],
    ['rest', 'it was nine', { type: 'log', reps: 9, plain: false }], ['rest', 'it was one', { type: 'number', n: 1, plain: false }], ['rest', 'I got one', { type: 'log', reps: 1, plain: false }], ['rest', 'I got nine reps', { type: 'log', reps: 9, plain: true }], ['rest', 'it was seven and a half', null],
    ['checkin', 'I got nine reps', { type: 'log', reps: 9, plain: true }], ['ready', 'I got nine reps today at work', null],
    ['rest', 'two left', left(2)], ['rest', 'one left', left(1)], ['checkin', 'one left', left(1)], ['rest', 'nine left in the tank', left(4)], ['rest', 'six in reserve', left(4)], ['rest', 'four in reserve', left(4)], ['rest', 'three in reserve', left(3)],
    ['rest', 'two more would have failed', left(2)], ['rest', 'seven more would have failed', left(4)], ['checkin', 'there was three on the table', left(3)],
    ['rest', 'is it nine', null], ['rest', 'did you get nine', null], ['rest', 'they had two left', null],
    ['rest', 'no, six', { type: 'number', n: 6, fix: true, plain: false }], ['rest', 'no I got six', { type: 'log', reps: 6, fix: true, plain: false }],
    ['rest', 'done', { type: 'done', plain: false }], ['set', 'ready', { type: 'ready', plain: false }], ['rest', 'the oven is done now', null], ['set', 'the bus is ready now', null],
    ['rest', 'drop it', null], ['rest', 'drop the weight', { type: 'lighter', plain: true }],
    ['rest', '5 more pounds', { type: 'poundsby', by: 5, plain: true }], ['rest', 'add 15 pounds', { type: 'poundsby', by: 15, plain: true }], ['rest', 'bump it to 15 pounds', { type: 'weight', weight: 15, plain: true }], ['rest', 'use the 25 pound ones', { type: 'weight', weight: 25, plain: true }], ['rest', '3 pounds', { type: 'weight', weight: 3, plain: true }], ['rest', 'I weigh 180 pounds', null],
    ['rest', 'what', { type: 'repeat', plain: false }], ['rest', 'stop workout', { type: 'finish', plain: true }], ['rest', 'thirty more seconds', { type: 'more', plain: true, loose: true }],
  ];
  for (const [at, line, want] of table) assert.deepEqual(meantFor(line, at), want, `${at}: "${line}"`);
});

test('what a fresh reviewer broke (Dec 26): cheering yourself on ends nothing, a number of sets is no number of reps, a remark about a lift drops none', () => {
  is('set', null, ['come on finish the set', 'lets finish this set', 'im going to finish the set', 'i can finish this set', 'count the set', 'two sets down one to go', 'dont let it hit failure', 'three sets done after this', 'i did two warm ups', 'one arm done', 'right arm done', 'i did six so far']);
  for (const l of ['two sets done', 'okay set two done', 'set three done']) assert.deepEqual([meantFor(l, 'set').type, meantFor(l, 'set').reps], ['done', undefined], l);
  assert.equal(meantFor("8 set's over", 'set').reps, 8, 'the recogniser writes "8, set\'s over" like that');
  is('rest', null, ['i hate squats but okay', 'i take the row slowly', 'i am going to leave the bench flat']);
  is('rest', 'skiplift', ['skip the curls', 'can we drop the rows today']);
  assert.notEqual(meantFor('i need to take the bench down a notch', 'rest')?.type, 'skiplift');
  assert.equal(wholeLine('holy cow that is way too heavy for my arms today', 'rest'), null, 'on the phone a phrase in a longer line is left to Claude');
  assert.equal(wholeLine('skip the curls', 'rest').type, 'skiplift');
});

test('what a second reviewer broke (Dec 26): "about two" is what was left, a step up is no count, "last rep" ends nothing', () => {
  for (const l of ['about two', 'maybe two', 'like two', 'probably two', 'I think two', 'two maybe', 'at least two', 'a couple']) assert.deepEqual([meantFor(l, 'rest')?.type, meantFor(l, 'rest')?.n], ['number', 2], l);
  assert.equal(meantFor('could have done two', 'rest').rir, 2);
  is('rest', null, ['that was a good one', 'nice one', 'one more to go', 'two more to go', 'ten more', 'two more sets']);
  is('rest', 'heavier', ['go up five', 'lets go up 5']);
  is('rest', 'lighter', ['go down five']);
  is('set', null, ['last rep', 'good rep', 'rep eight', 'over', 'out', 'not to failure', 'its over there', 'breathe out']);
});

test('too long a line is a story, not a command: fourteen words are the most', () => {
  assert.equal(meantFor('well okay I think that is way too heavy for me to do today', 'rest')?.type, 'lighter');
  assert.equal(meantFor('well okay I think that is way too heavy for me to do today man', 'rest'), null);
  assert.deepEqual([yesNo('yes yes yes yes yes yes yes yes yes'), yesNo('yes yes yes yes yes yes yes yes yes yes')], ['yes', null]);
  assert.deepEqual(['my knees', 'my knees hurt', 'knees hurt bad', 'he hurt my knees', `my form ${'so '.repeat(38)}`.trim(), `my form ${'so '.repeat(39)}`.trim()].map(aboutLifting), [false, true, false, false, true, false]);
});

test('surely about lifting: a question with nothing of the rest of life in it, or how my body feels', () => {
  const surely = ['what muscles does this one work', 'should my elbows be tucked in on this one', 'how is my form on these', 'my left shoulder feels a bit tight', 'i think i did more reps last time'];
  const notSo = ['is this the form for my taxes', 'my back pay is not in the account', 'should i tell them about my raise', 'what do i eat at work', 'i ran into my ex at the shop', 'my left hand is on the wheel'];
  assert.deepEqual(surely.map(surelyLifting), surely.map(() => true));
  assert.deepEqual(notSo.map(surelyLifting), notSo.map(() => false));
});

test('the count in a line that says "one" of something else as well', () => {
  assert.deepEqual([only('seven and that was one heavy set'), only('got 9 and one of them was ugly'), only('one'), only('eight or nine')], [7, 9, 1, null]);
});
