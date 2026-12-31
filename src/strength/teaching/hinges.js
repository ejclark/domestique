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
