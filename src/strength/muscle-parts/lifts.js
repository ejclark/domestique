/**
 * What each lift works, part by part. How to read a line: index.js. One lift can take after another (as): its own lines win.
 *
 * near(...)  a study of a close relative of the lift; seen(...)  a study of this lift; does(...)  no study here, only what the
 * muscle does; dark(...)  nobody has split this part out, so it takes its whole muscle's level.
 */
import { PARTS, partsOf } from './parts.js';

const line = (how) => (part, level, src, more = {}) => [part, { level, how, src, ...more }];
const seen = line('seen');
const near = line('near');
const does = (level, ...parts) => parts.flatMap((p) => (PARTS[p] ? [p] : partsOf(p))).map((p) => [p, { level, how: 'does', src: PARTS[p].does }]);
const dark = (level, ...parts) => parts.flatMap((p) => (PARTS[p] ? [p] : partsOf(p))).map((p) => [p, { level, how: 'unknown', src: null }]);
const lift = (lines, more = {}) => ({ parts: Object.fromEntries(lines), ...more });
/** Same lift with another handle or load: every measured line becomes a near one. */
const like = (base, lines = [], more = {}) => ({ whole: base.whole, note: base.note, ...more,
  parts: { ...Object.fromEntries(Object.entries(base.parts).map(([p, l]) => [p, l.how === 'seen' ? { ...l, how: 'near' } : l])), ...Object.fromEntries(lines) } });

/* --- arms: curls --- */
const CURL_HOLD = [...does('braces', 'core', 'erectors', 'grip')];
const curl = lift([
  ...CURL_HOLD,
  seen('biceps-long', 'main', 'jssm-curls', { effort: 0.95, at: 'its hardest moment, near the top' }),
  ...dark('main', 'biceps-short'),
  ...does('main', 'brachialis'),
  near('brachioradialis', 'helps', 'handgrip-study'),
  near('delt-front', 'braces', 'handgrip-study'),
], { note: 'Palms up works the biceps a little harder than palms in or down. Which head does more, nobody has shown.' });
const inclineCurl = like(curl, [
  seen('biceps-long', 'main', 'jssm-curls', { effort: 0.95, at: 'its hardest moment, near the top' }),
], { whole: { biceps: { src: 'preacher-incline-growth', says: 'Grew the upper part of the front of the arm a little more than preacher curls did.' } },
  note: 'It starts with the outer head stretched, yet that head worked no harder than in a standing curl.' });
const hammer = like(curl, [
  ...dark('main', 'biceps-long'),
  near('brachioradialis', 'helps', 'forearm-position-emg'),
], { whole: { biceps: { src: 'handgrip-study', says: 'About 12 percent less effort on the way up than with palms up, on a cable.' } },
  note: 'Often sold as the forearm curl. Two small studies found the top of the forearm working no harder than with palms up.' });
const ezCurl = like(curl, [
  ...dark('main', 'biceps-long'),
], { whole: { biceps: { src: 'ez-curl-study', says: 'The same effort as with a straight bar.' } }, note: 'The bent bar is easier on the wrists. It does not change which part works.' });
const reverseCurl = like(curl, [
  ...dark('main', 'biceps-long'), ...does('helps', 'grip'),
  near('brachioradialis', 'main', 'forearm-position-emg'),
], { whole: { biceps: { src: 'handgrip-study', says: 'About 19 percent less effort on the way up than with palms up, on a cable.' } }, note: 'Palms down shifts work toward the forearm. The biceps still does plenty.' });
const preacher = like(curl, [
  seen('biceps-long', 'main', 'jssm-curls', { effort: 0.8, at: 'the start, and less from there up' }),
], { whole: { biceps: { src: 'preacher-incline-growth', says: 'Grew the lower part of the front of the arm a little more than incline curls did.' } }, note: 'Hard at the start, easy at the top.' });
delete preacher.parts.erectors;

/* --- arms: triceps --- */
const overhead = lift([
  ...does('braces', 'core', 'erectors', 'grip', 'delt-front', 'delt-side'),
  near('triceps-long', 'main', 'triceps-overhead-growth', { grew: 29 }),
  near('triceps-outer', 'main', 'triceps-overhead-growth', { grew: 15 }),
  near('triceps-deep', 'main', 'triceps-overhead-growth', { grew: 15 }),
], { note: 'Arms overhead stretch the long head, and it grew more this way than with the arm down. The other two were measured together.' });
const skull = lift([
  ...does('braces', 'core', 'grip', 'delt-front'),
  seen('triceps-long', 'main', 'press-vs-extension-growth', { grew: 18 }),
  seen('triceps-deep', 'main', 'press-vs-extension-growth', { grew: 14 }),
  seen('triceps-outer', 'helps', 'press-vs-extension-growth'),
], { note: 'The long and deep heads grew, the outer one hardly at all. Presses did the reverse.' });
const kickback = lift([
  ...does('braces', 'core', 'erectors', 'grip', 'delt-rear', 'lats', 'delt-side'),
  near('triceps-long', 'main', 'triceps-heads-angle'),
  near('triceps-outer', 'main', 'triceps-heads-angle'),
  near('triceps-deep', 'main', 'triceps-heads-angle'),
], { whole: { triceps: { src: 'triceps-emg-thesis', says: 'Among the highest triceps effort of the exercises tested.' } }, note: 'With the arm by the side the long head leads, though it is short there. No growth trial.' });

/* --- presses --- */
const PRESS_HOLD = [...does('braces', 'core', 'grip', 'cuff-back', 'cuff-top', 'biceps-long', 'lats')];
const PRESS_ARMS = [
  near('triceps-outer', 'helps', 'press-vs-extension-growth', { grew: 7 }),
  near('triceps-long', 'helps', 'press-vs-extension-growth', { grew: 2 }),
  near('triceps-deep', 'helps', 'incline-angle', { effort: 0.15 }),
];
const bench = lift([
  ...PRESS_HOLD, ...PRESS_ARMS,
  near('chest-upper', 'main', 'incline-angle', { effort: 0.27 }),
  near('chest-middle', 'main', 'incline-angle', { effort: 0.27 }),
  near('chest-lower', 'main', 'incline-angle', { effort: 0.27 }),
  near('delt-front', 'helps', 'incline-angle', { effort: 0.26 }),
], { note: 'Flat works the whole chest about evenly. Measured with a barbell at 60 percent, so the numbers look small.' });
const incline = lift([
  ...PRESS_HOLD, ...PRESS_ARMS,
  near('chest-upper', 'main', 'incline-angle', { effort: 0.3 }),
  near('chest-middle', 'main', 'incline-growth'),
  near('chest-lower', 'helps', 'incline-heads'),
  near('delt-front', 'helps', 'incline-angle', { effort: 0.33 }),
], { note: 'A little more upper chest and front shoulder, a little less lower chest. A shift, not a switch.' });
const closePress = lift([
  ...does('braces', 'core', 'grip', 'cuff-back', 'cuff-top'),
  near('triceps-outer', 'main', 'press-vs-extension-growth', { grew: 7 }),
  near('triceps-long', 'helps', 'press-vs-extension-growth', { grew: 2 }),
  ...dark('main', 'triceps-deep'),
  near('chest-middle', 'helps', 'chest-machine-grips'), near('chest-lower', 'helps', 'chest-machine-grips'),
  ...dark('helps', 'chest-upper'),
  ...does('helps', 'delt-front'),
], { note: 'The growth numbers are from a wide grip. Nobody has tested a close one, so pair it with an arms-overhead lift for the long head.' });
const floorPress = like(bench, [], { note: 'Taken from the flat bench press. The floor stops the arm early, and nobody has measured what that changes.' });
for (const l of Object.values(floorPress.parts)) { delete l.effort; delete l.grew; }
const pushUp = like(floorPress, [...does('helps', 'abs-upper', 'abs-lower', 'obliques')], { note: 'Taken from the flat bench press, with the belly holding the body straight.' });
const overheadPress = lift([
  ...does('braces', 'core', 'erectors', 'grip', 'cuff-top', 'cuff-back'),
  near('delt-front', 'main', 'incline-db-women'),
  ...does('main', 'delt-side'),
  near('traps-upper', 'helps', 'incline-db-women'),
  near('chest-upper', 'helps', 'incline-db-women'),
  ...does('helps', 'triceps'),
], { note: 'The steeper the press, the more the front of the shoulder takes over from the chest.' });
const seatedPress = like(overheadPress);
delete seatedPress.parts.erectors;

/* --- raises and rear shoulder --- */
const lateral = lift([
  ...does('braces', 'core', 'erectors', 'grip', 'cuff-back'),
  seen('delt-side', 'main', 'coratella-raises', { effort: 0.55 }),
  seen('delt-front', 'helps', 'coratella-raises', { effort: 0.36 }),
  seen('delt-rear', 'helps', 'coratella-raises', { effort: 0.52 }),
  near('cuff-top', 'helps', 'reinold-cans'),
  seen('traps-upper', 'helps', 'coratella-raises'),
], { whole: { shoulders: { src: 'larsen-raise-growth', says: 'The side of the shoulder got about 3 to 5 percent thicker in 8 weeks.' } },
  note: 'Thumbs up shifts it forward, thumbs down shifts it back.' });
const bandLateral = like(lateral);
const lean = like(lateral);
const NO_SPINE = [bandLateral, lean];
for (const l of NO_SPINE) delete l.parts.erectors;
const pullApart = lift([
  ...does('braces', 'core', 'grip', 'triceps'),
  seen('delt-rear', 'main', 'fukunaga-pull-apart', { effort: 0.48 }),
  seen('traps-middle', 'helps', 'fukunaga-pull-apart', { effort: 0.62 }),
  seen('traps-upper', 'helps', 'fukunaga-pull-apart', { effort: 0.6 }),
  seen('traps-lower', 'helps', 'fukunaga-pull-apart', { effort: 0.37 }),
  seen('cuff-back', 'helps', 'fukunaga-pull-apart', { effort: 0.31 }),
  ...dark('helps', 'rhomboids'),
], { note: 'Palms down leans it to the back of the shoulder. Palms up leans it to the cuff and under the shoulder blades.' });
const facePull = like(pullApart, [...does('helps', 'biceps-long', 'biceps-short', 'brachialis')], { note: 'Taken from the band pull-apart. Nobody has measured this one with a band.' });
for (const l of Object.values(facePull.parts)) delete l.effort;
delete facePull.parts['triceps-long']; delete facePull.parts['triceps-outer']; delete facePull.parts['triceps-deep'];
const rearFly = lift([
  ...does('braces', 'core', 'grip', 'triceps'),
  near('delt-rear', 'main', 'schoenfeld-reverse-fly', { effort: 0.9 }),
  near('cuff-back', 'helps', 'schoenfeld-reverse-fly', { effort: 0.7 }),
  ...does('helps', 'traps-middle'), ...dark('helps', 'rhomboids'),
], { note: 'Measured on a machine with palms in. Palms down came to nearly the same.' });

/* --- rows --- */
const ROW_ARMS = [...dark('helps', 'biceps-long', 'biceps-short'), ...does('helps', 'brachialis', 'brachioradialis', 'grip')];
const row = lift([
  ...does('braces', 'core', 'erectors', 'glutes', 'delt-side', 'cuff-back', 'triceps-long'),
  ...ROW_ARMS,
  near('lats', 'main', 'back-thesis', { effort: 0.91 }),
  near('traps-middle', 'main', 'back-thesis', { effort: 1 }),
  near('traps-lower', 'helps', 'back-thesis', { effort: 0.68 }),
  near('traps-upper', 'helps', 'youdas-strap-rows', { effort: 0.16 }),
  ...dark('main', 'rhomboids'),
  near('delt-rear', 'helps', 'youdas-strap-rows', { effort: 0.45 }),
], { whole: { biceps: { src: 'gentil-row-curl', says: 'Dumbbell rows alone grew the front of the upper arm 5 percent, curls 11.' } },
  note: 'Elbow close leans it to the lats. Elbow out leans it to the shoulder blades and the back of the shoulder.' });
const csRow = like(row, [
  near('lats', 'main', 'back-thesis', { effort: 0.9 }),
  near('traps-middle', 'main', 'back-thesis', { effort: 0.99 }),
  near('traps-lower', 'helps', 'back-thesis', { effort: 0.47 }),
], { whole: undefined, note: 'Numbers from a seated row. The pad does the holding, so the lower back gets a rest.' });
delete csRow.parts.erectors; delete csRow.parts['triceps-long'];
const ezRow = like(row, [
  near('erectors', 'braces', 'back-thesis', { effort: 0.66 }),
  ...does('braces', 'hamstrings'),
], { whole: undefined });
delete ezRow.parts['triceps-long'];
const bandRow = like(row, [
  near('lats', 'main', 'youdas-strap-rows', { effort: 0.48 }),
  ...does('main', 'traps-middle'), ...does('helps', 'traps-lower'),
], { whole: undefined, note: 'Numbers from strap rows with the arms close, the nearest thing measured.' });
for (const p of [...partsOf('glutes'), 'triceps-long', 'delt-side', 'cuff-back']) delete bandRow.parts[p];

/* --- squats, lunges, thigh machines --- */
const SQUAT_GROWTH = [
  near('quad-outer', 'main', 'kubo-depth', { grew: 4.9 }), near('quad-inner', 'main', 'kubo-depth', { grew: 4.9 }), near('quad-deep', 'main', 'kubo-depth', { grew: 4.9 }),
  near('quad-front', 'helps', 'kubo-depth', { grew: 0 }),
  near('glute-upper', 'main', 'plotkin-thrust-squat'), near('glute-lower', 'main', 'plotkin-thrust-squat'),
  ...does('helps', 'glute-side'),
];
const goblet = lift([
  ...does('braces', 'erectors', 'grip', 'delt-front', 'biceps-long', 'brachialis', 'abs-deep'),
  ...does('helps', 'abs-upper', 'abs-lower', 'obliques', 'calf-inner', 'calf-outer', 'soleus'),
  ...SQUAT_GROWTH,
  near('adductors', 'helps', 'kubo-depth', { grew: 6.2 }),
], { whole: { glutes: { src: 'kubo-depth', says: 'Full squats grew the glutes 6.7 percent, half squats 2.2.' } },
  note: 'Growth numbers are from barbell squats. The middle of the front thigh and the hamstrings did not grow, so they get their own lifts.' });
const dbSquat = like(goblet);
for (const p of ['biceps-long', 'brachialis']) delete dbSquat.parts[p];
const bodySquat = like(dbSquat, [
  ...does('braces', 'core'),
  near('quad-outer', 'main', 'football-quads', { effort: 0.41 }), near('quad-inner', 'main', 'football-quads', { effort: 0.48 }), near('quad-front', 'helps', 'football-quads', { effort: 0.27 }),
  ...dark('main', 'quad-deep'),
  near('adductors', 'main', 'kubo-depth'),
], { whole: undefined, note: 'With no weight it works the same parts, just less hard.' });
delete bodySquat.parts.grip; delete bodySquat.parts['delt-front'];
const LUNGE_HOLD = [...does('braces', 'core', 'erectors', 'grip', 'calves')];
const LUNGE_REST = [
  ...does('helps', 'adductors'),
  ...dark('helps', 'ham-outer-short', 'ham-inner-round', 'ham-inner-flat'), ...dark('main', 'quad-deep', 'glute-upper', 'glute-lower'),
];
const split = lift([
  ...LUNGE_HOLD, ...LUNGE_REST,
  near('quad-outer', 'main', 'dumbbell-side', { effort: 0.44 }), near('quad-inner', 'main', 'dumbbell-side', { effort: 0.45 }),
  near('quad-front', 'helps', 'football-quads', { effort: 0.25 }),
  near('glute-side', 'helps', 'dumbbell-side', { effort: 0.49 }),
  near('ham-outer-long', 'helps', 'dumbbell-side', { effort: 0.2 }),
], { whole: { glutes: { src: 'lunge-lean-emg', says: 'About 31 percent of maximum with the feet planted, 54 to 58 when stepping.' } }, note: 'The front leg does the work. The side of the hip keeps it from wobbling.' });
const raised = like(split, [
  near('quad-outer', 'main', 'rfe-growth', { grew: 9 }),
  near('quad-inner', 'main', 'football-quads', { effort: 0.85 }),
  near('ham-outer-long', 'helps', 'split-vs-back'),
  ...dark('helps', 'quad-front'),
], { whole: undefined, note: 'Raising the back foot puts more on the front leg and wakes the hamstrings up a little more.' });
const lunge = like(split, [
  seen('quad-outer', 'main', 'football-quads', { effort: 0.6 }), seen('quad-inner', 'main', 'football-quads', { effort: 0.75 }), seen('quad-front', 'helps', 'football-quads', { effort: 0.4 }),
  seen('glute-side', 'helps', 'reverse-lunge-emg', { effort: 0.49, at: 'its peak, in the leg that stays' }),
], { note: 'Front thigh numbers are with no weight. The step makes the glutes work harder than a planted split squat.' });
const legExtension = lift([
  ...does('braces', 'core', 'grip'),
  seen('quad-front', 'main', 'leg-extension-hip-angle', { grew: 11 }),
  seen('quad-outer', 'main', 'leg-extension-hip-angle', { grew: 10 }),
  ...dark('main', 'quad-inner', 'quad-deep'),
], { note: 'The one lift here that grows the middle of the front thigh, which squats leave out. Leaning back grew it more, 16 against 11 percent near the knee.' });
const legCurl = lift([
  ...does('braces', 'core', 'erectors', 'glutes'), ...does('helps', 'calf-inner', 'calf-outer'),
  seen('ham-inner-round', 'main', 'maeo-seated-curl', { grew: 19.3 }), seen('ham-outer-short', 'main', 'maeo-seated-curl', { grew: 9 }),
  seen('ham-outer-long', 'main', 'maeo-seated-curl', { grew: 6.5 }), seen('ham-inner-flat', 'main', 'maeo-seated-curl', { grew: 3.6 }),
], { note: 'The round inner hamstring grew most. Hinges leave out the short head, so this lift is the one that covers it.' });

/* --- hinges and thrusts --- */
const rdl = lift([
  ...does('braces', 'core', 'erectors', 'grip', 'lats', 'traps-middle'),
  near('ham-outer-long', 'main', 'bourne-hip-extension'), near('ham-inner-round', 'main', 'bourne-hip-extension'),
  ...dark('main', 'ham-inner-flat'),
  near('ham-outer-short', 'braces', 'hamstring-mri'),
  ...dark('main', 'glute-upper', 'glute-lower'), ...does('helps', 'glute-side'),
], { whole: { glutes: { src: 'lee-rdl-2018', says: 'The glutes worked nearly as hard as in a deadlift from the floor.' } }, note: 'It loads the hamstrings long, at the hip. The short head does not cross the hip, so it gets little here.' });
const slRdl = like(rdl, [
  ...does('braces', 'adductors'),
  seen('glute-upper', 'main', 'load-side-rdl', { effort: 1 }), seen('glute-lower', 'main', 'load-side-rdl', { effort: 0.97 }), seen('glute-side', 'helps', 'load-side-rdl', { effort: 0.8 }),
  seen('ham-outer-long', 'main', 'load-side-rdl', { effort: 1 }),
  seen('erectors', 'braces', 'load-side-rdl', { effort: 0.94 }), seen('obliques', 'braces', 'load-side-rdl', { effort: 0.25 }),
], { whole: undefined, note: 'On one leg the side of the hip has to work, and more so with the weight in the opposite hand.' });
const thrust = lift([
  ...does('braces', 'core'),
  near('glute-upper', 'main', 'thrust-review'), near('glute-lower', 'main', 'thrust-review', { effort: 0.87 }), ...does('helps', 'glute-side'),
  near('ham-outer-long', 'helps', 'american-thrust', { effort: 0.41 }), near('ham-inner-round', 'helps', 'thrust-review', { effort: 0.32 }),
  ...dark('helps', 'ham-outer-short', 'ham-inner-flat', 'quad-deep', 'quad-inner'),
  near('quad-outer', 'helps', 'thrust-review'), near('quad-front', 'helps', 'thrust-review', { effort: 0.06 }),
  near('erectors', 'braces', 'thrust-review', { effort: 0.83 }),
], { whole: { glutes: { src: 'plotkin-thrust-squat', says: 'Grew the upper, middle and lower glute about as much as squats did.' } },
  note: 'The thigh can work hard here too, yet it was squats that grew it. Effort is not growth.' });
const bridge = like(thrust, [
  ...dark('main', 'glute-upper', 'glute-lower'),
  near('ham-outer-long', 'helps', 'bridge-review'), near('ham-inner-round', 'helps', 'bridge-review'), ...does('braces', 'erectors'),
], { whole: undefined, note: 'Feet closer to the hips means more glute and less hamstring.' });
for (const p of partsOf('quads')) delete bridge.parts[p];

/* --- calves and belly --- */
const calf = lift([
  ...does('braces', 'core', 'glutes', 'grip'),
  near('calf-outer', 'main', 'calf-standing-seated', { grew: 12.4 }), near('calf-inner', 'main', 'calf-standing-seated', { grew: 9.2 }),
  near('soleus', 'helps', 'calf-standing-seated', { grew: 2.5 }),
], { note: 'A straight knee grows the two calf heads you can see. Turning the toes shifts it a little between them.' });
const calfBody = like(calf);
delete calfBody.parts.grip;
const reverseCrunch = lift([
  ...does('braces', 'delt-front', 'abs-deep'), ...does('helps', 'obliques'),
  near('abs-upper', 'main', 'abs-growth-trial', { grew: 17.7 }), near('abs-lower', 'main', 'abs-growth-trial', { grew: 17.7 }),
], { note: 'It is called a lower belly move, but the upper and lower parts grew alike.' });
const deadBug = lift([
  ...does('braces', 'delt-front', 'quad-front'),
  seen('abs-upper', 'main', 'dead-bug-activity'), seen('abs-lower', 'main', 'dead-bug-activity'), seen('obliques', 'main', 'dead-bug-activity'),
  near('abs-deep', 'main', 'legs-unsupported'),
], { note: 'Front and sides share it about evenly, never over 41 percent of maximum. It teaches holding still, not size.' });

export const LIFTS = {
  curl, 'incline-curl': inclineCurl, 'hammer-curl': hammer, 'ez-curl': ezCurl, 'ez-reverse-curl': reverseCurl, 'preacher-curl': preacher, 'band-curl': like(curl),
  triceps: overhead, 'skull-crusher': skull, kickback, 'close-press': closePress,
  'db-bench': bench, 'incline-press': incline, 'floor-press': floorPress, 'ez-floor-press': floorPress, 'push-up': pushUp,
  'seated-ohp': seatedPress, ohp: overheadPress, 'ez-ohp': overheadPress,
  'lateral-raise': lateral, 'band-lateral-raise': bandLateral, 'lean-lateral-raise': lean,
  'band-pull-apart': pullApart, 'face-pull': facePull, 'rear-delt-fly': rearFly,
  row, 'cs-row': csRow, 'ez-row': ezRow, 'band-row': bandRow,
  'goblet-squat': goblet, 'db-squat': dbSquat, 'bodyweight-squat': bodySquat,
  'split-squat': split, 'rfe-split-squat': raised, 'rfe-1half': raised, 'reverse-lunge': lunge,
  'leg-extension': legExtension, 'leg-curl': legCurl,
  rdl, 'ez-rdl': rdl, 'sl-rdl': slRdl, 'db-hip-thrust': thrust, 'ez-hip-thrust': thrust, 'glute-bridge': bridge,
  'calf-raise': calf, 'calf-raise-bw': calfBody, 'reverse-crunch': reverseCrunch, 'dead-bug': deadBug,
};
