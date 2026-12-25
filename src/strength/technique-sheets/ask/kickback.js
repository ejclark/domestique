/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'triceps', // its answers hold here too
  ask: [
    { ask: 'What if I let my elbow drop?', change: 'elbow angle',
      gains: [], loses: ['triceps'], strain: {  }, job: 'worse', sure: 'coaching', did: 'check:armToTorso', show: true,
      answer: 'Then the weight swings down and up and your triceps hardly works. Lift the elbow until your upper arm is level, and use a lighter dumbbell if it will not stay there.',
      src: ['ace-kickback', 'peloton-kickback'] },
    { ask: 'What if I only do kickbacks for my triceps?', change: 'load position',
      gains: [], loses: ['triceps'], strain: {  }, job: 'worse', sure: 'growth', did: 'words', show: true,
      answer: 'Good to learn with, but add an overhead lift. Kickbacks make the muscle work hard, yet arms overhead grew more than arms by the side in a 12 week cable trial.',
      src: ['triceps-overhead-growth', 'triceps-emg-thesis'] },
    { ask: 'What if I swing it to use a heavier weight?', change: 'speed',
      gains: [], loses: [], strain: { 'lower back': 'more' }, job: 'same', sure: 'growth', did: 'check:torsoSway', show: true,
      answer: 'It adds load for your back, not muscle for your arm. In a trial of another triceps lift, swinging moved far more weight and built the same.',
      src: ['augustin-momentum', 'ace-kickback'] },
    { ask: 'What if I do both arms at once?', change: 'sides',
      gains: ['lower-back', 'core'], loses: [], strain: { 'lower back': 'more' }, job: 'same', sure: 'coaching', did: 'nothing', show: false,
      answer: 'It saves time but your back has to hold you up. One hand on the bench is the easier start.',
      src: ['peloton-kickback'] },
  ],
  map: {
    main: ['triceps'], helpers: [], steady: ['shoulders', 'rear-delts', 'core', 'lower-back', 'back'],
    load: [
      { part: 'triceps', when: 'top', how: 'The weight pulls hardest when the arm is straight and level, and hardly at all at the start. Geometry, our own reading; activity was high in one study.', src: ['triceps-emg-thesis'] },
      { part: 'lower back', when: 'whole set', how: 'You are leaning over, so it holds still. The hand on the bench takes much of it.', src: ['ace-kickback', 'peloton-kickback'] },
    ],
  },
};
