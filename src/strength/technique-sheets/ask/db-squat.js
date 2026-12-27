/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'bodyweight-squat', // its answers hold here too
  ask: [
    { ask: 'What if my hands give out before my legs?', change: 'load',
      gains: [], loses: ['quads', 'glutes'], strain: {  }, job: 'worse', sure: 'growth', did: 'words', show: true,
      answer: 'Then the set ends before your thighs have done enough. Slow the way down first, then move to split squats, where the same dumbbells feel far heavier.',
      src: ['low-load-failure', 'split-vs-back'] },
    { ask: 'What if I hold one dumbbell at my chest instead?', change: 'load',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'load', did: 'words', show: true,
      answer: 'Same muscles, and it helps you stay tall. An adjustable one is hard to hold there, so keep it light and come back to two dumbbells as you get stronger.',
      src: ['squat-review'] },
    { ask: 'What if the dumbbells touch the floor?', change: 'range',
      gains: [], loses: [], strain: { 'lower back': 'more' }, job: 'worse', sure: 'coaching', did: 'check:backBend', show: true,
      answer: 'Check your back first: people round it to reach down. If it is flat and your thighs are level, that is deep enough.',
      src: ['ace-squat'] },
    { ask: 'What if I lean forward more than I did with no weight?', change: 'lean',
      gains: ['glutes', 'lower-back'], loses: ['quads'], strain: { 'lower back': 'more' }, job: 'worse', sure: 'load', did: 'check:torsoLean', show: true,
      answer: 'A little is normal. If your chest drops toward your thighs, your hips and back take over. Let the knees go forward over the toes, or go lighter.',
      src: ['squat-review', 'com-squat'] },
  ],
  map: {
    main: ['quads', 'glutes'], helpers: ['adductors', 'calves', 'core'], steady: ['lower-back', 'shoulders', 'forearms'],
    load: [
      { part: 'grip', when: 'whole rep', how: 'Your hands hold all of it. On a day with other hanging dumbbells, put something else between them.', src: [] },
      { part: 'lower back', when: 'bottom', how: 'It holds the chest up, more the further you lean.', src: ['squat-review'] },
      { part: 'front of the knee', when: 'bottom', how: 'Pressed most near level thighs. Go shallower if it hurts, and see a professional if it stays.', src: ['squat-review'] },
    ],
  },
};
