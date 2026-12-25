/**
 * What the lift contest's screens may say about the two lifts, in three layers, so a fix goes in at the highest layer it
 * is true for: EVERY lift, a FAMILY of lifts, one LIFT.
 * A still: at = the picture (a card of the move file, or how far through the rep), one guideline, and where the moving
 * figure stops for it in the set (t = 0 start .. 1 far end, way = on the way out or back). Cues: at most three, in the
 * order how to get in, what to aim for, what to head off.
 */
export const EVERY = {
  tempo: 'Down 2 seconds, up 1.',
  effort: 'Stop while you could still do 2 or 3 more.',
};

export const FAMILY = {
  standing: { place: 'Stand clear of the bench.', getIn: 3 },
  // getIn: seconds from "ready" (or before the rest ends) to the first rep: on a bench the weights have to come up first
  bench: { place: 'Bench flat, dumbbells at the end.', getIn: 10, pickUp: 'Sit, dumbbells on your thighs, lie back.' },
};

/* The words are the content job's (claude/lift-cues-p33u8x, src/strength/teaching/), copied so every entry says the same. */
export const LIFT = {
  'bodyweight-squat': {
    family: 'standing', name: 'Squat', long: 'Bodyweight squat',
    hold: 'Empty hands. Arms straight out in front.',
    stills: [
      { at: 'start', say: 'Feet about shoulder width', hold: { t: 0, way: 'out' } },
      { at: 0.5, say: 'Knees follow your toes', hold: { t: 0.5, way: 'out' } },
      { at: 'bottom', say: 'Thighs level with the floor', hold: { t: 1, way: 'out' } },
      { at: 0.45, say: 'Heels stay on the floor', hold: { t: 0.45, way: 'back' } },
    ],
    cues: ['Feet about shoulder width', 'Thighs level with the floor', 'Heels stay on the floor'],
    first: 'Heels stay on the floor', // the one to show when only one shows
    more: 'If your heels lift or your back rounds before your thighs are level, stop there: that is your depth today. Knees may pass your toes as long as your heels stay down.',
  },
  'db-bench': {
    family: 'bench', name: 'Bench press', long: 'Dumbbell bench press',
    hold: 'One dumbbell in each hand. Palms face your feet.',
    stills: [
      { at: 'setup-2', say: 'From your thighs, kick them up', hold: null }, // the way in: nothing to stop at in the rep
      { at: 'start', say: 'Shoulder blades back and down', hold: { t: 0, way: 'out' } },
      { at: 'bottom', say: 'Lower beside your mid-chest', hold: { t: 1, way: 'out' } },
      { at: 0.45, say: 'Finish over your shoulders', hold: { t: 0.45, way: 'back' } },
    ],
    cues: ['Shoulder blades back and down', 'Lower beside your mid-chest', 'Finish over your shoulders'],
    first: 'Finish over your shoulders',
    more: 'Let your elbows point halfway between your ribs and straight out. Keep your head, hips and feet planted the whole set.',
  },
};

/** The two pairs of dumbbells, as the lifter would know them apart. */
export const PAIR = { fixed: 'the small fixed pair', dials: 'the big pair with dials' };

const S = (ex, kind, set, of, reps, weight, restSec, more = {}) => ({ ex, kind, set, of, reps, weight, restSec, ...more });
/** Ten minutes of a made-up lifter. */
export const STEPS = [
  S('bodyweight-squat', 'work', 1, 3, 13, 0, 45),
  S('bodyweight-squat', 'work', 2, 3, 13, 0, 45),
  S('bodyweight-squat', 'work', 3, 3, 13, 0, 90),
  S('db-bench', 'warmup', 1, 1, 8, 8, 60, { pair: 'fixed' }),
  S('db-bench', 'work', 1, 2, 10, 20, 90, { pair: 'dials' }),
  S('db-bench', 'work', 2, 2, 10, 20, 0, { pair: 'dials' }),
];

/** What to do with the gear before a set, or '' when nothing changes. @param {object|null} from @param {object} next */
export function gearLine(from, next) {
  if (from && from.weight === next.weight && from.ex === next.ex) return '';
  if (!next.weight) return from?.weight ? 'Put the dumbbells down.' : 'No weight.';
  return next.pair === 'fixed' ? `Get ${PAIR.fixed}: ${next.weight} lb in each hand.` : `${from?.weight ? 'Swap to' : 'Get'} ${PAIR.dials}. Set both to ${next.weight} lb.`;
}

/** The coach's stand-in for a thinking answer: the lifter's question by its words, the answer, and where the figure stands to show it (0 to 1), if it can. */
export const ANSWERS = [
  [/deep|low|far down/i, 'Thighs level with the floor is plenty. If your heels lift, stop a little higher.', 1],
  [/heavy|weight/i, 'Stay at 20. If the last two reps slow right down, go to 17.5 next time.'],
  [/elbow|wrist|hold/i, 'Elbows halfway between your ribs and straight out. Wrists stay over them.', 1],
  [/./, 'Keep the same pace and leave two in reserve.'],
];
export const answerFor = (q) => ANSWERS.find(([re]) => re.test(q))[1];
export const answerPose = (q) => ANSWERS.find(([re]) => re.test(q))[2] ?? null;
