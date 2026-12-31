/** Curls and triceps: what to teach. Shape and rules: index.js. */
export const families = {
  // Standing or lying back, the upper arm hangs free: it has to be told to stay put.
  curl: {
    breath: 'curl',
    cues: {
      in: { at: 'start', say: 'Arms hang straight down', src: ['ace-seated-curl', 'ace-hammer-curl', 'nsca-lifts'] },
      feel: { at: 'far', say: 'Stop near your shoulders', src: ['ace-hammer-curl', 'ace-barbell-curl', 'arm-load-study'] },
      avoid: { at: 'back', say: 'Only your forearms move', src: ['nsca-lifts', 'ace-barbell-curl', 'ace-seated-curl'] },
    },
  },
  // The pad holds the upper arm still, so swinging can't happen; the bottom is what needs care.
  'pad-curl': { breath: 'curl', cues: {} },
  'triceps-extension': { breath: 'push', cues: {} },
};

export const lifts = {
  curl: {
    family: 'curl',
    grip: 'One dumbbell in each hand. Palms face forward as they hang.',
    cues: {},
    first: 'avoid',
    more: 'You should feel it in the front of your upper arms. Bend your knees a little if your back wants to help.',
    moreSrc: ['common'],
    differ: 'ACE and the NSCA lower to a full hang; NASM stops just short of straight to keep the muscle loaded. We follow the full hang: it is easier to see and the picture shows it.',
  },
  'ez-curl': {
    family: 'curl',
    grip: 'EZ bar, hands on the outer bends. Palms face forward.',
    cues: {},
    first: 'avoid',
    more: 'The bends turn your palms a little toward each other, which some people find more comfortable than a straight bar.',
    moreSrc: ['ez-curl-study'],
  },
  'hammer-curl': {
    family: 'curl',
    grip: 'One dumbbell in each hand. Palms face each other the whole time.',
    cues: {},
    first: 'avoid',
    more: 'Thumbs on the upper side, as if you held two hammers. This is the curl to keep when palms up bothers your wrists or elbows.',
    moreSrc: ['ace-hammer-curl', 'oxford-tennis-elbow'],
  },
  'incline-curl': {
    family: 'curl',
    grip: 'One dumbbell in each hand. Palms face forward as they hang.',
    cues: {},
    first: 'avoid',
    more: 'Head, shoulders and hips stay on the pad. A stretch down the front of your arms is right; if your shoulders pinch, stop the set and make the pad more upright.',
    moreSrc: ['ace-seated-curl', 'common'],
    differ: 'The one study we found that spells this lift out used a 45 degree pad and stopped with the elbow just past a right angle; the picture uses 60 degrees and goes on to the shoulders, as ACE does for a curl with the back supported. We follow the picture.',
  },
  'ez-reverse-curl': {
    family: 'curl',
    grip: 'EZ bar, hands on the outer bends. Palms face your thighs.',
    cues: {
      avoid: { at: 'back', say: 'Wrists stay straight', src: ['ace-hammer-curl', 'mayo-band-curl'] },
    },
    first: 'avoid',
    more: 'Palms down takes work away from your biceps, so start lighter than your palms-up curl. Skip it while the outside of your elbow is sore.',
    moreSrc: ['handgrip-study', 'oxford-tennis-elbow', 'common'],
  },
  'band-curl': {
    family: 'curl',
    grip: 'One end of the band in each hand. Palms face forward.',
    cues: {
      in: { at: 'start', say: 'Both feet on the band', src: ['ace-band-use', 'band-eye-injuries'], safety: true },
    },
    first: 'in',
    more: 'Put the band under the middle of your feet, not your toes. Lower your hands all the way before you step off.',
    moreSrc: ['ace-band-use', 'common'],
  },
  'preacher-curl': {
    family: 'pad-curl',
    grip: 'EZ bar, hands on the outer bends. Palms face up.',
    cues: {
      in: { at: 'start', say: 'Upper arms flat on pad', src: ['hk-preacher', 'ace-pad-curl'] },
      feel: { at: 'far', say: 'Stop level with your chin', src: ['common'] },
      avoid: { at: 'back', say: 'Stop before your elbows lock', src: ['ace-pad-curl', 'biceps-tear-video'], safety: true },
    },
    first: 'avoid',
    more: 'It is hardest near the bottom, so go lighter than your standing curl and lower slowly there. If your elbows lift off, slide your armpits down snug to the pad.',
    moreSrc: ['curl-angle-study', 'common'],
    differ: 'Studies often lower to a fully straight arm, and one found more growth from training the bottom half. ACE stops short of locked. Alone, with the load hardest there, we stop short too.',
  },
  'skull-crusher': {
    family: 'triceps-extension',
    grip: 'EZ bar, hands on the inner bends. Palms face your feet.',
    down: 'Elbows toward your feet, bar to your chest, then sit up.',
    cues: {
      in: { at: 'start', say: 'Upper arms tipped slightly back', src: ['common'] },
      feel: { at: 'far', say: 'Stop just past your head', src: ['ace-lying-triceps'], safety: true },
      avoid: { at: 'back', say: 'Upper arms stay still', src: ['ace-lying-triceps', 'nsca-lifts'] },
    },
    also: { at: 'setup', say: 'Press up from your chest', src: ['ace-lying-triceps'] },
    first: 'feel',
    more: 'Lower it slowly. If your upper arms start to move, you have gone far enough.',
    moreSrc: ['ace-lying-triceps'],
    differ: 'The NSCA sheet touches the forehead or the top of the head, with a spotter on the bar; ACE stops just above the forehead or slightly behind the head. Nobody is spotting, so we take the bar past the head, clear of the face.',
  },
  triceps: {
    family: 'triceps-extension',
    grip: 'One dumbbell hanging on end. Both palms under its top plate.',
    down: 'Bend your elbows, bring it down in front to your chest.',
    cues: {
      in: { at: 'start', say: 'Elbows close to your ears', src: ['hk-triceps'] },
      feel: { at: 'far', say: 'Stop with forearms level', src: ['ace-overhead-triceps'] },
      avoid: { at: 'back', say: 'Weight stays off your head', src: ['ace-overhead-triceps', 'arm-load-study'], safety: true },
    },
    also: { at: 'setup', say: 'Press up past your face', src: ['common'] },
    first: 'avoid',
    more: 'Keep the dumbbell behind your head, clear of your neck. If your back arches off the pad, go lighter or lower it less.',
    moreSrc: ['hk-triceps', 'common'],
    differ: 'ACE stops at about a right angle at the elbow; Wong lowers until the weight nearly touches the base of the head. We stop at the right angle, which keeps it clear of the neck.',
  },
  kickback: {
    family: 'triceps-extension',
    grip: 'One dumbbell. Palm faces your side.',
    cues: {
      in: { at: 'start', say: 'Hand and knee on bench', src: ['common'] },
      feel: { at: 'far', say: 'Stop with your arm straight', src: ['ace-kickback'] },
      avoid: { at: 'back', say: 'Elbow high against your ribs', src: ['ace-kickback'] },
    },
    first: 'avoid',
    more: 'Keep your back flat, and don\'t let your body twist.',
    moreSrc: ['ace-kickback'],
    differ: 'ACE leans forward with the free hand on the thigh; the picture puts hand and knee on the bench, a common version. The arm does the same thing in both.',
  },
};
