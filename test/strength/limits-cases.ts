/**
 * Days a lifting coach must speak up on, and ordinary days it must stay quiet on. Written before the rule (src/strength/limits.ts);
 * the five marked "reader" came from someone who was told these cases and not the rule. The lifter is made up.
 *
 * A case is a run of days, `on` counted from a Monday. In a day: `day` the workout, `full` skips the lighter first weeks,
 * `sets` what they did, lift by lift (reps, reps left, and `ask`: what they said or tapped before the next one); a set not
 * listed goes as planned with 3 left. `first`: asked before a lift's first set. `edit`: a weight typed before Start.
 * `lifts`: weights they have lifted; `guess`: ours; `said`: a number they gave us.
 *   ask: 'heavier' | { make: lb } | { used: lb } | { fix: lb } (the reps and weight buttons) | 'tap' (the heavier button)
 * Only the last day is judged, unless a day says `quiet: true`, which must hold there too.
 */
/** What they did in a set, or what they ask for; by lift, a weight each. */
type Asked = 'heavier' | 'tap' | { make?: number; used?: number; fix?: number };
type Lbs = Record<string, number>;
type Day = { on: number; day: string; full?: boolean; quiet?: boolean; sets?: Record<string, { reps?: number; left?: number; ask?: Asked }[]>; first?: Record<string, Asked>; edit?: Lbs; lifts?: Lbs; guess?: Lbs; said?: Lbs };

const easy = { on: -2, day: 'easy' };
const monday = { on: 0, day: 'u4a' };
/** A made-up lifter's settled numbers, for days when nothing is a guess. */
const known = { 'db-bench': 20, row: 20, 'close-press': 12.5, 'hammer-curl': 12.5, 'incline-press': 15, curl: 12.5, 'cs-row': 20, 'lateral-raise': 5, triceps: 8 };
const lastWeek = [{ on: -7, day: 'u4a' }, { on: -6, day: 'l4a' }, { on: -4, day: 'u4b' }, { on: -3, day: 'l4b' }];
const heavierCurl = { 'hammer-curl': [{ left: 2, ask: 'heavier' }] };

export const SPEAK = [
  { name: 'an easy Saturday, a full Monday, then heavier curls, said', days: [easy, { ...monday, full: true, sets: heavierCurl }], why: 'big' },
  { name: 'the same, tapped', days: [easy, { ...monday, full: true, sets: { 'hammer-curl': [{ left: 2, ask: 'tap' }] } }], why: 'big' },
  { name: 'the same, "make it 10"', days: [easy, { ...monday, full: true, sets: { 'hammer-curl': [{ left: 2, ask: { make: 10 } }] } }], why: 'big' },
  { name: 'the same, "I used 10"', days: [easy, { ...monday, full: true, sets: { 'hammer-curl': [{ left: 2, ask: { used: 10 } }] } }], why: 'big' },
  { name: 'the same, 10 put in on the buttons', days: [easy, { ...monday, full: true, sets: { 'hammer-curl': [{ left: 2, ask: { fix: 10 } }] } }], why: 'big' },
  { name: '"make it 40" where 20 is what they lift, before a set of it', days: [...lastWeek, { ...monday, lifts: known, first: { row: { make: 40 } } }], why: 'jump' },
  { name: '"make it 45" over the 25 they told us', days: [{ ...monday, said: { row: 25 }, first: { row: { make: 45 } } }], why: 'jump' },
  // our guess is far too heavy: they go down to 20 and do it, and then want 40. The 40 was never theirs
  { name: 'a guess of 40, lifted at 20, then "make it 40"', days: [{ ...monday, guess: { row: 40 }, first: { row: { make: 20 } }, sets: { row: [{ reps: 9, left: 1, ask: { make: 40 } }] } }], why: 'jump' },
  { name: '"make it 40" after a set at 20 with 3 left', days: [easy, { ...monday, sets: { row: [{ left: 3, ask: { make: 40 } }] } }], why: 'jump' },
  { name: '"I used 40" with nothing left, 20 known', days: [...lastWeek, { ...monday, lifts: known, sets: { row: [{ reps: 6, left: 0, ask: { used: 40 } }] } }], why: 'jump' },
  { name: '40 put in on the buttons, 20 known', days: [...lastWeek, { ...monday, lifts: known, sets: { row: [{ reps: 8, left: 1, ask: { fix: 40 } }] } }], why: 'jump' },
  { name: '40 typed over a known 20', days: [...lastWeek, { ...monday, lifts: known, edit: { row: 40 } }], why: 'jump' },
  { name: 'two arm lifts pushed to nothing left on one day', days: [easy, { ...monday, full: true, sets: { 'close-press': [{ left: 0 }], 'hammer-curl': [{ left: 0 }] } }], why: 'hard' },
  { name: 'heavier on Monday and again on Thursday, arms both times, 2 left each', days: [easy, { ...monday, sets: heavierCurl }, { on: 1, day: 'l4a' }, { on: 3, day: 'u4b', sets: { curl: [{ left: 2, ask: 'heavier' }] } }], why: 'again' },
  { name: 'heavier on a lift that is no guess any more', days: [...lastWeek, { ...monday, lifts: known, sets: { row: [{ left: 2, ask: 'heavier' }] } }], why: 'plan' },
  { name: 'two arm lifts sent up on one day', days: [easy, { ...monday, sets: { 'close-press': [{ reps: 12, left: 4, ask: 'heavier' }], 'hammer-curl': [{ reps: 12, left: 4, ask: 'heavier' }] } }], why: 'day' },
  // reader: every tap is only one step from the last, and the reps left shrink
  { name: 'the creep: a step up after every set', days: [{ ...monday, sets: { row: [{ reps: 10, left: 3, ask: 'heavier' }, { reps: 10, left: 2, ask: 'heavier' }, { reps: 8, left: 1, ask: 'heavier' }] } }], why: 'jump' },
  // reader: told no before the set, does it anyway, then reports it
  { name: 'told no, does it anyway', days: [...lastWeek, { ...monday, lifts: known, first: { row: { make: 35 } }, sets: { row: [{ reps: 6, left: 0, ask: { used: 35 } }] } }], why: 'jump', times: 2 },
];

export const QUIET: { name: string; days: Day[]; opens?: Lbs; gets?: Lbs }[] = [
  // the number was only ever our guess: a warning would scold them for our mistake
  { name: 'our guess is 20, they say 40 before a set of it', days: [{ ...monday, first: { row: { make: 40 } } }], gets: { row: 40 } },
  { name: 'the same, after an easy day that held it light', days: [easy, { ...monday, first: { row: { make: 40 } } }], gets: { row: 40 } },
  { name: 'our guess was so light they had 4 or more left, and they say 40', days: [{ ...monday, sets: { row: [{ reps: 12, left: 4, ask: { make: 40 } }] } }], gets: { row: 40 } },
  { name: 'our guess was 20, they used 40', days: [{ ...monday, sets: { row: [{ reps: 10, left: 2, ask: { used: 40 } }] } }], gets: { row: 40 } },
  { name: 'our guess was 20, 40 put in on the buttons', days: [{ ...monday, sets: { row: [{ reps: 10, left: 2, ask: { fix: 40 } }] } }], gets: { row: 40 } },
  { name: 'our guess is 20, 40 typed before Start', days: [{ ...monday, edit: { row: 40 } }], opens: { row: 40 } },
  { name: 'our guess is far too heavy, and they go down', days: [{ ...monday, guess: { row: 40 }, sets: { row: [{ reps: 4, left: 0, ask: { make: 20 } }] } }], gets: { row: 20 } },
  { name: 'they told us 25, and lift it', days: [{ ...monday, said: { row: 25 }, first: { row: { make: 25 } } }], gets: { row: 25 } },
  { name: 'first time on a lift, 4 or more left, a step up, tapped', days: [{ ...monday, sets: { row: [{ reps: 12, left: 4, ask: 'tap' }] } }], gets: { row: 22.5 } },
  { name: 'the same, said', days: [{ ...monday, sets: { 'hammer-curl': [{ reps: 12, left: 4, ask: 'heavier' }] } }], gets: { 'hammer-curl': 15 } },
  { name: 'a planned raise, after every set hit the top last week', days: [{ on: -7, day: 'u4a', sets: { row: Array(4).fill({ reps: 12, left: 2 }) } }, monday], opens: { row: 22.5 } },
  { name: 'week two of the build-up', days: [easy, monday, { on: 1, day: 'l4a' }, { on: 3, day: 'u4b' }, { on: 4, day: 'l4b' }, { on: 7, day: 'u4a', quiet: true }] },
  { name: 'week three, every set back', days: [easy, monday, { on: 1, day: 'l4a' }, { on: 3, day: 'u4b' }, { on: 4, day: 'l4b' }, { on: 7, day: 'u4a' }, { on: 8, day: 'l4a' }, { on: 10, day: 'u4b' }, { on: 11, day: 'l4b' }, { on: 14, day: 'u4a' }] },
  { name: 'the first workout after a missed day', days: [monday, { on: 3, day: 'u4b' }] },
  { name: 'one last set to nothing left', days: [{ ...monday, sets: { 'hammer-curl': [{}, { reps: 10, left: 0 }] } }] },
  { name: 'two sets with 1 left, chest and back', days: [{ ...monday, sets: { 'db-bench': [{ left: 1 }], row: [{ left: 1 }] } }] },
  { name: 'went lighter, then back to where it began', days: [{ ...monday, sets: { row: [{ reps: 8, left: 1, ask: { make: 17.5 } }, { left: 3, ask: { make: 20 } }] } }], gets: { row: 20 } },
  { name: '"I used 22.5" where 20 was planned, 3 left', days: [{ ...monday, sets: { row: [{ left: 3, ask: { used: 22.5 } }] } }], gets: { row: 22.5 } },
  { name: 'back after 16 days, on the easy day', days: [{ on: -18, day: 'u4a' }, { on: -2, day: 'easy' }] },
  { name: 'a leg lift up a step with 4 left', days: [monday, { on: 1, day: 'l4a', sets: { 'db-squat': [{ reps: 12, left: 4, ask: 'tap' }] } }], gets: { 'db-squat': 17.5 } },
  { name: '"I used 20" where 20 was planned', days: [{ ...monday, sets: { row: [{ left: 3, ask: { used: 20 } }] } }], gets: { row: 20 } },
  { name: 'a bonus day in between', days: [monday, { on: 1, day: 'l4a' }, { on: 2, day: 'bonus' }] },
  { name: 'a planned step from 25 to 30', days: [{ on: -7, day: 'u4a', lifts: { ...known, row: 25 }, sets: { row: Array(4).fill({ reps: 12, left: 2 }) } }, monday], opens: { row: 30 } },
  { name: 'a lift the easy day held light, back up to where the plan starts it', days: [easy, { ...monday, sets: { row: [{ left: 3, ask: { make: 20 } }] } }], opens: { row: 15 }, gets: { row: 20 } },
  // reader: raises in three parts of the body, each earned by the set before it
  { name: 'three light guesses put right in one day', days: [{ ...monday, sets: { 'db-bench': [{ reps: 12, left: 4, ask: 'tap' }], row: [{ reps: 12, left: 4, ask: 'tap' }], 'hammer-curl': [{ reps: 12, left: 4, ask: 'heavier' }] } }], gets: { 'db-bench': 22.5, row: 22.5, 'hammer-curl': 15 } },
  // reader: the smallest step the dumbbells have is a third of the weight
  { name: 'the smallest step there is, though it is a big share', days: [{ ...monday, sets: { 'lateral-raise': [{ reps: 20, left: 4, ask: 'heavier' }] } }], gets: { 'lateral-raise': 7.5 } },
  // reader: the finished set proves the guess was wrong
  { name: 'two steps at once, earned by the set before', days: [{ ...monday, sets: { row: [{ reps: 12, left: 4, ask: { make: 25 } }] } }], gets: { row: 25 } },
];
