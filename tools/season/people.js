/** Lifters with a name: one habit each, everything else ordinary. The mix run.mjs draws is wider; these say who a fault belongs to. */
const ORDINARY = { gain: 0.22, spare: 2.5, does: 'asked', tells: 'honest', taps: true, misses: 'few', away: 0, badNights: 0.1, weekend: true, bonus: false, easy: false, told: false, leaves: null, early: false, openedBefore: 3 };
export const PEOPLE = {
  ordinary: { says: 'does what the screen asks, answers honestly, misses the odd day', ...ORDINARY },
  'fast gainer': { says: 'gains twice as fast', ...ORDINARY, gain: 0.45 },
  'slow gainer': { says: 'gains a third as fast', ...ORDINARY, gain: 0.07 },
  'misses one a week': { says: 'one planned day a week never happens', ...ORDINARY, misses: 'one a week' },
  'loses a week': { says: 'seven days away in the middle', ...ORDINARY, away: 7 },
  'loses two weeks': { says: 'fifteen days away in the middle', ...ORDINARY, away: 15, easy: true },
  'sleeps badly': { says: 'nearly every other night is a bad one', ...ORDINARY, badNights: 0.45 },
  'always says two': { says: 'answers "two left" to everything', ...ORDINARY, tells: 'two' },
  'never answers': { says: 'never says how many were left', ...ORDINARY, tells: 'nothing' },
  grinder: { says: 'takes every set to the last rep and says so', ...ORDINARY, does: 'grind' },
  'leaves two': { says: 'goes on past the reps asked until two are left, as the page also says', ...ORDINARY, does: 'tank' },
  'starts early': { says: 'does Monday\'s workout on the Sunday before, now and then', ...ORDINARY, early: true },
  'keeps weekends free': { says: 'misses one planned day a week and never lifts on a weekend', ...ORDINARY, misses: 'one a week', weekend: false },
  'starts too heavy': { says: 'the first weights are a few reps too heavy', ...ORDINARY, spare: -3 },
  'starts too light': { says: 'the first weights are far too light', ...ORDINARY, spare: 8 },
  'knows the weights': { says: 'tells the app what they usually lift, does the reps on screen and says nothing', ...ORDINARY, spare: 10, told: true },
  'knows, stops at one': { says: 'the same, but goes on until one is left and puts the reps right', ...ORDINARY, spare: 10, told: true, does: 'tank' },
  'has a pull-up bar': { says: 'ticked the pull-up bar, and has about five pull-ups on the first day', ...ORDINARY, kit: { pullbar: true } },
  'has a bar, two pull-ups': { says: 'the same, with about two', ...ORDINARY, kit: { pullbar: true }, pulls: -3 },
  'has a bar, nine pull-ups': { says: 'the same, with about nine', ...ORDINARY, kit: { pullbar: true }, pulls: 4 },
};
