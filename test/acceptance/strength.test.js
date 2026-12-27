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
const today = (screen) => screens[screen].split(/^# (?:Today|Next)|^# Viewing/m)[1].split('## How it moves up')[0];
const liftLines = (screen) => today(screen).split('\n').filter((l) => /^ {2}\d[AB]? /.test(l));

test('the first screen is today: header, Start, every lift with its numbers, then the rows for the rest', () => {
  const p = screens.pick;
  const at = (re) => { const m = p.match(re); assert.ok(m, `pick shows ${re}`); return m.index; };
  const order = [/^# Today, \w+day · Day A · about 49 min$/m, /^\[Big button\] Start Day A$/m, /^ {2}1A Split squat: /m, /^ {2}1B One-arm dumbbell row: /m, /^ {2}2A /m, /^\[Row ›\] This week: /m, /^\[Row ›\] Plan settings: /m].map(at);
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'in that order');
  assert.ok(p.split('\n').indexOf('[Big button] Start Day A') <= 3, 'Start is the first thing under the title');
  // a first-time lifter: one compact row names the gear words the cards assume, above the first lift
  assert.ok(at(/^\[Row ›\] New to this gear\? 30-second look: dials, notches, pegs, clips, bands$/m) < order[2], 'the gear row sits above the first lift');
  assert.doesNotMatch(p, /Days a week:|Goal:|Do them in this order/, 'settings and the week wait behind their rows');
  has('pick', /\[Row ›\] This week: Mon Day A \(next up\) · Wed Day B · Fri Day C/, /\[Row ›\] Plan settings: 3 days a week · Build · full workouts, about 49 min · supersets on/);
});

test('Q1 "What do I do today?" Today\'s day as a plain list: each lift with sets x reps, weight and rest, no coach needed', () => {
  has('pick', /^# Today, \w+day · Day A · about 49 min$/m, /^Split squat, bench, row · 22 sets$/m, /^8 lifts, in pairs: do A, then B, then rest 75 s\. The weights are guesses: change them after set 1\./m);
  has('pick', /1\. Superset \(alternate 1A and 1B\) · rest 25 s between, 75 s after each pair/);
  has('pick', /1A Split squat: 3 × 8-12 each side \(aim 10\) · 10 lb each hand/);
  has('pick', /1B One-arm dumbbell row: 3 × 8-12 each side \(aim 10\) · 20 lb dumbbell/);
  has('pick', /2A Dumbbell bench press: 3 × 8-12 \(aim 10\) · 20 lb each hand/);
  assert.equal(liftLines('pick').length, 8, 'eight lifts listed');
});

test('Q2 / P-37 "How heavy on split squats?" 10 lb each hand; said once that weights are guesses, with the rule for after set 1', () => {
  has('pick', /1A Split squat: 3 × 8-12 each side \(aim 10\) · 10 lb each hand/);
  has('pick', /How heavy: weights are starting guesses\. After set 1: did all the reps with plenty to spare\? One step heavier next set\. Fell well short\? One step lighter\. A step is the next dumbbell setting, or a pair of 2\.5s \(\+5 lb\) on a bar\. The program's own rule, not from a study\./);
  assert.equal(screens.pick.match(/starting guess/gi).length, 1, 'the guess is said once, not on every line');
  has('pick', /How hard: stop each set while you could still do 2 to 3 more good reps, on every lift/);
  has('set', /Starting guess\. After this set you can go lighter or heavier\./);
});

test('Q3 / P-39 "How do I put 85 on the EZ bar?" Which plates on each side, and the bar\'s own weight as an estimate', () => {
  has('pick', /3B EZ-bar curl: 3 × 10-12 \(aim 11\) · 30 lb total on the EZ bar: bar \(about 20 lb, an estimate\) \+ a 5 on each side/);
  has('pick', /3A Leg extension \(bench attachment\): 3 × 12-15 \(aim 14\) · 10 lb of plates: a 5 on each peg/);
});

test('Q4 / P-38 "I only have 25 minutes." The short version keeps the main lifts, says what it skips, and the switch and plan show the same minutes', () => {
  has('pick-short', /\[Switch on\] Shorter workouts: Every workout from now on: main lifts only, about 24 min\./, /# Today, \w+day · Day B · about 24 min/, /12 sets/);
  has('pick-short', /left out: Goblet squat, Seated dumbbell shoulder press, Dumbbell kickback, Rear-delt fly \(light dumbbells\)/, /Switch it off in Plan settings to have them back/);
  assert.equal(liftLines('pick-short').length, 4);
  const base = { days: 3, phase: 'build', kit: DEFAULT_KIT, lifts: {}, sessions: [], startAt: BATCH_NOW, now: BATCH_NOW };
  for (const superset of [true, false]) {
    const off = programView({ ...base, superset, short: false });
    const on = programView({ ...base, superset, short: true });
    const min = (t) => Number(t.match(/about (\d+) min/)[1]);
    assert.equal(min(off.settings.short), min(on.today.header), `switch says the minutes the plan shows (supersets ${superset})`);
    assert.equal(min(on.settings.short), min(on.today.header));
  }
});

test('Q5 "My 52.5s are too easy for presses, now what?" The summary names the next rung; the rules give the whole ladder', () => {
  has('summary', /Dumbbell bench press: 3 × 12, 12, 12 at 52\.5 lb each hand.*heaviest weight.*next time the range goes to 20, aim for 13 reps, same weight/);
  has('pick', /At the heaviest dumbbell \(52\.5 lb\).*range goes to 20 reps, then you lower over 3 seconds, then the lift moves to a harder version \(1½ reps, or the EZ bar, which loads to about 195 lb\); presses and rows get one more set instead, since a heavy bar isn’t safe there alone/);
});

test('Q6 "When do I go up in weight, and by how much?" Top of the range at the planned effort; the next real setting', () => {
  has('pick', /when every set reaches the top of the range at that effort, use the next weight \(dumbbells go up 2\.5 lb to 25, then 5 lb; the EZ bar by the next pair of plates, usually a pair of 2\.5s, \+5 lb\)/, /Otherwise keep the weight and get one more rep/);
  has('summary', /Split squat.*Up next time: 10 lb each hand → 12.5 lb each hand, aim for 8 reps/);
});

test('Q7 "Which days this week? What if I can do 4?" Suggested days, and a setting for 2, 3 or 4 days', () => {
  has('pick-short', /Days a week: \[ \] 2 days, full body, \d+ min \[x\] 3 days, full body, \d+ min \[ \] 4 days, upper, lower, \d+ min/, /Do them in this order, with a day off after each: Mon, Wed, Fri works well/);
  has('pick-4day', /\[x\] 4 days, upper, lower/, /Mon · Bench and rows/, /Tue · Thighs and calves/, /Thu · Incline and curls/, /Fri · Hips and core/);
});

test('P-39 plain names: no lifting shorthand like "bar hinge" on any screen', () => {
  for (const [name, text] of Object.entries(screens)) assert.doesNotMatch(text, /\bhinge|(?<!EZ-)bar row\b|\bRIR\b|AMRAP/i, name);
  has('pick-4day', /Tue · Thighs and calves · \d+ min · Dumbbell squat, Leg curl, /);
});

test('Q8 "Am I doing enough for each muscle?" Hard sets per muscle a week against about 10', () => {
  has('pick', /Hard sets per muscle a week \(aim about 10; a row counts half for biceps\): quads 14, hamstrings 11, glutes 18, chest 9, back 9, shoulders 8, rear delts 9, biceps 11, triceps 10/);
});

test('Q9 "What changes when I lean out later?" Same lifts and sets; one line why; no food numbers', () => {
  const base = { days: 3, short: false, superset: true, kit: DEFAULT_KIT, lifts: {}, sessions: [], startAt: BATCH_NOW, now: BATCH_NOW };
  const build = programView({ ...base, phase: 'build' });
  const lean = programView({ ...base, phase: 'lean' });
  assert.deepEqual(lean.today.groups, build.today.groups);
  assert.match(toText(lean, { open: ['settings'] }), /Lean out: same lifts, same sets and reps, keep pushing the weights/);
  assert.doesNotMatch(toText(lean), /calorie|kcal|protein/i);
});

test('Q10 "Did Day A Monday without the coach. What now?" It marks Day A done and Day B is next', () => {
  has('pick-short', /\[Row ⌄ open\] This week: Mon Day A \(done ✓\) · Wed Day B \(next up\) · Fri Day C/);
  has('pick-short', /\[ \] Mon · Day A · done ✓ · Split squat, /, /\[x\] Workout 2 · Day B · next up · /);
  has('pick', /\[Button\] I did Day A without the coach/);
});

test('Q11 "What exactly do I do right now?" (coach) The lift, reps each side x weight, how close to failure, one Done button', () => {
  has('set', /HUGE: Split squat/, /10 reps each side × 10 lb each hand/, /Giant button.*Done/);
});

test('P-41 "How hard do I push this set?" Shown big on the set screen and said as each lift starts', () => {
  has('set', /^Big: Stop while you could still do 2 to 3 more good reps$/m);
  assert.equal(speechFor({ type: 'go', step: { kind: 'work', set: 1, rir: [1, 3] } }).say, 'Go. Leave 1 to 3 in the tank.');
});

test('T1 "How do I get into position for the first lift?" One tap on its pictures opens the setup, in pictures and words', () => {
  // the way in is its own full-size pictures, one a step (blind rounds 5-8: insets too small to call it safe)
  // round 7: where the dumbbells come from (the cradles) and the pick-up are their own steps, so neither reads as rep 1
  has('tech', /^# Split squat \[Close\]$/m, /Pictures, left to right: 0 Set up 1 · 0 Set up 2 · 0 Set up 3 · 1 Start · 2 Bottom · 3 Up · /);
  has('tech', /1\. Set up 1: .*a dumbbell hanging at each side\..* Out of the cradles, set them beside your feet\./, /2\. Set up 2: Squat down to pick them up, stand tall\./, /3\. Set up 3: Left foot a long step forward\.$/m); // r8: the set-up words lead, on the first step
});

test('T2 "What should I avoid on it?" The Don\'t card names the fault and the fix', () => {
  has('tech', /Don't: chest folds forward: Fix: chest tall/);
});

test('Q12 "How long until my next set, and what is it?" (coach) A huge countdown and the next set\'s target', () => {
  has('rest', /HUGE countdown: 0:48/, /Next: Split squat, set 2 of 3: 10 reps each side × 10 lb each hand/);
  has('rest', /How many more could you have done\? \[0\] \[1\] \[2\] \[3\] \[4\+\]/);
});

test('Q13 "Phone on the floor: will it tell me the next set before rest ends?" A heads-up with the target at 10 s', () => {
  const line = speechFor({ type: 'heads-up', sec: 10, next: { kind: 'work', name: 'Goblet squat', load: 'one', set: 2, of: 3, reps: 8, weight: 25 } });
  assert.equal(line.say, 'Goblet squat. Set 2 of 3, 8 reps at 25 pounds.');
  assert.equal(line.chime, 'heads');
});

test('Q14 "Can I see it work without lifting?" Show me runs a made-up workout to its summary in under a minute', () => {
  assert.match(html, /<button id="show"[^>]*>Watch a 1-minute made-up workout<\/button>/);
  const d = new DemoDriver(0);
  let t = 0;
  while (!d.done && t < 60000) { d.tick(t); t += 250; }
  assert.equal(d.done, true, `finished by ${t} ms`);
});

test('the repo copy stays generic: the home kit, no owner name', () => {
  for (const s of Object.values(screens)) assert.doesNotMatch(s, /Eric|Bowflex|REP Nighthawk|Peloton/);
  has('pick-short', /Home kit: adjustable dumbbells to 52\.5 lb, EZ bar and plates, bench with leg attachment, bands\./);
});

test('the page is its own: not linked from the ride app, deployed by build-site.sh', () => {
  assert.doesNotMatch(readFileSync(new URL('../../ride.html', import.meta.url), 'utf8'), /strength\.html/);
  assert.doesNotMatch(readFileSync(new URL('../../strength.html', import.meta.url), 'utf8'), /data-theme|dataset\.theme|prefers-color-scheme/, 'always dark, whatever the device asks for (Eric, Dec 25)');
  assert.match(readFileSync(new URL('../../.github/workflows/build-site.sh', import.meta.url), 'utf8'), /for f in [^;]*strength\.html/);
});

test('Q: "I have trained for weeks. Why does it call my weights guesses?" Only a lift nobody has seen me do is one', () => {
  const at = (id) => ({ dayId: 'f3a', name: 'Day A', at: BATCH_NOW - 7 * 86400000, coached: true, setsDone: 20, setsPlanned: 20, minutes: 50, lifts: id.map((ex) => ({ ex, done: 3 })) });
  const see = (sessions) => programView({ days: 3, phase: 'build', short: false, superset: true, kit: DEFAULT_KIT, lifts: {}, startAt: BATCH_NOW - 7 * 86400000, now: BATCH_NOW, pick: 'f3a', pickAt: BATCH_NOW, sessions });
  const all = see([]).workout.items.map((it) => it.ex);
  assert.match(see([]).today.hint, /^The weights are guesses/);
  assert.equal(see([at(all)]).today.hint, '');
  assert.doesNotMatch(toText(see([at(all)])), /a guess|guesses/i);
  assert.equal(see([at(all.slice(1))]).today.hint, 'Change a guessed weight after set 1.');
  assert.match(see([{ ...at(all), coached: false }]).today.hint, /guesses/, 'marked done by hand: nobody told it a weight');
  assert.equal(see([at(all)]).workout.items.some((it) => it.known), false, 'words only: the workout itself is untouched');
});

test('Q17 "I just did my first workout. Now what?" On every split the screen says done, what was done and what is next, and Start steps back', () => {
  const easy = { dayId: 'easy', name: 'Easy day', at: BATCH_NOW - 3600000, coached: true, setsDone: 13, setsPlanned: 13, minutes: 36, lifts: [] };
  const see = (o) => programView({ phase: 'build', short: false, superset: true, kit: DEFAULT_KIT, lifts: {}, startAt: BATCH_NOW - 7 * 86400000, now: BATCH_NOW, sessions: [easy], ...o });
  for (const days of [2, 3, 4]) {
    const vm = see({ days });
    assert.deepEqual([vm.today.rest?.word, vm.today.rest?.did], ['Done', 'Easy day: 13 sets in 36 min.'], `${days} days`);
    assert.match(vm.today.rest.next, new RegExp(`^Next: ${vm.today.name} (after a day off|tomorrow|on \\w+day), about`), 'and which day');
    assert.match(vm.after, /^Next: .+ (after a day off|tomorrow|on \w+day)\.$/, 'the summary says the same');
    assert.match(vm.today.how, /^Next time: /);
    assert.match(vm.start, / early$/);
    assert.match(toText(vm), /^# Today, \w+day · Done$/m);
  }
  assert.match(see({ days: 3 }).weekSub, /^0 of 3 done, plus the easy day · Day A next$/);
  assert.equal(see({ days: 3, sessions: [], pick: 'easy', pickAt: BATCH_NOW }).weekSub, '0 of 3 done · Easy day today, then Day A');
  assert.equal(see({ days: 3, sessions: [{ ...easy, setsDone: 4 }] }).today.rest, null, 'stopped before half its sets: the day is still to do');
  assert.equal(see({ days: 3, pick: 'f3b', pickAt: BATCH_NOW }).today.rest, null, 'a day they picked themselves is shown as a workout');
  const marked = { ...easy, name: 'Day A', dayId: 'f3a', coached: false, setsDone: 0, minutes: 0, setsPlanned: undefined };
  assert.equal(see({ days: 3, sessions: [marked] }).today.rest.did, 'Day A, marked done.');
});

test('Q18 "What do I set up before I start?" One line names what to fetch, the bench first, and the fixed pairs by their weight', () => {
  has('pick', /^Get out: bench, leg attachment, EZ bar and plates, adjustable dumbbells, fixed dumbbells \(15 lb\), band\.$/m);
  const at = (pick) => programView({ days: 3, phase: 'build', short: false, superset: true, kit: DEFAULT_KIT, lifts: {}, sessions: [], startAt: BATCH_NOW, now: BATCH_NOW, pick, pickAt: BATCH_NOW }).today.gear;
  assert.equal(at('easy'), 'Get out: bench, adjustable dumbbells, fixed dumbbells (8 and 15 lb).');
  assert.equal(at('bonus'), 'Get out: adjustable dumbbells.');
});

test('Q19 "It says easy day, but today is empty?" The strip shows what is picked for today', () => {
  const strip = (o) => programView({ days: 4, phase: 'build', short: false, superset: true, kit: DEFAULT_KIT, lifts: {}, sessions: [], startAt: BATCH_NOW - 14 * 86400000, planAt: BATCH_NOW - 14 * 86400000, now: BATCH_NOW + 2 * 86400000, pickAt: BATCH_NOW + 2 * 86400000, ...o }).strip.find((c) => c.today);
  assert.equal(strip({ pick: 'easy' }).half, 'Easy');
  const sessions = ['l4a', 'u4a'].map((dayId, k) => ({ dayId, name: dayId, at: BATCH_NOW + (1 - k) * 86400000, lifts: [] }));
  assert.deepEqual([strip({ sessions, pick: null }).half, strip({ sessions, pick: 'bonus' }).half], ['', 'Bonus']);
});
