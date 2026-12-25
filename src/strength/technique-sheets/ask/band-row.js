/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'row', // its answers hold here too
  ask: [
    { ask: 'What if I lean back as I pull?', change: 'lean',
      gains: ['lower-back'], loses: ['back'], strain: { 'lower-back': 'more' }, job: 'worse', sure: 'coaching', did: 'check:torsoSway', show: true,
      answer: 'Your weight does the work and your lower back catches it. If you have to lean, the band is too strong.',
      src: ['ace-machine-row', 'mayo-band-row'] },
    { ask: 'What if the band sits on my toes?', change: 'stance',
      gains: [], loses: [], strain: { eyes: 'more' }, job: 'worse', sure: 'injury', did: 'words', show: true,
      answer: 'It can slide off and hit your face. Put it in the notch in the middle of your shoes, toes up, and look a little to the side as you put it on.',
      src: ['band-eye-injuries', 'mayo-band-row'] },
    { ask: 'What if I sit with my legs straight?', change: 'stance',
      gains: [], loses: [], strain: { 'lower-back': 'more' }, job: 'same', sure: 'coaching', did: 'check:kneeBend', show: true,
      answer: 'Fine if you can still sit tall. Most people slump, and a small knee bend fixes it.',
      src: ['mayo-band-row'] },
  ],
  map: {
    main: ['back'], helpers: ['biceps', 'rear-delts', 'forearms'], steady: ['lower-back', 'core'],
    load: [
      { part: 'lower-back', when: 'all rep', how: 'Holds you upright against the band. Works more if you lean back.', src: ['ace-machine-row'] },
      { part: 'eyes', when: 'all rep', how: 'The band is tight between your feet and your body.', src: ['band-eye-injuries'] },
    ],
  },
};
