/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'lateral-raise', // its answers hold here too
  ask: [
    { ask: 'What if I lean further away?', change: 'lean',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'none', did: 'check:torsoLean', show: true,
      answer: 'The hard part of the lift comes a bit earlier in the swing. Nobody has shown that this builds more, so lean only as far as you can hold still.',
      src: ['larsen-raise-growth'] },
    { ask: 'What if I let the arm hang all the way at the bottom?', change: 'range',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'none', did: 'words', show: true,
      answer: 'Then the dumbbell pulls straight down and the shoulder rests for a moment, lean or no lean. That is fine. Just don\'t park there.',
      src: [] },
    { ask: 'What if I skip the lean and do both arms at once?', change: 'sides',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'growth', did: 'nothing', show: true,
      answer: 'You lose nothing we can measure, and it takes half the time. Plain dumbbell raises grew shoulders as well as a cable that loads the bottom.',
      src: ['larsen-raise-growth'] },
  ],
  map: {
    main: ['shoulders'], helpers: ['back', 'rear-delts'], steady: ['core', 'forearms'],
    load: [
      { part: 'shoulder', when: 'top', how: 'The weight pulls hardest when the arm is level with the floor.', src: ['escamilla-review'] },
      { part: 'shoulder', when: 'all rep, holding side', how: 'Holds part of your body weight on a long arm.', src: [] },
    ],
  },
};
