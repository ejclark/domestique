/** Every source a line of the teaching may name, for our tools and tests: no screen shows them, so the app doesn't carry them. */
import { SHARED_SOURCES } from './shared-sources.js';

export const SOURCES = {
  ...SHARED_SOURCES,
  // squats.js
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
  // hinges.js
  'ace-rdl': {
    who: 'American Council on Exercise, technique series: Romanian deadlift (bar or dumbbells)',
    url: 'https://www.acefitness.org/prosourcearticle/5767/ace-technique-series-romanian-deadlift',
    says: 'Feet hip-width, a slight knee bend that never changes; hips go back while the back stays long; the bar slides on the thighs, since drifting away loads the low back; lower to tension behind the thighs, about knee height for most; start from a rack, not the floor.',
  },
  'nasm-db-rdl': {
    who: 'National Academy of Sports Medicine, exercise library: dumbbell Romanian deadlift',
    url: 'https://www.nasm.org/resource-center/exercise-library/dumbbell-romanian-deadlift',
    says: 'Hips go back with knees slightly bent; lower to a solid hamstring stretch, about mid-shin or a little above; a rounded low back and a squat are the common errors, and the shape of the back matters more than depth.',
  },
  'nasm-bar-rdl': {
    who: 'National Academy of Sports Medicine, exercise library: barbell Romanian deadlift',
    url: 'https://www.nasm.org/resource-center/exercise-library/romanian-deadlift-barbell',
    says: 'Feet hip-width, bar on the thighs, knees slightly bent and held there; hips go back to a hamstring stretch, never so deep that the back loses its shape; rounding the low back raises injury risk. A straight bar, not an EZ bar.',
  },
  'ace-single-leg-rdl': {
    who: 'American Council on Exercise, exercise library: single-leg Romanian deadlift',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/329/single-leg-romanian-deadlift/',
    says: 'Knees softly bent, spine long, hips go back to a comfortable distance; finish all reps on one leg before switching. No weight, and the back leg lifts off the floor.',
  },
  'ace-staggered': {
    who: 'American Council on Exercise, expert article: the hamstrings blueprint',
    url: 'https://www.acefitness.org/resources/pros/expert-articles/9015/the-hamstrings-blueprint-evidence-based-exercises-for-better-function/?DCMP=RSSace-insights-blog',
    says: 'A coach quoted there uses the staggered-stance deadlift to train one leg at a time without the balance a true single-leg one asks for. It gives no steps for how to stand.',
  },
  'scj-hip-thrust': {
    who: 'Contreras, Cronin and Schoenfeld 2011, Strength and Conditioning Journal (NSCA): barbell hip thrust',
    url: 'https://www.lookgreatnaked.com/articles/barbell_hip_thrust.pdf',
    says: 'Upper back across a secured, padded bench and it pivots there without sliding; thick padding, bar at the crease of the hips; at the top the torso is level, knees about 90 degrees, shins vertical; the hips do the work, without a big low-back arch; large plates roll over the legs.',
  },
  'hk-hip-thrust': {
    who: 'Brown, Lower Body Training (Human Kinetics), excerpt: barbell glute hip thrust',
    url: 'https://us.humankinetics.com/blogs/excerpt/barbell-glute-hip-thrust',
    says: 'Mid-back on the long side of a bench, feet about hip-width, padded bar over the pelvis; push through the heels until the hips are level with the floor, chin tucked; lower to an inch or two off the floor.',
  },
  'ace-glute-bridge': {
    who: 'American Council on Exercise, exercise library: glute bridge',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/49/glute-bridge/',
    says: 'Feet flat and hip-width; press the heels into the floor going up; pushing the hips too high tends to arch the low back; lower slowly.',
  },
  'nasm-floor-bridge': {
    who: 'National Academy of Sports Medicine, exercise library: floor bridge',
    url: 'https://www.nasm.org/resource-center/exercise-library/floor-bridge',
    says: 'Feet flat, hip-width, under the knees; arms at the sides, palms down; drive through the heels to a straight line from knees through hips to shoulders, glutes squeezed, without arching the low back.',
  },
  'bridge-review': {
    who: 'Colonna et al. 2025, narrative review of the supine bridge, part I',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11981018/',
    says: 'Small muscle-activity studies: feet closer to the hips means less hamstring and more glute work, and may ease the hamstring cramps that often stop single-leg bridges.',
  },
  'ace-leg-curl': {
    who: 'American Council on Exercise, exercise library: lying hamstrings curl (machine)',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/153/lying-hamstrings-curl/',
    says: 'Middle of the knee in line with the point the lever turns on; pad on the lower third of the lower leg, off the heel; curl until the lower legs are vertical or past it; go lighter if the low back moves.',
  },
  'nasm-leg-curl': {
    who: 'National Academy of Sports Medicine, exercise library: lying leg curl (machine)',
    url: 'https://www.nasm.org/resource-center/exercise-library/lying-leg-curl',
    says: 'Pad just above the ankles; hips stay on the machine the whole time; hold the handles; lower with control to just short of straight.',
  },
  'leg-extension-course': {
    who: 'Stephen, Fraser and Dalton 2025, The Foundations of Human Movement and Physical Fitness (open textbook), 9.4',
    url: 'https://ecampusontario.pressbooks.pub/humanmovement/?p=1351',
    says: 'Leg extension machine: back on the backrest, knees in line with the pivot, hips on the seat since lifting them can stress the low back; stop just short of straight; lower slowly, no swinging.',
  },
  'leg-extension-trial': {
    who: 'Stien et al. 2020, PLoS ONE: single-joint vs. multi-joint lifts, a randomized trial in active women',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7259582/',
    says: 'How its leg extensions were done: pad about 5 cm above the ankle, handles gripped to keep the hips on the seat, knees from 90 degrees to fully straight. A method, not a test of technique.',
  },
  'leg-extension-range': {
    who: 'Pedrosa 2020, doctoral thesis, Federal University of Minas Gerais: range of the leg extension',
    url: 'https://repositorio.ufmg.br/bitstream/1843/37181/6/Tese%20Gustavo%20Ferreira%20Pedrosa.pdf',
    says: 'About 45 inactive women, 12 weeks, 3 times a week. The deep part alone (knee 100 to 65 degrees) grew the thigh most; the full range (100 to 30) came next, and the top part alone (65 to 30) grew least but more than no training. We found the ranking in the text, not the percentages.',
  },
  // presses.js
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
  // pulls.js
  'lifetime-row': {
    who: 'Experience Life (Life Time), Lauren Bedosky with Tony Gentilcore, CSCS: refine your row', kind: 'coaching',
    url: 'https://experiencelife.lifetime.life/article/fitness-fix-refine-your-row/',
    says: 'Magazine. Pull the elbow back toward the hip as the weight comes toward the rib cage, stop when the back of the upper arm is level with the floor, arm straight with a slight stretch at the bottom, shoulder blade free to move. An elbow far past the ribs rolls the shoulder forward.',
  },
  'gentilcore-row': {
    who: 'Tony Gentilcore, CSCS, strength coach: one-arm dumbbell row faults', kind: 'coaching',
    url: 'https://tonygentilcore.com/tag/db-row-mistakes/',
    says: 'A coach\'s blog. Elbow toward the hip or back pocket in an arc, not straight up. Not past the body, which he says pushes the shoulder forward. Let the shoulder blade move instead of pinning it. Push away through the support arm. Lower the weight if the torso moves much. Same coach as in lifetime-row, so the two count as one voice.',
  },
  'ace-one-arm-row': {
    who: 'American Council on Exercise, exercise library: single arm row (dumbbell, bench)',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/126/single-arm-row/',
    says: 'One knee and hand on the bench, back flat, head in line; arm hangs without turning the torso; pull with the elbow close to the side, only as high as goes without the torso turning.',
  },
  'ptq-rows': {
    who: 'Linkul, NSCA Personal Training Quarterly 9.4: pulls and rows for the older adult',
    url: 'https://www.nsca.com/contentassets/1cf6f81b246549cfa07473dbd8516ff1/ptq-9.4.3-resistance-training-progressions-for-the-older-adult-pulls-and-rows.pdf',
    says: 'For a bent-over dumbbell or kettlebell row and a seated cable row (close siblings): the elbow travels close to the ribs (and, on the cable row, back past them), without rounding or twisting the back.',
  },
  'ace-machine-row': {
    who: 'American Council on Exercise, exercise library: seated row (machine with a chest pad)',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/168/seated-row/',
    says: 'A sibling of the chest-supported and band rows: sit upright, chest on the pad, pull until the elbows pass the sides, and do not lean back or arch.',
  },
  'ace-bent-row': {
    who: 'American Council on Exercise, exercise library: bent-over row (barbell)',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/12/bent-over-row/',
    says: 'Palms down, bend forward at the hips with a straight back and slightly bent knees, arms straight, then pull the bar toward the belly button with the back flat. Rated advanced.',
  },
  'rowing-spine-load': {
    who: 'Fenwick, Brown and McGill 2009, Journal of Strength and Conditioning Research: three rowing exercises',
    url: 'https://www.backfitpro.com/medical-scientific-articles/2009/%5B80%5DFenwick,C.M.J.(2009)Comparison-of-different-rowing-exercises%5BJ.Strength-and-Cond.%5D.pdf',
    says: 'Seven healthy men: the standing bent-over barbell row put more modelled load on the lower back, and bent it further, than an inverted row or a one-arm cable row; keep the back in its natural curve. Estimated load, not injuries.',
  },
  'pull-up-grip': {
    who: 'Prinold and Bull 2016, Journal of Science and Medicine in Sport: shoulder blade motion in three pull-ups',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4916995',
    says: 'Eleven men used to pull-ups. Hands wide, or palms toward you, took the shoulder closer to positions linked with pinching than palms away at about shoulder width; the authors advise care with both. Swinging may cost control of the shoulder blade. Motion only: no injuries were counted.',
  },
  'ace-chin-ups': {
    who: 'American Council on Exercise: chin-ups',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/190/chin-ups/',
    says: 'Full grip with the thumbs round the bar, wrists straight, shoulder blades down and back the whole set; no swinging; up until the chin is level with the bar, a short pause, then slowly to long arms.',
  },
  'ace-pull-up': {
    who: 'American Council on Exercise: four moves to help you master the pull-up',
    url: 'https://www.acefitness.org/resources/pros/expert-articles/5565/4-moves-to-help-you-master-the-pull-up/',
    says: 'Start with straight arms and draw the shoulder blades down the back before you pull. For the lowering half alone: a step to get the chin over the bar, then slowly down until the arms are straight; more sore the next days is likely.',
  },
  'bar-maker': {
    who: 'Garren Fitness: safety sheet of a door-frame pull-up bar',
    url: 'https://m.media-amazon.com/images/I/61zdUJv5gRL.pdf',
    says: 'Only in a solid, stable door frame; before every use see that the bar sits fully and firmly, and test with care that it holds you; pull-ups and chin-ups only, no swinging. One maker\'s bar: yours comes with its own sheet.',
  },
  'pull-up-trial': {
    who: 'Mountain Tactical Institute: three ways to more pull-ups, six weeks',
    url: 'https://mtntactical.com/research/the-best-way-to-improve-pull-ups-part-iii-the-results-and-the-verdict/',
    says: 'A gym\'s own small trial, 19 athletes retested. Many short sets under the most they could: 9.9 to 14.5. Lowering over 5 seconds: 7.8 to 11.3, and two who could do none got their first. No control group.',
  },
  'rows-and-pull-ups': {
    who: 'Edelburg, University of Wisconsin-La Crosse thesis: muscle effort in back exercises',
    url: 'https://minds.wisc.edu/server/api/core/bitstreams/fbcbc957-be96-4dd5-8358-1cfb6e570f13/content',
    says: 'Nineteen young men who lift. Pull-ups and chin-ups worked the big muscle down the side of the back harder than any row; rows worked the middle of the back harder. No single exercise did it all. Effort, not growth.',
  },
  'mayo-band-row': {
    who: 'Mayo Clinic: seated row with resistance tubing',
    url: 'https://www.mayoclinic.org/seated-row/vid-20084669',
    says: 'Wrap the tubing round the feet in the notch in the middle of the shoe, knees slightly bent; pull the elbows straight back, shoulder blades together, without hunching or arching.',
  },
  'ace-incline-fly': {
    who: 'American Council on Exercise, exercise library: incline reverse fly (dumbbells)',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/34/incline-reverse-fly/',
    says: 'Chest against a pad set at 45 to 60 degrees and kept there, elbows slightly bent, palms facing each other; raise out to the sides until the arms are near shoulder height, dumbbells level with the ears or just in front.',
  },
  'reverse-fly-study': {
    who: 'Bergquist et al. 2018, Journal of Human Kinetics: free weights and elastic bands, single-joint lifts',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5873332/',
    says: 'How 29 adults did the dumbbell reverse fly, lying face down on a bench: elbows slightly bent throughout, arc out to the sides, stop with the upper arms level with the floor. It measured muscle activity, not form.',
  },
  'nasm-face-pull': {
    who: 'National Academy of Sports Medicine, exercise library: face pull (cable)',
    url: 'https://www.nasm.org/resource-center/exercise-library/face-pull',
    says: 'Anchor about eye height, pull toward the face with the elbows driving back; shrugging is a common mistake, so keep the shoulders down. A sibling of the band pull-apart.',
  },
  'hk-face-pull': {
    who: 'Human Kinetics, excerpt: Cuban-style face pull (cable, two handles)',
    url: 'https://us.humankinetics.com/blogs/excerpt/cuban-style-face-pull',
    says: 'Handles at face level, palms down, arms straight; pull toward the face with high elbows, and once the elbows are in line with the shoulders turn the arms up into an L.',
  },
  'nsca-face-pull': {
    who: 'National Strength and Conditioning Association, Kinetic Select: face pull (machine)',
    url: 'https://www.nsca.com/education/articles/kinetic-select/face-pull-machine/',
    says: 'High pulley, palms down; step back until the cable is tight with the arms straight; elbows point out and the upper arms travel level until in line with the body, turning upward at the end; body still.',
  },
  'ace-lateral-raise': {
    who: 'American Council on Exercise, exercise library: lateral raise (dumbbells)',
    url: 'https://www.acefitness.org/resources/everyone/exercise-library/26/lateral-raise/',
    says: 'Palms face the body, elbows straight or slightly bent, shoulder blades down; lead with the elbows, turn the front of the dumbbell slightly up near the top, stop with the arms level with the shoulders.',
  },
  'hk-band-raise': {
    who: 'Human Kinetics, excerpt: lateral raise with a band',
    url: 'https://us.humankinetics.com/blogs/excerpt/work-the-shoulders-with-a-lateral-raise',
    says: 'Stand on the middle of the band; lift out to the side to shoulder level, straight elbows, shoulder blades down, no shrugging; return slowly.',
  },
  'ace-band-raise': {
    who: 'American Council on Exercise: rubber band workout (PDF)',
    url: 'https://www.acefitness.org/getfit/rubrbndwkout.pdf',
    says: 'Lateral raise with a band under the foot: knees soft, elbow slightly bent, lift out to the side to shoulder height, thumb turning up.',
  },
  'scj-shoulder-mods': {
    who: 'Escalante 2017, Strength and Conditioning Journal (NSCA): exercise changes for shoulder injuries',
    url: 'https://journals.lww.com/nsca-scj/Fulltext/2017/06000/Exercise_Modification_Strategies_to_Prevent_and.9.aspx',
    says: 'Advises stopping lateral raises at or below 90 degrees, citing a study of 77 men where raising higher went along with signs of impingement (a link, not a cause); after a shoulder problem, raise about 30 degrees in front of the body.',
  },
  'ace-raise-pinch': {
    who: 'American Council on Exercise, expert article: train this, not that, upper body',
    url: 'https://www.acefitness.org/resources/pros/expert-articles/5277/train-this-not-that-the-upper-body-edition/',
    says: 'Raise dumbbells to the sides until level with the floor; if the shoulders feel tight or pinched, try lighter weights with the thumbs pointing up.',
  },
  'vasconcelos-row-angle': {
    who: 'Vasconcelos et al. 2023, International Journal of Strength and Conditioning',
    url: 'https://journal.iusca.org/index.php/Journal/article/download/190/271/1652',
    says: '21 trained adults, seated cable row, one test, 5 reps a condition. Lat activity was higher with the elbows close, under any of three grips, than at 60 or 90 degrees out (upper lat about 61 against 30 percent of maximum, close against 90). Trapezius and rear shoulder were higher at 60 and 90. Peak force was higher with elbows close. Effort, not growth.',
  },
  'escamilla-review': {
    who: 'Escamilla et al. 2009, Sports Medicine: shoulder muscles in rehabilitation exercises',
    url: 'https://link.springer.com/article/10.2165/00007256-200939080-00004',
    says: 'A review. Thumbs down turns and tips the shoulder blade in a way that narrows the space over the cuff tendons, thumbs up less so. The big shoulder muscle lifts better the higher the arm is, the small cuff muscles better when it is low. Not a study of who gets hurt.',
  },
  // arms.js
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
  // core.js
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
