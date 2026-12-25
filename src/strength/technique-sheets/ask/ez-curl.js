/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'curl', // its answers hold here too
  ask: [
    { ask: 'What if I use a straight bar, or the inner bends?', change: 'grip',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'activity', did: 'words', show: true,
      answer: 'Pick what your wrists like. In twelve trained men the angled and straight bar worked the arm the same, and nobody has measured growth.',
      src: ['ez-curl-study'] },
    { ask: 'What if I use this instead of dumbbells?', change: 'sides',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'activity', did: 'nothing', show: false,
      answer: 'Either is fine. The bar made the arm work a little harder in one small study and lets you load both arms at once; dumbbells let each wrist turn freely.',
      src: ['ez-curl-study'] },
    { ask: 'What if I grab the bar off the floor palms up and jerk it?', change: 'load position',
      gains: [], loses: [], strain: { 'biceps tendon at the elbow': 'more', 'lower back': 'more' }, job: 'same', sure: 'injury', did: 'words', show: true,
      answer: 'Rare at curl weights, but most filmed biceps tendon tears were heavy bars pulled off the floor palms up. Squat down, keep your arms long and quiet, and stand up smoothly.',
      src: ['biceps-tear-video', 'lifting-injury-review'] },
  ],
  map: {
    main: ['biceps'], helpers: ['forearms'], steady: ['shoulders', 'core', 'lower-back'],
    load: [
      { part: 'biceps', when: 'bottom', how: 'The muscle is long here. Training this half built as much or more than the top half.', src: ['curl-initial-range', 'curl-extended-angle'] },
      { part: 'biceps tendon at the elbow', when: 'pick up', how: 'Palm up with a straight arm is where it is weakest. Smooth, light and legs first.', src: ['biceps-tear-video', 'lifting-injury-review'] },
      { part: 'lower back', when: 'half way up', how: 'The bar is furthest in front of you here, so this is where people lean back.', src: ['nfpt-standing-curl', 'ace-hammer-curl'] },
    ],
  },
};
