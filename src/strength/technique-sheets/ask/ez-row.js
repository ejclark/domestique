/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'row', // its answers hold here too
  ask: [
    { ask: 'What if my lower back gets tired before my back does?', change: 'load',
      gains: [], loses: ['back'], strain: { 'lower-back': 'more' }, job: 'worse', sure: 'load', did: 'words', show: true,
      answer: 'Normal for this lift: it loaded the lower back about half again as much as two other rows. End the set, and do the chest-supported row instead.',
      src: ['rowing-spine-load'] },
    { ask: 'What if I stand up more to make it easier?', change: 'lean',
      gains: [], loses: ['back'], strain: { 'lower-back': 'less' }, job: 'worse', sure: 'coaching', did: 'check:torsoLean', show: true,
      answer: 'Easier on the lower back, but the bar then pulls your shoulders down, not across your back. If you can\'t hold the lean, use the pad.',
      src: ['sbs-rowing', 'nsca-lifts'] },
    { ask: 'What if I use my hips to get the last reps up?', change: 'speed',
      gains: ['lower-back'], loses: ['back'], strain: { 'lower-back': 'more' }, job: 'worse', sure: 'coaching', did: 'check:torsoSway', show: true,
      answer: 'The one row where a swing is a bad bet, because your lower back is already the tired part. Stop the set.',
      src: ['nsca-lifts', 'ace-machine-row'] },
    { ask: 'What if my weight is on my heels?', change: 'stance',
      gains: [], loses: [], strain: { 'lower-back': 'more' }, job: 'worse', sure: 'none', did: 'check:balance', show: true,
      answer: 'You can\'t brace well while tipping back. Feel the whole foot, with the bar hanging over the laces.',
      src: [] },
  ],
  map: {
    main: ['back'], helpers: ['biceps', 'rear-delts', 'forearms'], steady: ['lower-back', 'hamstrings', 'glutes', 'core'],
    load: [
      { part: 'lower-back', when: 'all rep', how: 'Holds you and the bar the whole set, more than in the other rows.', src: ['rowing-spine-load'] },
      { part: 'lower-back', when: 'picking up and setting down', how: 'The lowest reach. Bend the knees.', src: ['nsca-lifts', 'ptq-rows'] },
      { part: 'shoulder', when: 'top', how: 'Elbows far past the back push the front of the shoulder forward.', src: ['lifetime-row', 'noregrets-row'] },
    ],
  },
};
