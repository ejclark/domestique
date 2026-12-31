/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
export const ASK = [
  { ask: 'What if I hold the bar wider?', change: 'grip',
    gains: [], loses: [], strain: { shoulder: 'more' }, job: 'same', sure: 'motion', did: 'words', show: true,
    answer: 'It takes the shoulder closer to where it can pinch, with nothing shown to gain. Stay at about shoulder width.',
    src: ['pull-up-grip'] },
  { ask: 'What if I swing my legs?', change: 'speed',
    gains: [], loses: ['back'], strain: { shoulder: 'more' }, job: 'worse', sure: 'coaching', did: 'check:torsoSway', show: true,
    answer: 'The swing does the lift, and a door-frame bar isn\'t made for it. Out of reps? Step up on a chair and lower yourself slowly.',
    src: ['ace-chin-ups', 'pull-up-grip', 'bar-maker'] },
  { ask: 'What if I can\'t do any more?', change: 'load',
    gains: [], loses: [], strain: {}, job: 'same', sure: 'coaching', did: 'words', show: true,
    answer: 'Step up on a chair, chin over the bar, and take five seconds down. Expect to be more sore from those the next days.',
    src: ['ace-pull-up'] },
  { ask: 'What if I only come halfway down?', change: 'range',
    gains: [], loses: ['back'], strain: {}, job: 'worse', sure: 'coaching', did: 'check:elbowBend', show: true,
    answer: 'You get more reps and less out of each. Come down to long arms every time, slowly.',
    src: ['ace-chin-ups', 'ace-pull-up'] },
  { ask: 'What if I hang loose at the bottom?', change: 'range',
    gains: [], loses: [], strain: { shoulder: 'more' }, job: 'same', sure: 'coaching', did: 'words', show: true,
    answer: 'Long arms, but keep the shoulders pulled down, away from your ears. Hanging loose is a stretch to grow into, not to start with.',
    src: ['ace-chin-ups', 'ace-pull-up'] },
  { ask: 'What if I do as many as I can every set?', change: 'load',
    gains: [], loses: [], strain: {}, job: 'same', sure: 'coaching', did: 'words', show: true,
    answer: 'The first set eats the others. Several short sets with two left in you add up to more good reps.',
    src: ['pull-up-trial'] },
];
export const MAP = {
  main: ['back'], helpers: ['biceps', 'rear-delts', 'forearms'], steady: ['core'],
  load: [
    { part: 'shoulder', when: 'start', how: 'Your whole weight hangs from it. Keep it pulled down, away from the ear.', src: ['ace-pull-up', 'pull-up-grip'] },
  ],
};
export default {
  ask: [...ASK, { ask: 'What if I turn my palms toward me?', change: 'grip',
    gains: [], loses: [], strain: { shoulder: 'more' }, job: 'same', sure: 'activity', did: 'words', show: true,
    answer: 'That is the chin-up. It works your back about as hard, and it turns the shoulder further at the start of the pull.',
    src: ['rows-and-pull-ups', 'pull-up-grip'] }],
  map: MAP,
};
