/** "What if I do it differently?" on this lift, and what it works. How to read it: ../index.js. */
import { ASK, MAP } from './pull-up.js';

export default {
  ask: [...ASK, { ask: 'What if my shoulder doesn\'t like it?', change: 'grip',
    gains: [], loses: [], strain: { shoulder: 'less' }, job: 'same', sure: 'motion', did: 'words', show: true,
    answer: 'Turn your palms away and do the pull-up. Of the two, that is the easier start for the shoulder. If it still hurts, do the row.',
    src: ['pull-up-grip'] }],
  map: MAP,
};
