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
      in: { at: 'start', say: 'Shoulder blades back and down', src: ['ace-chest-press', 'ace-incline-press', 'nasm-close-grip', 'bench-shoulder-load'] },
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

export const sources = {
  'incline-growth': {
    who: 'Chaves et al. 2020, International Journal of Exercise Science', kind: 'growth',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7449336',
    says: '47 untrained young men, 8 weeks, one session a week: flat, 44 degree incline, or half of each. Muscle thickness was measured in 10 per group. The upper chest grew more with incline than with flat or with the mix; the middle and lower chest did not differ clearly; the mix did not beat flat. Small, and its gains are very large for so little training.',
  },
  'ace-incline-press': {
    who: 'American Council on Exercise, exercise library: incline chest press (dumbbells)',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/25/incline-chest-press/',
    says: 'Pad at 45 to 60 degrees; shoulder blades down and back; palms forward, thumbs wrapped, wrists straight; lower to a light touch at the upper chest, out toward the armpits; elbows close to the sides work the triceps more, elbows out the chest more. It finishes over the eyes.',
  },
  'nasm-incline': {
    who: 'National Academy of Sports Medicine, exercise library: two-arm incline dumbbell chest press',
    url: 'https://www.nasm.org/resource-center/exercise-library/two-arm-incline-dumbbell-chest-press',
    says: 'Pad at 45 degrees, back supported, feet planted, shoulder blades back; elbows about 45 degrees out from the body; lower to just short of the chest.',
  },
  'incline-angle': {
    who: 'Rodríguez-Ridao et al. 2020, Int. J. Environmental Research and Public Health',
    url: 'https://www.mdpi.com/1660-4601/17/19/7339',
    says: 'Thirty trained adults, five bench angles at 60% of their best single: the upper chest was most active at 30 degrees; steeper raised front-shoulder activity and lowered chest activity. It measured muscle activity, not growth.',
  },
  'nsca-lifting': {
    who: 'National Strength and Conditioning Association: lifting proficiencies for various strength movements (hosted by Western Illinois University)',
    url: 'https://wiu.edu/coehs/healthwellness/documents/exercise_science/lift.pdf',
    says: 'Incline dumbbell press: down beside the chest near the armpits, wrists stacked over the elbows, no arching. Seated press (barbell): back and seat stay on the bench, no arching; the head tips back a little so the bar clears the face.',
  },
  'nasm-close-grip': {
    who: 'National Academy of Sports Medicine, exercise library: close-grip bench press (barbell)',
    url: 'https://www.nasm.org/resource-center/exercise-library/close-grip-bench-press',
    says: 'Back on the pad, feet planted, shoulders pulled back, hands a bit inside shoulder width; lower to just above the chest, press until the arms are nearly straight.',
  },
  'nasm-bench-elbow': {
    who: 'National Academy of Sports Medicine: bench press elbow pain, how trainers should assess and adjust',
    url: 'https://www.nasm.org/resource-center/blog/recovery/bench-press-elbow-pain-how-trainers-should-assess-and-adjust',
    says: 'Barbell bench press: bar low in the palm, knuckles toward the ceiling, wrists not bent back; elbows about 45 to 70 degrees from the body, not flared wide. It names the floor press as an option when the elbows are sore.',
  },
  'floor-press-clinic': {
    who: 'Dr. Christian Veillette, Toronto shoulder clinic: exercises for people with an unstable shoulder',
    url: 'https://www.torontoshoulder.com/q-a-article/anterior-apprehension-avoidance-exercises',
    says: 'Dumbbell floor press: on the back, knees bent, feet flat; elbows about 45 degrees from the body, not out at 90; lower until the upper arms rest gently on the floor, and pause fully before the next rep. Written for shoulder patients, with dumbbells; we use it for the EZ bar too.',
  },
  'ace-push-up': {
    who: 'American Council on Exercise, exercise library: push-up',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/',
    says: 'Hands shoulder width, fingers forward or slightly in, shoulders over the hands; glutes and thighs tight; the low back must not sag nor the hips hike, down or up; chest or chin to the floor. Elbows flare, or stay close to work the triceps more and perhaps spare the shoulders.',
  },
  'hk-push-up': {
    who: 'Naternicola, Fitness: Steps to Success (Human Kinetics), excerpt',
    url: 'https://us.humankinetics.com/blogs/excerpt/proper-push-up-form',
    says: 'Hands about shoulder width, elbows pointing toward the toes; lower to within four inches of the floor. A sagging lower back is the common error: tighten the belly and glutes. Easier from the knees.',
  },
  'nasm-push-up': {
    who: 'National Academy of Sports Medicine, exercise library: push-up',
    url: 'https://www.nasm.org/resource-center/exercise-library/push-up',
    says: 'Hands slightly wider than the shoulders, straight line from head to heels; lower until the chest nearly touches the floor, elbows about 45 degrees from the body.',
  },
  'nsca-push-progressions': {
    who: 'NSCA, Personal Training Quarterly 10.2: progressive strategies for teaching fundamental movement patterns',
    url: 'https://www.nsca.com/contentassets/3d09f06f0b4c4f6fbd8cc382ed1f3d4a/ptq-10.2.1-progressive-strategies-for-teaching-fundamental-resistance-training-movement-patterns.pdf',
    says: 'Push-ups with the hands raised, palms under the shoulders and the body stiff as a plank, come before the floor version. Overhead press with a bar: forearms upright, bar straight up; a common error is looping it out in front of the head instead of drawing the head back.',
  },
  'ace-seated-ohp': {
    who: 'American Council on Exercise, exercise library: seated overhead press (dumbbells, back rest)',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/45/seated-overhead-press/',
    says: 'Head, shoulders and seat on the back rest, feet planted, torso stiff; palms forward; press until the elbows are straight without arching the lower back; elbows pointed in front is more comfortable; lower slowly.',
  },
  'ace-overhead-swap': {
    who: 'American Council on Exercise: Train This, Not That, the upper-body edition',
    url: 'https://www.acefitness.org/resources/pros/expert-articles/5277/train-this-not-that-the-upper-body-edition/',
    says: 'Overhead press with dumbbells from chin height, elbows a little in front of the body rather than straight out to the sides, trunk tight so the lower back does not overextend.',
  },
  'nsca-overhead-reach': {
    who: 'NSCA, Personal Training Quarterly 8.4: progressions to achieve an overhead press, older adults',
    url: 'https://www.nsca.com/contentassets/308466ea629044a3833935c8a3d5d78d/ptq-8.4.2-resistance-training-for-the-older-adult-progressions-to-achieve-an-overhead-press.pdf',
    says: 'One-arm dumbbell overhead press: reach until the arm is truly vertical, the upper arm covering the ear; up quickly, down slowly. We use it for both arms.',
  },
  'hk-overhead': {
    who: 'Boyle, New Functional Training for Sports (Human Kinetics), excerpt: half-kneeling kettlebell press',
    url: 'https://us.humankinetics.com/blogs/excerpt/overhead-pressing',
    says: 'The most common mistake overhead is leaning back or arching the lower back: it turns the press into an incline press and puts a large load on the lower back. Elbows start about 45 degrees from the body.',
  },
};
