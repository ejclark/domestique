/**
 * How the hands hold the weight on each lift, from the lift's own words
 * (its move file: "palms forward", "palms in", ...). The ink look draws the
 * hand from it (ink-hands.js) and the close-up before the set
 * (ink-closeups.js). The hands are named by where the palm is with the arm
 * hanging:
 *   up    palms forward (a curl: palms up as the arm bends)
 *   down  palms back (presses, hinges and rows with the knuckles in front)
 *   in    palms facing each other or your legs
 *   cup   both palms flat under the top end of one dumbbell
 *   flat  the hand flat on the floor, the pad or the hips
 *   hold  a fist round the bench or a post, not a weight
 *   open  nothing to hold
 * press: the arms go up, so the close-up shows the palms from in front: they face
 *   your 'feet' lying down, or the 'front' overhead.
 * tuck: the head rests on a pad, so the headband's ends are tucked in.
 * facing: a side-on lift drawn turned toward you (lean-lateral-raise.js).
 * one: palm in, but only one hand holds a weight: the close-up shows it beside the leg.
 * half: the plates are wide and the handle has room for one hand, so half of each palm is under the plate and neither is on the handle.
 * bar: the hand is on a bar, not a dumbbell; band: on a band's handle.
 */
const of = (grip, ids, more = {}) => Object.fromEntries(ids.map((id) => [id, { grip, ...more }]));

export const GRIPS = {
  ...of('up', ['curl', 'incline-curl']),
  ...of('up', ['ez-curl', 'preacher-curl', 'chin-up'], { bar: true }),
  ...of('up', ['band-curl'], { band: true }),
  ...of('down', ['rdl', 'sl-rdl']),
  ...of('down', ['db-bench', 'floor-press', 'incline-press'], { press: 'feet' }),
  ...of('down', ['ohp'], { press: 'front' }),
  ...of('down', ['seated-ohp'], { press: 'front', tuck: true }),
  ...of('down', ['ez-rdl', 'ez-row', 'ez-reverse-curl', 'ez-hip-thrust'], { bar: true }),
  ...of('down', ['ez-floor-press', 'skull-crusher'], { bar: true, press: 'feet' }),
  ...of('down', ['ez-ohp', 'pull-up'], { bar: true, press: 'front' }),
  ...of('down', ['band-pull-apart', 'face-pull'], { band: true }),
  ...of('in', ['hammer-curl', 'row', 'cs-row', 'kickback', 'db-squat', 'reverse-lunge', 'split-squat', 'rfe-split-squat', 'rfe-1half', 'lateral-raise', 'rear-delt-fly']),
  ...of('in', ['calf-raise'], { one: true }),
  ...of('in', ['close-press'], { press: 'feet' }),
  ...of('in', ['lean-lateral-raise'], { facing: true }),
  ...of('in', ['band-row', 'band-lateral-raise'], { band: true }),
  ...of('cup', ['goblet-squat'], { half: true }),
  ...of('cup', ['triceps'], { tuck: true }),
  ...of('flat', ['push-up', 'glute-bridge', 'db-hip-thrust', 'reverse-crunch']),
  ...of('hold', ['leg-extension'], { tuck: true }),
  ...of('hold', ['leg-curl']),
  ...of('open', ['bodyweight-squat', 'calf-raise-bw', 'dead-bug']),
};

/** A lift's grip: { grip, bar?, band? } (nothing known: an open hand). */
export const gripOf = (id) => GRIPS[id] ?? { grip: 'open' };
