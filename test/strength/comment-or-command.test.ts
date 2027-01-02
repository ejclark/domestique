/**
 * A remark about the workout, or a word that changes it (Eric, Dec 31: a weight inside a remark changed the next set). Nothing is asked:
 * no remark may change a thing, and every command must land, also the way a slow microphone writes them down, broken into lines seconds
 * apart or run together into one. Every line here is made up.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from './buddy-gym.ts';

const workout = { name: 'W', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 30 }, { ex: 'curl', sets: 2, low: 8, high: 12, reps: 10, weight: 15 }] };
/** In a rest between two sets of the bench at 30, with nothing being said. */
async function resting({ room = false, at = 'rest' }: { room?: boolean; at?: string } = {}) {
  const g = gym({ key: null, room, workout });
  await g.wait(20);
  if (at === 'ready') return g;
  await g.say('ready');
  await g.wait(45);
  await g.say('done');
  await g.wait(30);
  assert.equal(g.session.phase, 'rest');
  return g;
}
/** What a word could change: the weights and reps to come, what is kept, and where the workout stands. */
const stands = (g) => JSON.stringify([g.session.phase, g.session.i, g.session.steps.map((s) => [s.ex, s.weight, s.reps]), g.session.log.map((r) => [r.ex, r.weight, r.reps, r.rir])]);
const weights = (g) => [...new Set(g.session.steps.slice(g.session.i + (g.session.phase === 'rest' ? 1 : 0)).filter((s) => s.ex === 'db-bench').map((s) => s.weight))];

/** Pieces with "|" between them: as they come from a microphone that cuts at every breath. */
const REMARKS = [
  'the plates look odd in the picture it says | 20 pounds | and the shadow is gone',
  'so the number up there is like | 20 pounds | and I had something else in mind',
  'this screen shows 20 pounds and the plan said 30',
  'I think it read | 20 pounds | last time as well',
  'the picture still has 15 pounds on it which looks wrong to me',
  'you know when I said 25 pounds earlier it wrote down something else',
  'the dial goes from 5 to 45 pounds so that part is right',
  'my left arm is fine with 20 pounds but the right one shakes',
  'it said 20 pounds out loud and then showed 30',
  'why does it say 20 pounds there',
  'I used to do 20 pounds a year ago',
  'the last set felt like 45 pounds honestly',
  'the button that says plus 5 pounds is too small to hit',
  'there should be a way to see that 20 pounds is for one hand',
  'that rest was about 90 seconds and it felt long',
  'the clock said 20 and then it jumped to 15',
  'the label up top reads | 15 pounds | and then it fades out',
  'I noticed the | 25 pounds | text runs into the picture',
  'so when I go from 20 pounds to 30 the plates do not move',
  'the coach told me 20 pounds twice',
  'I like that it counts to 10 with me',
  'if I wanted 20 pounds I would not know where to press',
  'the warm up was 10 pounds and that is about right',
  'on the phone it was 35 pounds and here it is 30',
  'some days 20 pounds feels heavy',
  'I have to squint to read the 30 pounds up there',
  'note the weight says 20 pounds but the voice says 30',
  'feedback the 20 pounds label is cut off at the bottom',
];
/** [what is said, the bench's weight after it] */
const COMMANDS = [
  ['make it 20', 20], ['20 pounds', 20], ['change it to 20', 20], ['switch the weight to | 20 pounds', 20], ['I need 25 on each hand', 25], ['I need 25 | on each hand', 25],
  ['set the weight to 25 please', 25], ['go down to 20', 20], ['drop it to 15', 15], ['give me 25 pounds', 25], ['use 20 pounds', 20], ['bench 25', 25], ['make the bench 20', 20],
  ['25 in each hand', 25], ['I want to do 20 pounds', 20], ['can you make it 25', 25], ['lighter', 25], ['five pounds lighter', 25], ['put me at 20', 20], ['actually make it 25', 25],
  ['can you change the weight | to 20 pounds', 20], ['lets go with 20', 20], ['make it | 20 pounds', 20],
];
/** A command run onto the end of a remark, as one line or as the breath right after it. */
const MERGED = [
  ['the plates look odd make it 20', 20], ['that one felt off to me | make it 20', 20], ['the picture is still wrong anyway change it to 20', 20], ['my shoulder does not like that set go down to 20 pounds', 20],
  ['it says 30 and that is too much give me 20 pounds', 20], ['the text runs into the picture | can you change the weight to 20 pounds', 20], ['not a fan of that sound okay make it 25', 25], ['I can not read that from here use 20 pounds', 20],
];

/** Pieces a breath or a few seconds apart. */
async function told(g, line, gap) {
  for (const part of line.split('|')) {
    await g.say(part.trim());
    await g.wait(gap);
  }
  await g.wait(8);
}
const wrong = { remarks: [], commands: [], merged: [] };
let remarks = 0, commands = 0, merged = 0;

test('Q: I talk about the screen, and a weight is in it. Does my workout stay as it is?', async () => {
  for (const at of ['rest', 'ready']) for (const line of REMARKS) for (const gap of [0.5, 2, 3]) {
    const words = line.split('|').length > 1 ? [line, line.replaceAll(' |', '')] : [line, line.split(' ').map((w, k) => (k && k % 4 === 0 ? `| ${w}` : w)).join(' ')];
    for (const said of words) {
      const g = await resting({ at }), before = stands(g);
      await told(g, said, gap);
      remarks += 1;
      if (at === 'ready' ? JSON.stringify(weights(g)) !== '[30]' : JSON.stringify(JSON.parse(stands(g))[2]) !== JSON.stringify(JSON.parse(before)[2]) || JSON.stringify(JSON.parse(stands(g))[3]) !== JSON.stringify(JSON.parse(before)[3])) wrong.remarks.push(`${at} ${gap}s: ${said} → ${weights(g)} ${g.last()}`);
    }
  }
  assert.deepEqual(wrong.remarks, [], `${wrong.remarks.length} of ${remarks} changed something`);
});

test('Q: I ask for a weight. Does it change at once, and is it said back once?', async () => {
  for (const at of ['rest', 'ready']) for (const [line, to] of COMMANDS) for (const gap of [0.5, 2]) {
    const g = await resting({ at });
    if (at === 'ready' && line === 'lighter') continue;
    const from = g.now();
    await told(g, line, gap);
    commands += 1;
    const back = g.since(from).filter((s) => new RegExp(`\\b${to} (?:pounds|each)|each hand`).test(s));
    if (!weights(g).every((w) => w === to)) wrong.commands.push(`${at} ${gap}s: ${line} → ${weights(g)} ${g.last()}`);
    else if (!back.length) wrong.commands.push(`${at} ${gap}s: ${line}: nothing said back: ${g.since(from)}`);
  }
  assert.deepEqual(wrong.commands, [], `${wrong.commands.length} of ${commands} did not land`);
});

test('Q: The microphone runs my command into the end of my remark. Does it still land?', async () => {
  for (const at of ['rest', 'ready']) for (const [line, to] of MERGED) for (const gap of [0.5, 2]) {
    const g = await resting({ at });
    await told(g, line, gap);
    merged += 1;
    if (!weights(g).every((w) => w === to)) wrong.merged.push(`${at} ${gap}s: ${line} → ${weights(g)} ${g.last()}`);
  }
  assert.deepEqual(wrong.merged, [], `${wrong.merged.length} of ${merged} did not land`);
});

test('Q: "20 pounds" on its own, well after I last said something about the screen. A command again?', async () => {
  for (const [wait, to] of [[5, 20], [1, 30]]) {
    const g = await resting();
    await g.say('the light in this picture is a bit dark');
    await g.wait(wait);
    await g.say('20 pounds');
    await g.wait(5);
    assert.deepEqual(weights(g), [to], `${wait} s after it`);
  }
});

test('Q: It changed, and I want the old one. "Back to 30", or "undo"', async () => {
  for (const line of ['back to 30', 'go back to 30 pounds', 'undo that', 'make it 30']) {
    const g = await resting();
    await g.say('make it 20');
    await g.wait(6);
    assert.deepEqual(weights(g), [20]);
    await g.say(line);
    await g.wait(6);
    assert.deepEqual([weights(g), g.session.phase], [[30], 'rest'], line);
  }
});
