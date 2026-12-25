/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'db-hip-thrust', // its answers hold here too
  ask: [
    { ask: 'What if I skip the pad?', change: 'load',
      gains: [], loses: [], strain: { 'front of the hips': 'more' }, job: 'worse', sure: 'coaching', did: 'words', show: true,
      answer: 'The bar digs into the front of your hips and you stop because it hurts, not because your glutes are done. Thicker is better.',
      src: ['scj-hip-thrust', 'hk-hip-thrust'] },
    { ask: 'What if I use the bar instead of a dumbbell?', change: 'load',
      gains: ['glutes'], loses: [], strain: {  }, job: 'same', sure: 'none', did: 'nothing', show: true,
      answer: 'Same lift, more room to add weight. We found no study comparing the two. Switch when 12 clean reps with your heaviest dumbbell feel easy.',
      src: [] },
  ],
  map: {
    main: ['glutes'], helpers: ['hamstrings', 'quads'], steady: ['core', 'lower-back'], src: ['plotkin-thrust-squat', 'kassiano-hip-thrust'],
    load: [
      { part: 'lower back', when: 'top', how: 'It should only hold still. Pushing past flat makes it arch under the weight.', src: ['scj-hip-thrust', 'brazil-hip-thrust'] },
      { part: 'front of the hips', when: 'whole rep', how: 'The weight presses on the crease of the hips. A thick towel or pad spreads it.', src: ['scj-hip-thrust', 'puregym-db-thrust'] },
      { part: 'neck', when: 'top', how: 'The head is off the bench. Tuck the chin a little and the neck rests in line.', src: ['hk-hip-thrust', 'healthline-hip-thrust'] },
    ],
  },
};
