/**
 * Strength program (strength.html, explore): the questions a home lifter
 * asks, each with the answer the screen must give, written before the
 * build (LESSONS.md). The lifter's need: "structure in what lifts to do,
 * how many reps". Screens are the page's own view models as text
 * (src/strength/batch.js), the same text blind lifters are shown.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { strengthScreens, BATCH_NOW } from '../../src/strength/batch.js';
import { DemoDriver } from '../../src/strength/demo.js';
import { speechFor } from '../../src/strength/words.js';
import { programView, toText } from '../../src/strength/render.js';
import { DEFAULT_KIT } from '../../src/strength/library.js';

const screens = strengthScreens();
const html = readFileSync(new URL('../../strength.html', import.meta.url), 'utf8');
const has = (screen, ...res) => res.forEach((re) => assert.match(screens[screen], re, `${screen} shows ${re}`));
const today = (screen) => screens[screen].split('## Today')[1].split('## How it moves up')[0];

test('Q1 "What do I do today?" Today\'s day as a plain list: each lift with sets x reps, weight and rest, no coach needed', () => {
  has('pick', /## Today: Day A · Split squat, bench, row/, /about 36 min · 22 sets/);
  has('pick', /1\. Superset · rest 15 s between, 75 s after each pair/);
  has('pick', /1A Rear-foot-elevated split squat: 3 × 8-12 each side \(aim 10\) · 25 lb each hand/);
  has('pick', /1B One-arm dumbbell row: 3 × 8-12 each side \(aim 10\) · 40 lb dumbbell/);
  has('pick', /2A Dumbbell bench press: 3 × 8-12 \(aim 10\) · 40 lb each hand/);
  assert.equal(today('pick').match(/^ {2}\d[AB]? /gm).length, 8, 'eight lifts listed');
});

test('Q2 "How heavy on split squats?" 25 lb in each hand to start, a guess to adjust after the first set, 8-12 each leg stopping 1-3 short', () => {
  has('pick', /Rear-foot-elevated split squat: 3 × 8-12 each side \(aim 10\) · 25 lb each hand \(starting guess: adjust after set 1\)/);
  has('pick', /big lifts stop with 1 to 3 reps left/);
});

test('Q3 "How do I put 85 on the EZ bar?" It says which plates go on each side', () => {
  has('pick', /EZ-bar Romanian deadlift: 3 × 8-12 \(aim 10\) · 85 lb on the EZ bar \(bar \+ 25 \+ 5 \+ 2\.5 a side\)/);
});

test('Q4 "I only have 25 minutes." The short version keeps the main lifts, says what it skips, and fits', () => {
  has('pick-short', /\[Switch on\] Short on time: 25-minute version \(main lifts only\)/, /## Today: Day B/, /about 20 min · 12 sets/);
  has('pick-short', /skipped Goblet squat, Seated dumbbell shoulder press, EZ-bar skull crusher, Band face pull/, /They come back next time/);
  assert.equal(today('pick-short').match(/^ {2}\d[AB] /gm).length, 4);
});

test('Q5 "My 52.5s are too easy for presses, now what?" The summary names the next rung; the rules give the whole ladder', () => {
  has('summary', /Dumbbell bench press: 3 × 12, 12, 12 at 52\.5 lb each hand.*heaviest weight.*next time the range goes to 20, aim for 13 reps, same weight/);
  has('pick', /At the heaviest dumbbell \(52\.5 lb\).*range goes to 20 reps, then you lower over 3 seconds, then the lift moves to a harder version \(single-leg, 1½ reps, or the EZ bar, which loads to about 195 lb\); with no harder version, one more set/);
});

test('Q6 "When do I go up in weight, and by how much?" Top of the range at the planned effort; the next real setting', () => {
  has('pick', /when every set reaches the top of the range at that effort, use the next weight \(dumbbells go up 2\.5 lb to 25, then 5 lb; the EZ bar by a pair of plates\)/, /Otherwise keep the weight and get one more rep/);
  has('summary', /Rear-foot-elevated split squat.*Up next time: 25 lb each hand → 30 lb each hand, aim for 8 reps/);
});

test('Q7 "Which days this week? What if I can do 4?" Suggested days, and a setting for 2, 3 or 4 days', () => {
  has('pick', /Days a week: \[ \] 2 days, full body \[x\] 3 days, full body \[ \] 4 days, upper and lower/, /Suggested week: Mon Day A, Wed Day B, Fri Day C/);
  has('pick-4day', /\[x\] 4 days, upper and lower/, /Mon · Upper 1/, /Tue · Lower 1/, /Thu · Upper 2/, /Fri · Lower 2/);
});

test('Q8 "Am I doing enough for each muscle?" Hard sets per muscle a week against about 10', () => {
  has('pick', /Hard sets per muscle a week \(aim about 10; a row counts half for biceps\): quads 14, hamstrings 11, glutes 21, chest 9, back 9, shoulders 8, rear delts 9, biceps 11, triceps 10/);
});

test('Q9 "What changes when I lean out later?" Same lifts and sets; one line why; no food numbers', () => {
  const base = { days: 3, short: false, superset: true, kit: DEFAULT_KIT, lifts: {}, sessions: [], startAt: BATCH_NOW, now: BATCH_NOW };
  const build = programView({ ...base, phase: 'build' });
  const lean = programView({ ...base, phase: 'lean' });
  assert.deepEqual(lean.today.groups, build.today.groups);
  assert.match(toText(lean), /Lean out: same lifts, same sets and reps, keep pushing the weights/);
  assert.doesNotMatch(toText(lean), /calorie|kcal|protein/i);
});

test('Q10 "Did Day A Monday without the coach. What now?" It marks Day A done and Day B is next', () => {
  has('pick-short', /\[ \] Mon · Day A · Split squat, bench, row · done ✓/, /\[x\] Wed · Day B .* · next up/);
  has('pick', /\[Button\] I did Day A without the coach/);
});

test('Q11 "What exactly do I do right now?" (coach) The lift, reps each side x weight, how close to failure, one Done button', () => {
  has('set', /HUGE: Rear-foot-elevated split squat/, /10 reps each side × 25 lb each hand/, /Stop with 1 to 3 left in the tank/, /Giant button.*Done/);
});

test('Q12 "How long until my next set, and what is it?" (coach) A huge countdown and the next set\'s target', () => {
  has('rest', /HUGE countdown: 0:48/, /Next: Rear-foot-elevated split squat, set 2 of 3: 10 reps each side × 25 lb each hand/);
  has('rest', /Reps left in the tank\? \[0\] \[1\] \[2\] \[3\] \[4\+\]/);
});

test('Q13 "Phone on the floor: will it tell me the next set before rest ends?" A heads-up with the target at 10 s', () => {
  const line = speechFor({ type: 'heads-up', sec: 10, next: { kind: 'work', name: 'Goblet squat', load: 'one', set: 2, of: 3, reps: 8, weight: 25 } });
  assert.equal(line.say, '10 seconds. Next: Goblet squat, Set 2 of 3, 8 reps at 25 pounds.');
  assert.equal(line.chime, 'heads');
});

test('Q14 "Can I see it work without lifting?" Show me runs a made-up workout to its summary in under a minute', () => {
  assert.match(html, /<button id="show"[^>]*>Show me: a 1-minute made-up workout, no input<\/button>/);
  const d = new DemoDriver(0);
  let t = 0;
  while (!d.done && t < 60000) { d.tick(t); t += 250; }
  assert.equal(d.done, true, `finished by ${t} ms`);
});

test('the repo copy stays generic: the home kit, no owner name', () => {
  for (const s of Object.values(screens)) assert.doesNotMatch(s, /Eric|Bowflex|REP Nighthawk|Peloton/);
  has('pick', /Home kit: adjustable dumbbells to 52\.5 lb, EZ bar and plates, bench with leg attachment, bands\./);
});

test('the page is its own: not linked from the ride app, deployed by build-site.sh', () => {
  assert.doesNotMatch(readFileSync(new URL('../../index.html', import.meta.url), 'utf8'), /strength\.html/);
  assert.match(readFileSync(new URL('../../.github/workflows/build-site.sh', import.meta.url), 'utf8'), /for f in [^;]*strength\.html/);
});
