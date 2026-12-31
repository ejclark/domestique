/** Rows, raises and rear delts: what to teach. Shape and rules: index.js. */
export const families = {
  // the elbow travels back beside the body
  row: {
    breath: 'pull',
    cues: {
      feel: { at: 'far', say: 'Elbows back past your ribs', src: ['ptq-rows', 'ace-machine-row'] },
    },
  },
  // long arms go up and out from the thighs
  'side-raise': {
    breath: 'lift',
    cues: {
      feel: { at: 'far', say: 'Stop at shoulder height', src: ['ace-lateral-raise', 'hk-band-raise', 'scj-shoulder-mods'] },
      avoid: { at: 0.5, say: 'Keep your shoulders down', src: ['hk-band-raise', 'ace-lateral-raise'] },
    },
  },
  // the upper arms open out level with the chest
  'rear-delt': {
    breath: 'pull',
    cues: {
      avoid: { at: 0.5, say: 'Keep your shoulders down', src: ['nasm-face-pull'] },
    },
  },
};

export const lifts = {
  row: {
    family: 'row',
    grip: 'One dumbbell. Palm faces the bench.',
    cues: {
      in: { at: 'start', say: 'Back flat as the bench', src: ['ace-one-arm-row'] },
      feel: { at: 'far', say: 'Elbow to your back pocket', src: ['gentilcore-row', 'lifetime-row'] },
      avoid: { at: 'back', say: 'Chest faces the floor', src: ['ace-one-arm-row'], safety: true },
    },
    also: { at: 'setup', say: 'Pick it up, knee bent', src: ['common'] },
    first: 'avoid',
    more: 'You should feel it down the side of your back, more than in your arm. If your body turns, you have pulled far enough.',
    moreSrc: ['common', 'ace-one-arm-row'],
    differ: 'ACE keeps the shoulder blade pulled back even at the bottom; many coaches let it slide forward for a stretch. We found no good reason to spend a cue on either.',
  },

  'cs-row': {
    family: 'row',
    grip: 'One dumbbell in each hand. Palms face each other.',
    cues: {
      in: { at: 'start', say: 'Let both arms hang straight', src: ['common'] },
      avoid: { at: 'back', say: 'Chest stays on the pad', src: ['ace-machine-row'] },
    },
    also: { at: 'setup', say: 'One dumbbell at a time', src: ['common'] },
    first: 'avoid',
    more: 'Lie high enough that your chin clears the top of the pad. You should feel it in your upper back and down its sides.',
    moreSrc: ['common', 'vasconcelos-row-angle'],
  },

  'ez-row': {
    family: 'row',
    grip: 'Hands on the outer bends. Palms face your legs.',
    cues: {
      in: { at: 'start', say: 'Push your hips back', src: ['ace-bent-row'] },
      feel: { at: 'far', say: 'Bar to your belly button', src: ['ace-bent-row'] },
      avoid: { at: 'back', say: 'Keep your back flat', src: ['ace-bent-row', 'rowing-spine-load'], safety: true },
    },
    also: { at: 'setup', say: 'Lift it with your legs', src: ['common'] },
    first: 'avoid',
    more: 'This row works your lower back hard, so end the set when it tires and do the chest-supported row instead.',
    moreSrc: ['rowing-spine-load', 'common'],
  },

  'pull-up': {
    family: 'row',
    grip: 'Hands on the bar, shoulder width. Palms face away.',
    cues: {
      in: { at: 'start', say: 'Shoulders down, arms long', src: ['ace-pull-up', 'ace-chin-ups'] },
      feel: { at: 'far', say: 'Elbows down to your ribs', src: ['ace-chin-ups'] },
      avoid: { at: 'back', say: 'Keep your legs still', src: ['ace-chin-ups', 'bar-maker'], safety: true },
    },
    also: { at: 'setup', say: 'Pull hard on it first', src: ['bar-maker'] },
    first: 'avoid',
    more: 'You should feel it down the sides of your back. When the reps run out, step up on a chair and take five seconds down.',
    moreSrc: ['rows-and-pull-ups', 'ace-pull-up', 'pull-up-trial'],
  },

  'chin-up': {
    family: 'row',
    grip: 'Hands on the bar, shoulder width. Palms face you.',
    cues: {
      in: { at: 'start', say: 'Shoulders down, arms long', src: ['ace-pull-up', 'ace-chin-ups'] },
      feel: { at: 'far', say: 'Elbows down to your ribs', src: ['ace-chin-ups'] },
      avoid: { at: 'back', say: 'Keep your legs still', src: ['ace-chin-ups', 'bar-maker'], safety: true },
    },
    also: { at: 'setup', say: 'Pull hard on it first', src: ['bar-maker'] },
    first: 'avoid',
    more: 'You should feel it down the sides of your back, and in your arms. If the front of your shoulder complains, turn your palms away.',
    moreSrc: ['rows-and-pull-ups', 'pull-up-grip'],
  },

  'band-row': {
    family: 'row',
    grip: 'A handle in each hand. Palms face each other.',
    cues: {
      in: { at: 'start', say: 'Band across your shoe arches', src: ['mayo-band-row', 'band-eye-injuries', 'common'], safety: true },
      avoid: { at: 'back', say: 'Stay sitting tall', src: ['ace-machine-row', 'mayo-band-row'] },
    },
    first: 'in',
    more: 'You should feel it between your shoulder blades, with your knees a little bent. Keep your face out of line with the band, and let it go slack before you take it off.',
    moreSrc: ['mayo-band-row', 'ace-band-use'],
  },

  'rear-delt-fly': {
    family: 'rear-delt',
    breath: 'lift',
    grip: 'A light dumbbell in each hand. Palms face each other.',
    cues: {
      in: { at: 'start', say: 'Bend your elbows a little', src: ['ace-incline-fly', 'reverse-fly-study'] },
      feel: { at: 'far', say: 'Arms out in a T', src: ['ace-incline-fly', 'reverse-fly-study'] },
      avoid: { at: 'back', say: 'Chest stays on the pad', src: ['ace-incline-fly'] },
    },
    also: { at: 'setup', say: 'Lie face down', src: ['reverse-fly-study', 'ace-incline-fly'] },
    first: 'feel',
    more: 'You should feel it behind your shoulders, not in your neck. If your elbows bend more as you lift, it has turned into a row: go lighter.',
    moreSrc: ['common', 'reverse-fly-study'],
  },

  'band-pull-apart': {
    family: 'rear-delt',
    grip: 'The band itself, hands shoulder-width. Palms face the floor.',
    cues: {
      in: { at: 'start', say: 'Hold the band between handles', src: ['common'] },
      feel: { at: 'far', say: 'Band touches your chest', src: ['common'] },
    },
    first: 'feel',
    more: "If you can't reach your chest with long arms, start with your hands wider apart. Bring your hands together before you let go.",
    moreSrc: ['common', 'ace-band-use'],
    differ: 'In ten men, palms down worked the back of the shoulder most and palms up the rotator cuff most; its authors warn against palms down only when pulling upward. We pull level, for the back of the shoulder: palms down.',
  },

  'face-pull': {
    family: 'rear-delt',
    grip: 'A handle in each hand. Palms face the floor to start.',
    cues: {
      in: { at: 'start', say: 'Band round a solid post', src: ['ace-band-use', 'band-eye-injuries'], safety: true },
      feel: { at: 'far', say: 'Hands up beside your ears', src: ['hk-face-pull', 'common'] },
      avoid: { at: 0.5, say: 'Elbows stay at shoulder height', src: ['hk-face-pull', 'nsca-face-pull'] },
    },
    first: 'in',
    more: 'Never use a door handle, and tug the band hard, face turned away, before the first rep. Step back until it is tight with your arms straight; step in before you unhook it.',
    moreSrc: ['common', 'ace-band-use', 'nsca-face-pull'],
    differ: 'NSCA pulls from a high pulley with a rope, NASM from eye height, Human Kinetics from face height with two handles. We follow Human Kinetics: it matches the band and the picture.',
  },

  'lateral-raise': {
    family: 'side-raise',
    grip: 'A light dumbbell in each hand. Palms face your thighs.',
    cues: {
      in: { at: 'start', say: 'Elbows a little bent', src: ['ace-band-raise', 'ace-lateral-raise'] },
    },
    first: 'feel',
    more: 'Reach a little in front of you, and never turn your thumbs down. If your shoulder pinches, stop the set; next time turn your thumbs up a little, go lighter, or stop lower.',
    moreSrc: ['escamilla-review', 'scj-shoulder-mods', 'ace-raise-pinch', 'common'],
    differ: 'Stopping at shoulder height is a caution, not proof: 77 men who raised higher more often had signs of impingement, but nothing shows the height caused it. Ludewig and Braman 2011 (PMC3010321) put the tendons closest to the bone near 45 degrees, not 90. We stop there because every source we use does.',
  },

  'lean-lateral-raise': {
    family: 'side-raise',
    grip: 'Light dumbbell, palm faces your thigh. Other hand holds the frame.',
    cues: {
      in: { at: 'start', say: 'Hold on and lean away', src: ['common'] },
    },
    first: 'feel',
    more: 'Keep both feet close to the frame and your hips in line with your shoulders. Do every rep on this side, then turn around.',
    moreSrc: ['common'],
  },

  'band-lateral-raise': {
    family: 'side-raise',
    grip: 'A handle in each hand. Palms face your thighs.',
    cues: {
      in: { at: 'start', say: 'Both feet on the band', src: ['ace-band-use', 'band-eye-injuries'], safety: true },
    },
    first: 'in',
    more: "Stand on the band itself, never on the handles. If you can't reach the top, move your feet closer together or use a lighter band.",
    moreSrc: ['ace-band-use', 'common'],
  },
};
