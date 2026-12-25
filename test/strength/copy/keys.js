/**
 * What a stranger has to take from the pictures alone, a lift at a time: the few points of its technique sheet that decide
 * whether he does the lift or another one. The measuring test (technique-truth.js) asks "is it drawn right"; this asks "would
 * he do it right". A drawing can pass the first and fail the second: the bench seen from the feet did (Dec 24, ADR 0087).
 *
 * views   what he sees on the screen for this lift: 'side' (the moving figure), 'turned' (the same, swung toward the feet, angled.js),
 *         'feet' (straight from the feet), 'panel' (ink-stance.js).
 *         Change it when the screen does: another view is another drawing to read.
 * points  { id, ask, right, wrong: [...], harm: [...], sheet, safety }. Every option is a plain answer a reader could give;
 *         harm are the wrong ones that load a joint or put a weight over the face. sheet: the check it rests on
 *         ('bench': its bench setting; 'says roller': a word its phases use).
 */
const PRESS = {
  elbows: { id: 'elbows', safety: true, sheet: 'armToTorso', ask: 'At the lowest point, seen from the ceiling, how are your upper arms set against your body?',
    right: 'About halfway between my ribs and straight out to the sides', wrong: ['Close along my ribs'], harm: ['Straight out to the sides, like a T'] },
  depth: { id: 'depth', safety: true, sheet: 'elbowBehind', ask: 'At the lowest point, how high are your elbows off the floor, compared with your shoulders?',
    right: 'About as high as my shoulders, or just under', wrong: ['Clearly higher than my shoulders: I stop well short'], harm: ['Far lower than my shoulders: they hang down past the bench'] },
  top: { id: 'top', safety: true, sheet: 'handDownTorso', ask: 'When your arms are straight, what are the weights above?',
    right: 'My shoulders', wrong: ['My belly'], harm: ['My face, or behind my head'] },
};
const FACES = { id: 'back', safety: true, sheet: 'backBend' };

export const KEYS = {
  'db-bench': { views: ['turned'], points: [PRESS.elbows, PRESS.depth,
    { id: 'low', safety: true, sheet: 'handDownTorso', ask: 'At the lowest point, what part of your body are the weights beside?',
      right: 'The middle of my chest', wrong: [], harm: ['My neck or face', 'My belly'] }, PRESS.top] },
  'incline-press': { views: ['turned'], points: [PRESS.elbows, PRESS.depth,
    { id: 'low', safety: true, sheet: 'handDownTorso', ask: 'At the lowest point, what part of your body are the weights beside?',
      right: 'My upper chest', wrong: ['The bottom of my ribs or my belly'], harm: ['My neck or face'] }, PRESS.top] },
  row: { views: ['side', 'panel'], points: [
    { ...FACES, ask: 'While you do the reps, how is your back?', right: 'Flat, tipped forward to near level with the floor', wrong: ['Flat, but standing well up'], harm: ['Rounded'] },
    { id: 'elbow', safety: true, sheet: 'elbowBehind', ask: 'At the highest point, where is the elbow of the arm that lifts?', right: 'About level with my back, or a little above', wrong: ['Well under my back: I stop short'], harm: ['Yanked far up above my back'] },
    { id: 'where', safety: false, sheet: 'handDownTorso', ask: 'Where does the weight end up at the highest point?', right: 'Beside my lowest ribs or my waist', wrong: ['Beside my shoulder or armpit', 'Out to the side, away from my body'], harm: [] },
    { id: 'turn', safety: true, sheet: 'torsoSway', ask: 'What does your chest do as the weight comes up?', right: 'It keeps facing the floor', wrong: [], harm: ['It turns open to the side', 'It swings up'] }] },
  curl: { views: ['side'], points: [
    { ...FACES, sheet: 'torsoSway', ask: 'What does your body do while the weights come up?', right: 'Stands still, upright', wrong: ['Leans forward'], harm: ['Leans back or rocks'] },
    { id: 'elbows', safety: false, sheet: 'armSway', ask: 'What do your elbows do during the rep?', right: 'They stay beside my body', wrong: ['They swing forward and up', 'They pull back behind me'], harm: [] },
    { id: 'long', safety: false, sheet: 'elbowBend', ask: 'At the lowest point, how are your arms?', right: 'Straight, or as good as', wrong: ['Still clearly bent'], harm: [] },
    { id: 'palms', safety: false, sheet: 'grip', ask: 'At the lowest point, which way do your palms face?', right: 'Forward', wrong: ['In, toward my legs', 'Back, behind me'], harm: [] }] },
  'bodyweight-squat': { views: ['side', 'panel'], points: [
    { id: 'heels', safety: true, sheet: 'heelUp', ask: 'At the lowest point, what are your heels doing?', right: 'Flat on the floor', wrong: [], harm: ['Lifted: I am on my toes'] },
    { id: 'depth', safety: false, sheet: 'thighOverLevel', ask: 'How low do you go?', right: 'Until my thighs are about level with the floor', wrong: ['A shallow dip, thighs well short of level', 'All the way down, hips near my heels'], harm: [] },
    { ...FACES, ask: 'At the lowest point, how is your back?', right: 'Flat, tipped forward some', wrong: ['Bolt upright, like against a wall'], harm: ['Rounded over'] },
    { id: 'knees', safety: true, sheet: 'kneeOverFoot', ask: 'Seen from the front, where do your knees go?', right: 'Out in line with my feet', wrong: ['Pushed far outside my feet'], harm: ['In toward each other'] }] },
  'leg-curl': { views: ['side'], points: [
    { id: 'bench', safety: false, sheet: 'bench', ask: 'How is the bench set?', right: 'One gentle slope, higher at the end where my knees are', wrong: ['Flat and level', 'One gentle slope, higher at the end where my head is', 'The part under my chest is propped up'], harm: [] },
    { id: 'hips', safety: true, sheet: 'hipBend', ask: 'What do your hips do while the pad comes up?', right: 'Stay down on the bench', wrong: [], harm: ['Lift off the bench'] },
    { id: 'pad', safety: true, sheet: 'says roller', ask: 'Where does the roller sit on your legs?', right: 'Low on the back of my legs, just above the heels', wrong: ['Under the front of my ankles', 'Half way up my calves'], harm: [] },
    { id: 'far', safety: false, sheet: 'kneeBend', ask: 'How far do your knees bend at the highest point?', right: 'About a right angle or a bit more', wrong: ['Only a little', 'Until my heels touch my seat'], harm: [] }] },
  'leg-extension': { views: ['side'], points: [
    { id: 'bench', safety: false, sheet: 'bench', ask: 'What is behind your back, and how is the bench set?', right: 'Nothing behind my back; the bench is one gentle slope, higher at my knees', wrong: ['An upright back rest; the seat is level', 'Nothing behind my back; the bench is level'], harm: [] },
    { id: 'hands', safety: false, sheet: 'says hands', ask: 'Where are your hands?', right: 'On the bench, holding it', wrong: ['Crossed on my chest', 'On my thighs'], harm: [] },
    { id: 'pad', safety: true, sheet: 'says roller', ask: 'Where does the roller sit on your legs?', right: 'On the front of my legs, just above the feet', wrong: ['Behind my ankles', 'High on my shins, near the knees'], harm: [] },
    { id: 'far', safety: false, sheet: 'kneeBend', ask: 'How are your knees at the highest point?', right: 'Straight, or as good as', wrong: ['Still clearly bent'], harm: [] }] },
  'goblet-squat': { views: ['side', 'panel'], points: [
    { id: 'hold', safety: false, sheet: 'grip', ask: 'How do you hold the weight?', right: 'Upright against my chest, one hand round the handle and the other over it', wrong: ['Upright against my chest, both palms under the top end', 'Level across my chest, a hand at each end'], harm: ['Out in front of me with long arms'] },
    { id: 'depth', safety: false, sheet: 'thighOverLevel', ask: 'How low do you go?', right: 'Until my thighs are about level with the floor', wrong: ['A shallow dip, thighs well short of level', 'All the way down, hips near my heels'], harm: [] },
    { ...FACES, ask: 'At the lowest point, how is your back?', right: 'Flat, tipped forward some', wrong: ['Bolt upright, like against a wall'], harm: ['Rounded over'] },
    { id: 'knees', safety: true, sheet: 'kneeOverFoot', ask: 'Seen from the front, where do your knees go?', right: 'Out in line with my feet', wrong: ['Pushed far outside my feet'], harm: ['In toward each other'] }] },
  'db-squat': { views: ['side', 'panel'], points: [
    { id: 'hold', safety: false, sheet: 'grip', ask: 'Where are the weights during the rep?', right: 'One in each hand, hanging beside my legs', wrong: ['Up at my shoulders', 'One weight, held in both hands'], harm: ['Out in front of my knees'] },
    { id: 'depth', safety: false, sheet: 'thighOverLevel', ask: 'How low do you go?', right: 'Until my thighs are about level with the floor', wrong: ['A shallow dip, thighs well short of level', 'All the way down, hips near my heels'], harm: [] },
    { ...FACES, ask: 'At the lowest point, how is your back?', right: 'Flat, tipped forward some', wrong: ['Bolt upright, like against a wall'], harm: ['Rounded over'] },
    { id: 'knees', safety: true, sheet: 'kneeOverFoot', ask: 'Seen from the front, where do your knees go?', right: 'Out in line with my feet', wrong: ['Pushed far outside my feet'], harm: ['In toward each other'] }] },
};
export const CANT = "The pictures don't show it";
