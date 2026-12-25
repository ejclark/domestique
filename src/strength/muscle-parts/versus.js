/**
 * One lift or hold against another. { muscle, parts (told apart by the study; empty: the whole muscle), a, b, more ('a', 'b'
 * or 'same'), says, src }. a and b are lift ids, or words for a hold no lift of ours has. Kind of proof: the source's.
 */
const V = (muscle, parts, a, b, more, src, says) => ({ muscle, parts, a, b, more, src, says });

export const VERSUS = [
  // curls
  V('biceps', [], 'curl', 'hammer-curl', 'a', 'handgrip-study', 'Palms up worked the biceps about 12 percent harder than palms in, on the way up only.'),
  V('biceps', [], 'curl', 'ez-reverse-curl', 'a', 'handgrip-study', 'Palms up worked the biceps about 19 percent harder than palms down, on the way up only.'),
  V('biceps', ['biceps-long'], 'curl', 'incline-curl', 'same', 'jssm-curls', 'The outer head worked alike in both, start to finish.'),
  V('biceps', ['biceps-long'], 'curl', 'preacher-curl', 'a', 'jssm-curls', 'The outer head works hard early in a preacher curl, then less and less.'),
  V('biceps', [], 'incline-curl', 'preacher-curl', 'same', 'preacher-incline-growth', 'About the same growth, in different places: incline a little more near the shoulder, preacher a little more near the elbow.'),
  V('biceps', [], 'curl', 'ez-curl', 'same', 'ez-curl-study', 'The bent bar changes comfort, not effort.'),
  V('forearms', ['brachioradialis'], 'ez-reverse-curl', 'curl', 'a', 'forearm-position-emg', 'Palms down worked the top of the forearm hardest.'),
  V('forearms', ['brachioradialis'], 'hammer-curl', 'curl', 'same', 'forearm-position-emg', 'Thumbs up worked the top of the forearm no harder than palms up.'),
  // triceps
  V('triceps', ['triceps-long'], 'triceps', 'arm down by the side', 'a', 'triceps-overhead-growth', 'The long head grew 29 percent overhead, 20 with the arm down.'),
  V('triceps', ['triceps-outer'], 'db-bench', 'skull-crusher', 'a', 'press-vs-extension-growth', 'Presses grew the outer head 7 percent, lying extensions under 1.'),
  V('triceps', ['triceps-long', 'triceps-deep'], 'skull-crusher', 'db-bench', 'a', 'press-vs-extension-growth', 'Lying extensions grew the long head 18 percent, presses 2.'),
  // chest and shoulders
  V('chest', ['chest-upper'], 'incline-press', 'db-bench', 'a', 'incline-growth', 'The upper chest grew more on an incline. The middle and lower chest did not clearly differ.'),
  V('shoulders', ['delt-front'], 'incline-press', 'db-bench', 'a', 'incline-angle', 'The front of the shoulder worked at about 33 percent on an incline, 26 flat.'),
  V('shoulders', ['delt-side'], 'lateral-raise', 'a front raise', 'a', 'coratella-raises', 'The side of the shoulder worked most out to the side with the thumbs forward.'),
  V('rear-delts', ['delt-rear'], 'pull-apart, palms down', 'pull-apart, palms up', 'a', 'fukunaga-pull-apart', 'Palms down gave the back of the shoulder 48 percent, palms up 33.'),
  // back
  V('back', ['lats'], 'row, elbow close', 'row, elbow out', 'a', 'vasconcelos-row-angle', 'The upper lats worked at about 61 percent with the elbows close, 30 with them out.'),
  V('back', ['traps-middle'], 'row, elbow out', 'row, elbow close', 'a', 'vasconcelos-row-angle', 'Elbows out moved the work to the shoulder blades and the back of the shoulder.'),
  // legs
  V('quads', ['quad-front'], 'leg-extension', 'goblet-squat', 'a', 'kubo-depth', 'Squats did not grow the middle of the front thigh. Leg extensions did, in another study.'),
  V('hamstrings', ['ham-outer-short'], 'leg-curl', 'rdl', 'a', 'hamstring-mri', 'The short head worked in a leg curl and not in a hip lift.'),
  V('hamstrings', [], 'leg-curl', 'goblet-squat', 'a', 'kubo-depth', 'Squats did not grow the hamstrings. Leg curls did, in another study.'),
  V('quads', [], 'goblet-squat', 'db-hip-thrust', 'a', 'plotkin-thrust-squat', 'Squats grew the front thigh more. The glutes grew about the same.'),
  V('calves', ['calf-inner', 'calf-outer'], 'calf-raise', 'seated calf raise', 'a', 'calf-standing-seated', 'With a straight knee the two calf heads grew 9 and 12 percent, bent under 2. The deep calf grew 2 to 3 either way.'),
  V('calves', ['calf-inner'], 'calf raise, toes out', 'calf raise, toes in', 'a', 'calf-foot-turn', 'Toes out leaned to the inner calf, 8 against 4 percent. Toes in leaned to the outer, 9 against 6.'),
  V('core', ['abs-lower'], 'reverse-crunch', 'a crunch', 'same', 'abs-growth-trial', 'The lower part grew no more from reverse crunches than from crunches.'),
];
