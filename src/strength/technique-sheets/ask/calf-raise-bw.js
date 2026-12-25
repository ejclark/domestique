/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'calf-raise', // its answers hold here too
  ask: [
    { ask: 'What if 20 reps feel easy?', change: 'load',
      gains: [], loses: ['calves'], strain: {  }, job: 'worse', sure: 'growth', did: 'words', show: true,
      answer: 'Then it is too light to build much. Do it on one leg, and add a dumbbell once that gets easy too.',
      src: ['low-load-failure', 'calf-partials-trained'] },
    { ask: 'What if I do it on the flat floor?', change: 'range',
      gains: [], loses: ['calves'], strain: { 'Achilles tendon': 'less' }, job: 'worse', sure: 'growth', did: 'check:heelUp', show: true,
      answer: 'You lose the stretched half, which grew the calf most. Use a stair, unless your heel tendon is sore, then the floor is right.',
      src: ['calf-range-trial', 'achilles-insertion'] },
    { ask: 'What if my weight sits more on one foot?', change: 'sides',
      gains: [], loses: ['calves'], strain: {  }, job: 'same', sure: 'none', did: 'words', show: false,
      answer: 'Easy to do without noticing, and the lazy leg gets less. Go one leg at a time if one side is weaker.',
      src: ['aaos-calf'] },
    { ask: 'What if my ankles roll out?', change: 'path',
      gains: [], loses: [], strain: { 'outside of the ankle': 'more' }, job: 'worse', sure: 'coaching', did: 'words', show: true,
      answer: 'Keep your weight even across the ball of the foot, big toe down. Two feet make that easy to practice before you try one.',
      src: ['e3-heel-raise'] },
  ],
  map: {
    main: ['calves'], helpers: [], steady: ['core', 'glutes'], src: ['calf-range-trial', 'calf-standing-seated'],
    load: [
      { part: 'Achilles tendon', when: 'bottom', how: 'Stretched and loaded, but shared by two legs. Lighter than the one-leg lift.', src: ['achilles-load-review', 'achilles-insertion'] },
      { part: 'calf', when: 'bottom', how: 'The muscle is long here, and this half grew the most.', src: ['calf-range-trial'] },
    ],
  },
};
