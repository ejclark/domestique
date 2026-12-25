/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'curl', // its answers hold here too
  ask: [
    { ask: 'What if I do these instead of palms up curls?', change: 'grip',
      gains: ['forearms'], loses: ['biceps'], strain: {  }, job: 'worse', sure: 'activity', did: 'words', show: true,
      answer: 'Keep a palms up or thumbs up curl for your biceps. Palms down worked the biceps about a fifth less in one small study, so this is an extra for the forearms.',
      src: ['handgrip-study', 'forearm-position-emg'] },
    { ask: 'What if my wrists drop?', change: 'grip',
      gains: [], loses: [], strain: { elbow: 'more', wrist: 'more' }, job: 'worse', sure: 'injury', did: 'words', show: true,
      answer: 'Then the small tendon on the outside of your elbow holds the bar. Keep knuckles level with the forearm, and take a pair of plates off if they sink.',
      src: ['aaos-tennis-elbow', 'wrist-pt'] },
    { ask: 'What if the outside of my elbow is already sore?', change: 'grip',
      gains: [], loses: [], strain: { elbow: 'more' }, job: 'worse', sure: 'coaching', did: 'words', show: true,
      answer: 'Skip this one for now and do hammer curls. Lifting palm down is a common trigger for tennis elbow, and thumbs up is the advised way.',
      src: ['oxford-tennis-elbow', 'aaos-tennis-elbow'] },
  ],
  map: {
    main: ['biceps', 'forearms'], helpers: [], steady: ['shoulders', 'core', 'lower-back'],
    load: [
      { part: 'outside of the elbow', when: 'half way', how: 'The muscle that keeps the wrist from dropping is attached here, and the bar is furthest out.', src: ['aaos-tennis-elbow', 'oxford-tennis-elbow'] },
      { part: 'forearms', when: 'whole rep', how: 'Palms down takes work from the biceps. How much the forearm gains is not settled.', src: ['forearm-position-emg', 'handgrip-study'] },
    ],
  },
};
