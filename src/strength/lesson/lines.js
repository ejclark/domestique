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
 *             again: with no pain there, the lesson's own fix is the answer
 *             hit: the muscle the lift is for.  next: { right, why, src } the cue for next time.  joint: the area (areas.js) to ask about pain
 */
const BACK = { id: 'low-back', name: 'Lower back', words: /\b(low(er)? back|back|spine)\b/, joint: 'back', again: true };
const KNEE = { id: 'knee', name: 'Knee', words: /\bknees?\b/, joint: 'legs', again: true };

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
      { id: 'back-leg', name: 'Back leg', words: /\b(back leg|back thigh|rear leg|hip flexors?)\b/, next: { right: 'Lean your weight over the front foot', why: 'Then the front leg does the work.', src: ['hk-reverse-lunge', 'reverse-lunge-emg'] } },
      KNEE,
    ],
  },
  'sl-rdl': {
    wrong: 'Back rounds to reach down', right: 'Hips back, stop before back rounds', why: 'Then the stretch is in your thigh, not your back.', risk: 'low back', look: 'low back',
    src: ['ace-single-leg-rdl', 'coach-single-leg', 'outside-single-leg', 'kingma-lift-2006', 'lee-rdl-2018'],
    felt: [
      BACK,
      { id: 'back-thigh', name: 'Back of thigh', words: /\b(hamstrings?|hammies|back of (my |the )?(thighs?|legs?)|glutes?|butt)\b/, hit: true },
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
