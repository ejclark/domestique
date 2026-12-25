/** Presses, lying and overhead: what to teach. Shape and rules: index.js. */
export const families = {
  'chest-press': { cues: {} },
  'overhead-press': { cues: {} },
};

export const lifts = {
  'db-bench': {
    family: 'chest-press',
    grip: 'One dumbbell in each hand. Palms face your feet.',
    cues: {
      in: { at: 'start', say: 'Shoulder blades back and down', src: ['ace-chest-press', 'bench-shoulder-load'] },
      feel: { at: 'far', say: 'Lower beside your mid-chest', src: ['ace-chest-press', 'hk-db-bench'] },
      avoid: { at: 'back', say: 'Finish over your shoulders', src: ['hk-db-bench'], safety: true },
    },
    also: { at: 'setup-2', say: 'Kick each knee up', src: ['common'] },
    first: 'avoid',
    more: 'Let your elbows point halfway between your ribs and straight out. Keep your head, hips and feet planted the whole set.',
    moreSrc: ['common', 'ace-chest-press'],
    differ: 'ACE ends the press nearer eye level; Human Kinetics starts and ends over the shoulders, where a straight arm carries the weight. We use the shoulders.',
  },
};

export const sources = {};
