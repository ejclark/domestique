/** Hip hinges, hip thrusts, bridges and the leg attachment: what to teach. Shape and rules: index.js. */
const HEELS = { at: 0.5, say: 'Push through your heels', src: ['hk-hip-thrust', 'ace-glute-bridge', 'nasm-floor-bridge'] };

export const families = {
  // standing: the hips travel back and the weight goes down with them
  'hip-hinge': {
    breath: 'stand',
    cues: {
      in: { at: 'start', say: 'Knees stay a little bent', src: ['ace-rdl', 'nasm-db-rdl', 'nasm-bar-rdl'] },
      feel: { at: 0.5, say: 'Push your hips back', src: ['ace-rdl', 'nasm-db-rdl', 'nasm-bar-rdl'] },
      avoid: { at: 'far', say: 'Stop before your back rounds', src: ['ace-rdl', 'nasm-db-rdl', 'nasm-bar-rdl'], safety: true },
    },
  },
  // upper back on a bench: ends level, so "table" is true here and not on the floor
  'hip-thrust': {
    breath: 'push',
    least: 'feel', // the breath says push as well
    cues: {
      in: { at: 'start', say: 'Bench edge under shoulder blades', src: ['scj-hip-thrust', 'hk-hip-thrust'] },
      feel: HEELS,
      avoid: { at: 'far', say: 'Stop flat like a table', src: ['scj-hip-thrust', 'hk-hip-thrust'] },
    },
  },
  'floor-bridge': {
    breath: 'push',
    cues: {
      feel: HEELS,
      avoid: { at: 'far', say: 'Straight from knees to shoulders', src: ['nasm-floor-bridge'] },
    },
  },
  // only the knee moves, against a roller on a lever
  'leg-attachment': {
    breath: 'lift',
    cues: {
      in: { at: 'start', say: 'Roller just above your ankles', src: ['nasm-leg-curl', 'ace-leg-curl', 'leg-extension-trial'] },
      avoid: { at: 0.5, say: 'Hips stay on the pad', src: ['nasm-leg-curl', 'leg-extension-course', 'leg-extension-trial'] },
    },
  },
};

export const lifts = {
  rdl: {
    family: 'hip-hinge',
    grip: 'A dumbbell in each hand, against your thighs. Palms face you.',
    down: 'Stand tall, bend your knees, set them beside your feet.',
    cues: {},
    also: { at: 'back', say: 'Weights slide up your legs', src: ['ace-rdl'] },
    first: 'avoid',
    more: 'With feet hip-width, expect a strong stretch behind your thighs, with the weights between your knees and mid-shin. To see whether your back stays flat, film one set from the side, phone at hip height.',
    moreSrc: ['ace-rdl', 'nasm-db-rdl', 'common'],
    differ: 'ACE stops most people about knee height, NASM about mid-shin. Both put a flat back before depth, so that is our stop. NASM hangs the dumbbells at the sides; we follow ACE and slide them down the thighs, close to the body.',
  },
  'ez-rdl': {
    family: 'hip-hinge',
    grip: 'Hands on the angled grips, about shoulder-width. Palms face you.',
    down: 'Stand tall, bend your knees, set it on the bench.',
    cues: {},
    also: { at: 'back', say: 'Bar slides up your legs', src: ['ace-rdl'] },
    first: 'avoid',
    more: 'Take the bar off the bench with your knees bent, and put it back the same way. Feet hip-width; to see whether your back stays flat, film one set from the side, phone at hip height.',
    moreSrc: ['common', 'ace-rdl', 'nasm-bar-rdl'],
    differ: 'ACE stops most people about knee height, NASM about mid-shin. Both put a flat back before depth, so that is our stop. NASM stops just short of standing tall; we stand tall, as ACE does.',
  },
  'sl-rdl': {
    family: 'hip-hinge',
    grip: 'One dumbbell in the hand opposite your standing leg. Palm faces you.',
    down: 'Both feet level, bend your knees, set it down.',
    cues: {
      in: { at: 'start', say: 'Back toes stay down', src: ['common'] },
    },
    first: 'avoid',
    more: 'Keep nearly all your weight on the front foot, both hips facing the floor. To see whether your back stays flat, film one set from the side, phone at hip height.',
    moreSrc: ['common', 'ace-staggered', 'ace-single-leg-rdl'],
    differ: 'ACE lifts the back leg behind you. We keep the toes down, as staggered-stance versions do, so balance doesn\'t end the set before your thighs do.',
  },
  'db-hip-thrust': {
    family: 'hip-thrust',
    grip: 'Dumbbell on a towel across your hips. A palm on each end.',
    down: 'Hips to the floor, roll it down your thighs, then sit up.',
    cues: {},
    also: { at: 'setup-4', say: 'Roll it onto your hips', src: ['common'] },
    first: 'avoid',
    more: 'Put the bench\'s long side against a wall so it can\'t slide. Move your feet until your shins stand upright at the top.',
    moreSrc: ['common', 'scj-hip-thrust'],
    differ: 'Contreras presses through the whole foot and allows a little past level; Human Kinetics pushes through the heels and stops level. We use heels and level: easier to check alone.',
  },
  'ez-hip-thrust': {
    family: 'hip-thrust',
    grip: 'Bar on a thick pad. Hands over it, just outside your hips.',
    down: 'Hips to the floor, bar down onto your thighs, then sit up.',
    cues: {},
    also: { at: 'setup-2', say: 'Slide it to your hips', src: ['scj-hip-thrust', 'common'] },
    first: 'avoid',
    more: 'Put the bench\'s long side against a wall so it can\'t slide. Small plates won\'t roll over your legs: sit, lift the bar onto your thighs, then ease it to the crease of your hips.',
    moreSrc: ['scj-hip-thrust', 'common'],
    differ: 'Contreras presses through the whole foot and allows a little past level; Human Kinetics pushes through the heels and stops level. We use heels and level: easier to check alone.',
  },
  'glute-bridge': {
    family: 'floor-bridge',
    grip: 'Empty hands. Arms by your sides, palms on the floor.',
    cues: {
      in: { at: 'start', say: 'Feet flat under your knees', src: ['nasm-floor-bridge'] },
    },
    first: 'avoid',
    more: 'You should feel your glutes do the lifting. If the backs of your thighs cramp, bring your feet a little closer to your hips.',
    moreSrc: ['nasm-floor-bridge', 'bridge-review'],
  },
  'leg-curl': {
    family: 'leg-attachment',
    breath: 'curl',
    grip: 'Hands round the low end of the bench. Palms face each other.',
    cues: {
      feel: { at: 'far', say: 'Curl until shins point up', src: ['ace-leg-curl'] },
    },
    first: 'avoid',
    more: 'The bench is one slope: head at the low end, kneecaps just off the high end, level with the point the lever turns on. Lower to just short of straight.',
    moreSrc: ['common', 'ace-leg-curl', 'nasm-leg-curl'],
  },
  'leg-extension': {
    family: 'leg-attachment',
    grip: 'Hands on the side handles, beside your hips. Palms face in.',
    cues: {
      feel: { at: 'far', say: 'Stop just before knees lock', src: ['leg-extension-course'] },
    },
    first: 'avoid',
    more: 'The bench is one slope: sit on the high end, knees over its edge, nothing behind your back. Lower until your knees make a right angle: that part builds the most.',
    moreSrc: ['common', 'leg-extension-course', 'leg-extension-range'],
    differ: 'The trial went to fully straight knees; the course stops just short. We stop just short: it is easier to end a rep there without a snap.',
  },
};

export const sources = {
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
};
