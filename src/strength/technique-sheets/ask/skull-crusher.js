/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'triceps', // its answers hold here too
  ask: [
    { ask: 'What if I bring the bar down to my forehead?', change: 'path',
      gains: [], loses: [], strain: { face: 'more' }, job: 'same', sure: 'coaching', did: 'check:handDownTorso', show: true,
      answer: 'Take it just past the top of your head. Nobody has shown the forehead version builds more, and without a spotter a missed rep should land on nothing.',
      src: ['ace-lying-triceps', 'nsca-lifts', 'nationwide-injuries'] },
    { ask: 'What if I do not go all the way down or all the way up?', change: 'range',
      gains: [], loses: [], strain: { elbow: 'less' }, job: 'same', sure: 'growth', did: 'check:elbowBend', show: true,
      answer: 'Staying in the middle works. Trained men who kept to that part grew more than those who used the full range, so you can stop at a right angle, above all if your elbows ache.',
      src: ['lying-partial-growth', 'e3-triceps'] },
    { ask: 'What if I hold my upper arms straight up instead of tipped back?', change: 'elbow angle',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'coaching', did: 'words', show: false,
      answer: 'Both are fine for your muscles as far as anyone knows. Tipped back a little, the bar clears your head and your arms keep working at the top.',
      src: ['ace-lying-triceps'] },
    { ask: 'What if my elbows hurt on this one?', change: 'load',
      gains: [], loses: [], strain: { elbow: 'less' }, job: 'same', sure: 'coaching', did: 'words', show: true,
      answer: 'Go lighter and slower and stop at a right angle, or swap to one dumbbell overhead. If it lasts more than a few weeks, see a professional.',
      src: ['e3-triceps', 'hinge-triceps'] },
  ],
  map: {
    main: ['triceps'], helpers: [], steady: ['shoulders', 'core', 'forearms'], src: ['press-vs-extension-growth'],
    load: [
      { part: 'triceps', when: 'bottom half', how: 'The forearms are near level, so the bar pulls hardest here. Lying extensions grew the long and inner heads.', src: ['press-vs-extension-growth', 'lying-partial-growth'] },
      { part: 'back of the elbow', when: 'bottom, as you turn around', how: 'The tendon behind the elbow takes the load. Too much too soon makes it sore.', src: ['physiopedia-triceps', 'hinge-triceps'] },
      { part: 'face', when: 'first half of the way down', how: 'The bar crosses above it, high up, on every rep.', src: ['ace-lying-triceps', 'nationwide-injuries'] },
    ],
  },
};
