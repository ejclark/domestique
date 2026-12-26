/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'band-pull-apart', // its answers hold here too
  ask: [
    { ask: 'What if my arms drift back toward my hips?', change: 'path',
      gains: ['back'], loses: ['rear-delts'], strain: {  }, job: 'worse', sure: 'activity', did: 'check:armToTorso', show: true,
      answer: 'It turns into a row and your big back muscles help. Reach for the side walls, not for your pockets.',
      src: ['youdas-strap-rows', 'vasconcelos-row-angle'] },
    { ask: 'What if I bend my elbows more so it feels easier?', change: 'elbow angle',
      gains: ['back', 'biceps'], loses: ['rear-delts'], strain: {  }, job: 'worse', sure: 'activity', did: 'check:elbowBend', show: true,
      answer: 'It feels easier because it is. The back of the shoulder worked harder with long arms than with bent ones. Take the lighter pair instead.',
      src: ['youdas-strap-rows'] },
    { ask: 'What if I turn my palms down?', change: 'grip',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'activity', did: 'nothing', show: false,
      answer: 'Almost no difference: 87 against 90 percent effort. Pick the one your shoulders like.',
      src: ['schoenfeld-reverse-fly'] },
    { ask: 'What if I throw the weights up high behind me?', change: 'range',
      gains: [], loses: ['rear-delts'], strain: {  }, job: 'worse', sure: 'coaching', did: 'check:elbowBehind', show: true,
      answer: 'Level with your back is the end. Anything higher is swing, and the chest usually comes off the pad to do it.',
      src: ['ace-incline-fly'] },
    { ask: 'What if I do it standing, bent over?', change: 'stance',
      gains: ['lower-back'], loses: [], strain: { 'lower-back': 'more' }, job: 'same', sure: 'none', did: 'words', show: true,
      answer: 'The shoulder does the same job, but your lower back has to hold you there. Use the bench.',
      src: [] },
    { ask: 'What if I use a band instead?', change: 'load',
      gains: ['shoulders', 'back'], loses: ['rear-delts'], strain: {  }, job: 'same', sure: 'activity', did: 'nothing', show: true,
      answer: 'A little less for the back of the shoulder, a little more for the neck and side. Close enough: that is what the pull-apart is for.',
      src: ['reverse-fly-study'] },
  ],
  map: {
    main: ['rear-delts'], helpers: ['back', 'shoulders'], steady: ['core', 'triceps', 'forearms'],
    load: [
      { part: 'shoulder', when: 'top', how: 'The dumbbells pull hardest when the arms are level.', src: [] },
      { part: 'lower-back', when: 'all rep', how: 'Rests while the chest stays on the pad.', src: ['peloton-cs-row'] },
    ],
  },
};
