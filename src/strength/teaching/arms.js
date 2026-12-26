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

export const sources = {
  'ace-barbell-curl': {
    who: 'American Council on Exercise, exercise library: bicep curl (barbell)',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/70/bicep-curl/',
    says: 'Palms up, hands about shoulder width; elbows stay beside the middle of the body and the chest stays still, so only the arms lift; the bar comes up near the shoulders and goes down slowly.',
  },
  'ace-seated-curl': {
    who: 'American Council on Exercise, exercise library: seated biceps curl (dumbbells, back rest)',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/44/seated-biceps-curl/',
    says: 'Close sibling of the standing and incline curls: palms forward, arms hanging at the sides; head, shoulders and hips on the back rest; curl toward the chest without the elbows moving forward or the back arching; wrists straight; lower to a hang.',
  },
  'ace-hammer-curl': {
    who: 'American Council on Exercise, exercise library: hammer curl',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/10/hammer-curl/',
    says: 'Palms face the body throughout, thumbs round the handles, wrists straight; curl until the dumbbells are near the front of the shoulders with no forward drift of the elbows and no arch in the back; lower until the arms are straight.',
  },
  'mayo-band-curl': {
    who: 'Mayo Clinic, video: biceps curl with resistance tubing',
    url: 'https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/biceps-curl/vid-20084666',
    says: 'A palms-up curl: elbows close to the sides, no swinging, wrists straight and firm, because bending the wrist takes work off the biceps and can strain the muscles attached at the elbow.',
  },
  'nsca-lifts': {
    who: 'NSCA Lifting Proficiencies for Various Strength Movements, posted by Western Illinois University',
    url: 'https://wiu.edu/coehs/healthwellness/documents/exercise_science/lift.pdf',
    says: 'Curl: elbows stay fixed at the sides, full range, no body swing. Lying triceps extension: palms-away grip, upper arms parallel and upright from the floor all the way down and up, elbows not out to the sides, bar to the top of the head or forehead with a spotter.',
  },
  'arm-load-study': {
    who: 'Wong et al. 2013, Journal of Sports Science and Medicine',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3761768/',
    says: 'How the tested lifts were done: the barbell curl starts with the bar on the front of the thighs and ends level with the front of the shoulders, elbows beside the trunk; the overhead extension holds the inside of one plate with both hands and keeps the dumbbell from touching the head.',
  },
  'curl-angle-study': {
    who: 'Zabaleta-Korta et al. 2023, Journal of Human Kinetics',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10407320/',
    says: 'Incline curl on a 45 degree bench: starts with the forearm hanging straight down, palms up. Preacher curl on a 50 degree pad: hardest at the start, near a straight arm, and easier on the way up; stopped before the forearm was upright.',
  },
  'ez-curl-study': {
    who: 'Marcolin et al. 2018, PeerJ: three variants of the curl',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6047503',
    says: 'The EZ bar puts the forearms partway between palms up and palms in; muscle activity did not differ from a straight bar, so choosing between them is a matter of comfort. Twelve men, one set each.',
  },
  'handgrip-study': {
    who: 'Coratella et al. 2023, Sports: biceps curl with different handgrips',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10054060/',
    says: 'Standing cable curls with the arms beside the trunk and no sway: the palms-down (reverse) grip worked the biceps less than palms up while lifting. Ten bodybuilders; it measured muscle activity, not growth.',
  },
  'ace-pad-curl': {
    who: 'American Council on Exercise, exercise library: seated biceps curl (machine with a sloped arm pad)',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/184/seated-biceps-curl/',
    says: 'The machine version of a preacher curl: arms over the sloped pad, wrists straight; lower slowly until the arms are extended but not locked; do not swing the body back.',
  },
  'hk-preacher': {
    who: 'Barr, Massive, Muscular Arms (Human Kinetics), excerpt on preacher curls',
    url: 'https://us.humankinetics.com/blogs/excerpt/the-better-way-to-perform-preacher-curls',
    says: 'A barbell preacher curl with bands added: the arms are in full contact with the pad, and the shoulder and upper arm do not move during the curl.',
  },
  'biceps-tear-video': {
    who: 'Lappen et al. 2022, BMC Musculoskeletal Disorders: videos of distal biceps tendon ruptures',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9214967/',
    says: 'In 56 online videos nearly every tear came with the palm up and the elbow straight or almost; six were biceps curls, with the elbow bent under 30 degrees and straightening. It shows where tears happen, not how often, and names no preacher curl.',
  },
  'ace-lying-triceps': {
    who: 'American Council on Exercise, exercise library: lying barbell triceps extensions',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/36/lying-barbell-triceps-extensions/',
    says: 'Feet flat, palms facing the feet, thumbs round the bar; press the bar off the chest to straight arms; upper arms stay upright, elbows shoulder width; lower to just above the forehead or slightly behind the head, before the upper arms drift.',
  },
  'ace-overhead-triceps': {
    who: 'American Council on Exercise, exercise library: triceps extension (one dumbbell, overhead)',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/74/triceps-extension/',
    says: 'Standing: upper arms stay upright, elbows about shoulder width and pointing forward; lower behind the head until the elbows reach about a right angle or the upper arms start to drift back; keep the weight from touching the back of the head.',
  },
  'hk-triceps': {
    who: 'Naternicola, Fitness: Steps to Success (Human Kinetics), excerpt: triceps extension',
    url: 'https://us.humankinetics.com/blogs/excerpt/strengthen-the-triceps',
    says: 'Seated or standing, one dumbbell in both hands: elbows stay close to the ears and point up while the weight goes down behind the head; an arching back is the fault to watch for.',
  },
  'ace-kickback': {
    who: 'American Council on Exercise, exercise library: triceps kickback',
    url: 'https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/55/triceps-kickback/',
    says: 'Leaning forward, back flat, no twisting; the upper arm stays close to and in line with the torso and does not move; from the forearm hanging straight down, straighten the elbow fully, then return slowly.',
  },
  'oxford-tennis-elbow': {
    who: 'Oxford University Hospitals NHS: tennis elbow advice',
    url: 'https://www.ouh.nhs.uk/media/lsjlro5o/85220advice.pdf',
    says: 'For pain on the outside of the elbow: lift and carry with the palm or thumb up, grip loosely, start very light and build up. Lifting palm down is a common trigger.',
  },
};
