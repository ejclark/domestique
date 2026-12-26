/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'rdl', // its answers hold here too
  ask: [
    { ask: 'What if I use the bar instead of dumbbells?', change: 'load',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'none', did: 'nothing', show: false,
      answer: 'It is the same lift. The bar lets you go heavier and keeps both hands together. We found no study that compares them.',
      src: [] },
    { ask: 'What if I start with the bar on the floor?', change: 'range',
      gains: [], loses: [], strain: { 'lower-back': 'more' }, job: 'worse', sure: 'coaching', did: 'words', show: true,
      answer: 'The first rep then starts at your lowest and least flat point. Take it from the bench end, and start each rep standing tall.',
      src: ['ace-rdl'] },
  ],
  map: {
    main: ['hamstrings', 'glutes'], helpers: ['adductors'], steady: ['lower-back', 'back', 'core', 'forearms'], src: ['bourne-hip-extension', 'kassiano-hip-thrust', 'adductor-hip'],
    load: [
      { part: 'lower back', when: 'bottom', how: 'It holds the back flat against the weight. The load is greatest with the chest near level, and grows if the weight drifts away.', src: ['ace-rdl', 'deadlift-back-review', 'kingma-lift-2006', 'powerlifter-injuries'] },
      { part: 'hamstring tendon at the sit bone', when: 'bottom', how: 'A deep hip bend presses it against the bone. Fine when healthy. If it is already sore, stop higher and see a professional.', src: ['hamstring-tendon-physio'] },
    ],
  },
};
