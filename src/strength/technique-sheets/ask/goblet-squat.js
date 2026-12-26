/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'bodyweight-squat', // its answers hold here too
  ask: [
    { ask: 'What if I let the weight drift away from my chest?', change: 'path',
      gains: [], loses: [], strain: { 'lower back': 'more' }, job: 'worse', sure: 'coaching', did: 'check:handFromChest', show: true,
      answer: 'Your lower back and arms start holding it instead of your legs. Hug it so it touches you the whole time.',
      src: ['nasm-goblet', 'hk-goblet'] },
    { ask: 'What if my arms give out before my legs?', change: 'load',
      gains: [], loses: ['quads', 'glutes'], strain: {  }, job: 'worse', sure: 'growth', did: 'words', show: true,
      answer: 'Then the set ends before your thighs have done enough. Slow the way down, or move to split squats, where the same dumbbell feels far heavier.',
      src: ['low-load-failure', 'split-vs-back'] },
    { ask: 'What if I held a bar on my back instead?', change: 'load',
      gains: [], loses: [], strain: { knee: 'mixed', 'lower back': 'more' }, job: 'same', sure: 'load', did: 'nothing', show: false,
      answer: 'Weight in front keeps your chest taller, and with a bar the muscles worked about the same either way. A dumbbell at the chest is simpler and easy to set down.',
      src: ['front-back-squat', 'squat-review'] },
    { ask: 'What if my elbows bump into my knees?', change: 'stance',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'coaching', did: 'view', show: true,
      answer: 'That is a good sign: it means you are deep enough. Let the elbows slide just inside the knees, and turn your toes out a little if there is no room.',
      src: ['hk-goblet'] },
  ],
  map: {
    main: ['quads', 'glutes'], helpers: ['adductors', 'calves', 'core'], steady: ['lower-back', 'shoulders', 'biceps', 'forearms'],
    load: [
      { part: 'front of the knee', when: 'bottom', how: 'Weight held in front asks more of the knees than the same weight on the back. Go shallower if it hurts, and see a professional if it stays.', src: ['squat-review'] },
      { part: 'lower back', when: 'bottom', how: 'It holds the chest and the weight up, more the further you lean or the weight drifts.', src: ['squat-review', 'nasm-goblet'] },
      { part: 'ankles', when: 'bottom', how: 'They bend forward a lot, about 33 degrees in one study. Stiff ankles are a common reason heels lift.', src: ['com-squat'] },
    ],
  },
};
