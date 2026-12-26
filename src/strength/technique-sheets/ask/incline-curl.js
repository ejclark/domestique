/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'curl', // its answers hold here too
  ask: [
    { ask: 'What if I do incline curls instead of preacher curls?', change: 'bench angle',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'growth', did: 'words', show: true,
      answer: 'They seem to fill in different ends of the muscle: incline a touch more near the shoulder, preacher near the elbow. The difference is about a millimetre, so do the one you like, or both in turn.',
      src: ['preacher-incline-growth', 'preacher-incline-cuff', 'arm-behind-vs-front'] },
    { ask: 'What if I set the pad flatter, or my shoulder pinches?', change: 'bench angle',
      gains: [], loses: [], strain: { shoulder: 'more' }, job: 'same', sure: 'coaching', did: 'check:torsoLean', show: true,
      answer: 'Flatter means more stretch and more pull on the front of the shoulder, with no growth study behind it. If it pinches, raise the pad one notch or curl standing.',
      src: ['e3-biceps', 'curl-angle-study'] },
    { ask: 'What if my elbows come forward at the top?', change: 'path',
      gains: ['shoulders'], loses: [], strain: {  }, job: 'worse', sure: 'coaching', did: 'check:armSway', show: true,
      answer: 'Then you have left the position you came for. Keep the elbows pointing at the floor and go lighter if they swing.',
      src: ['ace-seated-curl'] },
  ],
  map: {
    main: ['biceps'], helpers: ['forearms'], steady: ['shoulders', 'core'], src: ['preacher-incline-growth'],
    load: [
      { part: 'biceps', when: 'half way', how: 'Easy at the hang, hardest when the forearm is level.', src: ['curl-angle-study'] },
      { part: 'front of the shoulder', when: 'bottom', how: 'The biceps tendon runs over it, and an arm behind the body stretches it.', src: ['e3-biceps'] },
    ],
  },
};
