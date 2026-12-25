/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'curl', // its answers hold here too
  ask: [
    { ask: 'What if I let my arms go completely straight?', change: 'range',
      gains: [], loses: [], strain: { 'biceps tendon at the elbow': 'more' }, job: 'same', sure: 'injury', did: 'check:elbowBend', show: true,
      answer: 'Stop just before. That stretch is where this lift builds the most, but it is also where the biceps tendon can tear, so keep a soft bend and come down slowly.',
      src: ['curl-extended-angle', 'biceps-tear-video', 'preacher-tear-case'] },
    { ask: 'What if I skip the bottom to be safe?', change: 'range',
      gains: [], loses: ['biceps'], strain: {  }, job: 'worse', sure: 'growth', did: 'check:elbowBend', show: true,
      answer: 'Then you lose the best part. In two studies of beginners on a pad like this, the bottom half grew parts of the muscle more than the top half did, so keep it and use a light bar.',
      src: ['curl-initial-range', 'curl-extended-angle'] },
    { ask: 'What if I use my standing curl weight?', change: 'load',
      gains: [], loses: [], strain: { 'biceps tendon at the elbow': 'more' }, job: 'worse', sure: 'injury', did: 'words', show: true,
      answer: 'Go lighter. Standing, the bottom is easy; on the pad it is the hardest point, with your arm nearly straight.',
      src: ['curl-angle-study', 'biceps-tear-video'] },
    { ask: 'What if I do this instead of a curl with my arms by my sides or behind me?', change: 'bench angle',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'growth', did: 'nothing', show: false,
      answer: 'Your arms will grow about the same. This one may add a touch near the elbow, incline curls a touch near the shoulder.',
      src: ['arm-behind-vs-front', 'preacher-incline-growth'] },
  ],
  map: {
    main: ['biceps'], helpers: ['forearms'], steady: ['shoulders'], src: ['curl-angle-study', 'preacher-incline-growth'],
    load: [
      { part: 'biceps', when: 'bottom', how: 'The bar pulls hardest when the arm is nearly straight, and training there grew the lower end most.', src: ['curl-angle-study', 'curl-extended-angle'] },
      { part: 'biceps tendon at the elbow', when: 'bottom, on the way down', how: 'Palm up, arm almost straight, weight pulling it open: the way it tears, though rarely.', src: ['biceps-tear-video', 'preacher-tear-case'] },
    ],
  },
};
