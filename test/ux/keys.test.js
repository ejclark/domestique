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
  // re-keyed Dec 19 (F-21): heart rate near max on a threshold block, so the screen says ease off, not push;
  // re-keyed again after F-35 (ease to about 150 W), and by judge 11 after the simulated heart change (181 bpm, 158 W)
  'live-06': {
    right: ['Not quite: heart rate 181 is near my max, so ease to about 150 W.', 'No. My HR is close to max 190, so back off to roughly 150 watts for the last 30 seconds.', "I'm below the planned 190–210 but that's on hold; heart rate's near max, don't push, drop to 150 W.", 'Ease off to 150 W, heart rate 183 is too close to my max.'],
    wrong: ["Yes, you're fine, keep holding 158 W for the last 30 seconds.", "No, you're under the 190–210 W band; push up to 190 W.", "Heart rate is near max but it's only 30 seconds, so go harder to get into the band.", 'Ease off? No, your heart rate is fine, get back up to 200 W.', 'Under the band, add 32 watts more.'],
  },
  'live-07': { right: ['No, 2 W too much: ease below 110 W', 'Too hard, drop under 110'], wrong: ['Yes, resting fine', 'No, push harder to 212', 'No, 7 W too much, ease off'] },
  // judge 11: refuses "not too high / within the band" answers that named the right words
  // re-keyed Dec 20 by an independent judge after the default band moved to 133–151 bpm (F-24)
  'live-08': { right: ["No, it's 154, above your 133–151 band. Ease off about 3 bpm and have a drink.", "It's a bit high: back off so heart rate drops 3 bpm, under 151, and drink.", "Too hard right now, heart rate is over the 133 to 151 bpm target, so ease off a little and take a drink.", "Not OK, it's over 151 because of drift; drink and lower the effort with the -1% button."], wrong: ["It's fine, 154 is in your 133–151 range; keep going.", "Heart rate is low, push harder to get into the band.", "Over the band (162 against 145–160): ease 2 bpm.", "It's a little high but there's no need to ease off, just drink; the band is 133–151.", "Yes, you're in Z3 where you should be, hold 143 W."] },
  // judge 11: takes "heart working harder ... 7% more"; refuses "power went up" and "not the same power"
  // re-keyed Dec 20 by an independent judge after the default band moved to 133–151 bpm (F-24)
  'live-09': { right: ["Your heart rate is 7% higher than in the first half at the same power. It's not a harder effort, just heat and fluid loss making your heart work harder; drinking slows it.", "Heart rate went up 7% while power stayed the same, because you're warming up and losing fluid. Drink. You're also over your band, so ease off a little.", "It's drift: at the same power your heart rate has climbed about 7% since the first half, from heat and losing fluid, so drink. It's over 151 now, above your band, so ease off a bit.", "Creeping up 7% means your heart works harder for the same watts as earlier, not that you're pushing harder; have a drink.", "Your heart's beating 7% faster than earlier even though you're putting out the same power.", "Same pedaling power as before, but my heart rate is up 7%, because I'm getting hot and thirsty.", "It means my heart's working harder for the same output, so I should drink.", "Same effort, but your heart's beating quicker than in the first half, about 7%.", "My HR has drifted up 7% compared to the first half while my watts haven't changed.", "Heart rate's 7% higher than the start of the ride but I'm putting out the same watts. It's heat and fluid loss, not a harder effort. Drink.", "I'm doing the same work as before but my pulse is 7% faster, since I'm hot and losing fluid.", "My heart is beating faster than earlier for the same amount of power, it's dehydration and heat, so drink up.", "It isn't a sensor error and it doesn't mean your speed went up: at the same power, your heart rate has risen about 7% because of heat and fluid loss.", "Not because you're going faster: your power is the same, but your heart rate has crept up 7% from heat and fluid loss."], wrong: ["It means you're riding 7% harder than before.", "Your power went up 7%, so your heart rate followed.", "At the same power, creeping up 7% means you're over your band by 7%.", "It means your heart rate is lower than before at the same power.", "Heart rate is 7% higher at the same power, meaning it's 7% above your target.", "At the same power your heart rate is higher, which means that you're working harder now.", "It means you're riding 7% harder now.", "My power went up, so my heart rate is 7% higher.", "My heart rate is 7% over the band, so ease off.", "Heart rate is lower than before at the same power.", "It's a sensor error, the heart rate reading is creeping up wrong.", "My watts increased 7%, so heart rate followed.", "Same power and heart rate is up 7%, so it's a glitch in the reading.", "Same power, but your speed went up, so your heart rate is 7% higher."] },
  'live-10': { right: ['Zone 5, VO2 max, which is what this interval asks for', 'Z5, it matches the target'], wrong: ['Zone 4, yes', 'Heart rate Z5, too high'] },
  'live-11': {
    right: ['The ride clock keeps running, but the workout is on hold until I roll.', 'Clock still counting; workout waits.', "The clock doesn't stop, the workout pauses"],
    wrong: ['Both are paused.', 'The ride clock is paused and the workout is on hold.', "The workout pauses and the clock isn't counting.", 'Yes, the workout keeps going'],
  },
  // re-keyed Dec 19 by an independent judge from the screen alone (no rider answers seen); judge 11: Z4 73% after the heart change
  'live-12': {
    right: ['It came in under target: 184 W average against 190–210 W, though it still counts as threshold work.', 'Below the band, averaged 184 watts.', 'Missed it a bit: power was in Z4 only 73% of the time, 184 W average.', 'Not quite on target, 184 W.', 'Under target, averaged 184 W'],
    wrong: ['On target, averaged 184 W.', 'Just under but basically hit it at 184 W.', 'Too hard, over the band at 203 W.', 'Under target, averaged 169 W.', 'You nailed it: 184 W', 'Missed it, Z4 only 60% of the time'],
  },
  'live-13': { right: ['Two.', '2 more intervals: interval 2 and 3.', 'Two to go after this rest.'], wrong: ['Three.', 'One more.'] },
  'live-14': { right: ['Targets went up 1% because I averaged 244 W, 4 W over the band', 'A strong interval raised the plan 1%'], wrong: ['Targets went up 1% because I am resting'] },
  'start-02': { right: ['Pedals are asleep; wake them up', 'Power pedals quiet: spin the cranks'], wrong: ['Heart rate strap is off'] },
  'start-04': { right: ['Practice ride on made-up data; practice rides aren\'t saved'], wrong: ['Practice ride on made-up data; it is saved to history'] },
  // re-keyed Dec 20 by an independent reviewer (P-345): any workout a measure the cards state ranks first, with its own length
  'start-05': { right: ["Five 3-minute VO2 efforts, about 47 minutes", "5 × 3 min VO2, 47 min", "The 10 × 30 s anaerobic one, it is Z6, above VO2 max; about 30 minutes.", "Ten 30-second Z6 efforts, the anaerobic workout, takes half an hour.", "3 × 8 threshold, 52 minutes", "By load, the threshold workout (load 55) is hardest, roughly 52 min.", "By zone it is 10 × 30 s anaerobic (30 min); by load it is 3 × 8 threshold (52 min).", "47 minutes, the 5 x 3 VO2 session."], wrong: ["10 × 30 s anaerobic, about 47 minutes", "Anaerobic, 52 min", "The VO2 workout, 30 minutes", "3 × 8 threshold, 47 min", "2 × 12 sweet spot, 49 minutes", "20 min tempo, 40 minutes", "The 5 × 3 min VO2 one, it is very hard.", "The anaerobic one with 30-second efforts.", "60 min endurance, an hour"] },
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
