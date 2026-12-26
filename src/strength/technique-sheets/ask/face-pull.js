/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'band-pull-apart', // its answers hold here too
  ask: [
    { ask: 'What if my elbows drop?', change: 'elbow angle',
      gains: ['back'], loses: ['rear-delts'], strain: {  }, job: 'worse', sure: 'activity', did: 'check:armToTorso', show: true,
      answer: 'It becomes an ordinary row. With low elbows the back of the shoulder worked at 45 percent, with high ones at 63.',
      src: ['youdas-strap-rows'] },
    { ask: 'What if I don\'t turn my hands up at the end?', change: 'path',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'coaching', did: 'view', show: true,
      answer: 'The back of the shoulder still gets its work, and you lose the part that trains the small muscles turning the arm out. The guides all teach the turn, and nobody has tested what it adds.',
      src: ['hk-face-pull', 'nsca-face-pull'] },
    { ask: 'What if I hook the band higher or lower?', change: 'path',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'coaching', did: 'check:handDownTorso', show: true,
      answer: 'Eye height to a little above is all fine: the guides don\'t agree. Too low and your elbows drop.',
      src: ['nasm-face-pull', 'hk-face-pull', 'nsca-face-pull'] },
    { ask: 'What if I loop the band on a door handle?', change: 'load',
      gains: [], loses: [], strain: { eyes: 'more' }, job: 'worse', sure: 'injury', did: 'words', show: true,
      answer: 'Don\'t. This band points straight at your face, and every injury in one eye clinic\'s set came from a band slipping off what held it. No solid post, no face pull: do the rear-delt fly.',
      src: ['band-eye-injuries', 'ace-band-use'] },
    { ask: 'What if I lean back to pull harder?', change: 'lean',
      gains: [], loses: ['rear-delts'], strain: { 'lower-back': 'more' }, job: 'worse', sure: 'coaching', did: 'check:torsoSway', show: true,
      answer: 'Your body weight does the pulling. Step closer or use the lighter band.',
      src: ['nsca-face-pull', 'ace-machine-row'] },
  ],
  map: {
    main: ['rear-delts'], helpers: ['back', 'shoulders', 'biceps'], steady: ['core', 'forearms'],
    load: [
      { part: 'shoulder', when: 'top', how: 'The arm is turned out as far as it goes under load. Go light and slow.', src: ['nsca-face-pull'] },
      { part: 'eyes', when: 'all rep', how: 'The band points at your face the whole time.', src: ['band-eye-injuries'] },
    ],
  },
};
