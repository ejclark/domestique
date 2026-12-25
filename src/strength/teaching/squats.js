/** Squats and lunges: what to teach. Shape and rules: index.js. */
export const families = {
  squat: { cues: {} },
};

export const lifts = {
  'bodyweight-squat': {
    family: 'squat',
    grip: 'Empty hands. Arms straight out in front.',
    cues: {
      in: { at: 'start', say: 'Feet about shoulder width', src: ['squat-assessment', 'ace-squat'] },
      feel: { at: 'far', say: 'Thighs level with the floor', src: ['ace-squat', 'squat-assessment'] },
      avoid: { at: 'back', say: 'Heels stay on the floor', src: ['ace-squat', 'squat-assessment'], safety: true },
    },
    also: { at: 0.5, say: 'Knees follow your toes', src: ['squat-assessment', 'ace-squat'] },
    first: 'avoid',
    more: 'If your heels lift or your back rounds before your thighs are level, stop there: that is your depth today. Knees may pass your toes as long as your heels stay down.',
    moreSrc: ['ace-squat', 'squat-assessment'],
    differ: 'ACE puts the feet a little wider than the hips, Myer at the shoulders. ACE rests the arms at the sides; arms in front are common practice, for balance.',
  },
};

export const sources = {};
