/** Belly work on the floor: what to teach. Shape and rules: index.js. */
export const families = {
  // on the back with nothing in the hands; what moves differs, so nothing is shared
  core: { breath: 'lift', cues: {} },
};

export const lifts = {
  'dead-bug': {
    family: 'core',
    least: 'feel', // which arm and which leg is there to see
    grip: 'Empty hands. Arms straight up over your shoulders.',
    cues: {
      in: { at: 'start', say: 'Low back pressed flat', src: ['nasm-dead-bug'] },
      feel: { at: 0.5, say: 'Opposite arm and leg', src: ['ace-dead-bug', 'nasm-dead-bug'] },
      avoid: { at: 'far', say: 'Stop before your back lifts', src: ['nasm-dead-bug', 'ace-dead-bug'] },
    },
    first: 'avoid',
    more: 'Bring them back up, then do the other pair, breathing the whole time. If that is too hard, move only the leg, or keep it higher.',
    moreSrc: ['ace-dead-bug', 'nasm-dead-bug', 'common'],
    differ: 'ACE lets the heel and hand touch the floor lightly; NASM stops just above it. Both put a low back that stays down first, so that is our stop.',
  },
  'reverse-crunch': {
    family: 'core',
    breath: 'curl',
    grip: 'Empty hands. Arms by your sides, palms on the floor.',
    cues: {
      in: { at: 'start', say: 'Knees over your hips', src: ['ace-reverse-crunch'] },
      feel: { at: 'far', say: 'Hips curl off the floor', src: ['ace-reverse-crunch'] },
      avoid: { at: 'back', say: 'Lower slowly without swinging', src: ['ace-reverse-crunch', 'common'] },
    },
    first: 'feel',
    more: 'Keep the same bend in your knees, and on the way down stop them over your hips. A small curl is enough.',
    moreSrc: ['ace-reverse-crunch', 'common'],
    differ: 'ACE spreads the arms out to the sides and curls as far as the back will roll; the picture keeps the arms by the sides and stops about a fist off the floor. We follow the picture.',
  },
};
