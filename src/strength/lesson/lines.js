/**
 * The one thing to watch for on a lift that is new to them (ADR 0089): its commonest mistake, what to do instead, and why in a
 * few plain words. Data only. The cue is teaching/'s own wherever that says it (`cue`: a role there), so no lift has two sets of
 * words; `right` is written here only where the mistake needs a different answer than teaching/'s first cue.
 *
 *   wrong   the mistake as the picture shows it, at most five words. "Common" means the one coaches warn about most: nobody has counted
 *   cue     the teaching/ cue that fixes it: 'in' | 'feel' | 'avoid';   or right: the fix in words, at most seven
 *   why     what it does to them, at most ten words, no anatomy
 *           It is up while the body does it right, so it says what right does: words about the mistake there made readers doubt the picture
 *   look    where the eye should be when it is put right, a part of the figure: a ring there. Never in the mistake
 *   risk    the joint it puts at risk, for the red spot: a part of the figure, or 'low back'. None: it only makes the lift weaker
 *   shown   false: the drawn mistake is another one, or can't be seen from this side, so only the right way is shown
 *   src     what the mistake and the why rest on (technique-sheets/sources, teaching/)
 *   felt    where they may say they felt it, top of the body first: { id, name, words, hit | next | joint }
 *             again: with no pain there, the lesson's own fix is the answer. easy: the same, in words of its own
 *             normal: some feeling there is part of the lift, and that is said first
 *             hit: the muscle the lift is for.  next: { right, why, src } the cue for next time.  joint: the area (areas.js) to ask about pain
 */
/** Not "back of my knees", "my back foot", "front of my back hip": those are a leg, and the pain question about the lower back is no answer to them. */
const BACK = { id: 'low-back', name: 'Lower back', words: /\b(low(er)? back|spine|back(?! (of|foot|leg|hip|knee|heel|thigh|calf)\b))\b/, joint: 'back', again: true };
const HURTS_BACK = { ...BACK, again: false };
const SHOULDER = { id: 'shoulder', name: 'Shoulder', words: /\b(shoulders?|delts?)\b/, joint: 'shoulders', again: true };
const FOREARM = { id: 'forearm', name: 'Forearms', words: /\b(forearms?|grip|hands?|wrists?)\b/, next: { right: 'Hold it only as tight as needed', why: 'A crushing grip tires your forearms first.', src: ['ace-hammer-curl'] } };
const ARMS = [{ id: 'arm', name: 'Upper arm', words: /\b(biceps?|upper arms?|front of (my |the )?arms?)\b/, hit: true }, FOREARM];
/** Hammer curl: the picture lights the top of the forearm by the elbow, and that is the lift. Only the grip or the wrist is a miss. */
const HAMMER_ARMS = [
  { id: 'arm', name: 'Upper arm or forearm', words: /\b(biceps?|upper arms?|front of (my |the )?arms?|((top|outside|side) of (my |the )?)?forearms?( (by|near) (my |the )?elbows?)?)\b/, hit: true },
  { ...FOREARM, name: 'Grip or wrist', words: /\b(grip|hands?|wrists?|whole forearms?)\b/ },
];
/** The shrug: the usual wrong place in a row. */
const SHRUG = { id: 'neck', name: 'Neck, top of shoulder', words: /\b(neck|traps?|tops? of (my |the )?shoulders?)\b/, next: { right: 'Shoulder away from your ear', why: 'A shrug gives the pull to your neck.', src: ['ace-one-arm-row', 'youdas-strap-rows'] } };
const BACK_MUSCLES = { id: 'upper-back', name: 'Upper back', words: /\b(lats?|upper back|shoulder blades?|side of (my |the )?back)\b/, hit: true };
const HAMS = { id: 'back-thigh', name: 'Back of thighs', words: /\b(hamstrings?|hammies|((back|backs) of|behind) (my |the )?(thighs?|legs?|knees?))\b/, hit: true }; // they end below the knee: a stretch is often felt there
const KNEE = { id: 'knee', name: 'Knee', words: /\bknees?\b/, joint: 'legs', again: true };

/** A cramp is no sign that the right muscle worked, and no pain question either. Our own words. */
export const CRAMP = { id: 'cramp', name: 'Cramp', words: /\b(cramp(s|ed|ing|y)?|charley horse)\b/, say: { legs: 'Straighten the leg, let it pass. Next set lighter, feet relaxed.', other: 'Stretch it slowly, let it pass. Next set lighter.' } };

export const LESSONS = {
  'db-hip-thrust': {
    wrong: 'Low back arches', cue: 'avoid', why: 'Then your glutes lift it, not your lower back.', risk: 'low back', look: 'hips',
    src: ['scj-hip-thrust', 'puregym-db-thrust', 'healthline-hip-thrust'],
    felt: [
      BACK,
      { id: 'glutes', name: 'Glutes', words: /\b(glutes?|butt|bum|backside|cheeks?|booty)\b/, hit: true },
      { id: 'back-thigh', name: 'Back of thighs', words: /\b(hamstrings?|hammies|(back|backs) of (my |the )?(thighs?|legs?))\b/, next: { right: 'Bring your feet closer', why: 'Far feet hand the work to your thighs.', src: ['collazo-thrust-feet', 'healthline-hip-thrust'] } },
      { id: 'front-thigh', name: 'Front of thighs', words: /\b(quads?|(front|fronts) of (my |the )?(thighs?|legs?)|thighs?)\b/, next: { right: 'Move your feet farther out', why: 'Close feet hand the work to your thighs.', src: ['healthline-hip-thrust', 'bridge-review'] } },
    ],
  },
  'reverse-lunge': {
    wrong: 'Short step, front heel lifts', right: 'Step back long, front heel down', why: 'That is easier on your front knee.', risk: 'knee', look: 'heel',
    src: ['hk-reverse-lunge', 'lunge-short-long', 'step-length'],
    felt: [
      { id: 'front-leg', name: 'Front leg', words: /\b(front leg|front thigh|quads?|glutes?|butt|thighs?)\b/, hit: true },
      { id: 'back-leg', name: 'Back leg', words: /\b((front of (my |the )?)?(back|rear) (leg|thigh|foot|hip|knee|heel)|hip flexors?)\b/, next: { right: 'Lean your weight over the front foot', why: 'Then the front leg does the work.', src: ['hk-reverse-lunge', 'reverse-lunge-emg'] } },
      KNEE,
    ],
  },
  'sl-rdl': {
    wrong: 'Back rounds to reach down', right: 'Hips back, stop before back rounds', why: 'Then the stretch is in your thigh, not your back.', risk: 'low back', look: 'low back',
    src: ['ace-single-leg-rdl', 'coach-single-leg', 'outside-single-leg', 'kingma-lift-2006', 'lee-rdl-2018'],
    felt: [
      BACK,
      { id: 'back-thigh', name: 'Back of thigh', words: /\b(hamstrings?|hammies|(back of|behind) (my |the )?(thighs?|legs?|knees?)|glutes?|butt)\b/, hit: true },
      { id: 'front-thigh', name: 'Front of thigh', words: /\b(quads?|front of (my |the )?(thighs?|legs?)|thighs?)\b/, next: { right: 'Hips go back, knee stays put', why: 'A bending knee turns it into a squat.', src: ['coach-single-leg', 'nfpt-kickstand'] } },
    ],
  },
  'reverse-crunch': {
    wrong: 'Legs swing, hips stay down', cue: 'feel', why: 'Then your belly does the work, not a swing.', look: 'hips',
    src: ['ace-reverse-crunch', 'healthline-reverse-crunch'],
    felt: [
      { id: 'belly', name: 'Belly', words: /\b(abs?|belly|stomach|core|tummy)\b/, hit: true },
      { id: 'hips', name: 'Front of hips', words: /\b(hip flexors?|hips?|thighs?)\b/, next: { right: 'Knees stay bent, over your hips', why: 'Long legs give the work to your hips.', src: ['ace-reverse-crunch'] } },
      { ...BACK, again: false },
    ],
  },
  'calf-raise': {
    wrong: 'Knee bends to push up', right: 'Knee straight, then rise high', why: 'A straight knee makes the calf work.', look: 'knee',
    src: ['calf-standing-seated', 'nsca-calf'],
    felt: [
      { id: 'calf', name: 'Calf', words: /\b(calf|calves|calfs)\b/, hit: true },
      { id: 'thigh', name: 'Thigh', words: /\b(thighs?|quads?)\b/, next: { right: 'Only your ankle moves', why: 'If the knee helps, the calf rests.', src: ['calf-standing-seated', 'nsca-calf'] } },
      { id: 'heel', name: 'Heel or ankle', words: /\b(heels?|ankles?|achilles|tendon)\b/, joint: 'legs' },
    ],
  },
};
LESSONS['calf-raise-bw'] = { ...LESSONS['calf-raise'], wrong: 'Knees bend to push up', right: 'Knees straight, then rise high', why: 'Straight knees make the calves work.', felt: LESSONS['calf-raise'].felt.map((f) => (f.id === 'calf' ? { ...f, name: 'Calves' } : f)) };
LESSONS['ez-hip-thrust'] = LESSONS['db-hip-thrust'];

/** The other days' lifts. Same rule: the picture has to show the mistake, and the why has to be in our sources. */
Object.assign(LESSONS, {
  'db-bench': {
    wrong: 'Weights end over your face', right: 'Press up over your shoulders', why: 'There your bones help hold the weight up.', look: 'hands',
    src: ['hk-db-bench', 'nasm-bench-elbow'],
    felt: [
      { ...SHOULDER, again: false, easy: 'Blades back and down' },
      { id: 'chest', name: 'Chest', words: /\b(chest|pecs?)\b/, hit: true },
      { id: 'triceps', name: 'Back of arms', words: /\b(triceps?|(back|backs) of (my |the )?arms?)\b/, next: { right: 'Point your elbows out a little', why: 'Tight elbows hand the work to your arms.', src: ['ace-chest-press', 'grip-width-emg'] } },
    ],
  },
  row: {
    wrong: 'Chest swings up', cue: 'avoid', why: 'Then your back pulls it, not a swing.', look: 'shoulder',
    src: ['cleveland-row', 'ace-one-arm-row', 'nfpt-row'],
    felt: [
      BACK_MUSCLES,
      SHRUG,
      { id: 'arm', name: 'Arm', words: /\b(biceps?|arms?|forearms?)\b/, next: { right: 'Elbow to your back pocket', why: 'Lead with the elbow and your arm just holds on.', src: ['gentilcore-row', 'lifetime-row'] } },
      HURTS_BACK,
    ],
  },
  'cs-row': {
    wrong: 'Chest lifts off the pad', cue: 'avoid', why: 'Then your lower back can rest.', look: 'chest',
    src: ['ace-machine-row', 'peloton-cs-row'],
    felt: [
      BACK_MUSCLES,
      SHRUG,
      { id: 'arm', name: 'Arms', words: /\b(biceps?|arms?|forearms?)\b/, next: { right: 'Elbows back past your ribs', why: 'Lead with the elbows and your arms just hold on.', src: ['ptq-rows', 'ace-machine-row'] } },
      BACK,
    ],
  },
  curl: {
    // drawn, the lean is so small that all three readers could have taken it for the right way: only the right way is shown until it is redrawn
    wrong: 'You lean back to lift', shown: false, right: 'Stand still, only forearms move', why: 'Then your arms lift it, not your back.', look: 'elbow',
    src: ['ace-hammer-curl', 'nfpt-standing-curl', 'augustin-momentum'],
    felt: [...ARMS, BACK],
  },
  'hammer-curl': {
    wrong: 'Elbows swing forward', cue: 'avoid', why: 'Then your arms lift it, not your shoulders.', look: 'elbow',
    src: ['ace-hammer-curl', 'curl-arm-flex-activity'],
    felt: [...HAMMER_ARMS, SHOULDER],
  },
  'split-squat': {
    wrong: 'Chest folds over your thigh', right: 'Chest up, drop straight down', why: 'That is easier on your lower back.', risk: 'low back', look: 'shoulder',
    src: ['rear-leg-pull', 'lunge-lean-emg'],
    felt: [
      { id: 'front-leg', name: 'Front leg', words: /\b(front leg|front thigh|quads?|glutes?|butt|thighs?)\b/, hit: true },
      { id: 'back-leg', name: 'Back leg', words: /\b((front of (my |the )?)?(back|rear) (leg|thigh|foot|hip|knee|heel)|hip flexors?)\b/, normal: true, next: { right: 'Push through your front heel', why: 'Then the front leg does the work.', src: ['split-errors', 'hk-split-squat'] } },
      { ...KNEE, again: false },
      BACK,
    ],
  },
  'goblet-squat': {
    wrong: 'Chest drops, weight drifts away', cue: 'avoid', why: 'Then your legs carry it, not your lower back.', risk: 'low back', look: 'hands',
    src: ['nasm-goblet', 'hk-goblet', 'ace-goblet'],
    felt: [
      { id: 'legs', name: 'Thighs or glutes', words: /\b(quads?|thighs?|glutes?|butt|legs?)\b/, hit: true },
      BACK,
      { ...KNEE, again: false },
    ],
  },
  rdl: {
    wrong: 'Knees bend into a squat', cue: 'feel', why: 'Then the backs of your thighs do the work.', look: 'hips',
    src: ['ace-rdl', 'nasm-db-rdl', 'lee-rdl-2018'],
    felt: [
      { ...HAMS, name: 'Back of thighs or glutes', words: /\b(hamstrings?|hammies|((back|backs) of|behind) (my |the )?(thighs?|legs?|knees?)|glutes?|butt|inner thighs?|adductors?)\b/ }, // the inner thigh works the hip hard at the bottom
      { id: 'front-thigh', name: 'Front of thighs', words: /\b(quads?|(front|fronts) of (my |the )?(thighs?|legs?)|thighs?)\b/, next: { right: 'Knees stay a little bent', why: 'If they keep bending, it turns into a squat.', src: ['ace-rdl', 'lee-rdl-2018'] } },
      HURTS_BACK,
    ],
  },
  'leg-curl': {
    wrong: 'Hips lift off the pad', cue: 'avoid', why: 'Then your thighs do it, not your lower back.', look: 'hips',
    src: ['nasm-leg-curl', 'ace-leg-curl', 'leg-extension-course'],
    felt: [HAMS, { id: 'calf', name: 'Calves', words: /\b(calf|calves)\b/, next: { right: 'Roller just above your ankles', why: 'Then your thighs do the pulling.', src: ['nasm-leg-curl', 'ace-leg-curl'] } }, BACK],
  },
  'leg-extension': {
    wrong: 'Hips lift off the seat', cue: 'avoid', why: 'Then your thighs do it, not a swing.', look: 'hips',
    src: ['leg-extension-course', 'leg-extension-hip-angle', 'grady-leg-extension'],
    felt: [
      { id: 'front-thigh', name: 'Front of thighs', words: /\b(quads?|thighs?|front of (my |the )?legs?)\b/, hit: true },
      { id: 'hips', name: 'Front of hips', words: /\b(hip flexors?|hips?)\b/, next: { right: 'Sit tall, hips down', why: 'Then your thighs do more of it.', src: ['grady-leg-extension'] } },
      { ...KNEE, again: false },
    ],
  },
});

/** Asked where they felt it, with no lesson yet: a lesson goes on once readers who never saw the lift have passed it (ADR 0089), and these two mistakes show only from the front. */
Object.assign(LESSONS, {
  'close-press': {
    wrong: 'Elbows flare out wide', shown: false, right: 'Elbows near your ribs, wrists straight', why: 'Then the backs of your arms do it.', look: 'elbow',
    src: ['nfpt-close-grip', 'ms-close-db', 'grip-width-emg'],
    felt: [
      { ...SHOULDER, again: false, easy: 'Blades back and down' },
      { id: 'chest', name: 'Chest', words: /\b(chest|pecs?)\b/, normal: true, next: { right: 'Keep your hands closer', why: 'Close hands give more of it to your arms.', src: ['grip-width-emg'] } },
      { id: 'triceps', name: 'Back of arms', words: /\b(triceps?|(back|backs) of (my |the )?(upper )?arms?)\b/, hit: true },
      { id: 'elbow', name: 'Elbow or wrist', words: /\b(elbows?|wrists?)\b/, joint: 'arms', again: false },
    ],
  },
  'lateral-raise': {
    wrong: 'Shoulders shrug to your ears', shown: false, right: 'Push the weights out, not up', why: 'Then your shoulder lifts it, not your neck.', look: 'shoulder',
    src: ['lifetime-raise', 'coratella-raises'],
    felt: [
      { id: 'neck', name: 'Neck, top of shoulder', words: /\b(neck|traps?|tops? of (my |the )?shoulders?)\b/, next: { right: 'Push the weights out, not up', why: 'A shrug gives the lift to your neck.', src: ['lifetime-raise', 'coratella-raises'] } },
      { id: 'side', name: 'Outside of shoulder', words: /\b((outsides?|sides?) of (my |the )?shoulders?|(side )?delts?|shoulders?)\b/, hit: true },
      { id: 'joint', name: 'Inside the joint', words: /\b((inside|in|deep in) (my |the )?(shoulder )?joints?|inside (my |the )?shoulders?)\b/, joint: 'shoulders', again: false },
    ],
  },
});
