/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export default {
  from: 'curl', // its answers hold here too
  ask: [
    { ask: 'What if I use a band instead of dumbbells?', change: 'load',
      gains: [], loses: [], strain: {  }, job: 'same', sure: 'strength', did: 'words', show: true,
      answer: 'You will get about as strong: eight trials found no difference. Muscle size was not measured there, so treat bands as a fair stand in and take sets close to your limit.',
      src: ['band-strength-meta'] },
    { ask: 'What if the band is slack at the bottom?', change: 'load position',
      gains: [], loses: ['biceps'], strain: {  }, job: 'worse', sure: 'growth', did: 'words', show: true,
      answer: 'Then you miss the bottom half, the part that built the most muscle with weights. Stand wider or grip lower so it is tight before you start.',
      src: ['curl-initial-range', 'curl-extended-angle', 'ace-band-use'] },
    { ask: 'What if I stand on it with my toes, or it is an old band?', change: 'stance',
      gains: [], loses: [], strain: { eyes: 'more' }, job: 'worse', sure: 'injury', did: 'check:heelUp', show: true,
      answer: 'A band that slips flies at your face. Put it under the middle of both feet, look it over for cracks first, and throw out a worn one.',
      src: ['band-eye-injuries', 'ace-band-use'] },
  ],
  map: {
    main: ['biceps'], helpers: ['forearms'], steady: ['shoulders', 'core'],
    load: [
      { part: 'biceps', when: 'top', how: 'The band is stretched most here, so this is the hardest part, the opposite end from a preacher curl.', src: ['ace-band-use'] },
      { part: 'eyes and face', when: 'whole set', how: 'A band that slips off the feet recoils toward you.', src: ['band-eye-injuries', 'ace-band-use'] },
    ],
  },
};
