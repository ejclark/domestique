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
    grip: 'One dumbbell upright, hugged to your chest. Palms under the top plate.',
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

export const sources = {
  'low-load-failure': {
    who: 'Lasevicius et al. 2022, Journal of Strength and Conditioning Research: failure with low and high loads', kind: 'growth',
    url: 'https://pubmed.ncbi.nlm.nih.gov/31895290/',
    says: 'Abstract only. 25 untrained men, 8 weeks of knee extensions, equal volume. At 30 percent of max, sets to failure grew the thigh about 7.8 percent, sets stopped well short about 2.8 percent (not significant). At 80 percent, stopping short made no difference. Not squats.',
  },
  'ace-goblet': {
    who: 'American Council on Exercise, exercise library: goblet squat',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/362/goblet-squat/',
    says: 'Feet about shoulder width; one dumbbell upright in front of the chest, close to the body, elbows near the ribs, back straight; go down until the hips are below the knees; press both feet into the floor.',
  },
  'hk-goblet': {
    who: 'Carr, Prescribing Movement as Medicine (Human Kinetics), excerpt: goblet squat',
    url: 'https://us.humankinetics.com/blogs/excerpt/how-to-do-a-goblet-squat',
    says: 'Weight held snug to the chest in both hands, feet at shoulder width or a bit wider; go down until the elbows reach the inside of the knees and the thighs are level; chest up throughout.',
  },
  'nasm-goblet': {
    who: 'National Academy of Sports Medicine, exercise library: goblet squat',
    url: 'https://www.nasm.org/resource-center/exercise-library/goblet-squat',
    says: 'Hands cup the top of the upright weight; keep it at chest height and close. Letting it drift away, leaning far forward (more strain on the lower back) and knees caving in are the listed mistakes.',
  },
  'nsca-lunge': {
    who: 'Boyd and Milton, NSCA Personal Training Quarterly 4.4: the undervalued lunge',
    url: 'https://www.nsca.com/contentassets/24dd7222ed1b4caeb8a0a46b81bd11f3/ptq-4.4.9-the-undervalued-lunge.pdf',
    says: 'Forward and stationary lunges (not reverse or raised-foot ones): feet about hip width, farther apart than a walking stride, back heel up; torso upright; push through the front heel to come up.',
  },
  'lunge-width': {
    who: 'Marchetti et al. 2018, Journal of Human Kinetics: in-line and traditional lunges',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6006536/',
    says: 'Fifteen trained men, barbell lunges: with the feet at half of hip width, side-to-side sway was larger than at hip width (about 19 against 15 cm). It measured sway, not falls or injuries.',
  },
  'step-length': {
    who: 'Song et al. 2023, Frontiers in Bioengineering and Biotechnology: step length in the split squat',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10667687/',
    says: 'Twenty male students, barbell split squats with both feet on the floor: the authors recommend a step about as long as the leg. Shorter steps bend the knee and ankle more; much longer ones were harder to control and sometimes slipped.',
  },
  'hk-split-squat': {
    who: 'van Asten, Complete Conditioning for Hockey (Human Kinetics), excerpt: split squat and variations',
    url: 'https://us.humankinetics.com/blogs/excerpt/this-squat-variation-is-a-must-for-hockey-players',
    says: 'Front heel about 3 feet (1 m) ahead of the back toes, dumbbells at the sides; lower the back knee without hitting the floor. The reverse lunge steps back the same distance and also stops short of the floor.',
  },
  'hk-rfe': {
    who: 'Alexander, Complete Conditioning for Soccer (Human Kinetics), excerpt: rear foot elevated split squat',
    url: 'https://us.humankinetics.com/blogs/excerpt/building-strength-for-soccer-with-the-rear-foot-elevated-split-squat',
    says: 'Top of the back foot on a padded surface no higher than the knee; front foot flat and far enough forward for the back knee to drop to just above the floor; push up through the front heel; dumbbells hang at the sides.',
  },
  'ace-bulgarian': {
    who: 'American Council on Exercise, exercise library: Bulgarian split squat',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/366/bulgarian-split-squat/',
    says: 'Start from hip width; top of the back foot on a knee-high bench; stop before the back knee touches the floor; press through the front foot, with help from the back foot on the bench. Shown with one dumbbell at the chest.',
  },
  'nasm-bulgarian': {
    who: 'National Academy of Sports Medicine, exercise library: Bulgarian split squat',
    url: 'https://www.nasm.org/resource-center/exercise-library/bulgarian-split-squat',
    says: 'Back to the bench, back toes pointing down on it, dumbbells at the sides; weight over the whole front foot, chest up; drive up through the front leg; too much weight costs balance.',
  },
  'ace-reverse-lunge': {
    who: 'American Council on Exercise, exercise library: reverse lunge with rotation',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/360/reverse-lunge-with-rotation/',
    says: 'From hip width, step one foot back and lower that knee almost to the ground, back tall; press the front foot into the ground to stand. Shown with one dumbbell at the chest and a twist we leave out.',
  },
  'hk-reverse-lunge': {
    who: 'Otey and Drake, Complete Guide to Landmine Training (Human Kinetics), excerpt: reverse lunge',
    url: 'https://us.humankinetics.com/blogs/excerpt/top-loaded-reverse-lunge-with-variations',
    says: 'Reverse lunge with a landmine bar at the chest, a close sibling of ours: more weight on the front leg and drive through that foot to stand; if the back leg feels too much, shift weight to the front foot.',
  },
  'ace-calf-wall': {
    who: 'American Council on Exercise, exercise library: standing calf raises, wall',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/73/standing-calf-raises-wall/',
    says: 'Feet hip width and facing forward, hands on the wall for support, knees straight; lift the heels slowly, hold briefly, lower slowly toward the floor. One leg at a time is a listed variation.',
  },
  'ace-heel-raise': {
    who: 'American Council on Exercise, five exercises for stronger calves',
    url: 'https://www.acefitness.org/resources/pros/expert-articles/5771/get-stronger-calves-with-these-5-exercises/',
    says: 'One-leg and two-leg standing heel raises on a step: knee straight, heel raised as high as possible, then lowered slowly below the edge of the step.',
  },
  'nsca-calf': {
    who: 'Tumminello 2021, NSCA Personal Training Quarterly 8.4: calf strength',
    url: 'https://www.nsca.com/contentassets/811e78926c9747f48402ed95d28f26cf/ptq-8.4.3-how-to-improve-ankle-dorsiflexion-and-calf-strength-for-better-performance.pdf',
    says: 'One-leg raise leaning on a wall: dumbbell on the working side, other hand on the wall, knee straight; heel as high as possible, then slowly down until it touches the floor without resting or bouncing.',
  },
  'plate-edge-maker': {
    who: 'Rep Fitness, a maker of plates and benches: dumbbell calf raises',
    url: 'https://uk.repfitness.com/blogs/training/dumbbell-calf-raises',
    says: 'Stand with the balls of the feet on a weight plate or a low step and let the heels drop below the edge before each rep; on one foot, use a wall for balance. Gives no height and says nothing about a plate slipping.',
  },
  'achilles-insertion': {
    who: 'Leicestershire Partnership NHS Trust: Achilles tendinopathy leaflet',
    url: 'https://www.leicspart.nhs.uk/wp-content/uploads/2026/08/LPT-CHSMSK22-Achilles-Tendinopathy.pdf',
    says: 'For soreness where the tendon meets the heel bone: heel raises on the floor, and no heel below a step, which can increase the pain. Pain under 4 of 10 is fine to go on; over 7, do less. Get help if it is not improving; a sudden snap or not being able to stand on tiptoe is an emergency.',
  },
};
