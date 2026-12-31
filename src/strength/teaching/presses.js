/**
 * Presses, lying and overhead: what to teach. Shape and rules: index.js.
 * Lying presses share the shoulder blades and where the weight ends up;
 * overhead presses share the elbows, the top and a back that doesn't arch.
 * The push-up has nothing over the face and a body to hold straight, so it
 * shares neither.
 */
export const families = {
  'chest-press': {
    breath: 'push',
    least: 'feel', // how low is there to see; shoulder blades are not
    cues: {
      in: { at: 'start', say: 'Shoulders back and down', src: ['ace-chest-press', 'ace-incline-press', 'nasm-close-grip', 'bench-shoulder-load'] },
      // the source is the flat dumbbell press; on the incline and the floor it is common practice
      avoid: { at: 'back', say: 'Finish over your shoulders', src: ['hk-db-bench', 'common'], safety: true },
    },
    also: { say: 'Knees kick the weights up', src: ['common'] },
  },
  'overhead-press': {
    breath: 'push',
    cues: {
      in: { at: 'start', say: 'Elbows a little in front', src: ['ace-overhead-swap', 'ace-seated-ohp'] },
      feel: { at: 'far', say: 'Arms straight by your ears', src: ['nsca-overhead-reach', 'ace-seated-ohp'] },
      avoid: { at: 0.6, say: 'Keep glutes and belly tight', src: ['ace-overhead-swap', 'hk-overhead', 'common'], safety: true },
    },
  },
  'push-up': { breath: 'push', cues: {} },
};

export const lifts = {
  'db-bench': {
    family: 'chest-press',
    grip: 'One dumbbell in each hand. Palms face your feet.',
    down: 'Down to your chest, knees up, then rock up to sitting.',
    cues: {
      feel: { at: 'far', say: 'Lower beside your mid-chest', src: ['ace-chest-press', 'hk-db-bench'] },
    },
    also: { at: 'setup-2' },
    first: 'avoid',
    more: 'Head and hips stay on the bench, elbows halfway between your ribs and straight out, knuckles to the ceiling. If your shoulders are sore, stop the set, and next time turn your palms to face each other.',
    moreSrc: ['nasm-bench-elbow', 'hk-db-bench'],
    differ: 'ACE ends the press nearer eye level; Human Kinetics starts and ends over the shoulders, where a straight arm carries the weight. We use the shoulders.',
  },
  'incline-press': {
    family: 'chest-press',
    grip: 'One dumbbell in each hand. Palms face your feet.',
    down: 'Down to your chest, knees up, then rock up to sitting.',
    cues: {
      feel: { at: 'far', say: 'Lower beside your upper chest', src: ['ace-incline-press'] },
    },
    also: { at: 'setup-2' },
    first: 'avoid',
    more: 'Let your elbows point halfway between your ribs and straight out. Set the pad at 30 to 45 degrees: steeper moves the work to your shoulders.',
    moreSrc: ['nasm-incline', 'incline-angle', 'incline-growth'],
    differ: 'ACE sets the pad at 45 to 60 degrees and NASM at 45; in the EMG study the upper chest worked most at 30, by a little; the one growth trial used 44. Both are fine; we draw 30. ACE and NSCA finish over the eyes or face; alone, we finish over the shoulders.',
  },
  'floor-press': {
    family: 'chest-press',
    grip: 'One dumbbell in each hand. Palms face your feet.',
    down: 'Down to your chest, hold them tight, then roll up to sitting.',
    cues: {
      feel: { at: 'far', say: 'Elbows settle on the floor', src: ['floor-press-clinic'] },
    },
    also: { at: 'setup', say: 'Hug them and lie back', src: ['common'] },
    first: 'avoid',
    more: 'Pause there, elbows halfway between your ribs and straight out, then press.',
    moreSrc: ['floor-press-clinic', 'common'],
  },
  'ez-floor-press': {
    family: 'chest-press',
    grip: 'EZ bar, hands just outside the bends. Palms face your feet.',
    down: 'Bar to your chest, slide it to your hips, then sit up.',
    cues: {
      in: { at: 'start', say: 'Knuckles point at the ceiling', src: ['nasm-bench-elbow'] },
      feel: { at: 'far', say: 'Elbows settle on the floor', src: ['floor-press-clinic'] },
    },
    also: { at: 'setup', say: 'Hug it and lie back', src: ['common'] },
    first: 'avoid',
    more: 'Wrap your thumbs around the bar, and let your elbows point halfway between your ribs and straight out.',
    moreSrc: ['ace-incline-press', 'nasm-bench-elbow', 'floor-press-clinic', 'common'],
  },
  'close-press': {
    family: 'chest-press',
    least: 'in',
    grip: 'One dumbbell in each hand, close together. Palms face each other.',
    down: 'Down to your chest, knees up, then rock up to sitting.',
    cues: {
      in: { at: 'start', say: 'Keep your hands close', src: ['nasm-close-grip'] },
      feel: { at: 'far', say: 'Tuck elbows and touch chest', src: ['ace-incline-press'] },
    },
    also: { at: 'setup' },
    first: 'avoid',
    more: 'Tucked elbows move the work from your chest to the backs of your upper arms, so expect to press less than on the bench press. Keep your wrists straight.',
    moreSrc: ['ace-incline-press', 'common'],
    differ: 'NASM stops a close-grip barbell just above the chest; ACE touches lightly on its dumbbell press. We touch, because it shows you where to stop.',
  },
  'push-up': {
    family: 'push-up',
    grip: 'Empty hands, flat on the floor. Fingers point forward.',
    cues: {
      in: { at: 'start', say: 'Hands under your shoulders', src: ['ace-push-up', 'hk-push-up'] },
      feel: { at: 'far', say: 'Chest nearly touches the floor', src: ['nasm-push-up', 'hk-push-up'] },
      avoid: { at: 'back', say: 'Hips rise with your chest', src: ['ace-push-up', 'hk-push-up'] },
    },
    also: { at: 0.5, say: 'Elbows angle toward your feet', src: ['hk-push-up', 'nasm-push-up'] },
    first: 'avoid',
    more: "Squeeze your glutes and thighs and your back stops sagging. If it's too hard, put your knees down or your hands up on the bench, and keep the same straight line.",
    moreSrc: ['ace-push-up', 'hk-push-up', 'nsca-push-progressions'],
    differ: 'ACE lets the elbows flare in its standard version and tucks them to spare the shoulders; NASM uses about 45 degrees; Human Kinetics keeps them close. We angle them back, in between.',
  },
  'seated-ohp': {
    family: 'overhead-press',
    grip: 'One dumbbell in each hand. Palms face away from you.',
    down: 'Down to your shoulders, then your thighs, one at a time.',
    cues: {
      avoid: { at: 0.6, say: 'Back stays on the pad', src: ['ace-seated-ohp', 'nsca-lifting'], safety: true },
    },
    also: { at: 'setup', say: 'Knees kick the weights up', src: ['common'] },
    first: 'avoid',
    more: 'If your lower back arches to finish a rep, go lighter.',
    moreSrc: ['common', 'ace-seated-ohp'],
  },
  ohp: {
    family: 'overhead-press',
    grip: 'One dumbbell in each hand. Palms face away from you.',
    down: 'Down to your shoulders, then to your sides.',
    cues: {},
    first: 'avoid',
    more: 'Stand with your feet hip width apart, and go lighter if you have to lean back to finish: that loads your lower back.',
    moreSrc: ['hk-overhead', 'common'],
  },
  'ez-ohp': {
    family: 'overhead-press',
    grip: 'EZ bar, hands just outside the bends. Palms face forward.',
    down: 'Down to your shoulders, then your thighs, then the bench.',
    cues: {},
    also: { at: 0.3, say: 'Move your head back slightly', src: ['nsca-push-progressions', 'nsca-lifting'] },
    first: 'avoid',
    more: 'Take the bar from the bench, not the floor, with a flat back.',
    moreSrc: ['common'],
  },
};
