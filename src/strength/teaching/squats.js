/** Squats, split squats and calf raises: what to teach. Shape and rules: index.js. */
export const families = {
  squat: {
    breath: 'stand',
    cues: {
      in: { at: 'start', say: 'Feet about shoulder width', src: ['squat-assessment', 'ace-squat', 'hk-goblet', 'ace-goblet'] },
      feel: { at: 'far', say: 'Thighs level with the floor', src: ['ace-squat', 'squat-assessment', 'hk-goblet', 'nasm-goblet'] },
    },
  },
  // one foot in front, one behind: the front leg does the work
  split: {
    breath: 'stand',
    cues: {
      in: { at: 'start', say: 'Keep feet hip width apart', src: ['lunge-width', 'nsca-lunge', 'ace-bulgarian'] },
      feel: { at: 'far', say: 'Knee just above the floor', src: ['hk-rfe', 'hk-split-squat', 'ace-bulgarian', 'ace-reverse-lunge'] },
      avoid: { at: 'back', say: 'Push through your front heel', src: ['hk-rfe', 'nsca-lunge'] },
    },
  },
  calf: {
    breath: 'lift',
    cues: {
      feel: { at: 'far', say: 'As high as you can', src: ['ace-heel-raise', 'nsca-calf'] },
      avoid: { at: 'back', say: 'Heel sinks below the plate', src: ['ace-heel-raise', 'plate-edge-maker'] },
    },
  },
};

export const lifts = {
  'bodyweight-squat': {
    family: 'squat',
    grip: 'Empty hands. Arms straight out in front.',
    cues: {
      avoid: { at: 'back', say: 'Heels stay on the floor', src: ['ace-squat', 'squat-assessment'], safety: true },
    },
    also: { at: 0.5, say: 'Knees follow your toes', src: ['squat-assessment', 'ace-squat'] },
    first: 'avoid',
    more: 'If your heels lift or your back rounds, stop there: that is your depth today. When 15 reps feel easy, hold a dumbbell: easy sets build little.',
    moreSrc: ['low-load-failure', 'ace-squat', 'squat-assessment'],
    differ: 'ACE puts the feet a little wider than the hips, Myer at the shoulders. ACE rests the arms at the sides; arms in front are common practice, for balance.',
  },
  'goblet-squat': {
    family: 'squat',
    grip: 'One dumbbell upright, hugged to your chest. Palms half under its top.',
    cues: {
      avoid: { at: 'back', say: 'Weight stays on your chest', src: ['nasm-goblet', 'hk-goblet', 'ace-goblet'], safety: true },
    },
    first: 'avoid',
    more: 'At the bottom your elbows just reach the insides of your knees. If your heels lift or your back starts to round before that, stop a little higher.',
    moreSrc: ['hk-goblet', 'ace-squat'],
    differ: 'Depth: Human Kinetics and NASM stop with the thighs about level, ACE goes until the hips are below the knees. We use level. NASM starts with the feet at hip width, the others at the shoulders or a little wider.',
  },
  'db-squat': {
    family: 'squat',
    grip: 'A dumbbell in each hand, arms hanging. Palms face your legs.',
    cues: {
      avoid: { at: 'back', say: 'Keep your chest up', src: ['ace-squat', 'squat-assessment'], safety: true },
    },
    also: { at: 0.5, say: 'Arms just hang', src: ['common'] },
    first: 'avoid',
    more: 'The dumbbells go straight down beside your legs. If your heels lift or your back starts to round, stop a little higher.',
    moreSrc: ['ace-squat', 'squat-assessment'],
    differ: 'Coaches agree on the arms and the feet. We found no study of this exact lift; depth and lean come from other squats.',
  },
  'split-squat': {
    family: 'split',
    grip: 'A dumbbell in each hand, arms hanging. Palms face your legs.',
    cues: {},
    also: { at: 'setup', say: 'One long step forward', src: ['step-length', 'nsca-lunge', 'hk-split-squat'] },
    first: 'avoid', // how far apart the feet are can't be seen from the side
    more: 'Step about as long as your leg, and keep the back heel up. If you start to fall, put the back knee down and stop.',
    moreSrc: ['step-length', 'hk-split-squat', 'common'],
    differ: 'Width: NSCA and ACE say hip width, Human Kinetics shoulder width; hip width fits the picture. NSCA keeps the front knee over the ankle; Human Kinetics lets it travel forward. The step length study let it travel too, heel down, so we do not hold it back.',
  },
  'rfe-split-squat': {
    family: 'split',
    grip: 'A dumbbell in each hand, arms hanging. Palms face your legs.',
    cues: {},
    also: { at: 'setup', say: 'Laces down on the bench', src: ['ace-bulgarian', 'hk-rfe', 'nasm-bulgarian'] },
    first: 'avoid',
    more: 'If your front heel lifts, step that foot farther from the bench. If you wobble, use no weights, or keep both feet on the floor.',
    moreSrc: ['hk-rfe', 'step-length', 'common'],
    differ: 'ACE also pushes the back foot into the bench on the way up; Human Kinetics and NASM drive through the front leg. We follow them: the front leg is the one being trained.',
  },
  'rfe-1half': {
    family: 'split',
    grip: 'A dumbbell in each hand, arms hanging. Palms face your legs.',
    cues: {
      avoid: { at: 'back', say: 'Halfway up then down again', src: ['common'] },
    },
    also: { at: 'setup', say: 'Laces down on the bench', src: ['ace-bulgarian', 'hk-rfe', 'nasm-bulgarian'] },
    first: 'avoid',
    more: 'After the second dip, push through your front heel and stand all the way up: that is one rep. Go lighter than your plain split squat.',
    moreSrc: ['hk-rfe', 'ace-bulgarian', 'common'],
  },
  'reverse-lunge': {
    family: 'split',
    grip: 'A dumbbell in each hand, arms hanging. Palms face your legs.',
    cues: {},
    also: { at: 0.5, say: 'One long step back', src: ['hk-split-squat', 'step-length'] },
    first: 'avoid',
    more: 'Reach back with your leg, not your body, and keep most of your weight on the front foot. The back leg helps a little, and you may feel it.',
    moreSrc: ['hk-reverse-lunge', 'common'],
    differ: 'Two ACE articles push off the back foot to stand; Human Kinetics and the ACE exercise library press through the front foot. We use the front, the leg being trained.',
  },
  'calf-raise': {
    family: 'calf',
    grip: 'One dumbbell, on your standing-leg side. Palm faces your leg.',
    cues: {
      in: { at: 'start', say: 'One hand on the wall', src: ['nsca-calf', 'ace-calf-wall'] },
    },
    also: { at: 0.5, say: 'Standing knee stays straight', src: ['nsca-calf', 'ace-heel-raise'] },
    first: 'feel',
    more: 'Never stack two plates, they can slide. If it is sore where the tendon meets your heel bone, stay on the flat floor.',
    moreSrc: ['common', 'achilles-insertion'],
    differ: 'NSCA leans the whole body into the wall and stops at the floor; ACE stands on a step and lets the heel drop below it. We drop it below a flat plate: the stretched half grew the calf most.',
  },
  'calf-raise-bw': {
    family: 'calf',
    grip: 'Empty hands, hanging at your sides.',
    cues: {
      in: { at: 'start', say: 'Keep both knees straight', src: ['ace-calf-wall', 'ace-heel-raise'] },
    },
    first: 'feel',
    more: 'Feet close together, since the plate\'s edge curves away, toes ahead, fingertips on a wall. When it gets easy, do it on one leg.',
    moreSrc: ['ace-calf-wall', 'common'],
    differ: 'ACE shows it on the floor and on a step, with the heels dropping below the edge. We drop them below a flat plate: the stretched half grew the calf most.',
  },
};
