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

export const sources = {
  'ace-dead-bug': {
    who: 'American Council on Exercise, exercise library: supine dead bug',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/147/supine-dead-bug/',
    says: 'Knees over the hips at about 90 degrees; lower one heel and the opposite hand slowly to a light touch of the floor without the low back arching more; return, then switch sides; keep breathing.',
  },
  'nasm-dead-bug': {
    who: 'National Academy of Sports Medicine, exercise library: dead bug',
    url: 'https://www.nasm.org/resource-center/exercise-library/dead-bug',
    says: 'Arms to the ceiling, hips and knees at 90 degrees; low back pressed into the floor throughout; reach one arm and the opposite leg out, stopping just short of the floor; faults are an arching back, rushing, reaching too far and holding the breath.',
  },
  'ace-reverse-crunch': {
    who: 'American Council on Exercise, exercise library: reverse crunch',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/76/reverse-crunch/',
    says: 'Knees over the hips at about 90 degrees, palms down; curl the pelvis up toward the ribs, hips off the mat, with the knee bend unchanged; lower slowly, and do not let the knees go past the hips on the way back, which can strain the low back.',
  },
};
