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
  all(["what's next", 'say that again', 'how much weight', 'how many reps', 'what am I doing next'], { type: 'again' });
  all(['too heavy', 'that was way too heavy', 'go lighter'], { type: 'lighter' });
  all(['too easy', "that's too light", 'go heavier'], { type: 'heavier' });
  all(["I'm okay", "I'm fine", 'carry on', 'resume'], { type: 'resume' });
  all(['end the workout', "I'm done for the day", "let's call it"], { type: 'finish' });
  all(['be quiet', 'stop talking'], { type: 'quiet' });
});

test('a weight by name, and taking back a "done"', () => {
  all(['make it 20', 'make it 20 pounds', 'drop it to 20 pounds', 'change the weight to 20', "let's go down to 20"], { type: 'weight', weight: 20 });
  all(['make it 22.5 pounds', 'make it 22 and a half'], { type: 'weight', weight: 22.5 });
  all(['undo', "I wasn't done", 'go back'], { type: 'undo' });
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
