/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'db-hip-thrust', // its answers hold here too
  ask: [
    { ask: 'What if I bring my feet closer?', change: 'stance',
      gains: ['glutes'], loses: ['hamstrings'], strain: {  }, job: 'better', sure: 'activity', did: 'check:kneeBend', show: true,
      answer: 'The glutes work more and the backs of the thighs less. In one single-leg test hamstring work fell from 75 to 23 percent. Try it if your thighs cramp.',
      src: ['bridge-review'] },
    { ask: 'What if I do it on one leg?', change: 'sides',
      gains: ['glutes', 'hamstrings'], loses: [], strain: {  }, job: 'better', sure: 'activity', did: 'words', show: true,
      answer: 'Clearly harder for the glute of the leg that pushes. It is the next step when two legs feel easy. Keep both hips level.',
      src: ['bridge-review'] },
    { ask: 'What if I push my knees out against a band?', change: 'load',
      gains: ['glutes'], loses: [], strain: { 'lower-back': 'less' }, job: 'better', sure: 'activity', did: 'nothing', show: true,
      answer: 'In small studies the glutes worked more and the pelvis tipped less. A cheap way to make it harder without weight.',
      src: ['bridge-review'] },
    { ask: 'What if I do this instead of the hip thrust?', change: 'range',
      gains: [], loses: ['glutes'], strain: {  }, job: 'worse', sure: 'none', did: 'nothing', show: false,
      answer: 'The floor stops your hips early, so you move less, and there is no weight. Good for learning and warming up. We found no study that compares how much they build.',
      src: [] },
  ],
  map: {
    main: ['glutes'], helpers: ['hamstrings'], steady: ['core', 'lower-back'],
    load: [
      { part: 'lower back', when: 'top', how: 'Only if you push past the straight line. Then it arches.', src: ['ace-glute-bridge', 'nasm-floor-bridge'] },
    ],
  },
};
