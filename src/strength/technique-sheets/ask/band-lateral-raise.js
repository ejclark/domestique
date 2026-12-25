/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'lateral-raise', // its answers hold here too
  ask: [
    { ask: 'What if I hook the handles over my feet?', change: 'load',
      gains: [], loses: [], strain: { eyes: 'more' }, job: 'worse', sure: 'injury', did: 'words', show: true,
      answer: 'Don\'t. Handles slip off shoes and snap up at your face. In a set of eleven eye injuries from bands, every one came from a band that slipped off what held it.',
      src: ['band-eye-injuries', 'ace-band-use'] },
    { ask: 'What if the band gets too hard before I reach shoulder height?', change: 'range',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'none', did: 'words', show: true,
      answer: 'Bring your feet closer together or take a lighter band. A band pulls harder the longer it gets, so the top is the hardest part. Nobody has tested the cut-off version.',
      src: [] },
    { ask: 'What if I use a band instead of dumbbells?', change: 'load',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'growth', did: 'nothing', show: true,
      answer: 'Likely the same. A cable and a dumbbell grew shoulders equally in 8 weeks. Bands weren\'t tested, but the job is the same.',
      src: ['larsen-raise-growth'] },
  ],
  map: {
    main: ['shoulders'], helpers: ['back', 'rear-delts'], steady: ['core', 'forearms'],
    load: [
      { part: 'shoulder', when: 'top', how: 'The band is longest and pulls hardest at shoulder height.', src: [] },
      { part: 'eyes', when: 'all rep', how: 'A band that slips off or snaps flies toward the face.', src: ['band-eye-injuries'] },
    ],
  },
};
