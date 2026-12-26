/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'split-squat', // its answers hold here too
  ask: [
    { ask: 'What if I put my back foot on the bench instead of the floor?', change: 'stance',
      gains: ['hamstrings'], loses: [], strain: { balance: 'more', 'back hip': 'more' }, job: 'same', sure: 'activity', did: 'nothing', show: true,
      answer: 'More of the weight lands on the front leg, about 84 percent in one lab. Harder, but not shown to build more muscle. Earn it by being steady on the floor first.',
      src: ['split-vs-back', 'rfe-share'] },
    { ask: 'What if I stand closer to the bench, or farther away?', change: 'stance',
      gains: [], loses: [], strain: { 'front knee': 'more when close', 'front hip': 'more when far' }, job: 'same', sure: 'load', did: 'check:shinLean', show: true,
      answer: 'Closer works the knee and front thigh more, farther works the hip more. Find the spot where the back knee drops about under your hip.',
      src: ['rear-leg-pull'] },
    { ask: 'What if the front of my back hip pulls?', change: 'lean',
      gains: [], loses: [], strain: { 'back hip': 'more' }, job: 'worse', sure: 'load', did: 'check:thighOverLevel', show: true,
      answer: 'Bring the front foot in a little and let the chest lean slightly. Still pulling? Keep the back foot on the floor, and see a professional if it stays.',
      src: ['rear-leg-pull', 'hk-rfe'] },
    { ask: 'What if the bench is higher than my knee?', change: 'stance',
      gains: [], loses: [], strain: { 'back hip': 'more', balance: 'more' }, job: 'worse', sure: 'coaching', did: 'words', show: true,
      answer: 'Then the back hip and the lower back pay for it. Use something no higher than your knee. Lower is easier to learn on.',
      src: ['hk-rfe', 'ace-bulgarian'] },
  ],
  map: {
    main: ['quads', 'glutes'], helpers: ['adductors', 'hamstrings'], steady: ['lower-back', 'core', 'calves', 'forearms'],
    load: [
      { part: 'front hip', when: 'bottom', how: 'It does the most work of all the joints here, also because the back leg pulls against it.', src: ['rfe-vs-squat', 'rear-leg-pull'] },
      { part: 'front knee', when: 'bottom', how: 'Less than in a heavy squat on two legs, more when you stand close to the bench.', src: ['rfe-vs-squat', 'rear-leg-pull'] },
      { part: 'front of the back hip', when: 'bottom', how: 'It is stretched open, most when the chest is bolt upright.', src: ['rear-leg-pull'] },
      { part: 'ankle and foot', when: 'all through', how: 'The front foot does the balancing for almost the whole body.', src: ['rfe-share', 'rfe-vs-squat'] },
    ],
  },
};
