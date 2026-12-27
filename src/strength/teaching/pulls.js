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

export const sources = {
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
};
