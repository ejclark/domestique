/**
 * Answer keys (test/ux/tasks.json) judged against the screens riders see:
 * each key takes a right answer in the rider's own words and refuses a wrong
 * one. Answers here are written by the key reviewer, not taken from riders.
 * Changes and reasons: docs/ux-keys-changelog.md.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { grade } from '../../tools/ux-eval/score.mjs';

const bank = JSON.parse(readFileSync(new URL('./tasks.json', import.meta.url), 'utf8'));
const task = (id) => bank.tasks.find((t) => t.id === id);

const CASES = {
  'live-02': { right: ['212 W to 240 W', 'between 212 and 240 watts', '212–240 W'], wrong: ['223 W', '240 W'] },
  'live-03': { right: ['1:20 left', 'about a minute and twenty seconds', '80 seconds'], wrong: ['3 minutes', '20 seconds'] },
  'live-04': { right: ['In 10s a rest starts; ease to 80 W to 110 W.', 'Rest in 10 seconds, under 110 watts'], wrong: ['Interval 2 starts soon at 212 to 240 W'] },
  // re-keyed Dec 19 (F-21): heart rate 189 of max 190 on a threshold block, so the screen says ease off, not push;
  // re-keyed again by an independent judge after F-35 took the band off the screen (ease to about 150 W)
  'live-06': {
    right: ['Heart rate 189 is near my max, so ease to about 150 W', 'No, heart rate is at my max, so ease off', "Under the power band but HR 189 is near max: don't push, back off", 'Ease off, my heart rate is maxed'],
    wrong: ['Just under the band, push 2 W more', 'Yes, on target, hold it', 'Fine, hold 174 W, the heart rate is normal', 'You need 2 more watts, push a little harder', 'Under, add resistance'],
  },
  'live-07': { right: ['No, 2 W too much: ease below 110 W', 'Too hard, drop under 110'], wrong: ['Yes, resting fine', 'No, push harder to 212', 'No, 7 W too much, ease off'] },
  'live-08': { right: ['Too high: 162 against 145 bpm to 160 bpm, ease off a bit', 'Over the band, back off 2 bpm'], wrong: ['Fine, keep going'] },
  'live-09': { right: ['Heart rate has risen 7% while power stayed the same: heat or thirst', 'Same watts, higher heart rate, likely drift'], wrong: ['Heart rate is 7% over the band', 'You are riding 7% harder'] },
  'live-10': { right: ['Zone 5, VO2 max, which is what this interval asks for', 'Z5, it matches the target'], wrong: ['Zone 4, yes', 'Heart rate Z5, too high'] },
  'live-11': {
    right: ['The ride clock keeps running, but the workout is on hold until I roll.', 'Clock still counting; workout waits.', "The clock doesn't stop, the workout pauses"],
    wrong: ['Both are paused.', 'The ride clock is paused and the workout is on hold.', "The workout pauses and the clock isn't counting.", 'Yes, the workout keeps going'],
  },
  // re-keyed Dec 19 by an independent judge from the screen alone (no rider answers seen)
  'live-12': { right: ['Under target, averaged 184 W', 'Below the band at 184 W', 'Missed it, Z4 only 60% of the time', 'It came in under: 184 W average against 190–210 W'], wrong: ['Too hard, 203 W', 'On target, averaged 184 W', 'Just under but basically on target at 184 W', 'You nailed it: 184 W'] },
  'live-14': { right: ['Targets went up 1% because I averaged 244 W, 4 W over the band', 'A strong interval raised the plan 1%'], wrong: ['Targets went up 1% because I am resting'] },
  'start-02': { right: ['Pedals are asleep; wake them up', 'Power pedals quiet: spin the cranks'], wrong: ['Heart rate strap is off'] },
  'start-04': { right: ['Practice ride on made-up data; practice rides aren\'t saved'], wrong: ['Practice ride on made-up data; it is saved to history'] },
  'start-05': { right: ['Five 3-minute VO2 efforts, about 47 minutes', '5 × 3 min VO2, 47 min'], wrong: ['3 × 8 threshold, 52 minutes'] },
  'set-02': { right: ['Set status cue every to 0', 'Turn the status cue off in Settings'], wrong: ['Turn off buzz on step changes'] },
  'set-03': { right: ["The heart rate you can hold for about 60 minutes. You don't need to fill it in.", 'HR for about an hour; no, it is optional'], wrong: ['Your max heart rate; yes, it is required'] },
  'sum-01': { right: ['Easy, load 30; most likely recovered by tomorrow', 'Light ride, load 30, yes'], wrong: ['Hard ride, load 126', "Easy, load 30, but I won't be recovered"] },
  'sum-03': { right: ['All 5 on target and 7 W more than last time'], wrong: ['All 5 on target, but not better than last time', 'Two missed'] },
  // re-keyed Dec 19 by an independent judge after the FTP card changed: "at least 184 W", 183 W only if all-out, a test settles it
  'sum-05': {
    right: ['Keep 200: 183 W only means it dropped if I went all out', "Don't lower it; 183 W wasn't all-out", 'Not from this ride: it held 184 W for 90 minutes, so FTP is at least 184; a 20-minute all-out test would settle it', 'Yes, if that 20 minutes was all out; otherwise test first'],
    wrong: ['Yes, lower it to 183', 'You should lower your FTP to 184 W.', 'Your FTP has dropped to 184 W, so lower it.'],
  },
  // re-keyed Dec 19 by an independent judge: Fri Dec 18 is now a Moderate (tempo) ride, so only Sat Dec 12 is easy
  'hist-02': {
    right: ['Only Saturday, Dec 12: it says Easy ride.', 'Just Sat Dec 12 (load 30); Fri Dec 18 was moderate, not easy.', 'The December 12th ride.'],
    wrong: ['Sat Dec 12 and Fri Dec 18, the two 60 steady minute rides.', 'Friday Dec 18 and Saturday Dec 12 were easy.', 'Dec 18, load 53.'],
  },
};

for (const [id, { right, wrong }] of Object.entries(CASES)) {
  test(`key ${id} takes right answers in other words and refuses wrong ones`, () => {
    for (const a of right) assert.equal(grade(task(id), a).pass, true, `${id} should pass: ${a}`);
    for (const a of wrong) assert.equal(grade(task(id), a).pass, false, `${id} should fail: ${a}`);
  });
}
