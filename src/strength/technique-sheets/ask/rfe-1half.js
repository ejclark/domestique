/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'rfe-split-squat', // its answers hold here too
  ask: [
    { ask: 'What if I just do plain reps with more weight?', change: 'load',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'growth', did: 'nothing', show: true,
      answer: 'Probably just as good. No one has compared them. Use this one when your dumbbells feel too light for plain reps.',
      src: ['peerj-lengthened', 'rfe-growth'] },
    { ask: 'What if my second dip is not as deep as the first?', change: 'range',
      gains: [], loses: ['glutes', 'adductors'], strain: {  }, job: 'worse', sure: 'growth', did: 'check:thighOverLevel', show: true,
      answer: 'Then you skip the half that makes this lift worth it. Bring the back knee down to the same spot twice. If you can\'t, use less weight.',
      src: ['kubo-depth'] },
    { ask: 'What if I use the same weight as on the plain split squat?', change: 'load',
      gains: [], loses: [], strain: { balance: 'more' }, job: 'worse', sure: 'none', did: 'words', show: true,
      answer: 'You will run out early and start to wobble. Go lighter, since each rep takes about half as much work again.',
      src: ['nasm-bulgarian'] },
  ],
  map: {
    main: ['quads', 'glutes'], helpers: ['adductors', 'hamstrings'], steady: ['lower-back', 'core', 'calves', 'forearms'],
    load: [
      { part: 'front hip', when: 'bottom', how: 'It does the most work of all the joints here, and gets the hardest part twice.', src: ['rfe-vs-squat', 'rear-leg-pull'] },
      { part: 'front knee', when: 'bottom', how: 'Pressure behind the kneecap is highest in the deep half, which you do twice. Plain reps are the gentler choice for a sore knee.', src: ['lunge-short-long', 'rfe-vs-squat'] },
      { part: 'front of the back hip', when: 'bottom', how: 'It is stretched open, most when the chest is bolt upright.', src: ['rear-leg-pull'] },
    ],
  },
};
