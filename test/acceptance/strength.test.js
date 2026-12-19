/**
 * Coach between sets (strength.html, explore): the questions a home lifter
 * asks with sweaty hands and the phone on the floor, each with the answer
 * the screen must give, written before the build (LESSONS.md). Screens are
 * the page's own view models as text (src/strength/batch.js), the same text
 * blind lifters are shown.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { strengthScreens } from '../../src/strength/batch.js';
import { DemoDriver } from '../../src/strength/demo.js';
import { speechFor } from '../../src/strength/words.js';

const screens = strengthScreens();
const html = readFileSync(new URL('../../strength.html', import.meta.url), 'utf8');
const has = (screen, ...res) => res.forEach((re) => assert.match(screens[screen], re, `${screen} shows ${re}`));

test('Q1 "I have about 30 minutes. Which workout fits?" The picker gives minutes per workout and the superset saving', () => {
  has('pick', /Full body A · about 27 min/, /Short day · about 19 min/, /Supersets on: .*about 13 min saved/);
});

test('Q2 "What does turning supersets off cost me?" About 13 min more: 40 instead of 27, with 90 s rests', () => {
  has('pick-straight', /Full body A · about 40 min/, /straight sets, 90 s rests/, /save about 13 min/);
});

test('Q3 "What exactly do I do right now?" The lift, reps x weight, how close to failure, and one Done button', () => {
  has('set', /HUGE: Goblet squat/, /10 reps × 35 lb dumbbell/, /Stop with 1 to 3 left in the tank/, /Giant button.*Done/);
});

test('Q4 "Is 35 lb what I should use?" It says the weight is a starting guess and how to fix it', () => {
  has('set', /starting guess/, /fix it after the set/);
});

test('Q5 "How long until my next set, and what is it?" A huge countdown and the next set\'s target', () => {
  has('rest', /HUGE countdown: 0:48/, /Next: Goblet squat, set 2 of 3: 10 reps × 35 lb dumbbell/);
});

test('Q6 "I did 11, not 10, and had about 2 left. How do I log that?" Reps + and a one-tap 0-4+ row, on the rest screen', () => {
  has('rest', /Logged One-arm row: 10 reps/, /\[reps − \+\]/, /Reps left in the tank\? \[0\] \[1\] \[2\] \[3\] \[4\+\]/);
});

test('Q7 "Which lifts go heavier next time, and by how much?" The summary names each raise with old and new weight', () => {
  has('summary', /2 of 6 lifts go up next time/, /Goblet squat.*35 lb dumbbell → 40 lb dumbbell/, /Curl.*15 lb each hand → 20 lb each hand/);
});

test('Q8 "Why isn\'t my bench going up? I hit 12 every set." Because a set went to failure, closer than planned', () => {
  has('summary', /Dumbbell bench press: 3 × 12, 12, 12.*left in the tank: 2, 1, 0.*Same weight.*closer to failure than planned/);
});

test('Q9 "Phone on the floor: will it tell me the next set before rest ends?" A heads-up with the target at 10 s', () => {
  const line = speechFor({ type: 'heads-up', sec: 10, next: { kind: 'work', name: 'Goblet squat', load: 'one', set: 2, of: 3, reps: 8, weight: 25 } });
  assert.equal(line.say, '10 seconds. Next: Goblet squat, Set 2 of 3, 8 reps at 25 pounds.');
  assert.equal(line.chime, 'heads');
});

test('Q10 "Can I see it work without lifting?" Show me runs a made-up workout to its summary in under a minute', () => {
  assert.match(html, /<button id="show"[^>]*>Show me: a 1-minute made-up workout, no input<\/button>/);
  const d = new DemoDriver(0);
  let t = 0;
  while (!d.done && t < 60000) { d.tick(t); t += 250; }
  assert.equal(d.done, true, `finished by ${t} ms`);
});

test('the page is its own: not linked from the ride app, deployed by build-site.sh', () => {
  assert.doesNotMatch(readFileSync(new URL('../../index.html', import.meta.url), 'utf8'), /strength\.html/);
  assert.match(readFileSync(new URL('../../.github/workflows/build-site.sh', import.meta.url), 'utf8'), /for f in [^;]*strength\.html/);
});
