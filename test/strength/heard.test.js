import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHeard, isFeedback, isFeedbackEnd } from '../../src/strength/heard.js';

const all = (lines, want) => { for (const t of lines) assert.deepEqual(parseHeard(t), want, t); };

test('done words, with counting before them', () => {
  all(['done', 'Done.', "I'm done", 'finished', 'next', "okay I'm done", 'eight nine ten done', 'racked it', "that's done"], { type: 'done' });
  assert.deepEqual(parseHeard("done, got nine"), { type: 'done', reps: 9 });
  assert.deepEqual(parseHeard('done with two left'), { type: 'done', rir: 2 });
  assert.deepEqual(parseHeard('finished, only got 7 reps'), { type: 'done', reps: 7 });
});

test('"done" inside talk is not the end of a set', () => {
  all(["tell me when I'm done", 'almost done', 'have you ever done this with a heavier bar and a different grip I wonder'], null);
});

test('reps left in the tank, as words or digits', () => {
  assert.deepEqual(parseHeard('two'), { type: 'number', n: 2 });
  assert.deepEqual(parseHeard('3'), { type: 'number', n: 3 });
  assert.deepEqual(parseHeard('none'), { type: 'number', n: 0 });
  assert.deepEqual(parseHeard('maybe one'), { type: 'number', n: 1 });
  assert.deepEqual(parseHeard('to'), { type: 'number', n: 2 }, 'what recognition writes for a lone "two"');
  all(['two left', '2 left in the tank', 'two in the tank', 'I had two more', 'could have done two more', 'maybe two left'], { type: 'log', rir: 2 });
  all(['nothing left', 'that was failure', 'all out'], { type: 'log', rir: 0 });
  all(['plenty left', 'a lot more in me', 'could have done six more'], { type: 'log', rir: 4 });
});

test('reps done, and both at once', () => {
  all(['got eight', 'I got 8', 'only did eight', '8 reps'], { type: 'log', reps: 8 });
  assert.deepEqual(parseHeard('got eight with two left'), { type: 'log', reps: 8, rir: 2 });
});

test('rest, set-up and weight', () => {
  all(['skip', 'skip the rest', 'skip rest'], { type: 'skip' });
  all(['skip this lift', 'skip this one', 'next exercise'], { type: 'skiplift' });
  all(['more time', 'hold on', 'give me a minute', 'wait a second', "I'm not ready", 'not yet'], { type: 'more' });
  all(['ready', "I'm ready", 'okay ready', "let's go", 'all set', 'good to go'], { type: 'ready' });
  all(['say that again', 'could you repeat that', "I didn't catch that", 'what did you say'], { type: 'repeat' });
  all(["what's next", 'how much weight', 'how many reps', 'what am I doing next'], { type: 'again' });
  all(['too heavy', 'that was way too heavy', 'go lighter'], { type: 'lighter' });
  all(['too easy', "that's too light", 'go heavier'], { type: 'heavier' });
  all(["I'm okay", "I'm fine", 'carry on', 'resume'], { type: 'resume' });
  all(['end the workout', "I'm done for the day", "let's call it"], { type: 'finish' });
  all(['be quiet', 'stop talking'], { type: 'quiet' });
});

test('a weight by name, and taking back a "done"', () => {
  all(['make it 20', 'make it 20 pounds', 'drop it to 20 pounds', 'change the weight to 20', "let's go down to 20"], { type: 'weight', weight: 20 });
  all(['make it 22.5 pounds', 'make it 22 and a half'], { type: 'weight', weight: 22.5 });
  all(["I wasn't done", 'back to the set'], { type: 'undo' });
  all(['back', 'go back', 'undo', 'take that back', 'one step back'], { type: 'back' });
});

test('talk is talk: it goes to the buddy whole, never half-read as a command', () => {
  for (const t of ['', null, 'hello there', 'my wife got two more tickets for the show on Friday', 'I skipped lunch so this feels rough', "it's good but my grip was going", 'the next time we do this I want the weight sooner', 'that felt heavier than last week but my form was fine']) assert.equal(parseHeard(t), null, String(t));
  assert.deepEqual(parseHeard('7'), { type: 'number', n: 7 });
});

test('feedback for the builders is recognised by its plain words, and ends when they say so', () => {
  for (const t of ['feedback', 'I have some feedback', 'file an issue', 'can you log this as a feature request', 'make a note', 'write that down', 'note this for the report', 'bug report']) assert.equal(isFeedback(t), true, t);
  for (const t of ['two left', 'that was heavy', 'I made nine', 'note the time']) assert.equal(isFeedback(t), false, t);
  assert.equal(isFeedbackEnd("and that's it"), true);
  assert.equal(isFeedbackEnd('that is the thing'), false);
});

test('"I did 8 of 10": the first number is the reps done, however it is put', () => {
  all(['I did 8 of 10', 'I could only do eight of ten', 'I only got 8 on that one', 'I was only able to do 8', '8 of 10', '8/10', 'I did 8 out of 10 reps', 'I can only do 8', 'shooting for 10 but I can only do 8', 'I was shooting for ten and only got eight', 'I got 8 of the 10 that time'], { type: 'log', reps: 8 });
  all(['I did all 10', 'got all ten', 'I got ten'], { type: 'log', reps: 10 });
  assert.deepEqual(parseHeard('I did 8 of 10 with two left'), { type: 'log', reps: 8, rir: 2 });
  assert.deepEqual(parseHeard('only got 6 of 10 and nothing left in the tank'), { type: 'log', reps: 6, rir: 0 });
  assert.deepEqual(parseHeard('I could only do six, nothing left'), { type: 'log', reps: 6, rir: 0 });
  assert.deepEqual(parseHeard('got eight, two left'), { type: 'log', reps: 8, rir: 2 });
  all(["done, I got 8 out of 10", 'done 8 of 10'], { type: 'done', reps: 8 });
});

test('"I\'m going to lift 25": the weight in their hands, as digits or words, and never as reps', () => {
  all(["I'm going to lift 25", "I'm gonna use 25 pounds", 'I will do 25 pounds', 'my weight is 25', 'going with 25', 'start me at 25', "I'm going with twenty five", "I'm using the 25s", "okay let's start with 25", 'let me use 25 for this one', 'stay at 25'], { type: 'weight', weight: 25 });
  all(["let's do thirty", "I'll go 30", 'give me thirty'], { type: 'weight', weight: 30 });
  all(["I'm going to lift 22.5", "I'll use twenty two and a half", 'going with 22 1/2 pounds'], { type: 'weight', weight: 22.5 });
  all(['start me at seventeen and a half', "I'm using 17.5", 'going with seventeen point five'], { type: 'weight', weight: 17.5 });
  all(['25 pounds', 'twenty five pounds', 'the 25s'], { type: 'weight', weight: 25, bare: true });
  all(['25 pounds each hand', '25 in each hand', 'twenty five each', '25 a side', '25 a hand', '25s in both hands'], { type: 'weight', weight: 25, bare: true, each: true });
  all(['forties', 'the forties'], { type: 'weight', weight: 40, bare: true });
  all(['ten each', 'ten a side'], { type: 'unclear', n: 10, each: true }); // reps on one arm, or pounds
  all(['same as last time', 'same weight as last time', 'the usual', 'same as before', 'like last time'], { type: 'same' });
  all(['I used 25', 'that was 25 pounds', 'I went with twenty five'], { type: 'used', weight: 25 });
});

test('a number that could be pounds or reps is asked about, and a plan is not a count', () => {
  all(["let's do 10", "I'm going to do 10", "I'll go ten"], { type: 'unclear', n: 10 });
  assert.deepEqual(parseHeard('I did 25'), { type: 'unclear', n: 25 }, 'no set is that long');
  all(["I'll do 12 reps", "I'm going to do 10 reps", "I'm shooting for 10", 'with 25', 'at 20', 'that felt like an 8 out of 10', "I'm going to lift 25 next week with my brother", 'I did 25 minutes on the bike', "I'm going to need 10 minutes", 'I started at 20 years old', 'I did 25 with my brother last year'], null);
});

test('a number put right is that number, and "no" on its own is still a no', () => {
  assert.deepEqual(parseHeard('no, make it fifteen'), { type: 'weight', weight: 15, fix: true });
  assert.deepEqual(parseHeard('sorry, I used 20'), { type: 'used', weight: 20, fix: true });
  assert.deepEqual(parseHeard('I mean ten'), { type: 'number', n: 10, fix: true });
  assert.deepEqual(parseHeard('no, two left'), { type: 'log', rir: 2, fix: true });
  assert.deepEqual(parseHeard('no'), { type: 'no' });
  assert.equal(parseHeard('no idea what ten of those would do to me'), null);
  for (const t of ['pause', 'pause the workout', 'hold it there', 'coach pause'.slice(6), 'can we pause for a minute']) assert.equal(parseHeard(t)?.type, 'pause', t);
  assert.notEqual(parseHeard('pause at the bottom of the rep')?.type, 'pause');
});
